import { generateVoice } from '../../../lib/gemini.mjs';
import { LIMITS, clean } from '../../../lib/script.mjs';
import { aiRoute, binary, json } from '../../../lib/server.mjs';

export const maxDuration = 120;

export const POST = aiRoute('voice', async (b) => {
  const text = clean(b.text, LIMITS.narration);
  if (!text) return json({ error: 'This scene has no narration.' }, 400);
  return binary(await generateVoice(text, b.voice), 'audio/wav');
});
