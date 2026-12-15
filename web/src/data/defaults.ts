import type { AlertRule } from '../engine/alertEngine';
import { BUILT_IN_SOUNDS, type SoundClass } from '../sounds';
import type { CustomSound, Profile } from './types';

export function defaultRule(s: SoundClass): AlertRule {
  return { soundId: s.id, enabled: true, ...s.defaults };
}

export function customRule(c: CustomSound): AlertRule {
  return {
    soundId: c.id,
    enabled: true,
    priority: 'normal',
    threshold: 0.2,
    durationS: 15,
    cooldownS: 8,
    colour: '#4338ca',
  };
}

/** Starting profiles for the three personas: Frank (home), Priya (workplace), Jordan (sports). */
export function defaultProfiles(): Profile[] {
  const all = BUILT_IN_SOUNDS.map(defaultRule);
  const only = (ids: string[]) => all.map((r) => ({ ...r, enabled: ids.includes(r.soundId) }));
  return [
    {
      id: crypto.randomUUID(),
      name: 'Home',
      isActive: true,
      quietStart: null,
      quietEnd: null,
      rules: only(['smoke_alarm', 'doorbell', 'knock', 'phone', 'timer', 'baby', 'dog']),
    },
    {
      id: crypto.randomUUID(),
      name: 'Workplace',
      isActive: false,
      quietStart: null,
      quietEnd: null,
      rules: only(['smoke_alarm', 'phone', 'knock', 'timer']),
    },
    {
      id: crypto.randomUUID(),
      name: 'Sports',
      isActive: false,
      quietStart: null,
      quietEnd: null,
      rules: only(['whistle', 'smoke_alarm']).map((r) =>
        r.soundId === 'whistle' ? { ...r, threshold: 0.2, cooldownS: 2, durationS: 4 } : r,
      ),
    },
  ];
}

export function customAsSoundClass(c: CustomSound): SoundClass {
  const r = customRule(c);
  return {
    id: c.id,
    name: c.name,
    icon: c.icon,
    yamnetLabels: [],
    custom: true,
    defaults: {
      priority: r.priority,
      threshold: r.threshold,
      durationS: r.durationS,
      cooldownS: r.cooldownS,
      colour: r.colour,
    },
  };
}
