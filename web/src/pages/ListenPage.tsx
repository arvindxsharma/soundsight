import type { AppContext } from '../App';

const STATUS_TEXT = {
  idle: 'Not listening',
  starting: 'Starting…',
  listening: 'Listening',
  stalled: 'Not listening (stopped)',
  error: 'Not listening (error)',
} as const;

interface Props {
  ctx: AppContext;
  kiosk: boolean;
  onKiosk: (on: boolean) => void;
}

export function ListenPage({ ctx, kiosk, onKiosk }: Props) {
  const { listener, status, lastFrame, activeProfile, sounds, rules } = ctx;
  const running = status === 'listening' || status === 'starting' || status === 'stalled';
  const enabled = sounds.filter((s) => rules[s.id]?.enabled);

  async function toggle() {
    if (running) {
      await listener.stop();
      return;
    }
    if ('Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
    await listener.start();
  }

  async function toggleKiosk() {
    const next = !kiosk;
    onKiosk(next);
    try {
      if (next) {
        await document.documentElement.requestFullscreen?.();
        // Keep the tablet screen on so the microphone keeps working.
        await (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<unknown> } }).wakeLock?.request(
          'screen',
        );
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      /* fullscreen or wake lock not allowed: kiosk layout still works */
    }
  }

  return (
    <section aria-labelledby="listen-title" className={kiosk ? 'listen listen-kiosk' : 'listen'}>
      <h1 id="listen-title" className={kiosk ? 'visually-hidden' : undefined}>
        Listen
      </h1>

      <div className={`status-pill status-${status}`} role="status">
        <span className="dot" aria-hidden="true" />
        {STATUS_TEXT[status]}
        {activeProfile && <> · {activeProfile.name} profile</>}
      </div>

      <button className={`btn btn-huge ${running ? 'btn-stop' : ''}`} onClick={toggle} aria-pressed={running}>
        {running ? 'Stop listening' : 'Start listening'}
      </button>

      <div className="meter" aria-hidden="true">
        <div className="meter-fill" style={{ width: `${Math.round((running ? (lastFrame?.level ?? 0) : 0) * 100)}%` }} />
      </div>
      <p className="hint">{running ? 'The bar moves when the microphone hears sound.' : 'Press start and allow the microphone.'}</p>

      <div className="card">
        <h2>Watching for</h2>
        {enabled.length === 0 ? (
          <p>No sounds are switched on in this profile. Go to Sounds to turn some on.</p>
        ) : (
          <ul className="chips">
            {enabled.map((s) => (
              <li key={s.id} className={`chip chip-${rules[s.id].priority}`}>
                <span aria-hidden="true">{s.icon}</span> {s.name}
                {rules[s.id].priority === 'critical' && <span className="chip-tag">urgent</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!kiosk && running && lastFrame && (
        <details className="card">
          <summary>What the model hears right now (for testing)</summary>
          <ol className="top-labels">
            {lastFrame.top.map((t) => (
              <li key={t.label}>
                {t.label}: {(t.score * 100).toFixed(0)}%
              </li>
            ))}
          </ol>
        </details>
      )}

      <button className="btn btn-secondary" onClick={toggleKiosk}>
        {kiosk ? 'Leave kiosk mode' : 'Kiosk mode (wall tablet)'}
      </button>
    </section>
  );
}
