// Real-time alerts for linked caregivers (SignalR). Only alert metadata is sent: never audio.
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import type { Priority } from '../sounds';
import { auth } from './api';
import { API_BASE, wakeServer } from './server';

export interface RemoteAlert {
  ownerEmail: string;
  soundId: string;
  soundName: string;
  priority: Priority;
  colour: string;
  confidence: number;
  detectedAt: string;
}

/** Connects and returns a function that disconnects. */
export function connectAlertsHub(onAlert: (a: RemoteAlert) => void): () => void {
  const connection = new HubConnectionBuilder()
    .withUrl(`${API_BASE}/hubs/alerts`, {
      accessTokenFactory: () => auth.token ?? '',
      withCredentials: false, // bearer token only, no cookies: works across origins
    })
    // Keep trying forever: the free server sleeps and can take a minute to come back.
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => Math.min(30_000, 2_000 * 2 ** ctx.previousRetryCount) })
    .configureLogging(LogLevel.Warning)
    .build();
  connection.on('alert', onAlert);
  let stopped = false;
  // Automatic reconnect only covers drops after a successful start, so retry the first start too.
  const start = async (): Promise<void> => {
    if (stopped) return;
    try {
      await wakeServer();
      if (!stopped) await connection.start();
    } catch (e) {
      if (stopped) return;
      console.warn('Caregiver alerts unavailable, retrying:', e);
      setTimeout(() => void start(), 15_000);
    }
  };
  connection.onclose(() => {
    if (!stopped) setTimeout(() => void start(), 5_000);
  });
  void start();
  return () => {
    stopped = true;
    void connection.stop();
  };
}
