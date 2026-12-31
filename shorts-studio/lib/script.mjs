import { ICONS, SCENE_KINDS, getCategory } from './categories.mjs';

export const LIMITS = { topic: 200, notes: 3000, angle: 400, script: 2500, narration: 400, scenes: 12 };

export const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, max) : '');

export function safeUrl(v) {
  try {
    const u = new URL(String(v));
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

const list = (v, n, max) => (Array.isArray(v) ? v.map((x) => clean(x, max)).filter(Boolean).slice(0, n) : []);

export function normalizeScene(raw, category) {
  const cat = getCategory(category);
  const scene = {
    kind: SCENE_KINDS.includes(raw?.kind) ? raw.kind : 'hook',
    icon: ICONS.includes(raw?.icon) ? raw.icon : cat?.icon || 'bulb',
    headline: clean(raw?.headline, 60),
    narration: clean(raw?.narration, LIMITS.narration),
    big: clean(raw?.big, 28),
    items: list(raw?.items, 4, 48),
    options: list(raw?.options, 4, 40),
    answer: Number.isInteger(raw?.answer) ? raw.answer : 0,
    reveal: clean(raw?.reveal, 240),
    imagePrompt: clean(raw?.imagePrompt, 400),
  };
  if (scene.kind === 'quiz' && (scene.options.length < 2 || scene.answer < 0 || scene.answer >= scene.options.length)) scene.kind = 'hook';
  if (scene.kind === 'quiz' && !scene.reveal) scene.reveal = scene.options[scene.answer];
  if ((scene.kind === 'stat' || scene.kind === 'formula') && !scene.big) scene.kind = scene.items.length ? 'list' : 'hook';
  if (scene.kind === 'compare' && scene.items.length < 2) scene.kind = scene.items.length ? 'list' : 'hook';
  if (scene.kind === 'list' && !scene.items.length) scene.kind = 'hook';
  if (!scene.headline) scene.headline = headlineFrom(scene.narration);
  return scene;
}

export function normalizeScript(raw, category) {
  const scenes = (Array.isArray(raw?.scenes) ? raw.scenes : [])
    .map((x) => normalizeScene(x, category))
    .filter((x) => x.narration)
    .slice(0, LIMITS.scenes);
  const seen = new Set();
  const sources = (Array.isArray(raw?.sources) ? raw.sources : [])
    .map((x) => ({ title: clean(x?.title, 120), url: safeUrl(x?.url) }))
    .filter((x) => x.url && !seen.has(x.url) && seen.add(x.url))
    .map((x) => ({ title: x.title || new URL(x.url).hostname, url: x.url }))
    .slice(0, 8);
  return {
    title: clean(raw?.title, 100),
    description: clean(raw?.description, 1500),
    tags: list(raw?.tags, 8, 30).map((t) => t.replace(/^#/, '').replace(/\s+/g, '')),
    facts: list(raw?.facts, 8, 300),
    sources,
    scenes,
  };
}

export function headlineFrom(text) {
  const words = text.replace(/["“”]/g, '').split(/\s+/).filter(Boolean);
  const head = words.slice(0, 5).join(' ').replace(/[,.;:।!?]+$/, '');
  return head.length > 40 ? head.slice(0, 40).replace(/\s+\S*$/, '') || head.slice(0, 40) : head;
}

const ICON_HINTS = [
  [/money|price|rupee|cost|पैसे|दाम|रुपय/i, 'coins'],
  [/people|team|customer|farmer|लोग|किसान|ग्राहक/i, 'users'],
  [/grow|sales|profit|बढ़|मुनाफ़|बिक्री/i, 'chart'],
  [/sun|light|सूरज|रोशनी/i, 'sun'],
  [/water|rain|पानी|बारिश/i, 'droplet'],
  [/heat|fire|गर्मी|आग/i, 'flame'],
  [/plant|tree|पौध|पेड़/i, 'leaf'],
  [/world|earth|country|दुनिया|पृथ्वी|देश/i, 'globe'],
  [/time|minute|hour|समय|मिनट|घंट/i, 'clock'],
  [/phone|mobile|फ़ोन|फोन|मोबाइल/i, 'smartphone'],
  [/safe|scam|fraud|सुरक्ष|धोख/i, 'shield'],
  [/password|pin\b|पासवर्ड|पिन/i, 'lock'],
  [/\bai\b|robot|रोबोट/i, 'bot'],
  [/book|read|किताब|पढ़/i, 'book'],
  [/brain|think|memory|दिमाग|याद|सोच/i, 'brain'],
  [/say|speak|word|बोल|शब्द/i, 'chat'],
];

export function guessIcon(text, fallback) {
  return ICON_HINTS.find(([re]) => re.test(text))?.[1] || fallback;
}

function sentences(text) {
  return text
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap((x) => {
      if (x.length <= 220) return [x];
      const out = [];
      let cur = '';
      for (const w of x.split(/\s+/)) {
        if (cur && cur.length + w.length > 160) {
          out.push(cur);
          cur = w.slice(0, LIMITS.narration);
        } else cur = cur ? `${cur} ${w}` : w.slice(0, LIMITS.narration);
      }
      if (cur) out.push(cur);
      return out;
    });
}

// Turns a script the user wrote into scenes, keeping their words unchanged.
export function splitScript(text, category, title = '') {
  const cat = getCategory(category) || getCategory('science');
  const parts = sentences(clean(text, LIMITS.script));
  if (!parts.length) return null;
  const total = parts.reduce((n, p) => n + p.length, 0);
  const target = parts.length <= 6 ? 0 : Math.max(60, total / 8);
  const groups = [];
  for (const p of parts) {
    const last = groups[groups.length - 1];
    if (last && (last.length < target * 0.7 || groups.length >= LIMITS.scenes) && last.length + p.length < LIMITS.narration) {
      groups[groups.length - 1] = `${last} ${p}`;
    } else groups.push(p);
  }
  const scenes = groups.slice(0, LIMITS.scenes).map((narration, i, all) => {
    const num = narration.match(/(?:₹\s?)?\b\d[\d,.]*\s?%?/)?.[0]?.trim().replace(/[.,]$/, '');
    const base = { narration, icon: guessIcon(narration, cat.icon), headline: headlineFrom(narration) };
    if (i === 0) return { ...base, kind: 'hook', headline: title ? clean(title, 60) : base.headline };
    if (i === all.length - 1) return { ...base, kind: 'takeaway', icon: 'bulb' };
    if (num && num.replace(/\D/g, '').length >= 2) return { ...base, kind: 'stat', big: num };
    return { ...base, kind: 'hook' };
  });
  return normalizeScript(
    { title: title || headlineFrom(parts[0]), description: parts[0], tags: [cat.name.replace(/[^A-Za-z]/g, '')], scenes },
    cat.id,
  );
}

export function fullDescription(project) {
  const tags = ['Shorts', ...project.tags.filter((t) => t.toLowerCase() !== 'shorts')].map((t) => `#${t}`).join(' ');
  const src = project.sources.length
    ? `\n\n${project.lang === 'hi' ? 'स्रोत' : 'Sources'}:\n${project.sources.map((x) => `${x.title}: ${x.url}`).join('\n')}`
    : '';
  return `${project.description}${src}\n\n${tags}`.trim();
}
