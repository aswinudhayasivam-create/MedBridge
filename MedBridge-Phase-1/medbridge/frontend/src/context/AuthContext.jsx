import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api.js';
import { DEMO_ENABLED } from '../lib/demo-api.js';
import { PUBLIC_DEMO_ENABLED } from '../lib/public-demo-api.js';
import { REVIEW_ENABLED } from '../lib/review-api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  // Keep JWT in memory only. Refreshing the page ends the session intentionally.
  const [session, setSession] = useState(null);
  const [logoutNotice, setLogoutNotice] = useState('');

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(() => setSession(null), Math.max(0, session.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [session]);

  function checkUser(user) {
    if (!user || !['DONOR', 'NGO', ...((DEMO_ENABLED || REVIEW_ENABLED) ? ['ADMIN'] : [])].includes(user.role)) {
      throw Object.assign(new Error('This account cannot use the donor or NGO portal.'), { status: 401 });
    }
    return user;
  }

  async function establishSession(data) {
    if (typeof data.token !== 'string' || !data.token || !Number.isFinite(data.expiresInSeconds)
        || data.expiresInSeconds <= 0 || data.expiresInSeconds > 86400) {
      throw new Error('Unexpected authentication response.');
    }
    const user = checkUser(await apiRequest('/api/auth/me', { token: data.token }));
    setSession({ token: data.token, user, expiresAt: Date.now() + data.expiresInSeconds * 1000 });
    return user;
  }

  async function login(email, password) {
    setSession(null);
    setLogoutNotice('');
    const data = await apiRequest('/api/auth/login', { method: 'POST', body: { email, password } });
    return establishSession(data);
  }

  async function register(body) {
    setSession(null);
    setLogoutNotice('');
    const data = await apiRequest('/api/auth/register', { method: 'POST', body });
    try { return await establishSession(data); }
    catch { throw new Error((PUBLIC_DEMO_ENABLED ? 'The fictional test account' : 'The local test account') + ' was created, but sign-in could not be confirmed. Please log in.'); }
  }

  async function refreshProfile() {
    if (!session?.token) return null;
    try {
      const user = checkUser(await apiRequest('/api/auth/me', { token: session.token }));
      setSession(current => current?.token === session.token ? { ...current, user } : current);
      return user;
    } catch (error) {
      if (error.status === 401) setSession(current => current?.token === session.token ? null : current);
      throw error;
    }
  }

  async function logout() {
    const token = session?.token;
    setSession(null);
    if (!token) return;
    setLogoutNotice('Signing out of the server…');
    try {
      const result = await apiRequest('/api/auth/logout', { method: 'POST', token });
      if (result?.revoked !== true) throw new Error('Unexpected sign-out response.');
      setLogoutNotice('');
    } catch (error) {
      setLogoutNotice(error.status === 401 ? '' :
        'Signed out on this device. Server sign-out could not be confirmed; a copied token may remain active until it expires.');
    }
  }

  const value = useMemo(() => ({ session, login, register, logout, logoutNotice, refreshProfile }), [session, logoutNotice]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
