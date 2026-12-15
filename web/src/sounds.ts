// Built-in sound classes. Each one is a group of YAMNet (AudioSet) labels.
// The score of a sound is the highest score among its labels in one window.

export type Priority = 'low' | 'normal' | 'critical';

export interface SoundClass {
  id: string;
  name: string;
  icon: string; // decorative; the text label always carries the meaning
  yamnetLabels: string[];
  defaults: {
    priority: Priority;
    threshold: number; // 0..1 confidence needed in a window
    durationS: number; // how long a non-critical alert stays on screen
    cooldownS: number; // minimum gap between two alerts of this sound
    colour: string;
  };
  custom?: boolean;
}

export const BUILT_IN_SOUNDS: SoundClass[] = [
  {
    id: 'smoke_alarm',
    name: 'Smoke or fire alarm',
    icon: '🔥',
    yamnetLabels: ['Smoke detector, smoke alarm', 'Fire alarm', 'Alarm', 'Buzzer', 'Siren', 'Civil defense siren'],
    // All sounds default to 80% sensitivity (threshold 0.2): catch more, accept more false alarms.
    defaults: { priority: 'critical', threshold: 0.2, durationS: 0, cooldownS: 10, colour: '#b3261e' },
  },
  {
    id: 'doorbell',
    name: 'Doorbell',
    icon: '🔔',
    yamnetLabels: ['Doorbell', 'Ding-dong', 'Chime', 'Ding', 'Bell'],
    defaults: { priority: 'normal', threshold: 0.2, durationS: 15, cooldownS: 8, colour: '#1d4ed8' },
  },
  {
    id: 'knock',
    name: 'Knock on the door',
    icon: '✊',
    yamnetLabels: ['Knock', 'Door', 'Tap'],
    defaults: { priority: 'normal', threshold: 0.2, durationS: 15, cooldownS: 8, colour: '#7c3aed' },
  },
  {
    id: 'phone',
    name: 'Phone ringing',
    icon: '📞',
    yamnetLabels: ['Telephone bell ringing', 'Ringtone', 'Telephone'],
    defaults: { priority: 'normal', threshold: 0.2, durationS: 20, cooldownS: 10, colour: '#047857' },
  },
  {
    id: 'whistle',
    name: 'Whistle',
    icon: '📣',
    yamnetLabels: ['Whistle', 'Whistling', 'Air horn, truck horn'],
    defaults: { priority: 'normal', threshold: 0.2, durationS: 6, cooldownS: 3, colour: '#c2410c' },
  },
  {
    id: 'timer',
    name: 'Timer or appliance beep',
    icon: '⏲️',
    yamnetLabels: ['Beep, bleep', 'Alarm clock', 'Microwave oven'],
    defaults: { priority: 'low', threshold: 0.2, durationS: 10, cooldownS: 20, colour: '#0f766e' },
  },
  {
    id: 'baby',
    name: 'Baby crying',
    icon: '👶',
    yamnetLabels: ['Baby cry, infant cry', 'Crying, sobbing'],
    defaults: { priority: 'normal', threshold: 0.2, durationS: 20, cooldownS: 15, colour: '#be185d' },
  },
  {
    id: 'dog',
    name: 'Dog barking',
    icon: '🐕',
    yamnetLabels: ['Bark', 'Dog', 'Bow-wow', 'Yip', 'Howl'],
    defaults: { priority: 'low', threshold: 0.2, durationS: 8, cooldownS: 20, colour: '#92400e' },
  },
];

/** Turns YAMNet label scores into one score per sound class. */
export function scoreSounds(labelScores: Map<string, number>, sounds: SoundClass[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sounds) {
    let best = 0;
    for (const label of s.yamnetLabels) best = Math.max(best, labelScores.get(label) ?? 0);
    out[s.id] = best;
  }
  return out;
}
