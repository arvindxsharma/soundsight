import { useState } from 'react';
import type { AppContext } from '../App';
import { auth, deleteAccount, login, register } from '../data/api';

export function AccountPage({ ctx, onShowSafety }: { ctx: AppContext; onShowSafety: () => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'signin' | 'register'>('signin');
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    try {
      if (mode === 'register') await register(email, password);
      await login(email, password);
      ctx.onSignedIn();
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account-title">
      <h1 id="account-title">Account and privacy</h1>

      {ctx.signedIn ? (
        <div className="card">
          <h2>Signed in</h2>
          <p>
            You are signed in as <strong>{auth.email}</strong>. Your settings and history are saved to your account, so
            they work on every device.
          </p>
          <div className="row-wrap">
            <button className="btn btn-secondary" onClick={ctx.onSignedOut}>
              Sign out
            </button>
            <button
              className="btn btn-danger"
              onClick={async () => {
                if (!confirm('Delete your account, settings and history? This cannot be undone.')) return;
                try {
                  await deleteAccount();
                  ctx.onSignedOut();
                } catch (e) {
                  setMessage((e as Error).message);
                }
              }}
            >
              Delete my account
            </button>
          </div>
          {message && <p role="alert">{message}</p>}
        </div>
      ) : (
        <div className="card">
          <h2>{mode === 'signin' ? 'Sign in' : 'Create an account'}</h2>
          <p>
            You can use SoundSight without an account; everything is then saved on this device only. Sign in to keep
            history across devices and to link a caregiver.
          </p>
          <form onSubmit={submit} className="stack">
            <label className="field">
              <span>Email</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                minLength={8}
                required
                aria-describedby="pw-hint"
              />
              <small id="pw-hint">At least 8 characters, with a number, a capital letter and a symbol.</small>
            </label>
            <div className="row-wrap">
              <button className="btn" disabled={busy}>
                {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
              </button>
              <button
                type="button"
                className="btn btn-link"
                onClick={() => setMode(mode === 'signin' ? 'register' : 'signin')}
              >
                {mode === 'signin' ? 'I need an account' : 'I already have an account'}
              </button>
            </div>
            {message && <p role="alert">{message}</p>}
          </form>
        </div>
      )}

      <div className="card">
        <h2>Your privacy</h2>
        <ul>
          <li>Sound is checked by a small model inside your browser. Your microphone audio is never sent or saved.</li>
          <li>When you sign in, the server keeps only what you see in History: the sound name, the time and how sure it was.</li>
          <li>You can delete one alert, all your history, or your whole account at any time.</li>
          <li>A caregiver can see your alerts only after you give them a code, and you can remove them at any time.</li>
        </ul>
      </div>

      <div className="card">
        <h2>Safety</h2>
        <p>
          SoundSight is a prototype. It can miss sounds. It does not replace a certified smoke alarm or a visual smoke
          alarm.
        </p>
        <button className="btn btn-secondary" onClick={onShowSafety}>
          Show the safety notice again
        </button>
      </div>
    </section>
  );
}
