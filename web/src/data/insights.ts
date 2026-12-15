import type { Insights, SoundEvent } from './types';

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Same numbers the server's SQL views produce, computed locally for guests. */
export function computeInsights(events: SoundEvent[], days: number, now = new Date()): Insights {
  const since = now.getTime() - days * 86400_000;
  const recent = events.filter((e) => new Date(e.detectedAt).getTime() >= since);

  const perDayMap = new Map<string, number>();
  const bySound = new Map<string, SoundEvent[]>();
  const hours = new Array<number>(24).fill(0);

  for (const e of recent) {
    const d = new Date(e.detectedAt);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const key = `${day}|${e.soundId}`;
    perDayMap.set(key, (perDayMap.get(key) ?? 0) + 1);
    bySound.set(e.soundId, [...(bySound.get(e.soundId) ?? []), e]);
    hours[d.getHours()]++;
  }

  return {
    perDay: [...perDayMap].map(([k, count]) => {
      const [day, soundId] = k.split('|');
      return { day, soundId, count };
    }),
    perSound: [...bySound].map(([soundId, list]) => {
      const falseAlarms = list.filter((e) => e.markedFalseAlarm).length;
      return {
        soundId,
        total: list.length,
        falseAlarms,
        falseAlarmRate: falseAlarms / list.length,
        medianLatencyMs: median(list.map((e) => e.latencyMs)),
      };
    }),
    busiestHours: hours.map((count, hour) => ({ hour, count })),
  };
}
