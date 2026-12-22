// Errors the API reports to the browser. The message is shown to people, so it
// is written in German and says what to do.

export class HttpError extends Error {
  constructor(status, message, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const bad = (message, code) => new HttpError(400, message, code);
export const denied = (message = 'Dafür fehlt dir die Berechtigung.') => new HttpError(403, message);
export const missing = (message = 'Das gibt es nicht (mehr).') => new HttpError(404, message);

/** Reads a trimmed text field from a request body and checks its length. */
export function field(body, key, label, { min = 1, max = 200 } = {}) {
  const v = typeof body?.[key] === 'string' ? body[key].trim() : '';
  if (v.length < min) throw bad(min === 1 ? `Bitte ausfüllen: ${label}.` : `${label} braucht mindestens ${min} Zeichen.`);
  if (v.length > max) throw bad(`${label} darf höchstens ${max} Zeichen haben.`);
  return v;
}
