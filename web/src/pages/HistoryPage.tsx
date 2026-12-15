import { useEffect, useState } from 'react';
import type { AppContext } from '../App';
import type { SoundEvent } from '../data/types';

/** Newest-first events grouped under "Today", "Yesterday" or a date. */
function groupByDay(events: SoundEvent[]): [string, SoundEvent[]][] {
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();
  const groups = new Map<string, SoundEvent[]>();
  for (const e of events) {
    const d = new Date(e.detectedAt);
    const key =
      d.toDateString() === today
        ? 'Today'
        : d.toDateString() === yesterday
          ? 'Yesterday'
          : d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups];
}

export function HistoryPage({ ctx }: { ctx: AppContext }) {
  const { store, sounds, rules } = ctx;
  const [events, setEvents] = useState<SoundEvent[] | null>(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState<string>();

  async function load() {
    try {
      setEvents(await store.listEvents());
      setError(undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    void load();
  }, [store]); // eslint-disable-line react-hooks/exhaustive-deps

  async function act(fn: () => Promise<void>) {
    await fn();
    await load();
  }

  const shown = (events ?? []).filter((e) => filter === 'all' || e.soundId === filter);

  return (
    <section aria-labelledby="history-title">
      <h1 id="history-title">History</h1>
      <p className="lead">What SoundSight heard while you were away. Only the sound name, time and confidence are saved.</p>

      <div className="card row-wrap">
        <label className="field">
          <span>Show</span>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All sounds</option>
            {sounds.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-secondary" onClick={() => void load()}>
          Refresh
        </button>
        <button
          className="btn btn-danger"
          disabled={!events?.length}
          onClick={() => {
            if (confirm('Delete all history? This cannot be undone.')) void act(() => store.deleteAllEvents());
          }}
        >
          Delete all history
        </button>
      </div>

      {error && <p role="alert">Could not load history: {error}</p>}
      {events === null ? (
        <p>Loading…</p>
      ) : shown.length === 0 ? (
        <p className="empty">No sounds yet. Alerts appear here after SoundSight hears something, or after you show a test alert on the Sounds page.</p>
      ) : (
        groupByDay(shown).map(([day, items]) => (
          <div key={day}>
            <h2 className="log-day">{day}</h2>
            <ul className="log">
              {items.map((e) => {
                const s = sounds.find((x) => x.id === e.soundId);
                const time = new Date(e.detectedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
                const colour = rules[e.soundId]?.colour;
                return (
                  <li
                    key={e.id}
                    className={e.markedFalseAlarm ? 'log-row false-alarm' : 'log-row'}
                    style={colour ? { ['--sound' as string]: colour } : undefined}
                  >
                    <span className="log-time">{time}</span>
                    <span className="log-swatch" aria-hidden="true" />
                    <span className="log-what">
                      <span aria-hidden="true">{s?.icon ?? '🔊'}</span> <span className="log-name">{e.soundName}</span>
                      {e.markedFalseAlarm && <span className="chip-tag">False alarm</span>}
                      <span className="log-detail">
                        {Math.round(e.confidence * 100)}% sure, {e.acknowledgedAt ? 'seen' : 'not seen yet'}
                      </span>
                    </span>
                    <span className="row-actions">
                      {!e.markedFalseAlarm && (
                        <button
                          className="btn btn-small btn-quiet"
                          aria-label={`Mark ${e.soundName} at ${time} as a false alarm`}
                          onClick={() => void act(() => store.updateEvent(e.id, { markedFalseAlarm: true }))}
                        >
                          False alarm
                        </button>
                      )}
                      <button
                        className="btn btn-small btn-quiet"
                        aria-label={`Delete ${e.soundName} at ${time}`}
                        onClick={() => void act(() => store.deleteEvent(e.id))}
                      >
                        Delete
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
