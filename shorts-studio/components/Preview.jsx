'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { drawFrame, loadFonts } from '../lib/render.mjs';
import { itemAt } from '../lib/timeline.mjs';
import { Icon } from './ui.jsx';

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const Preview = forwardRef(function Preview({ project, timeline, images, getAudio, speak }, ref) {
  const canvas = useRef(null);
  const [t, setT] = useState(0.8);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const live = useRef({});
  const run = useRef(null);
  live.current = { project, timeline, images, t, speak };

  useEffect(() => {
    loadFonts().then(() => setReady(true));
  }, []);

  useEffect(() => {
    if (canvas.current) drawFrame(canvas.current.getContext('2d'), project, timeline, Math.min(t, timeline.duration), images);
  }, [project, timeline, images, t, ready]);

  const halt = () => {
    const r = run.current;
    run.current = null;
    if (r) {
      cancelAnimationFrame(r.raf);
      try {
        r.src?.stop();
      } catch {}
      r.ctx?.close().catch(() => {});
    }
    window.speechSynthesis?.cancel();
    setPlaying(false);
  };

  useEffect(() => halt, []);
  // Any edit stops playback so the sound never drifts from the picture.
  useEffect(() => {
    if (run.current) halt();
  }, [timeline, project.music]);

  const say = (text, lang) => {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    const v = synth.getVoices().find((x) => x.lang.replace('_', '-') === u.lang) || synth.getVoices().find((x) => x.lang.startsWith(lang));
    if (v) u.voice = v;
    u.rate = 1.1;
    synth.speak(u);
  };

  const play = async () => {
    const r = {};
    run.current = r;
    setPlaying(true);
    const ctx = new AudioContext();
    r.ctx = ctx;
    try {
      const buf = await getAudio();
      if (run.current !== r) return;
      const { timeline: tl, t: now } = live.current;
      const from = now >= tl.duration - 0.1 || now <= 1 ? 0 : now;
      r.src = ctx.createBufferSource();
      r.src.buffer = buf;
      r.src.connect(ctx.destination);
      const t0 = ctx.currentTime;
      r.src.start(0, from);
      let spoken = '';
      const tick = () => {
        if (run.current !== r) return;
        const cur = from + (ctx.currentTime - t0);
        if (cur >= tl.duration) {
          setT(tl.duration);
          halt();
          return;
        }
        const { speak: missing, project: p } = live.current;
        if (missing) {
          const it = tl.items[itemAt(tl, cur)];
          const part = it.revealStart !== undefined && cur >= it.revealStart ? 'reveal' : 'main';
          const key = it.scene.id + part;
          if (key !== spoken) {
            spoken = key;
            if (missing(it.scene.id, part)) say(part === 'main' ? it.scene.narration : it.scene.reveal, p.lang);
          }
        }
        setT(cur);
        r.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      if (run.current === r) halt();
    }
  };

  useImperativeHandle(ref, () => ({
    seek(i) {
      halt();
      const it = live.current.timeline.items[i];
      if (it) setT(Math.min(it.end - 0.05, it.start + Math.min(it.speak * 0.8, 3.5)));
    },
    stop: halt,
  }));

  const shown = Math.min(t, timeline.duration);
  return (
    <div className="preview">
      <canvas ref={canvas} width={540} height={960} aria-label="Video preview" role="img" onClick={() => (playing ? halt() : play())} />
      <div className="controls">
        <button type="button" className="play" onClick={() => (playing ? halt() : play())} aria-label={playing ? 'Pause' : 'Play preview'}>
          <Icon name={playing ? 'pause' : 'play'} size={18} />
        </button>
        <input
          type="range"
          min="0"
          max={timeline.duration || 1}
          step="0.05"
          value={shown}
          aria-label="Seek"
          onChange={(e) => {
            halt();
            setT(Number(e.target.value));
          }}
        />
        <span className="time">
          {fmt(shown)} / {fmt(Math.round(timeline.duration))}
        </span>
      </div>
    </div>
  );
});

export default Preview;
