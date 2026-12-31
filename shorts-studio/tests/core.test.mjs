import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CATEGORIES, ICONS } from '../lib/categories.mjs';
import { SAMPLES } from '../lib/samples.mjs';
import { ICON_PATHS } from '../lib/icons.mjs';
import { normalizeScene, normalizeScript, splitScript, safeUrl, fullDescription } from '../lib/script.mjs';
import { buildTimeline, chunkAt, itemAt, COUNTDOWN } from '../lib/timeline.mjs';
import { sampleProject, activeClip } from '../lib/project.mjs';
import { generateScript, generateVoice, generateImage } from '../lib/gemini.mjs';

test('every category has a valid sample in both languages with narration', () => {
  for (const c of CATEGORIES) assert.ok(SAMPLES.some((s) => s.category === c.id), c.id);
  for (const i of ICONS) assert.ok(ICON_PATHS[i], i);
  for (const s of SAMPLES) {
    for (const lang of ['en', 'hi']) {
      const n = normalizeScript(s[lang], s.category);
      assert.deepEqual(n.scenes.map((x) => x.kind), s[lang].scenes.map((x) => x.kind));
      for (const sc of sampleProject(s.id, lang).scenes) {
        for (const clip of Object.values(sc.voice)) assert.ok(fs.existsSync(new URL(`../public${clip.url}`, import.meta.url)), clip.url);
      }
    }
  }
});

test('own script is split without losing words', () => {
  const text = 'Water boils at 100 degrees. Steam rises quickly! Why does that happen? Heat gives molecules energy to escape the liquid. '.repeat(6);
  const s = splitScript(text, 'science');
  assert.equal(s.scenes.map((x) => x.narration).join(' '), text.trim());
  assert.equal(s.scenes.at(-1).kind, 'takeaway');
  assert.equal(splitScript('   ', 'science'), null);
  assert.equal(splitScript('पानी उबलता है। भाप बनती है।', 'science').scenes.length >= 1, true);
});

test('invalid scenes and links are repaired', () => {
  assert.equal(normalizeScene({ kind: 'quiz', narration: 'Q?', options: ['a', 'b'], answer: 5 }, 'quiz').kind, 'hook');
  assert.equal(normalizeScene({ kind: 'stat', narration: 'x' }, 'quiz').kind, 'hook');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(normalizeScript({ sources: [{ url: 'javascript:alert(1)' }] }, 'tech').sources.length, 0);
});

test('timeline follows audio length and adds a quiz countdown', () => {
  const tl = buildTimeline(
    [{ id: 'a', kind: 'hook', narration: 'one two three' }, { id: 'b', kind: 'quiz', narration: 'why?', reveal: 'because' }],
    'en',
    { a: { main: 4 }, b: { main: 2, reveal: 1 } },
  );
  assert.equal(tl.items[0].speak, 4);
  const b = tl.items[1];
  assert.equal(itemAt(tl, b.start + 0.1), 1);
  assert.ok(Math.abs(b.revealStart - b.countdownStart - COUNTDOWN) < 1e-9);
  assert.equal(chunkAt(b, b.countdownStart + 1.5), null);
  assert.equal(chunkAt(b, b.revealStart + 0.1).words[0].word, 'because');
});

test('edited narration drops generated voice', () => {
  const p = sampleProject('amul', 'en');
  assert.ok(activeClip(p.scenes[0], 'main'));
  assert.equal(activeClip({ ...p.scenes[0], narration: 'changed' }, 'main'), null);
  assert.match(fullDescription(p), /#Shorts/);
});

const reply = (content, extra = []) => new Response(JSON.stringify({ steps: [...extra, { type: 'model_output', content }] }));

test('gemini client researches, writes and falls back', async (t) => {
  const calls = [];
  let failSearch = false;
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (_u, o) => {
    const b = JSON.parse(o.body);
    calls.push(b);
    if (b.tools) {
      if (failSearch) return new Response('{}', { status: 403 });
      return reply([{ type: 'text', text: '- Amul was founded in 1946 in Anand.', annotations: [{ type: 'url_citation', url: 'https://example.com/a', title: 'example.com' }] }]);
    }
    if (b.response_format.type === 'audio') return reply([{ type: 'audio', data: Buffer.alloc(100).toString('base64') }]);
    if (b.response_format.type === 'image') return reply([{ type: 'image', data: 'AAAA', mime_type: 'image/jpeg' }]);
    return reply([{ type: 'text', text: JSON.stringify({ refusal: '', title: 'T', description: 'D', tags: ['#a b'], scenes: [{ kind: 'hook', narration: 'Hello there' }] }) }]);
  });
  const s = await generateScript({ category: 'business', topic: 'Amul', lang: 'en', length: 30 });
  assert.deepEqual(s.facts, ['Amul was founded in 1946 in Anand.']);
  assert.equal(s.sources[0].url, 'https://example.com/a');
  assert.deepEqual(s.tags, ['ab']);
  assert.match(calls[1].input, /founded in 1946/);
  failSearch = true;
  assert.ok((await generateScript({ category: 'business', topic: 'Amul', lang: 'en', length: 30 })).warning);
  assert.equal((await generateVoice('hi', 'nope')).toString('ascii', 0, 4), 'RIFF');
  assert.equal((await generateImage('sky')).type, 'image/jpeg');
});

test('script generation falls back to generateContent and reports Google errors', async (t) => {
  t.mock.method(console, 'error', () => {});
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    urls.push(String(u));
    if (String(u).includes('/interactions')) return new Response(JSON.stringify([{ error: { code: 500, status: 'INTERNAL', message: 'Internal error' } }]), { status: 500 });
    const b = JSON.parse(o.body);
    assert.equal(b.generationConfig.responseMimeType, 'application/json');
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ refusal: '', title: 'T', description: 'D', tags: [], scenes: [{ kind: 'hook', narration: 'Hello there' }] }) }] } }] }));
  });
  const s = await generateScript({ category: 'science', ownScript: 'Hello there. This is my script.', lang: 'en', length: 30 });
  assert.equal(s.scenes.length, 1);
  assert.ok(urls.some((u) => u.includes(':generateContent')));
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify([{ error: { status: 'PERMISSION_DENIED', message: 'Requests to this API are blocked.' } }]), { status: 403 }));
  await assert.rejects(generateScript({ category: 'science', topic: 'y', lang: 'en', length: 30 }), /Requests to this API are blocked/);
});

test('an overloaded model falls back to the next text model', async (t) => {
  t.mock.method(console, 'error', () => {});
  const tried = [];
  t.mock.method(globalThis, 'fetch', async (_u, o) => {
    const b = JSON.parse(o.body);
    tried.push(b.model);
    if (b.model === 'gemini-3.8-flash') return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE', message: 'high demand' } }), { status: 503 });
    return reply([{ type: 'text', text: JSON.stringify({ refusal: '', title: 'T', description: 'D', tags: [], scenes: [{ kind: 'hook', narration: 'Hello there' }] }) }]);
  });
  const s = await generateScript({ category: 'science', ownScript: 'Hello there.', lang: 'en', length: 30 });
  assert.equal(s.title, 'T');
  assert.deepEqual(tried, ['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
});
