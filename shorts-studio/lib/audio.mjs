// Mixes narration, generated background music and quiz ticks into one buffer.

const RATE = 48000;
let decoder;
export async function decode(blob) {
  decoder ||= new OfflineAudioContext(1, 1, RATE);
  return decoder.decodeAudioData(await blob.arrayBuffer());
}

// Original, procedurally generated music so there is nothing to license.
const MOODS = {
  calm: { bpm: 72, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 67]], pluck: 0.5, beat: false },
  bright: { bpm: 104, chords: [[60, 64, 67, 72], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]], pluck: 0.5, beat: true },
  focus: { bpm: 88, chords: [[50, 57, 60, 65], [46, 53, 57, 62], [53, 57, 60, 64], [48, 55, 60, 64]], pluck: 1, beat: true },
};
export const MUSIC = [
  { id: 'calm', label: 'Calm' },
  { id: 'bright', label: 'Bright' },
  { id: 'focus', label: 'Focus' },
  { id: 'none', label: 'No music' },
];

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function tone(ctx, out, freq, start, dur, gain, type = 'sine', attack = 0.01) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(out);
  o.start(start);
  o.stop(start + dur + 0.05);
}

function music(ctx, mood, duration, level) {
  const m = MOODS[mood];
  if (!m) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, 0);
  out.gain.linearRampToValueAtTime(level, Math.min(0.8, duration / 3));
  out.gain.setValueAtTime(level, Math.max(duration / 2, duration - 1.2));
  out.gain.linearRampToValueAtTime(0, duration);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  out.connect(lp).connect(ctx.destination);
  const beat = 60 / m.bpm;
  const bar = beat * 4;
  for (let b = 0; b * bar < duration; b++) {
    const ch = m.chords[b % m.chords.length];
    const t0 = b * bar;
    for (const n of ch) tone(ctx, out, hz(n), t0, bar * 1.15, 0.12, 'triangle', bar * 0.3);
    tone(ctx, out, hz(ch[0] - 12), t0, bar, 0.25, 'sine', 0.05);
    const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
    for (let k = 0; k * m.pluck < 4; k++) {
      const t = t0 + k * m.pluck * beat;
      if (t < duration) tone(ctx, out, hz(ch[pattern[k % 8]] + 12), t, beat * 1.2, 0.16, 'sine');
    }
    if (m.beat) {
      for (let k = 0; k < 4; k += 2) {
        const t = t0 + k * beat;
        if (t >= duration) break;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.setValueAtTime(120, t);
        o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        o.connect(g).connect(out);
        o.start(t);
        o.stop(t + 0.3);
      }
    }
  }
}

function peakGain(buf) {
  const d = buf.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < d.length; i += 4) peak = Math.max(peak, Math.abs(d[i]));
  return peak > 0.01 ? Math.min(4, 0.85 / peak) : 1;
}

// voices: { [sceneId]: { main?: AudioBuffer, reveal?: AudioBuffer } }
export async function mix(timeline, voices, mood) {
  const duration = Math.max(timeline.duration, 0.5);
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * RATE), RATE);
  let voiced = false;
  const play = (buf, at) => {
    if (!buf) return;
    voiced = true;
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    s.buffer = buf;
    g.gain.value = peakGain(buf);
    s.connect(g).connect(ctx.destination);
    s.start(at);
  };
  for (const it of timeline.items) {
    const v = voices[it.scene.id] || {};
    play(v.main, it.start);
    if (it.revealStart !== undefined) {
      play(v.reveal, it.revealStart);
      for (let k = 0; k < 3; k++) tone(ctx, ctx.destination, 880, it.countdownStart + k, 0.12, 0.18);
      tone(ctx, ctx.destination, 660, it.revealStart, 0.4, 0.15);
      tone(ctx, ctx.destination, 990, it.revealStart + 0.1, 0.5, 0.15);
    }
  }
  music(ctx, mood, duration, voiced ? 0.16 : 0.4);
  return ctx.startRendering();
}
