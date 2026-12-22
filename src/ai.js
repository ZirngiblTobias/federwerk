// Optional writing help from a language model. Off unless the server's owner
// sets AI_PROVIDER. Works with Anthropic and with everything that speaks the
// OpenAI chat format: OpenAI, Azure, Ollama, LM Studio and others.

import { bad, HttpError } from './errors.js';

const VERSION = '2026-10-21';
const MAX_TOKENS = 8000, MAX_CHARS = 200000, HOUR = 3600000, TIMEOUT = 240000;

export function createAi({ provider = '', key = '', model = '', base = '', perHour = 60, request = fetch, now }) {
  const kind = ['anthropic', 'openai'].includes(provider) ? provider : '';
  const root = (base || (kind === 'anthropic' ? 'https://api.anthropic.com' : 'https://api.openai.com/v1')).replace(/\/+$/, '');
  const name = model || (kind === 'anthropic' ? 'claude-sonnet-5-6' : '');
  const configured = kind === 'anthropic' ? !!key : kind === 'openai' ? !!name : false;
  const used = new Map();

  function budget(user) {
    const recent = (used.get(user) || []).filter((t) => now() - t < HOUR);
    if (recent.length >= perHour) throw new HttpError(429, `Das waren ${perHour} Fragen in einer Stunde. Mach eine kurze Pause.`, 'wait');
    used.set(user, [...recent, now()]);
  }

  const calls = {
    anthropic: ({ system, messages }) => ({
      url: `${root}/v1/messages`, headers: { 'x-api-key': key, 'anthropic-version': VERSION }, body: { model: name, max_tokens: MAX_TOKENS, ...(system ? { system } : {}), messages },
      read: (d) => ({ text: (d.content || []).filter((c) => c.type === 'text').map((c) => c.text).join(''), truncated: d.stop_reason === 'max_tokens', refused: d.stop_reason === 'refusal' }),
    }),
    openai: ({ system, messages }) => ({
      url: `${root}/chat/completions`, headers: key ? { authorization: `Bearer ${key}`, ...(/\.azure\.com$/.test(new URL(root).hostname) ? { 'api-key': key } : {}) } : {},
      // OpenAI and Azure renamed the limit, most other servers only know the old name
      body: { model: name, messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages], [/\.(openai|azure)\.com$/.test(new URL(root).hostname) ? 'max_completion_tokens' : 'max_tokens']: MAX_TOKENS },
      read: (d) => ({ text: d.choices?.[0]?.message?.content || '', truncated: d.choices?.[0]?.finish_reason === 'length', refused: d.choices?.[0]?.finish_reason === 'content_filter' }),
    }),
  };

  async function ask(user, body, signal) {
    if (!configured) throw new HttpError(409, 'Die KI-Hilfe ist hier nicht eingerichtet.', 'config');
    const { system = '', messages } = body || {};
    if (typeof system !== 'string' || !Array.isArray(messages) || !messages.length || messages.length > 60 || messages.some((m) => !['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string' || !m.content.trim()) || messages.at(-1).role !== 'user') throw bad('Die Frage ist leer.');
    if (messages.reduce((n, m) => n + m.content.length, system.length) > MAX_CHARS) throw bad('Das ist zu viel Text auf einmal. Frag nach weniger.');
    budget(user);
    const call = calls[kind]({ system, messages: messages.map(({ role, content }) => ({ role, content })) });
    let res;
    try {
      res = await request(call.url, { method: 'POST', headers: { 'content-type': 'application/json', ...call.headers }, body: JSON.stringify(call.body), signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)].filter(Boolean)) });
    } catch (err) {
      if (signal?.aborted) throw err;
      throw new HttpError(502, err.name === 'TimeoutError' ? 'Die KI hat zu lange gebraucht. Frag nach weniger auf einmal.' : 'Der KI-Dienst ist nicht erreichbar.', 'ai');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const why = { 401: 'Der KI-Dienst lehnt den hinterlegten Schlüssel ab.', 403: 'Der KI-Dienst lehnt den hinterlegten Schlüssel ab.', 404: `Der KI-Dienst kennt das Modell „${name}“ nicht.`, 429: 'Der KI-Dienst ist gerade ausgelastet oder das Guthaben ist aufgebraucht.' }[res.status];
      throw new HttpError(502, why || `Der KI-Dienst meldet einen Fehler (${res.status}).`, 'ai');
    }
    const out = call.read(data);
    if (out.refused) throw new HttpError(502, 'Die KI möchte darauf nicht antworten. Formuliere die Frage anders.', 'ai');
    if (!out.text.trim()) throw new HttpError(502, 'Die KI hat nichts geantwortet. Versuch es noch einmal.', 'ai');
    return { text: out.text, truncated: out.truncated };
  }

  return { configured, model: name, host: configured ? new URL(root).host : '', ask };
}
