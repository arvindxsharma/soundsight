import { useEffect, useState } from 'react';
import type { AppContext } from '../App';
import { links } from '../data/api';
import type { ViewerLink } from '../data/types';

export function CaregiverPage({ ctx }: { ctx: AppContext }) {
  const [data, setData] = useState<{ asOwner: ViewerLink[]; asViewer: ViewerLink[] } | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string>();

  async function load() {
    try {
      setData(await links.list());
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  useEffect(() => {
    if (ctx.signedIn) void load();
  }, [ctx.signedIn]);

  if (!ctx.signedIn) {
    return (
      <section aria-labelledby="cg-title">
        <h1 id="cg-title">Caregiver</h1>
        <p className="lead">
          Let a family member or job coach see your alerts on their own phone. You choose who, and you can stop it at any
          time. Sign in on the Account page to use this.
        </p>
      </section>
    );
  }

  async function run(fn: () => Promise<unknown>, ok: string) {
    try {
      await fn();
      setMessage(ok);
      await load();
    } catch (e) {
      setMessage((e as Error).message);
    }
  }

  const active = (l: ViewerLink) => l.status !== 'revoked';

  return (
    <section aria-labelledby="cg-title">
      <h1 id="cg-title">Caregiver</h1>
      <p className="lead">
        Linked people get your alerts in real time while they have SoundSight open. They see the sound name and time
        only.
      </p>
      <p role="status" className="hint">
        {message}
      </p>

      <div className="grid-2">
        <div className="card">
          <h2>People who can see my alerts</h2>
          <p>Make a one-time code and give it to the person you trust.</p>
          <button className="btn" onClick={() => void run(() => links.invite(), 'Code created.')}>
            Make an invite code
          </button>
          <ul className="plain-list">
            {data?.asOwner.filter(active).map((l) => (
              <li key={l.id} className="row-wrap link-row">
                {l.status === 'pending' ? (
                  <>
                    Code: <code className="code">{l.inviteCode}</code> (not used yet)
                  </>
                ) : (
                  <strong>{l.viewerEmail}</strong>
                )}
                <button
                  className="btn btn-small btn-danger"
                  onClick={() => void run(() => links.revoke(l.id), 'Access removed.')}
                >
                  {l.status === 'pending' ? 'Cancel code' : `Remove ${l.viewerEmail}`}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h2>People I look after</h2>
          <form
            className="row-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              void run(() => links.accept(code.trim()), 'Linked. Their alerts will show here.').then(() => setCode(''));
            }}
          >
            <label className="field">
              <span>Invite code</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" required />
            </label>
            <button className="btn">Link</button>
          </form>
          <ul className="plain-list">
            {data?.asViewer.filter(active).map((l) => (
              <li key={l.id} className="row-wrap link-row">
                <strong>{l.ownerEmail}</strong>
                <button
                  className="btn btn-small btn-secondary"
                  onClick={() => void run(() => links.revoke(l.id), 'Unlinked.')}
                >
                  Stop watching {l.ownerEmail}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
