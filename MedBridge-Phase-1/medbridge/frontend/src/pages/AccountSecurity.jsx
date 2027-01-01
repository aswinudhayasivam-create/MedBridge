import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AUTH_ENABLED, apiRequest } from '../lib/api.js';
import { PUBLIC_DEMO_ENABLED } from '../lib/public-demo-api.js';
import { REVIEW_ENABLED } from '../lib/review-api.js';
import { useAuth } from '../context/AuthContext.jsx';

function SecurityLayout({ title, children, back = '/login' }) {
  return (
    <main className="auth-page">
      <div className="wrap auth-layout">
        <aside className="auth-aside">
          <img src="/parcel.svg" alt="" />
          <h2>Protect your fictional account</h2>
          <p>Recovery codes work only in the isolated local environment. They are never emailed.</p>
        </aside>
        <section className="auth-form-panel">
          <div className="auth-form-inner">
            <p className="auth-form-kicker">ACCOUNT SECURITY</p>
            <h1>{title}</h1>
            {children}
            <p className="auth-swap"><Link to={back}>Back to {back === '/login' ? 'sign in' : 'your workspace'}</Link></p>
          </div>
        </section>
      </div>
    </main>
  );
}

function unavailable() {
  return !AUTH_ENABLED || REVIEW_ENABLED || PUBLIC_DEMO_ENABLED;
}

export function AccountSecurityPage() {
  const { session } = useAuth();
  const [password, setPassword] = useState('');
  const [issued, setIssued] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (unavailable()) return <SecurityLayout title="Recovery unavailable"><p>Only local individual accounts support recovery.</p></SecurityLayout>;
  if (!session) return <Navigate to="/login" replace />;
  if (session.user.role === 'ADMIN' || session.user.email?.toLowerCase().endsWith('@medbridge.test')) {
    return <SecurityLayout title="Recovery unavailable" back="/dashboard"><p>Shared and privileged test accounts cannot use personal recovery codes.</p></SecurityLayout>;
  }
  async function issue(e) {
    e.preventDefault();
    setIssued(null);
    setError('');
    setBusy(true);
    try {
      const created = await apiRequest('/api/auth/recovery-code', {
        method: 'POST', token: session.token, body: { password },
      });
      if (!/^[A-Za-z0-9_-]{43}$/.test(created?.code) || !Number.isFinite(Date.parse(created?.expiresAt))) {
        throw new Error('Unexpected recovery response.');
      }
      setIssued(created);
    } catch (err) {
      setError(err.message || 'Could not create a recovery code.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }
  return (
    <SecurityLayout title="Create a recovery code" back="/dashboard">
      <p>Save one private, single-use recovery code before you forget your password. A new code invalidates the previous one.</p>
      <form onSubmit={issue}>
        <div className="field">
          <label htmlFor="recovery-password">Current password</label>
          <input id="recovery-password" type="password" autoComplete="current-password" required maxLength={72}
            value={password} onChange={e => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="form-error">{error}</p>}
        <button className="btn btn-block btn-mint" disabled={busy}>{busy ? 'Creating…' : 'Create or replace code'}</button>
      </form>
      {issued && <section className="preview-alert" aria-live="polite">
        <div className="field">
          <label htmlFor="issued-code">Your private recovery code · shown once</label>
          <input id="issued-code" value={issued.code} readOnly autoComplete="off" onFocus={e => e.target.select()} />
          <p>Save it in your password manager. Do not share or screenshot it. Expires {new Date(issued.expiresAt).toLocaleDateString()}.</p>
          <button type="button" onClick={() => setIssued(null)}>Hide code</button>
        </div>
      </section>}
    </SecurityLayout>
  );
}

export function RecoverPage() {
  const { session } = useAuth();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  if (unavailable()) return <SecurityLayout title="Recovery unavailable"><p>Only local individual accounts support recovery.</p></SecurityLayout>;
  if (session) return <Navigate to="/account-security" replace />;
  async function recover(e) {
    e.preventDefault();
    setError('');
    if (!/^[A-Za-z0-9_-]{43}$/.test(code.trim())) {
      setError('Enter the complete saved recovery code.');
      return;
    }
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setError('Use a new password of at least 12 characters and at most 72 UTF-8 bytes.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest('/api/auth/recover', { method: 'POST', body: { code: code.trim(), password } });
      if (result?.reset !== true) throw new Error('Unexpected recovery response.');
      setDone(true);
      setCode('');
      setPassword('');
    } catch (err) {
      setError(err.message || 'Recovery failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <SecurityLayout title="Recover your local account">
      {done ? <p role="status">Password reset. Other sessions have been revoked. Sign in using the new password.</p> :
        <>
          <p>Enter your previously saved code and a new password. Each code can be used only once. Without a saved code, self-service recovery is unavailable.</p>
          <form onSubmit={recover}>
            <div className="field">
              <label htmlFor="recover-code">Saved recovery code</label>
              <input id="recover-code" autoComplete="off" required value={code} onChange={e => setCode(e.target.value)} maxLength={60} />
            </div>
            <div className="field">
              <label htmlFor="new-password">New password</label>
              <input id="new-password" type="password" autoComplete="new-password" required minLength={12} maxLength={72}
                value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            {error && <p role="alert" className="form-error">{error}</p>}
            <button className="btn btn-block btn-mint" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</button>
          </form>
        </>}
    </SecurityLayout>
  );
}
