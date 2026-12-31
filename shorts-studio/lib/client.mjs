import { decode } from './audio.mjs';
import { activeClip, clipKey, uid } from './project.mjs';
import { getMedia, putMedia } from './store.mjs';

export async function api(path, body, signal) {
  let res;
  try {
    res = await fetch(`/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `The server returned an error (${res.status}). Please try again.`);
  }
  return res;
}

const cache = new Map();

export async function storeMedia(blob) {
  const id = uid();
  await putMedia(id, blob);
  return id;
}

async function blobFor(ref) {
  if (ref.url) {
    const r = await fetch(ref.url);
    if (!r.ok) throw new Error('Missing media');
    return r.blob();
  }
  const b = await getMedia(ref.id);
  if (!b) throw new Error('Missing media');
  return b;
}

export function loadMedia(ref, kind) {
  const key = clipKey(ref);
  if (!cache.has(key)) {
    const p = blobFor(ref).then((b) => (kind === 'image' ? createImageBitmap(b) : decode(b)));
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

export async function loadProjectMedia(project) {
  const images = {};
  const voices = {};
  const jobs = [];
  for (const s of project.scenes) {
    if (s.image) jobs.push(loadMedia(s.image, 'image').then((i) => (images[s.id] = i), () => {}));
    for (const part of ['main', 'reveal']) {
      const c = activeClip(s, part);
      if (c) jobs.push(loadMedia(c, 'audio').then((a) => ((voices[s.id] ||= {})[part] = a), () => {}));
    }
  }
  await Promise.all(jobs);
  return { images, voices };
}

export const durations = (voices) =>
  Object.fromEntries(Object.entries(voices).map(([id, v]) => [id, { main: v.main?.duration, reveal: v.reveal?.duration }]));

// Shrinks large photos so they stay light in storage and fast to draw.
export async function prepareImage(blob) {
  if (blob.size > 20e6) throw new Error('Choose an image smaller than 20 MB.');
  let bmp;
  try {
    bmp = await createImageBitmap(blob);
  } catch {
    throw new Error('That image could not be opened. Use a JPG, PNG or WebP file.');
  }
  const s = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
}

export async function checkAudio(blob) {
  if (blob.size > 25e6) throw new Error('Choose an audio file smaller than 25 MB.');
  let a;
  try {
    a = await decode(blob);
  } catch {
    throw new Error('That audio could not be opened. Use an MP3, WAV or M4A file.');
  }
  if (a.duration > 60) throw new Error('Keep each scene’s audio under 60 seconds.');
  return blob;
}
