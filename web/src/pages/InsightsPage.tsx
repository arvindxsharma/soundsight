import { useEffect, useState } from 'react';
import type { AppContext } from '../App';
import type { Insights } from '../data/types';

export function InsightsPage({ ctx }: { ctx: AppContext }) {
  const { store, sounds } = ctx;
  const [days, setDays] = useState(7);
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string>();

  useEffect(() => {
    store
      .insights(days)
      .then((d) => {
        setData(d);
        setError(undefined);
      })
      .catch((e: Error) => setError(e.message));
  }, [store, days]);

  const name = (id: string) => sounds.find((s) => s.id === id)?.name ?? id;
  const maxHour = Math.max(1, ...(data?.busiestHours.map((h) => h.count) ?? [1]));
  const totals = new Map<string, number>();
  data?.perDay.forEach((d) => totals.set(d.day, (totals.get(d.day) ?? 0) + d.count));
  const maxDay = Math.max(1, ...totals.values());

  return (
    <section aria-labelledby="insights-title">
      <h1 id="insights-title">Insights</h1>
      <p className="lead">
        For caregivers and job coaches: how often each sound happens, and how often it was a false alarm. Use this to
        tune the settings.
        {store.kind === 'api' && ' (Calculated by SQL views on the server.)'}
      </p>
      <label className="field inline">
        <span>Period</span>
        <select value={days} onChange={(e) => setDays(+e.target.value)}>
          <option value={1}>Last day</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </label>

      {error && <p role="alert">Could not load insights: {error}</p>}
      {data && (
        <>
          <div className="card">
            <h2>Per sound</h2>
            {data.perSound.length === 0 ? (
              <p>No alerts in this period.</p>
            ) : (
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Sound</th>
                    <th scope="col">Alerts</th>
                    <th scope="col">False alarms</th>
                    <th scope="col">False-alarm rate</th>
                    <th scope="col">Median time to alert</th>
                  </tr>
                </thead>
                <tbody>
                  {[...data.perSound]
                    .sort((a, b) => b.total - a.total)
                    .map((s) => (
                      <tr key={s.soundId}>
                        <td>{name(s.soundId)}</td>
                        <td>{s.total}</td>
                        <td>{s.falseAlarms}</td>
                        <td>{Math.round(s.falseAlarmRate * 100)}%</td>
                        <td>{(s.medianLatencyMs / 1000).toFixed(1)} s</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <h2>Alerts per day</h2>
            {totals.size === 0 ? (
              <p>No alerts in this period.</p>
            ) : (
              <ul className="bars">
                {[...totals]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([day, count]) => (
                    <li key={day}>
                      <span className="bar-label">{day}</span>
                      <span className="bar" style={{ width: `${(count / maxDay) * 100}%` }} aria-hidden="true" />
                      <span className="bar-value">{count}</span>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h2>Busiest hours</h2>
            <ul className="bars">
              {data.busiestHours
                .filter((h) => h.count > 0)
                .map((h) => (
                  <li key={h.hour}>
                    <span className="bar-label">{String(h.hour).padStart(2, '0')}:00</span>
                    <span className="bar" style={{ width: `${(h.count / maxHour) * 100}%` }} aria-hidden="true" />
                    <span className="bar-value">{h.count}</span>
                  </li>
                ))}
            </ul>
            {data.busiestHours.every((h) => h.count === 0) && <p>No alerts in this period.</p>}
          </div>
        </>
      )}
    </section>
  );
}
