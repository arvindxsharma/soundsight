import type { AlertRule } from '../engine/alertEngine';

export interface Profile {
  id: string;
  name: string;
  isActive: boolean;
  quietStart: string | null;
  quietEnd: string | null;
  rules: AlertRule[];
}

export interface CustomSound {
  id: string; // "custom_<guid>"
  name: string;
  icon: string;
  prototype: number[]; // average YAMNet fingerprint; never audio
  sampleCount: number;
}

export interface SoundEvent {
  id: string;
  soundId: string;
  soundName: string;
  profileId: string;
  confidence: number;
  detectedAt: string; // ISO time
  acknowledgedAt: string | null;
  latencyMs: number;
  markedFalseAlarm: boolean;
}

export interface Insights {
  perDay: { day: string; soundId: string; count: number }[];
  perSound: { soundId: string; total: number; falseAlarms: number; falseAlarmRate: number; medianLatencyMs: number }[];
  busiestHours: { hour: number; count: number }[];
}

export interface ViewerLink {
  id: string;
  ownerEmail: string;
  viewerEmail: string | null;
  inviteCode: string | null;
  status: 'pending' | 'active' | 'revoked';
  createdAt: string;
}

/** Everything the UI needs from storage. LocalStore works with no account; ApiStore syncs to the server. */
export interface Store {
  readonly kind: 'local' | 'api';
  listProfiles(): Promise<Profile[]>;
  saveProfile(p: Profile): Promise<Profile>;
  activateProfile(id: string): Promise<void>;
  listCustomSounds(): Promise<CustomSound[]>;
  addCustomSound(s: Omit<CustomSound, 'id'>): Promise<CustomSound>;
  deleteCustomSound(id: string): Promise<void>;
  addEvent(e: Omit<SoundEvent, 'id'>): Promise<SoundEvent>;
  updateEvent(id: string, patch: { acknowledged?: boolean; markedFalseAlarm?: boolean }): Promise<void>;
  listEvents(): Promise<SoundEvent[]>;
  deleteEvent(id: string): Promise<void>;
  deleteAllEvents(): Promise<void>;
  insights(days: number): Promise<Insights>;
}
