import { getIdentity } from '../cursor/identity.js';
import { AiError, hasKey } from './gemini.mjs';

const NO_STORE = { 'cache-control': 'private, no-store' };
export const json = (body, status = 200) => Response.json(body, { status, headers: NO_STORE });
export const binary = (bytes, type) => new Response(new Uint8Array(bytes), { headers: { ...NO_STORE, 'content-type': type } });

// Paid AI calls are only for a signed-in person on a private or team deployment.
export async function aiAccess(request) {
  if (!hasKey()) return { ok: false, reason: 'no-key' };
  const id = await getIdentity(request);
  if (!id.verified || id.kind !== 'person' || id.appVisibility === 'public') return { ok: false, reason: 'no-access' };
  return { ok: true, sub: id.sub };
}

// Best-effort per-instance limit on paid calls.
const LIMITS_PER_HOUR = { script: 40, voice: 400, image: 150 };
const usage = new Map();
export function takeQuota(sub, kind, now = Date.now()) {
  const key = `${sub}:${kind}`;
  const recent = (usage.get(key) || []).filter((t) => now - t < 3600000);
  if (recent.length >= LIMITS_PER_HOUR[kind]) return false;
  recent.push(now);
  usage.set(key, recent);
  return true;
}

export function aiRoute(kind, handler) {
  return async (request) => {
    const site = request.headers.get('sec-fetch-site');
    if (site ? site !== 'same-origin' && site !== 'none' : !request.headers.get('origin') || request.headers.get('origin') === 'null') {
      return json({ error: 'Request blocked.' }, 403);
    }
    const access = await aiAccess(request);
    if (!access.ok) {
      return access.reason === 'no-key'
        ? json({ error: 'AI generation needs a Gemini API key.' }, 503)
        : json({ error: 'AI generation is only available in a private deployment.' }, 403);
    }
    const text = await request.text();
    if (text.length > 20000) return json({ error: 'That input is too long.' }, 413);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: 'Invalid request.' }, 400);
    }
    if (!body || typeof body !== 'object') return json({ error: 'Invalid request.' }, 400);
    if (!takeQuota(access.sub, kind)) return json({ error: 'Hourly generation limit reached. Please try again later.' }, 429);
    try {
      return await handler(body);
    } catch (e) {
      if (e instanceof AiError) return json({ error: e.message }, e.status);
      console.error(`Unexpected ${kind} error: ${e?.name}`);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  };
}
