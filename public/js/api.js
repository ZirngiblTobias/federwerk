// Requests to our own server. Errors carry a message people can read.

import { LANG, tr } from './i18n.js';

export class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}

export async function api(method, path, body, { signal, raw = false } = {}) {
  const file = body instanceof Blob;
  let res;
  try {
    res = await fetch('api/' + path, { method, signal, credentials: 'same-origin', headers: { 'X-Federwerk': '1', 'Accept-Language': LANG, ...(body !== undefined && !file ? { 'Content-Type': 'application/json' } : {}) }, body: body === undefined ? undefined : file ? body : JSON.stringify(body) });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, tr('Federwerk ist gerade nicht erreichbar.'), 'offline');
  }
  if (raw && res.ok) return res.blob();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || tr`Der Server antwortet nicht wie erwartet (${res.status}).`, data.code);
  return data;
}
export const get = (path, options) => api('GET', path, undefined, options);
export const post = (path, body = {}, options) => api('POST', path, body, options);
export const put = (path, body) => api('PUT', path, body);
export const del = (path) => api('DELETE', path);
