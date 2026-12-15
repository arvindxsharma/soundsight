import { useEffect, useState } from 'react';
import type { AppContext } from '../App';
import type { SoundEvent } from '../data/types';

export function HistoryPage({ ctx }: { ctx: AppContext }) {
  const { store, sounds } = ctx;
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
        <p>Nothing here yet.</p>
      ) : (
        <table className="table">
          <caption className="visually-hidden">Sound history, newest first</caption>
          <thead>
            <tr>
              <th scope="col">Time</th>
              <th scope="col">Sound</th>
              <th scope="col">Sure</th>
              <th scope="col">Seen?</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((e) => {
              const s = sounds.find((x) => x.id === e.soundId);
              return (
                <tr key={e.id}>
                  <td>{new Date(e.detectedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>
                    <span aria-hidden="true">{s?.icon ?? '🔊'}</span> {e.soundName}
                    {e.markedFalseAlarm && <span className="chip-tag">false alarm</span>}
                  </td>
                  <td>{Math.round(e.confidence * 100)}%</td>
                  <td>{e.acknowledgedAt ? 'Yes' : 'No'}</td>
                  <td className="row-actions">
                    {!e.markedFalseAlarm && (
                      <button
                        className="btn btn-small btn-secondary"
                        onClick={() => void act(() => store.updateEvent(e.id, { markedFalseAlarm: true }))}
                      >
                        Mark false alarm
                      </button>
                    )}
                    <button
                      className="btn btn-small btn-secondary"
                      aria-label={`Delete ${e.soundName} at ${new Date(e.detectedAt).toLocaleTimeString()}`}
                      onClick={() => void act(() => store.deleteEvent(e.id))}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
