// Where the API lives.
// - Local development: empty, so requests go to the same origin and Vite proxies them.
// - Hosted: the web app is a static site and the API is a separate service. VITE_API_URL is set at build
//   time, for example "https://soundsight-api.onrender.com" (a bare host name also works).
const raw = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export const API_BASE = raw && !/^https?:\/\//.test(raw) ? `https://${raw}` : raw;

export type ServerState = 'unknown' | 'waking' | 'ready' | 'offline';

let state: ServerState = 'unknown';
const listeners = new Set<(s: ServerState) => void>();

function set(s: ServerState) {
  state = s;
  listeners.forEach((l) => l(s));
}

export function serverState(): ServerState {
  return state;
}

export function onServerState(fn: (s: ServerState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Called when a request could not reach the server (for example it went to sleep). */
export function markServerDown(): void {
  if (state === 'ready') state = 'unknown';
}

let warming: Promise<boolean> | null = null;

/**
 * The free API server sleeps when nobody uses it and takes up to a minute to wake.
 * Calling this when the page opens wakes it in the background, so it is usually ready by the time someone
 * signs in. Listening and alerts never wait for it: they run in the browser.
 */
export function wakeServer(): Promise<boolean> {
  if (state === 'ready') return Promise.resolve(true);
  if (warming) return warming;
  warming = (async () => {
    const slow = setTimeout(() => state !== 'ready' && set('waking'), 2500);
    const deadline = Date.now() + 90_000;
    try {
      while (Date.now() < deadline) {
        try {
          const res = await fetch(`${API_BASE}/health`, { cache: 'no-store' });
          if (res.ok) {
            set('ready');
            return true;
          }
        } catch {
          /* still starting: the host may refuse connections for a few seconds */
        }
        if (state !== 'waking') set('waking');
        await new Promise((r) => setTimeout(r, 3000));
      }
      set('offline');
      return false;
    } finally {
      clearTimeout(slow);
      warming = null;
    }
  })();
  return warming;
}
