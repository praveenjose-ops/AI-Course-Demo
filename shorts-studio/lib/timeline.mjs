// Timing for scenes and captions. Pure functions so they can be tested in Node.

export const GAP = 0.35;
export const COUNTDOWN = 3;

export const words = (text) => (text || '').split(/\s+/).filter(Boolean);

export function estimateSpeech(text, lang) {
  const w = words(text);
  if (!w.length) return 0;
  const chars = w.reduce((n, x) => n + x.length, 0);
  const pauses = (text.match(/[.,!?।;:]/g) || []).length * 0.18;
  return Math.max(1.2, chars / (lang === 'hi' ? 11.5 : 13.5) + pauses);
}

const weight = (w) => w.length + 1.5 + (/[.,!?।;:]["”']?$/.test(w) ? 4 : 0);

// Spreads words across a spoken span in proportion to their length.
export function timeWords(text, start, duration) {
  const w = words(text);
  const total = w.reduce((n, x) => n + weight(x), 0) || 1;
  let t = start;
  return w.map((word) => {
    const d = (weight(word) / total) * duration;
    const out = { word, start: t, end: t + d };
    t += d;
    return out;
  });
}

export function chunkWords(timed, maxChars = 22) {
  const chunks = [];
  let cur = [];
  let len = 0;
  for (const w of timed) {
    if (cur.length && (len + w.word.length > maxChars || cur.length >= 4)) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(w);
    len += w.word.length + 1;
    if (/[.!?।]["”']?$/.test(w.word)) {
      chunks.push(cur);
      cur = [];
      len = 0;
    }
  }
  if (cur.length) chunks.push(cur);
  return chunks.map((c) => ({ words: c, start: c[0].start, end: c[c.length - 1].end }));
}

// audio: { [sceneId]: { main?: seconds, reveal?: seconds } }
export function buildTimeline(scenes, lang, audio = {}) {
  let t = 0;
  const items = scenes.map((scene) => {
    const a = audio[scene.id] || {};
    const start = t;
    const speak = a.main || estimateSpeech(scene.narration, lang) || 1.5;
    const item = { scene, start, speak, chunks: chunkWords(timeWords(scene.narration, start, speak)) };
    let end = start + speak;
    if (scene.kind === 'quiz') {
      item.countdownStart = end + 0.2;
      item.revealStart = item.countdownStart + COUNTDOWN;
      item.revealSpeak = a.reveal || estimateSpeech(scene.reveal, lang) || 1.2;
      item.chunks.push(...chunkWords(timeWords(scene.reveal, item.revealStart, item.revealSpeak)));
      end = item.revealStart + item.revealSpeak;
    }
    item.end = end + GAP;
    item.duration = item.end - start;
    t = item.end;
    return item;
  });
  if (items.length) {
    const last = items[items.length - 1];
    last.end += 0.5;
    last.duration += 0.5;
    t += 0.5;
  }
  return { items, duration: t };
}

export function itemAt(timeline, t) {
  const { items } = timeline;
  for (let i = 0; i < items.length; i++) if (t < items[i].end) return i;
  return items.length - 1;
}

export function chunkAt(item, t) {
  let found = null;
  for (const c of item.chunks) {
    if (t >= c.start) found = c;
    else break;
  }
  return found && t <= found.end + 0.25 ? found : null;
}
