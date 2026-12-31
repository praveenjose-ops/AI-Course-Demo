'use client';
import { useEffect, useRef, useState } from 'react';
import { ICONS } from '../lib/categories.mjs';
import { LIMITS } from '../lib/script.mjs';
import { activeClip } from '../lib/project.mjs';
import { FileButton, Icon } from './ui.jsx';

export const KIND_LABELS = { hook: 'Headline', stat: 'Big number', list: 'List', compare: 'Comparison', formula: 'Formula', quiz: 'Quiz question', takeaway: 'Takeaway' };
const SOURCE = { ai: 'AI voice', sample: 'Sample voice', own: 'Your audio' };

function Lines({ value, onChange, max, label, lang, placeholder }) {
  const [text, setText] = useState(value.join('\n'));
  const parse = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, max);
  useEffect(() => {
    if (parse(text).join('\n') !== value.join('\n')) setText(value.join('\n'));
  }, [value]);
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        lang={lang}
        rows={Math.max(2, Math.min(max, value.length + 1))}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parse(e.target.value).map((x) => x.slice(0, 48)));
        }}
      />
    </label>
  );
}

function VoiceRow({ scene, part, onAudio, onClear, onListen, onError, disabled }) {
  const [rec, setRec] = useState(null);
  const recRef = useRef(null);
  const clip = activeClip(scene, part);
  const stale = !clip && scene.voice?.[part];

  useEffect(() => () => {
    if (recRef.current) {
      recRef.current.onstop = null;
      recRef.current.stop();
      recRef.current.stream.getTracks().forEach((t) => t.stop());
    }
  }, []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks = [];
      const timer = setTimeout(() => r.state === 'recording' && r.stop(), 45000);
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        clearTimeout(timer);
        stream.getTracks().forEach((t) => t.stop());
        recRef.current = null;
        setRec(null);
        onAudio(part, new Blob(chunks, { type: r.mimeType }));
      };
      r.start();
      recRef.current = r;
      setRec(r);
    } catch {
      onError('Microphone access was blocked. Allow it in your browser, or upload an audio file.');
    }
  };

  return (
    <div className="row wrap voice">
      <span className={`status ${clip ? 'ok' : ''}`}>
        <Icon name="volume" size={15} />
        {part === 'reveal' ? 'Answer: ' : ''}
        {clip ? SOURCE[clip.source] : stale ? 'Text changed, voice removed' : 'No voice yet'}
      </span>
      {clip && (
        <button type="button" className="btn small" onClick={() => onListen(clip)}>
          Listen
        </button>
      )}
      {rec ? (
        <button type="button" className="btn small rec" onClick={() => rec.stop()}>
          <Icon name="stop" size={14} /> Stop recording
        </button>
      ) : (
        <button type="button" className="btn small" onClick={start} disabled={disabled}>
          <Icon name="mic" size={15} /> Record
        </button>
      )}
      <FileButton accept="audio/*" disabled={disabled || !!rec} onFile={(f) => onAudio(part, f)}>
        Upload
      </FileButton>
      {clip && (
        <button type="button" className="btn small ghost" onClick={() => onClear(part)} disabled={disabled}>
          Remove
        </button>
      )}
    </div>
  );
}

function Thumb({ image }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!image || !ref.current) return;
    const c = ref.current.getContext('2d');
    const s = Math.max(54 / image.width, 96 / image.height);
    c.drawImage(image, (54 - image.width * s) / 2, (96 - image.height * s) / 2, image.width * s, image.height * s);
  }, [image]);
  return image ? <canvas ref={ref} width={54} height={96} className="thumb" /> : null;
}

export default function SceneCard({ scene, index, count, lang, duration, image, ai, busy, onChange, onFocus, onMove, onDelete, onAudio, onClearAudio, onListen, onImage, onAiImage, onError }) {
  const set = (patch) => onChange(patch);
  const changeKind = (kind) => {
    const patch = { kind };
    if ((kind === 'stat' || kind === 'formula') && !scene.big) patch.big = kind === 'stat' ? '100' : 'a + b = c';
    if (kind === 'list' && !scene.items.length) patch.items = lang === 'hi' ? ['पहली बात', 'दूसरी बात'] : ['First point', 'Second point'];
    if (kind === 'compare' && scene.items.length < 2) patch.items = lang === 'hi' ? ['पहले', 'बाद में'] : ['Before', 'After'];
    if (kind === 'quiz' && scene.options.length < 2) Object.assign(patch, lang === 'hi' ? { options: ['विकल्प 1', 'विकल्प 2', 'विकल्प 3'], answer: 0, reveal: 'सही उत्तर है विकल्प 1।' } : { options: ['Option 1', 'Option 2', 'Option 3'], answer: 0, reveal: 'The answer is option 1.' });
    set(patch);
  };
  const voiceProps = { scene, onAudio, onClear: onClearAudio, onListen, onError, disabled: busy };

  return (
    <article className="panel scene" onFocusCapture={(e) => !e.currentTarget.contains(e.relatedTarget) && onFocus()} aria-label={`Scene ${index + 1}`}>
      <header className="row between">
        <button type="button" className="scene-no" onClick={onFocus}>
          <span>{index + 1}</span> {duration.toFixed(1)}s
        </button>
        <select aria-label={`Scene ${index + 1} layout`} value={scene.kind} onChange={(e) => changeKind(e.target.value)}>
          {Object.entries(KIND_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <div className="row tight">
          <button type="button" className="icon-btn" aria-label="Move scene up" disabled={index === 0} onClick={() => onMove(-1)}>
            <Icon name="up" size={16} />
          </button>
          <button type="button" className="icon-btn" aria-label="Move scene down" disabled={index === count - 1} onClick={() => onMove(1)}>
            <Icon name="down" size={16} />
          </button>
          <button type="button" className="icon-btn" aria-label="Delete scene" disabled={count === 1 || busy} onClick={onDelete}>
            <Icon name="trash" size={16} />
          </button>
        </div>
      </header>

      <label className="field">
        <span>{scene.kind === 'quiz' ? 'Question (spoken and shown)' : 'Narration'}</span>
        <textarea lang={lang} rows={2} maxLength={LIMITS.narration} value={scene.narration} onChange={(e) => set({ narration: e.target.value })} />
      </label>

      {scene.kind !== 'quiz' && (
        <div className="grid2">
          <label className="field">
            <span>On-screen heading</span>
            <input lang={lang} maxLength={60} value={scene.headline} onChange={(e) => set({ headline: e.target.value })} />
          </label>
          {scene.kind === 'stat' || scene.kind === 'formula' ? (
            <label className="field">
              <span>{scene.kind === 'stat' ? 'Big number' : 'Formula'}</span>
              <input lang={lang} maxLength={28} value={scene.big} onChange={(e) => set({ big: e.target.value })} />
            </label>
          ) : (
            <label className="field">
              <span>Icon</span>
              <span className="row tight">
                <span className="icon-chip">
                  <Icon name={scene.icon} />
                </span>
                <select value={scene.icon} onChange={(e) => set({ icon: e.target.value })}>
                  {ICONS.map((i) => (
                    <option key={i} value={i}>
                      {i[0].toUpperCase() + i.slice(1)}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          )}
        </div>
      )}

      {['list', 'compare', 'formula'].includes(scene.kind) && (
        <Lines
          lang={lang}
          value={scene.items}
          max={scene.kind === 'compare' ? 2 : scene.kind === 'formula' ? 3 : 4}
          label={scene.kind === 'compare' ? 'Two lines: wrong or before, then right or after' : scene.kind === 'formula' ? 'Steps, one per line' : 'Points, one per line (up to 4)'}
          onChange={(items) => set({ items })}
        />
      )}

      {scene.kind === 'quiz' && (
        <>
          <fieldset className="options">
            <legend>Choices (select the correct one)</legend>
            {scene.options.map((o, k) => (
              <div className="row tight" key={k}>
                <input type="radio" name={`ans-${scene.id}`} aria-label={`Choice ${k + 1} is correct`} checked={scene.answer === k} onChange={() => set({ answer: k })} />
                <input lang={lang} aria-label={`Choice ${k + 1}`} maxLength={40} value={o} onChange={(e) => set({ options: scene.options.map((x, j) => (j === k ? e.target.value : x)) })} />
              </div>
            ))}
          </fieldset>
          <label className="field">
            <span>Answer (spoken after the countdown)</span>
            <textarea lang={lang} rows={2} maxLength={240} value={scene.reveal} onChange={(e) => set({ reveal: e.target.value })} />
          </label>
        </>
      )}

      <VoiceRow part="main" {...voiceProps} />
      {scene.kind === 'quiz' && <VoiceRow part="reveal" {...voiceProps} />}

      <div className="row wrap">
        <Thumb image={image} />
        {ai && (
          <button type="button" className="btn small" disabled={busy} onClick={onAiImage}>
            <Icon name="wand" size={15} /> {scene.image ? 'New AI image' : 'AI image'}
          </button>
        )}
        <FileButton accept="image/jpeg,image/png,image/webp" icon="image" disabled={busy} onFile={onImage}>
          {scene.image ? 'Replace image' : 'Add your image'}
        </FileButton>
        {scene.image && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => set({ image: null })}>
            Remove image
          </button>
        )}
      </div>
    </article>
  );
}
