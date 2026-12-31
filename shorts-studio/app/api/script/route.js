import { getCategory } from '../../../lib/categories.mjs';
import { generateScript } from '../../../lib/gemini.mjs';
import { LIMITS, clean, safeUrl } from '../../../lib/script.mjs';
import { aiRoute, json } from '../../../lib/server.mjs';

export const maxDuration = 240;

export const POST = aiRoute('script', async (b) => {
  const input = {
    category: getCategory(b.category)?.id,
    topic: clean(b.topic, LIMITS.topic),
    url: b.url ? safeUrl(clean(b.url, 1000)) : '',
    notes: clean(b.notes, LIMITS.notes),
    angle: clean(b.angle, LIMITS.angle),
    ownScript: clean(b.ownScript, LIMITS.script),
    lang: b.lang === 'hi' ? 'hi' : 'en',
    length: b.length === 60 ? 60 : 30,
  };
  if (!input.category) return json({ error: 'Choose a category.' }, 400);
  if (b.url && !input.url) return json({ error: 'Enter a full link starting with https://' }, 400);
  if (!input.topic && !input.url && !input.notes && !input.ownScript) return json({ error: 'Enter a topic first.' }, 400);
  return json(await generateScript(input));
});
