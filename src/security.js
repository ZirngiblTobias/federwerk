// Response headers and protection against requests from foreign websites.

import { HttpError } from './errors.js';

const POLICY = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self'",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
].join('; ');

export function headers(req, res, next) {
  res.setHeader('Content-Security-Policy', POLICY);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  next();
}

/**
 * Browsers attach the login cookie to requests that other sites trigger. Every
 * changing request must therefore carry our own header, which foreign pages
 * cannot send, and must not name another origin.
 */
export function sameSiteOnly(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) { next(); return; }
  const origin = req.get('origin');
  // The header had another name until 1.1. Pages from then would garble texts, so they are turned away until they are reloaded.
  let foreign = req.get('x-federwerk') !== '1' || req.get('sec-fetch-site') === 'cross-site';
  if (origin && !foreign) { try { foreign = new URL(origin).host !== req.host; } catch { foreign = true; } }
  if (foreign) { next(new HttpError(403, 'Die Anfrage kam nicht von Federwerk selbst.', 'foreign')); return; }
  next();
}
