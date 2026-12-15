// Guest mode: everything stays in this browser's localStorage.
import { defaultProfiles } from './defaults';
import { computeInsights } from './insights';
import type { CustomSound, Profile, SoundEvent, Store } from './types';

const KEYS = { profiles: 'ss.profiles', custom: 'ss.custom', events: 'ss.events' };
const MAX_EVENTS = 1000;

function read<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    /* corrupt data: start again */
  }
  const value = fallback();
  localStorage.setItem(key, JSON.stringify(value));
  return value;
}

function write<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value));
}

export class LocalStore implements Store {
  readonly kind = 'local' as const;

  async listProfiles() {
    return read<Profile[]>(KEYS.profiles, defaultProfiles);
  }

  async saveProfile(p: Profile) {
    const list = await this.listProfiles();
    write(KEYS.profiles, list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [...list, p]);
    return p;
  }

  async activateProfile(id: string) {
    const list = await this.listProfiles();
    write(KEYS.profiles, list.map((p) => ({ ...p, isActive: p.id === id })));
  }

  async listCustomSounds() {
    return read<CustomSound[]>(KEYS.custom, () => []);
  }

  async addCustomSound(s: Omit<CustomSound, 'id'>) {
    const created = { ...s, id: `custom_${crypto.randomUUID()}` };
    write(KEYS.custom, [...(await this.listCustomSounds()), created]);
    return created;
  }

  async deleteCustomSound(id: string) {
    write(KEYS.custom, (await this.listCustomSounds()).filter((s) => s.id !== id));
    const profiles = await this.listProfiles();
    write(KEYS.profiles, profiles.map((p) => ({ ...p, rules: p.rules.filter((r) => r.soundId !== id) })));
  }

  async addEvent(e: Omit<SoundEvent, 'id'>) {
    const created = { ...e, id: crypto.randomUUID() };
    write(KEYS.events, [created, ...(await this.listEvents())].slice(0, MAX_EVENTS));
    return created;
  }

  async updateEvent(id: string, patch: { acknowledged?: boolean; markedFalseAlarm?: boolean }) {
    const list = await this.listEvents();
    write(
      KEYS.events,
      list.map((e) =>
        e.id !== id
          ? e
          : {
              ...e,
              acknowledgedAt: patch.acknowledged ? (e.acknowledgedAt ?? new Date().toISOString()) : e.acknowledgedAt,
              markedFalseAlarm: patch.markedFalseAlarm ?? e.markedFalseAlarm,
            },
      ),
    );
  }

  async listEvents() {
    return read<SoundEvent[]>(KEYS.events, () => []);
  }

  async deleteEvent(id: string) {
    write(KEYS.events, (await this.listEvents()).filter((e) => e.id !== id));
  }

  async deleteAllEvents() {
    write(KEYS.events, []);
  }

  async insights(days: number) {
    return computeInsights(await this.listEvents(), days);
  }
}
