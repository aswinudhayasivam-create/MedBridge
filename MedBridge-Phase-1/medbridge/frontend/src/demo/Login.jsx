import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Brand } from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { demoAccounts } from '../lib/demo-accounts';
import { PUBLIC_DEMO_ENABLED, publicDemoReadiness } from '../lib/public-demo-api.js';
import { REVIEW_ENABLED } from '../lib/review-api';
import { Badge, Field } from './Shared';
export default function Login() {
  const { login, logoutNotice } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(email, password);
      setPassword('');
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="demo-login">
      <aside>
        <Brand />
        <img src="/parcel.svg" alt="" />
        <h1>Sign in to MedBridge</h1>
        <p>Follow donations, requests and collections. Use fictional information only.</p>
      </aside>
      <section className="demo-login-content">
        <form onSubmit={submit} autoComplete="off" className="demo-card">
          <Badge>{REVIEW_ENABLED ? 'Private review' : PUBLIC_DEMO_ENABLED ? 'Public synthetic simulation' : 'Local simulation'}</Badge>
          <h2>Welcome back</h2>
          {!REVIEW_ENABLED && <p>Choose a fictional role or use your fictional test account.</p>}
          {PUBLIC_DEMO_ENABLED && <p>Public shared demo: everyone can use the same demo roles. Never enter real medicine, addresses, email or personal information. Use a password you do not use elsewhere. <button type="button" disabled={busy} onClick={async () => { setBusy(true); setError(''); try { await publicDemoReadiness(); setError('Demo server is ready.'); } catch (err) { setError(err.message); } finally { setBusy(false); } }}>Check / retry server readiness</button></p>}
          {!REVIEW_ENABLED && (
            <fieldset className="demo-account-picker">
              <legend>Choose a fictional demo account</legend>
              {demoAccounts.map((account) => (
                <button
                  type="button"
                  key={account.label}
                  onClick={() => {
                    setEmail(account.email);
                    setPassword(account.password);
                    setError('');
                  }}
                >
                  {account.label}
                </button>
              ))}
            </fieldset>
          )}
          {REVIEW_ENABLED && (
            <>
              <p>Private access is time-limited. Sign in with your private role email and password.</p>
            </>
          )}
          <Field label="Email">
            <input
              type="email"
              required
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <div className="demo-field">
            <label htmlFor="login-password">Password</label>
            <div className="demo-password">
              <input
                id="login-password"
                type={show ? 'text' : 'password'}
                required
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                onClick={() => setShow(!show)}
              >
                {show ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          {logoutNotice && <p role="status" className="demo-muted">{logoutNotice}</p>}
          {error && (
            <p role="alert" className="demo-error">
              {error}
            </p>
          )}
          <button className="demo-primary" disabled={busy}>
            {busy ? (PUBLIC_DEMO_ENABLED ? 'Connecting to demo server…' : 'Signing in…') : 'Login'}
          </button>
          <p className="demo-muted">
            {REVIEW_ENABLED ? (
              'Registration is closed for private reviews.'
            ) : (
              <> <Link to="/register">{PUBLIC_DEMO_ENABLED ? "Create a fictional account" : "Create a local account"}</Link>{!PUBLIC_DEMO_ENABLED && <> · <Link to="/recover">Use a recovery code</Link></>} </>
            )}
          </p>
        </form>
        <Link to="/">← Back to MedBridge</Link>
      </section>
    </main>
  );
}
