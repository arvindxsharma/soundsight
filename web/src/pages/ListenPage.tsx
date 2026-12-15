import { useEffect, useState } from 'react';
import type { AppContext } from '../App';

const STATUS_TEXT = {
  idle: 'Not listening',
  starting: 'Starting the microphone…',
  listening: 'Listening',
  stalled: 'Stopped hearing the microphone',
  error: 'Microphone problem',
} as const;

/** How long a window stays lit after its sound raised an alert. */
const LIT_MS = 10_000;
const SEGMENTS = 16;

interface Props {
  ctx: AppContext;
  kiosk: boolean;
  onKiosk: (on: boolean) => void;
}

function ago(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  return new Date(Date.now() - ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function ListenPage({ ctx, kiosk, onKiosk }: Props) {
  const { listener, status, lastFrame, activeProfile, sounds, rules, liveScores, lastFired } = ctx;
  const running = status === 'listening' || status === 'starting' || status === 'stalled';
  const watched = sounds.filter((s) => rules[s.id]?.enabled);
  const [now, setNow] = useState(() => Date.now());

  // Tick once a second so lit windows go dark and "3 min ago" stays true.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function toggle() {
    if (running) {
      await listener.stop();
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
    await listener.start();
  }

  async function toggleKiosk() {
    const next = !kiosk;
    onKiosk(next);
    try {
      if (next) {
        await document.documentElement.requestFullscreen?.();
        // Keep the tablet screen on so the microphone keeps working.
        await (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<unknown> } }).wakeLock?.request(
          'screen',
        );
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen or wake lock not allowed: kiosk layout still works */
    }
  }

  const level = running ? (lastFrame?.level ?? 0) : 0;
  const litSegments = Math.round(level * SEGMENTS);

  return (
    <section aria-labelledby="listen-title" className={kiosk ? 'listen listen-kiosk' : 'listen'}>
      <h1 id="listen-title" className="visually-hidden">
        Listen
      </h1>

      <div className={`console console-${status}`}>
        <div className="console-state">
          <p className="console-status" role="status">
            <span className="lamp" aria-hidden="true" />
            {STATUS_TEXT[status]}
          </p>
          {activeProfile && <p className="console-profile">{activeProfile.name} profile</p>}
        </div>

        <button className="power" onClick={toggle} aria-pressed={running}>
          {running ? 'Stop listening' : 'Start listening'}
        </button>

        <div className="level" aria-hidden="true">
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <span key={i} className={i < litSegments ? 'seg on' : 'seg'} />
          ))}
        </div>
        <p className="console-hint">
          {running
            ? 'The level bar moves when the microphone hears sound.'
            : 'Press start and allow the microphone. Sound is processed on this device and never uploaded.'}
        </p>
      </div>

      <h2 className="board-title">Watching for {watched.length} sounds</h2>
      {watched.length === 0 ? (
        <p className="empty">No sounds are switched on in this profile. Turn some on in Sounds.</p>
      ) : (
        <ul className="board">
          {watched.map((s) => {
            const r = rules[s.id];
            const fired = lastFired[s.id];
            const lit = fired !== undefined && now - fired < LIT_MS;
            const score = running ? Math.min(1, liveScores[s.id] ?? 0) : 0;
            return (
              <li
                key={s.id}
                className={`window${lit ? ' lit' : ''}${r.priority === 'critical' ? ' urgent' : ''}`}
                style={{ ['--sound' as string]: r.colour }}
              >
                <span className="window-icon" aria-hidden="true">
                  {s.icon}
                </span>
                <span className="window-name">{s.name}</span>
                <span className="window-meta">
                  {lit
                    ? 'Heard just now'
                    : fired !== undefined
                      ? `Last heard ${ago(now - fired)}`
                      : r.priority === 'critical'
                        ? 'Urgent: stays until you tap'
                        : r.priority === 'low'
                          ? 'Low: muted in quiet hours'
                          : 'Normal alert'}
                </span>
                <span className="closeness" aria-hidden="true">
                  <span className="closeness-fill" style={{ width: `${score * 100}%` }} />
                  <span className="closeness-mark" style={{ left: `${r.threshold * 100}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {running && watched.length > 0 && (
        <p className="board-key">
          Each bar shows how closely the sound matches right now. An alert shows when a bar passes its line in two
          of three checks, about one second.
        </p>
      )}

      {!kiosk && running && lastFrame && (
        <details className="hearing">
          <summary>What the model hears right now</summary>
          <ol>
            {lastFrame.top.map((t) => (
              <li key={t.label}>
                {t.label}: {(t.score * 100).toFixed(0)}%
              </li>
            ))}
          </ol>
        </details>
      )}

      <button className="btn btn-quiet kiosk-toggle" onClick={toggleKiosk}>
        {kiosk ? 'Leave wall tablet mode' : 'Wall tablet mode'}
      </button>
    </section>
  );
}
