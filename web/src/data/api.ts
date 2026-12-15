// Signed-in mode: talks to the ASP.NET Core API. In development Vite proxies /api and /hubs.
import { defaultProfiles } from './defaults';
import { API_BASE, markServerDown, wakeServer } from './server';
import type { CustomSound, Insights, Profile, SoundEvent, Store, ViewerLink } from './types';

const TOKEN_KEY = 'ss.token';
const EMAIL_KEY = 'ss.email';

export const auth = {
  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },
  get email(): string | null {
    return localStorage.getItem(EMAIL_KEY);
  },
  set(token: string, email: string) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(EMAIL_KEY, email);
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EMAIL_KEY);
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (auth.token) headers.set('Authorization', `Bearer ${auth.token}`);
  await wakeServer(); // usually instant; waits only if the free server is still waking up
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { ...init, headers });
  } catch {
    // The server fell asleep since we last checked: wake it and try once more.
    markServerDown();
    if (!(await wakeServer())) throw new ApiError(0, 'The SoundSight server is not answering. Try again in a minute.');
    res = await fetch(`${API_BASE}/api${path}`, { ...init, headers });
  }
  // 401: token expired. 403: the account no longer exists (this API has no other 403s).
  if (res.status === 401 || res.status === 403) {
    auth.clear();
    throw new ApiError(401, 'Your session ended. Please sign in again.');
  }
  if (!res.ok) {
    let msg = res.statusText;
    try {
      const body = await res.json();
      const errors = Object.values(body.errors ?? {}).flat().join(' ');
      msg = errors || body.detail || body.title || msg;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, msg || `Request failed (${res.status})`);
  }
  if (res.status === 204 || res.headers.get('content-length') === '0') return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export async function register(email: string, password: string) {
  await http('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) });
}

export async function login(email: string, password: string) {
  const r = await http<{ accessToken: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  auth.set(r.accessToken, email);
}

export async function deleteAccount() {
  await http('/me', { method: 'DELETE' });
  auth.clear();
}

export const links = {
  list: () => http<{ asOwner: ViewerLink[]; asViewer: ViewerLink[] }>('/links'),
  invite: () => http<ViewerLink>('/links/invite', { method: 'POST' }),
  accept: (code: string) => http<ViewerLink>('/links/accept', { method: 'POST', body: JSON.stringify({ code }) }),
  revoke: (id: string) => http<void>(`/links/${id}`, { method: 'DELETE' }),
};

export class ApiStore implements Store {
  readonly kind = 'api' as const;

  listProfiles = async () => {
    const existing = await http<Profile[]>('/profiles');
    if (existing.length > 0) return existing;
    // First sign-in: create the same starting profiles a guest gets.
    return Promise.all(defaultProfiles().map((p) => this.saveProfile(p)));
  };
  saveProfile = (p: Profile) => http<Profile>(`/profiles/${p.id}`, { method: 'PUT', body: JSON.stringify(p) });
  activateProfile = (id: string) => http<void>(`/profiles/${id}/activate`, { method: 'POST' });

  listCustomSounds = () => http<CustomSound[]>('/sounds/custom');
  addCustomSound = (s: Omit<CustomSound, 'id'>) =>
    http<CustomSound>('/sounds/custom', { method: 'POST', body: JSON.stringify(s) });
  deleteCustomSound = (id: string) => http<void>(`/sounds/custom/${id}`, { method: 'DELETE' });

  addEvent = (e: Omit<SoundEvent, 'id'>) => http<SoundEvent>('/events', { method: 'POST', body: JSON.stringify(e) });
  updateEvent = (id: string, patch: { acknowledged?: boolean; markedFalseAlarm?: boolean }) =>
    http<void>(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  listEvents = () => http<SoundEvent[]>('/events?limit=500');
  deleteEvent = (id: string) => http<void>(`/events/${id}`, { method: 'DELETE' });
  deleteAllEvents = () => http<void>('/events', { method: 'DELETE' });
  insights = (days: number) => http<Insights>(`/insights?days=${days}&tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`);
}
