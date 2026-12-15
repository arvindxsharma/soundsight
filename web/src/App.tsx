import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertOverlay, type ActiveAlert } from './components/AlertOverlay';
import { Listener, type ListenerStatus } from './audio/listener';
import type { Frame } from './audio/classifier';
import { AlertEngine, VIBRATION, type AlertRule, type Detection } from './engine/alertEngine';
import { cosineSimilarity, similarityToScore } from './engine/prototypes';
import { BUILT_IN_SOUNDS, scoreSounds, type SoundClass } from './sounds';
import { customAsSoundClass, customRule } from './data/defaults';
import { LocalStore } from './data/localStore';
import { ApiStore, auth } from './data/api';
import type { CustomSound, Profile, Store } from './data/types';
import { connectAlertsHub, type RemoteAlert } from './data/hub';
import { ListenPage } from './pages/ListenPage';
import { SoundsPage } from './pages/SoundsPage';
import { HistoryPage } from './pages/HistoryPage';
import { InsightsPage } from './pages/InsightsPage';
import { TeachPage } from './pages/TeachPage';
import { CaregiverPage } from './pages/CaregiverPage';
import { AccountPage } from './pages/AccountPage';
import { SafetyNotice } from './components/SafetyNotice';
import { onServerState, serverState, wakeServer, type ServerState } from './data/server';

type Page = 'listen' | 'sounds' | 'teach' | 'history' | 'insights' | 'caregiver' | 'account';

const PAGES: { id: Page; label: string }[] = [
  { id: 'listen', label: 'Listen' },
  { id: 'sounds', label: 'Sounds' },
  { id: 'teach', label: 'Teach a sound' },
  { id: 'history', label: 'History' },
  { id: 'insights', label: 'Insights' },
  { id: 'caregiver', label: 'Caregiver' },
  { id: 'account', label: 'Account & privacy' },
];

const WINDOW_MS = 975; // YAMNet window length; used for the latency estimate

export interface AppContext {
  store: Store;
  signedIn: boolean;
  profiles: Profile[];
  activeProfile: Profile | null;
  sounds: SoundClass[];
  customSounds: CustomSound[];
  rules: Record<string, AlertRule>;
  listener: Listener;
  status: ListenerStatus;
  statusDetail: string | undefined;
  lastFrame: Frame | null;
  /** Latest 0..1 score per sound id, for the live signal board. */
  liveScores: Record<string, number>;
  /** When each sound last raised an alert (ms since epoch). */
  lastFired: Record<string, number>;
  reload: () => Promise<void>;
  setProfiles: (p: Profile[]) => void;
  fireTestAlert: (soundId: string) => void;
  onSignedIn: () => void;
  onSignedOut: () => void;
}

export default function App() {
  const [signedIn, setSignedIn] = useState(() => !!auth.token);
  const store = useMemo<Store>(() => (signedIn ? new ApiStore() : new LocalStore()), [signedIn]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [customSounds, setCustomSounds] = useState<CustomSound[]>([]);
  const [page, setPage] = useState<Page>('listen');
  const [kiosk, setKiosk] = useState(false);
  const [status, setStatus] = useState<ListenerStatus>('idle');
  const [statusDetail, setStatusDetail] = useState<string>();
  const [lastFrame, setLastFrame] = useState<Frame | null>(null);
  const [liveScores, setLiveScores] = useState<Record<string, number>>({});
  const [lastFired, setLastFired] = useState<Record<string, number>>({});
  const [alerts, setAlerts] = useState<ActiveAlert[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [loadError, setLoadError] = useState<string>();
  const [showSafety, setShowSafety] = useState(() => !localStorage.getItem('ss.safetySeen'));
  const [server, setServer] = useState<ServerState>(serverState);

  // Wake the (free, sleeping) API server as soon as the page opens. Listening never waits for it.
  useEffect(() => {
    const off = onServerState(setServer);
    void wakeServer();
    return off;
  }, []);

  const activeProfile = profiles.find((p) => p.isActive) ?? profiles[0] ?? null;
  const sounds = useMemo(() => [...BUILT_IN_SOUNDS, ...customSounds.map(customAsSoundClass)], [customSounds]);
  const rules = useMemo(() => {
    const map: Record<string, AlertRule> = {};
    for (const c of customSounds) map[c.id] = customRule(c);
    for (const r of activeProfile?.rules ?? []) map[r.soundId] = r;
    return map;
  }, [activeProfile, customSounds]);

  // The listener calls back many times a second; refs give it the latest settings without restarting.
  const live = useRef({ rules, sounds, customSounds, activeProfile, store });
  live.current = { rules, sounds, customSounds, activeProfile, store };
  const engine = useRef(new AlertEngine());

  const reload = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([store.listProfiles(), store.listCustomSounds()]);
      setProfiles(p);
      setCustomSounds(c);
      setLoadError(undefined);
    } catch (e) {
      setLoadError((e as Error).message);
      if (!auth.token) setSignedIn(false);
    }
  }, [store]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const showAlert = useCallback((a: ActiveAlert) => {
    setAlerts((prev) =>
      [...prev, a].sort((x, y) => (x.priority === 'critical' ? -1 : 0) - (y.priority === 'critical' ? -1 : 0)),
    );
    setAnnouncement(`${a.priority === 'critical' ? 'Urgent: ' : ''}${a.soundName}${a.from ? ` at ${a.from}` : ''}`);
    navigator.vibrate?.(VIBRATION[a.priority]);
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(`${a.icon} ${a.soundName}`, {
        body: a.from ? `Heard on ${a.from}'s device` : 'SoundSight heard this just now',
        tag: a.key,
        requireInteraction: a.priority === 'critical',
      });
    }
  }, []);

  const handleDetection = useCallback(
    async (d: Detection) => {
      const { sounds, rules, activeProfile, store } = live.current;
      const sound = sounds.find((s) => s.id === d.soundId);
      const rule = rules[d.soundId];
      if (!sound || !rule) return;
      const key = crypto.randomUUID();
      const latencyMs = Math.max(0, Date.now() - d.firstHeardAt + WINDOW_MS);
      setLastFired((prev) => ({ ...prev, [sound.id]: d.at }));
      showAlert({
        key,
        eventId: null,
        soundName: sound.name,
        icon: sound.icon,
        colour: rule.colour,
        priority: rule.priority,
        confidence: d.confidence,
        at: d.at,
        durationS: rule.durationS,
      });
      try {
        const ev = await store.addEvent({
          soundId: sound.id,
          soundName: sound.name,
          profileId: activeProfile?.id ?? '',
          confidence: d.confidence,
          detectedAt: new Date(d.at).toISOString(),
          acknowledgedAt: null,
          latencyMs,
          markedFalseAlarm: false,
        });
        setAlerts((prev) => prev.map((a) => (a.key === key ? { ...a, eventId: ev.id } : a)));
      } catch {
        // History sync failed (offline). The alert itself already showed, which is what matters.
      }
    },
    [showAlert],
  );

  const onFrame = useCallback(
    (frame: Frame) => {
      setLastFrame(frame);
      const { rules, customSounds, activeProfile } = live.current;
      const scores = scoreSounds(frame.labelScores, BUILT_IN_SOUNDS);
      for (const c of customSounds) {
        scores[c.id] = similarityToScore(cosineSimilarity(frame.vector, c.prototype));
      }
      setLiveScores(scores);
      const quiet =
        activeProfile?.quietStart && activeProfile.quietEnd
          ? { start: activeProfile.quietStart, end: activeProfile.quietEnd }
          : null;
      for (const d of engine.current.process(scores, rules, frame.at, quiet)) void handleDetection(d);
    },
    [handleDetection],
  );

  const listener = useMemo(
    () =>
      new Listener({
        onFrame: (f) => onFrameRef.current(f),
        onStatus: (s, detail) => {
          setStatus(s);
          setStatusDetail(detail);
          if (s === 'stalled' || s === 'error') setAnnouncement(`Warning: not listening. ${detail ?? ''}`);
        },
      }),
    [],
  );
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  useEffect(() => () => void listener.stop(), [listener]);

  const fireTestAlert = useCallback(
    (soundId: string) => {
      const now = Date.now();
      void handleDetection({ soundId, confidence: 1, priority: 'normal', at: now, firstHeardAt: now - WINDOW_MS });
    },
    [handleDetection],
  );

  const dismiss = useCallback(
    (a: ActiveAlert, falseAlarm: boolean) => {
      setAlerts((prev) => prev.filter((x) => x.key !== a.key));
      if (a.eventId) {
        void live.current.store
          .updateEvent(a.eventId, { acknowledged: true, markedFalseAlarm: falseAlarm || undefined })
          .catch(() => undefined);
      }
    },
    [],
  );

  // Caregiver mode: alerts from linked people arrive over SignalR.
  useEffect(() => {
    if (!signedIn) return;
    return connectAlertsHub((r: RemoteAlert) =>
      showAlert({
        key: crypto.randomUUID(),
        eventId: null,
        soundName: r.soundName,
        icon: sounds.find((s) => s.id === r.soundId)?.icon ?? '🔊',
        colour: r.colour,
        priority: r.priority,
        confidence: r.confidence,
        at: new Date(r.detectedAt).getTime(),
        durationS: 20,
        from: r.ownerEmail,
      }),
    );
  }, [signedIn, showAlert]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx: AppContext = {
    store,
    signedIn,
    profiles,
    activeProfile,
    sounds,
    customSounds,
    rules,
    listener,
    status,
    statusDetail,
    lastFrame,
    liveScores,
    lastFired,
    reload,
    setProfiles,
    fireTestAlert,
    onSignedIn: () => setSignedIn(true),
    onSignedOut: () => {
      auth.clear();
      setSignedIn(false);
    },
  };

  const notListening = status === 'stalled' || status === 'error';

  return (
    <div className={kiosk ? 'app kiosk' : 'app'}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      {/* Screen readers and braille displays get every alert and warning through this region. */}
      <div className="visually-hidden" role="status" aria-live="assertive" aria-atomic="true">
        {announcement}
      </div>

      {!kiosk && (
        <header className="topbar">
          <div className="brand">
            <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
              <rect x="2" y="2" width="28" height="28" rx="7" />
              <circle cx="16" cy="16" r="5" />
              <path d="M8.5 9.5a11 11 0 0 0 0 13M23.5 9.5a11 11 0 0 1 0 13" />
            </svg>
            SoundSight
          </div>
          <nav aria-label="Main">
            <ul className="tabs">
              {PAGES.map((p) => (
                <li key={p.id}>
                  <button
                    className="tab"
                    aria-current={page === p.id ? 'page' : undefined}
                    onClick={() => setPage(p.id)}
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div className="who">{signedIn ? auth.email : 'Guest (saved on this device)'}</div>
        </header>
      )}

      <div className="content">
      {notListening && (
        <div className="banner banner-danger" role="alert">
          <strong>Not listening.</strong> {statusDetail} You will not get alerts until this is fixed.
        </div>
      )}
      {server === 'waking' && (signedIn || page === 'account' || page === 'caregiver') && (
        <div className="banner banner-info" role="status">
          Connecting to the SoundSight server. The free server can take up to a minute to wake up. Listening and
          alerts already work on this device.
        </div>
      )}
      {server === 'offline' && (signedIn || page === 'account' || page === 'caregiver') && (
        <div className="banner banner-warn" role="status">
          The SoundSight server is not answering. Listening and alerts still work on this device; sign-in, history
          sync and caregiver alerts will come back when the server does.
        </div>
      )}
      {loadError && (
        <div className="banner banner-warn" role="alert">
          Could not load your settings: {loadError}
        </div>
      )}

      <main id="main" tabIndex={-1}>
        {page === 'listen' && <ListenPage ctx={ctx} kiosk={kiosk} onKiosk={setKiosk} />}
        {page === 'sounds' && <SoundsPage ctx={ctx} />}
        {page === 'teach' && <TeachPage ctx={ctx} />}
        {page === 'history' && <HistoryPage ctx={ctx} />}
        {page === 'insights' && <InsightsPage ctx={ctx} />}
        {page === 'caregiver' && <CaregiverPage ctx={ctx} />}
        {page === 'account' && <AccountPage ctx={ctx} onShowSafety={() => setShowSafety(true)} />}
      </main>
      </div>

      <AlertOverlay alerts={alerts} onDismiss={dismiss} />
      {showSafety && (
        <SafetyNotice
          onClose={() => {
            localStorage.setItem('ss.safetySeen', '1');
            setShowSafety(false);
          }}
        />
      )}
    </div>
  );
}
