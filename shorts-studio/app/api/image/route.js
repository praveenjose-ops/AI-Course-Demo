import { generateImage } from '../../../lib/gemini.mjs';
import { clean } from '../../../lib/script.mjs';
import { aiRoute, binary, json } from '../../../lib/server.mjs';

export const maxDuration = 120;

export const POST = aiRoute('image', async (b) => {
  const prompt = clean(b.prompt, 500);
  if (!prompt) return json({ error: 'Describe the image first.' }, 400);
  const { bytes, type } = await generateImage(prompt);
  return binary(bytes, type);
});
