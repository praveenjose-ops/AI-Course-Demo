import { getCategory } from './categories.mjs';
import { SAMPLES } from './samples.mjs';
import { normalizeScene, normalizeScript } from './script.mjs';

export const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());

export function newScene(raw, category) {
  return { ...normalizeScene(raw, category), id: uid(), image: null, voice: {} };
}

export function newProject(script, { category, lang, origin }) {
  const cat = getCategory(category);
  const base = normalizeScript(script, category);
  return {
    id: uid(),
    updated: Date.now(),
    category,
    lang,
    origin,
    ...base,
    warning: script.warning || '',
    suggestions: script.suggestions || '',
    scenes: base.scenes.map((s) => newScene(s, category)),
    theme: cat.theme,
    music: category === 'quiz' ? 'bright' : category === 'business' ? 'focus' : 'calm',
    voiceName: 'Charon',
    captions: true,
    channel: '',
    aiLabel: origin === 'ai',
    reviewed: false,
  };
}

export function sampleProject(id, lang) {
  const s = SAMPLES.find((x) => x.id === id);
  const p = newProject({ ...s[lang], sources: s.sources }, { category: s.category, lang, origin: 'sample' });
  p.scenes = p.scenes.map((sc, i) => {
    const clip = (part, text) => ({ url: `/voice/${s.id}-${lang}-${i}-${part}.mp3`, text, source: 'sample' });
    const voice = { main: clip('main', sc.narration) };
    if (sc.kind === 'quiz') voice.reveal = clip('reveal', sc.reveal);
    return { ...sc, voice };
  });
  return p;
}

// Generated narration goes stale once its text is edited. Recordings stay until replaced.
export function activeClip(scene, part) {
  const c = scene.voice?.[part];
  if (!c) return null;
  if (part === 'reveal' && scene.kind !== 'quiz') return null;
  const text = part === 'main' ? scene.narration : scene.reveal;
  return c.source === 'own' || c.text === text ? c : null;
}

export const clipKey = (c) => c.id || c.url;

// Rough rupee cost of AI usage, from list prices in January 2027.
export const COST = { script: 4, image: 3.2, voicePerChar: 0.0028 };
