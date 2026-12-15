// The alert engine turns noisy per-window scores into a small number of trustworthy alerts.
// It is pure logic (no browser APIs) so it can be unit tested.
//
//  1. Smoothing: a sound fires only if it passed its threshold in `required` of the last `window` windows.
//  2. Cooldown:  the same sound cannot fire again for `cooldownS` seconds.
//  3. Rules:     sounds can be switched off; low-priority sounds are muted during quiet hours.

import type { Priority } from '../sounds';

export interface AlertRule {
  soundId: string;
  enabled: boolean;
  priority: Priority;
  threshold: number;
  durationS: number;
  cooldownS: number;
  colour: string;
}

export interface QuietHours {
  start: string; // "HH:MM" local time
  end: string;
}

export interface Detection {
  soundId: string;
  confidence: number;
  priority: Priority;
  at: number; // epoch ms when the alert fired
  firstHeardAt: number; // epoch ms of the first window that passed the threshold (for latency)
}

const PRIORITY_ORDER: Record<Priority, number> = { critical: 0, normal: 1, low: 2 };

export function minutesOfDay(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** True when `date` falls inside quiet hours. Handles ranges that cross midnight (22:00 to 07:00). */
export function inQuietHours(quiet: QuietHours | null | undefined, date: Date): boolean {
  if (!quiet || !quiet.start || !quiet.end) return false;
  const now = date.getHours() * 60 + date.getMinutes();
  const start = minutesOfDay(quiet.start);
  const end = minutesOfDay(quiet.end);
  if (start === end) return false;
  return start < end ? now >= start && now < end : now >= start || now < end;
}

export class AlertEngine {
  private recent = new Map<string, { score: number; at: number }[]>(); // last N windows per sound
  private lastFired = new Map<string, number>();

  constructor(
    private readonly window = 3,
    private readonly required = 2,
  ) {}

  reset(): void {
    this.recent.clear();
    this.lastFired.clear();
  }

  process(
    scores: Record<string, number>,
    rules: Record<string, AlertRule>,
    now: number,
    quiet?: QuietHours | null,
  ): Detection[] {
    const quietNow = inQuietHours(quiet, new Date(now));
    const fired: Detection[] = [];

    for (const [soundId, score] of Object.entries(scores)) {
      const rule = rules[soundId];
      if (!rule) continue;

      const history = this.recent.get(soundId) ?? [];
      history.push({ score, at: now });
      if (history.length > this.window) history.shift();
      this.recent.set(soundId, history);

      if (!rule.enabled) continue;
      if (quietNow && rule.priority === 'low') continue;

      const passing = history.filter((w) => w.score >= rule.threshold);
      if (passing.length < this.required) continue;

      const last = this.lastFired.get(soundId);
      if (last !== undefined && now - last < rule.cooldownS * 1000) continue;

      this.lastFired.set(soundId, now);
      this.recent.set(soundId, []); // start fresh so one long sound gives one alert
      const confidence = passing.reduce((a, w) => a + w.score, 0) / passing.length;
      fired.push({ soundId, confidence, priority: rule.priority, at: now, firstHeardAt: passing[0].at });
    }

    return fired.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
  }
}

/** Vibration pattern (ms on/off) for each priority. Each priority feels different on the wrist or phone. */
export const VIBRATION: Record<Priority, number[]> = {
  low: [200],
  normal: [300, 150, 300],
  critical: [600, 200, 600, 200, 600, 200, 600],
};
