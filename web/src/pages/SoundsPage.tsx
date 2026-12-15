import { useRef, useState } from 'react';
import type { AppContext } from '../App';
import type { AlertRule } from '../engine/alertEngine';
import type { Priority } from '../sounds';
import type { Profile } from '../data/types';
import { customRule } from '../data/defaults';

export function SoundsPage({ ctx }: { ctx: AppContext }) {
  const { profiles, activeProfile, sounds, rules, store, setProfiles, fireTestAlert, customSounds } = ctx;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const timer = useRef<number | null>(null);

  if (!activeProfile) return <p>Loading…</p>;

  // Update the screen at once; save after the user stops changing things (sliders fire many events).
  function save(next: Profile) {
    setProfiles(profiles.map((p) => (p.id === next.id ? next : p)));
    setSaving(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      try {
        await store.saveProfile(next);
        setError(undefined);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setSaving(false);
      }
    }, 400);
  }

  function updateRule(soundId: string, patch: Partial<AlertRule>) {
    const existing = activeProfile!.rules.find((r) => r.soundId === soundId);
    const base = existing ?? rules[soundId] ?? customRule(customSounds.find((c) => c.id === soundId)!);
    const updated = { ...base, ...patch };
    const nextRules = existing
      ? activeProfile!.rules.map((r) => (r.soundId === soundId ? updated : r))
      : [...activeProfile!.rules, updated];
    save({ ...activeProfile!, rules: nextRules });
  }

  async function switchProfile(id: string) {
    setProfiles(profiles.map((p) => ({ ...p, isActive: p.id === id })));
    await store.activateProfile(id);
  }

  return (
    <section aria-labelledby="sounds-title">
      <h1 id="sounds-title">Sounds</h1>
      <p className="lead">Choose which sounds give an alert, and how strong each alert is.</p>

      <div className="card profile-bar">
        <label className="field">
          <span>Profile</span>
          <select value={activeProfile.id} onChange={(e) => void switchProfile(e.target.value)}>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="field quiet">
          <legend>Quiet hours: low-priority sounds are muted</legend>
          <label>
            From{' '}
            <input
              type="time"
              value={activeProfile.quietStart ?? ''}
              onChange={(e) => save({ ...activeProfile, quietStart: e.target.value || null })}
            />
          </label>
          <label>
            to{' '}
            <input
              type="time"
              value={activeProfile.quietEnd ?? ''}
              onChange={(e) => save({ ...activeProfile, quietEnd: e.target.value || null })}
            />
          </label>
        </fieldset>
        <span className="save-state" role="status">
          {saving ? 'Saving…' : error ? `Not saved: ${error}` : 'All changes saved'}
        </span>
      </div>

      <ul className="sound-list">
        {sounds.map((s) => {
          const r = rules[s.id];
          if (!r) return null;
          const id = `s-${s.id}`;
          const sensitivity = Math.round((1 - r.threshold) * 100);
          return (
            <li
              key={s.id}
              className={r.enabled ? 'strip' : 'strip off'}
              style={{ ['--sound' as string]: r.colour }}
            >
              <div className="strip-head">
                <span className="sound-icon" aria-hidden="true">
                  {s.icon}
                </span>
                <h2 id={`${id}-name`} className="strip-name">
                  {s.name}
                  {s.custom && <span className="chip-tag">Your sound</span>}
                </h2>
                <label className="switch">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={r.enabled}
                    onChange={(e) => updateRule(s.id, { enabled: e.target.checked })}
                    aria-labelledby={`${id}-name`}
                  />
                  <span className="switch-text">{r.enabled ? 'On' : 'Off'}</span>
                </label>
              </div>

              {r.enabled && (
                <>
                  <div className="sound-controls">
                    <label className="field">
                      <span>Priority</span>
                      <select
                        value={r.priority}
                        onChange={(e) => updateRule(s.id, { priority: e.target.value as Priority })}
                      >
                        <option value="low">Low: muted in quiet hours</option>
                        <option value="normal">Normal</option>
                        <option value="critical">Urgent: stays until tapped</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Sensitivity {sensitivity}%</span>
                      <input
                        type="range"
                        min={0.05}
                        max={0.95}
                        step={0.05}
                        // Higher sensitivity = lower confidence threshold.
                        value={1 - r.threshold}
                        onChange={(e) => updateRule(s.id, { threshold: +(1 - +e.target.value).toFixed(2) })}
                        aria-valuetext={`${sensitivity} percent. Higher catches more but gives more false alarms.`}
                      />
                    </label>
                    <button
                      className="btn btn-secondary"
                      onClick={() => fireTestAlert(s.id)}
                      aria-label={`Show test alert for ${s.name}`}
                    >
                      Show test alert
                    </button>
                  </div>

                  <details className="more">
                    <summary>More settings</summary>
                    <div className="sound-controls">
                      <label className="field">
                        <span>Show for (seconds)</span>
                        <input
                          type="number"
                          min={2}
                          max={120}
                          value={r.durationS || 15}
                          disabled={r.priority === 'critical'}
                          onChange={(e) => updateRule(s.id, { durationS: +e.target.value })}
                        />
                      </label>
                      <label className="field">
                        <span>Wait before repeating (seconds)</span>
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={r.cooldownS}
                          onChange={(e) => updateRule(s.id, { cooldownS: +e.target.value })}
                        />
                      </label>
                      <label className="field">
                        <span>Alert colour</span>
                        <input
                          type="color"
                          value={r.colour}
                          onChange={(e) => updateRule(s.id, { colour: e.target.value })}
                        />
                      </label>
                    </div>
                  </details>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
