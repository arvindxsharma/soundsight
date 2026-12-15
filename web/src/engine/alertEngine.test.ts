import { describe, expect, it } from 'vitest';
import { AlertEngine, inQuietHours, type AlertRule } from './alertEngine';

const rule = (over: Partial<AlertRule> = {}): AlertRule => ({
  soundId: 'doorbell',
  enabled: true,
  priority: 'normal',
  threshold: 0.5,
  durationS: 10,
  cooldownS: 5,
  colour: '#000',
  ...over,
});

describe('AlertEngine smoothing', () => {
  it('does not fire on a single loud window', () => {
    const e = new AlertEngine();
    const rules = { doorbell: rule() };
    expect(e.process({ doorbell: 0.9 }, rules, 0)).toEqual([]);
    expect(e.process({ doorbell: 0.1 }, rules, 480)).toEqual([]);
    expect(e.process({ doorbell: 0.1 }, rules, 960)).toEqual([]);
  });

  it('fires when 2 of the last 3 windows pass the threshold', () => {
    const e = new AlertEngine();
    const rules = { doorbell: rule() };
    e.process({ doorbell: 0.8 }, rules, 0);
    e.process({ doorbell: 0.2 }, rules, 480);
    const out = e.process({ doorbell: 0.6 }, rules, 960);
    expect(out).toHaveLength(1);
    expect(out[0].soundId).toBe('doorbell');
    expect(out[0].confidence).toBeCloseTo(0.7);
  });

  it('ignores scores that slide out of the window', () => {
    const e = new AlertEngine();
    const rules = { doorbell: rule() };
    e.process({ doorbell: 0.9 }, rules, 0);
    e.process({ doorbell: 0.1 }, rules, 480);
    e.process({ doorbell: 0.1 }, rules, 960);
    expect(e.process({ doorbell: 0.9 }, rules, 1440)).toEqual([]);
  });
});

describe('AlertEngine rules', () => {
  it('respects cooldown, then fires again after it', () => {
    const e = new AlertEngine();
    const rules = { doorbell: rule({ cooldownS: 5 }) };
    e.process({ doorbell: 0.9 }, rules, 0);
    expect(e.process({ doorbell: 0.9 }, rules, 500)).toHaveLength(1);
    e.process({ doorbell: 0.9 }, rules, 1000);
    expect(e.process({ doorbell: 0.9 }, rules, 1500)).toHaveLength(0); // still cooling down
    expect(e.process({ doorbell: 0.9 }, rules, 5400)).toHaveLength(0); // 4.9 s after the alert
    expect(e.process({ doorbell: 0.9 }, rules, 5600)).toHaveLength(1); // 5.1 s after the alert
  });

  it('never fires a disabled sound', () => {
    const e = new AlertEngine();
    const rules = { doorbell: rule({ enabled: false }) };
    for (let t = 0; t < 5000; t += 480) expect(e.process({ doorbell: 1 }, rules, t)).toEqual([]);
  });

  it('puts critical alerts first', () => {
    const e = new AlertEngine();
    const rules = {
      doorbell: rule(),
      smoke_alarm: rule({ soundId: 'smoke_alarm', priority: 'critical' }),
    };
    e.process({ doorbell: 0.9, smoke_alarm: 0.9 }, rules, 0);
    const out = e.process({ doorbell: 0.9, smoke_alarm: 0.9 }, rules, 480);
    expect(out.map((d) => d.soundId)).toEqual(['smoke_alarm', 'doorbell']);
  });

  it('mutes only low-priority sounds during quiet hours', () => {
    const e = new AlertEngine();
    const rules = {
      dog: rule({ soundId: 'dog', priority: 'low' }),
      smoke_alarm: rule({ soundId: 'smoke_alarm', priority: 'critical' }),
    };
    const quiet = { start: '00:00', end: '23:59' };
    const t0 = new Date(2026, 0, 1, 12, 0).getTime();
    e.process({ dog: 0.9, smoke_alarm: 0.9 }, rules, t0, quiet);
    const out = e.process({ dog: 0.9, smoke_alarm: 0.9 }, rules, t0 + 480, quiet);
    expect(out.map((d) => d.soundId)).toEqual(['smoke_alarm']);
  });
});

describe('inQuietHours', () => {
  const at = (h: number, m = 0) => new Date(2026, 0, 1, h, m);
  it('handles a daytime range', () => {
    const q = { start: '09:00', end: '17:00' };
    expect(inQuietHours(q, at(12))).toBe(true);
    expect(inQuietHours(q, at(17))).toBe(false);
    expect(inQuietHours(q, at(8, 59))).toBe(false);
  });
  it('handles a range that crosses midnight', () => {
    const q = { start: '22:00', end: '07:00' };
    expect(inQuietHours(q, at(23))).toBe(true);
    expect(inQuietHours(q, at(3))).toBe(true);
    expect(inQuietHours(q, at(12))).toBe(false);
  });
  it('is off when not set', () => {
    expect(inQuietHours(null, at(12))).toBe(false);
  });
});
