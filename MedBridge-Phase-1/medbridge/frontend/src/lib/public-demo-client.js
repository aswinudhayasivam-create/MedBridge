import { ApiError } from './http.js';

export function exactHttps(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.origin !== value.replace(/\/$/, '') || url.username || url.password ||
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return '';
    return url.origin;
  } catch { return ''; }
}

export function canEnablePublicDemo({ build, enabled, apiOrigin, origin }) {
  return Boolean(build && enabled === 'true' && exactHttps(apiOrigin) && exactHttps(origin));
}

const fixtureEmails = new Set(['meera', 'divya', 'pending', 'admin'].map(name => name + '@medbridge.test'));
export const isSyntheticEmail = email => /^[a-z0-9][a-z0-9._+-]*@demo\.medbridge\.invalid$/i.test(String(email).trim());
export const allowedPublicLogin = email => isSyntheticEmail(email) || fixtureEmails.has(String(email).trim().toLowerCase());

export function createPublicDemoClient({ enabled, apiOrigin, fetcher = globalThis.fetch, timeoutMs = 65000 }) {
  const base = exactHttps(apiOrigin);
  async function send(path, { method = 'GET', body, token, binary = false } = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const multipart = body instanceof FormData;
      const response = await fetcher(base + path, {
        method, credentials: 'omit', redirect: 'error', cache: 'no-store', signal: controller.signal,
        headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}),
          ...(!multipart && body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
        ...(body === undefined ? {} : { body: multipart ? body : JSON.stringify(body) }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new ApiError(typeof data?.error === 'string' ? data.error.slice(0, 240) : 'Demo request failed (' + response.status + ').', response.status, data?.fields);
      }
      if (binary) return response.blob();
      const text = await response.text(); return text ? JSON.parse(text) : null;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError('The demo server may be waking up. Wait a moment, then try again. If a write was sent, check its result before repeating it.', 0);
    } finally { clearTimeout(timer); }
  }
  async function readiness() {
    if (!enabled || !base) throw new ApiError('Public synthetic demo is unavailable.', 403);
    const capability = await send('/api/auth/public-demo-mode');
    if (capability?.environment !== 'isolated-public-demo' || capability.demoEnabled !== true ||
      capability.registrationEnabled !== true || capability.syntheticOnly !== true) {
      throw new ApiError('Public synthetic demo is not ready. No account data was sent.', 503);
    }
    return capability;
  }
  async function request(path, options = {}) {
    if (!/^\/api\/(?:auth\/(?:login|register|me|logout)$|demo\/[A-Za-z0-9_/-]+(?:\?.*)?$)/.test(path) ||
      path.includes('..') || /[#\\\r\n]/.test(path)) throw new ApiError('Invalid public demo route.', 400);
    if (path === '/api/auth/register' && !isSyntheticEmail(options.body?.email)) throw new ApiError('Use a fictional @demo.medbridge.invalid alias.', 400);
    if (path === '/api/auth/login' && !allowedPublicLogin(options.body?.email)) throw new ApiError('Use a fictional alias or shared demo account.', 400);
    await readiness();
    return send(path, options);
  }
  return { request, readiness };
}
