'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VOICES, getCategory } from '../lib/categories.mjs';
import { LIMITS, fullDescription } from '../lib/script.mjs';
import { buildTimeline } from '../lib/timeline.mjs';
import { COST, activeClip, newScene } from '../lib/project.mjs';
import { MUSIC, mix } from '../lib/audio.mjs';
import { THEMES } from '../lib/render.mjs';
import { api, checkAudio, durations, loadMedia, loadProjectMedia, prepareImage, storeMedia } from '../lib/client.mjs';
import { exportVideo } from '../lib/export.mjs';
import Preview from './Preview.jsx';
import SceneCard from './SceneCard.jsx';
import { Icon, Notice, Segmented } from './ui.jsx';

const EMPTY = { images: {}, voices: {} };
const parts = (s) => (s.kind === 'quiz' ? ['main', 'reveal'] : ['main']);
const textOf = (s, part) => (part === 'main' ? s.narration : s.reveal).trim();

async function pool(jobs, n, fn) {
  let i = 0;
  let failed;
  const worker = async () => {
    while (i < jobs.length && !failed) {
      const job = jobs[i++];
      try {
        await fn(job);
      } catch (e) {
        failed ||= e;
      }
    }
  };
  await Promise.all(Array.from({ length: n }, worker));
  if (failed) throw failed;
}

function CopyButton({ text, label }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn small"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {}
      }}
    >
      <Icon name={done ? 'tick' : 'copy'} size={15} /> {done ? 'Copied' : 'Copy'}
    </button>
  );
}

export default function Editor({ project, setProject, ai, onBack }) {
  const [tab, setTab] = useState('script');
  const [media, setMedia] = useState(EMPTY);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [height, setHeight] = useState(1920);
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [browserVoice, setBrowserVoice] = useState(true);
  const preview = useRef(null);
  const abort = useRef(null);
  const listener = useRef(null);
  const latest = useRef(project);
  latest.current = project;

  const update = useCallback((patch) => setProject((p) => p && { ...p, ...(typeof patch === 'function' ? patch(p) : patch), updated: Date.now() }), [setProject]);
  const updateScene = useCallback((id, patch) => update((p) => ({ scenes: p.scenes.map((s) => (s.id === id ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)) })), [update]);
  const spend = (n) => update((p) => ({ spent: (p.spent || 0) + n }));

  const mediaKey = JSON.stringify(project.scenes.map((s) => [s.id, s.image?.id, activeClip(s, 'main'), activeClip(s, 'reveal')]));
  useEffect(() => {
    let on = true;
    loadProjectMedia(latest.current).then((m) => on && setMedia(m));
    return () => {
      on = false;
    };
  }, [mediaKey]);

  const timeline = useMemo(() => buildTimeline(project.scenes, project.lang, durations(media.voices)), [project.scenes, project.lang, media.voices]);
  const mixed = useRef(null);
  const getAudio = useCallback(() => {
    const m = mixed.current;
    if (m && m.timeline === timeline && m.music === project.music) return m.promise;
    const promise = mix(timeline, media.voices, project.music);
    mixed.current = { timeline, music: project.music, promise };
    return promise;
  }, [timeline, media.voices, project.music]);

  // A finished export no longer matches once the video is edited.
  const { scenes, theme, music, captions, channel, aiLabel } = project;
  useEffect(() => setResult(null), [scenes, theme, music, captions, channel, aiLabel, height]);
  useEffect(() => () => result && URL.revokeObjectURL(result.url), [result]);
  useEffect(
    () => () => {
      abort.current?.abort();
      listener.current?.close().catch(() => {});
    },
    [],
  );

  const missing = project.scenes.flatMap((s) => parts(s).filter((part) => textOf(s, part) && !activeClip(s, part)).map((part) => ({ s, part })));
  const replaceable = project.scenes.flatMap((s) => parts(s).filter((part) => textOf(s, part) && activeClip(s, part)?.source !== 'own').map((part) => ({ s, part })));
  const voiceJobs = missing.length ? missing : replaceable;
  const voiceCost = voiceJobs.reduce((n, j) => n + textOf(j.s, j.part).length, 0) * COST.voicePerChar;
  const noImage = project.scenes.filter((s) => !s.image);

  const task = async (label, fn) => {
    setError('');
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'Something went wrong.');
    } finally {
      setBusy('');
    }
  };

  const makeVoices = () =>
    task('Generating voiceover…', async () => {
      let done = 0;
      const name = project.voiceName;
      await pool(voiceJobs, 3, async ({ s, part }) => {
        const text = textOf(s, part);
        const blob = await (await api('voice', { text, voice: name })).blob();
        const id = await storeMedia(await checkAudio(blob));
        const original = part === 'main' ? s.narration : s.reveal;
        updateScene(s.id, (cur) => ({ voice: { ...cur.voice, [part]: { id, text: original, source: 'ai' } } }));
        update({ aiLabel: true });
        spend(text.length * COST.voicePerChar);
        setBusy(`Generating voiceover… ${++done} of ${voiceJobs.length}`);
      });
    });

  const aiImage = async (s) => {
    const blob = await (await api('image', { prompt: s.imagePrompt || `${s.headline}. ${s.narration}` })).blob();
    const id = await storeMedia(await prepareImage(blob));
    updateScene(s.id, { image: { id, source: 'ai' } });
    update({ aiLabel: true });
    spend(COST.image);
  };

  const makeImages = () =>
    task('Creating images…', async () => {
      let done = 0;
      await pool(noImage, 2, async (s) => {
        await aiImage(s);
        setBusy(`Creating images… ${++done} of ${noImage.length}`);
      });
    });

  const listen = async (clip) => {
    preview.current?.stop();
    listener.current?.close().catch(() => {});
    const ctx = new AudioContext();
    listener.current = ctx;
    try {
      const src = ctx.createBufferSource();
      src.buffer = await loadMedia(clip, 'audio');
      src.connect(ctx.destination);
      src.start();
    } catch {
      setError('That audio could not be played.');
    }
  };

  const render = async () => {
    setError('');
    preview.current?.stop();
    setResult(null);
    setProgress(0);
    abort.current = new AbortController();
    try {
      const m = await loadProjectMedia(project);
      const tl = buildTimeline(project.scenes, project.lang, durations(m.voices));
      const audio = await mix(tl, m.voices, project.music);
      const { blob, ext } = await exportVideo({ project, timeline: tl, images: m.images, audio, height, onProgress: setProgress, signal: abort.current.signal });
      const name = (project.title.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'short') + '.' + ext;
      setResult({ url: URL.createObjectURL(blob), name, size: blob.size, ext });
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || 'The video could not be created.');
    } finally {
      setProgress(null);
    }
  };

  const move = (i, d) =>
    update((p) => {
      const next = [...p.scenes];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return { scenes: next };
    });

  const addScene = () =>
    update((p) => ({ scenes: [...p.scenes, newScene({ kind: 'hook', headline: p.lang === 'hi' ? 'नया दृश्य' : 'New scene', narration: '' }, p.category)] }));

  const cat = getCategory(project.category);
  const exporting = progress !== null;
  const empty = project.scenes.some((s) => !s.narration.trim());
  const desc = fullDescription(project);

  return (
    <div className="editor">
      <div className="editor-main">
        <div className="row between wrap">
          <button type="button" className="btn ghost" onClick={onBack} disabled={exporting || !!busy}>
            <Icon name="back" size={16} /> All videos
          </button>
          <span className="hint">
            {cat.name} · {project.lang === 'hi' ? 'हिन्दी' : 'English'} · {Math.round(timeline.duration)} sec
            {project.spent ? ` · about ₹${Math.max(1, Math.round(project.spent))} in AI usage` : ''}
          </span>
        </div>
        <input className="title-input" aria-label="Video title" lang={project.lang} maxLength={100} value={project.title} onChange={(e) => update({ title: e.target.value })} />

        <nav className="tabs" aria-label="Steps">
          {[
            ['script', '1. Script'],
            ['style', '2. Voice and style'],
            ['export', '3. Export'],
          ].map(([id, label]) => (
            <button key={id} type="button" className={tab === id ? 'on' : ''} aria-current={tab === id ? 'step' : undefined} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </nav>

        {project.warning && <Notice kind="warn">{project.warning}</Notice>}
        {error && (
          <Notice kind="error" onClose={() => setError('')}>
            {error}
          </Notice>
        )}
        {busy && (
          <div className="notice info sticky" role="status">
            <span className="spin" /> {busy}
          </div>
        )}

        {tab === 'script' && (
          <>
            {(project.facts.length > 0 || project.sources.length > 0) && (
              <details className="panel research" open={project.origin === 'ai'}>
                <summary>Research and sources</summary>
                {project.facts.length > 0 && (
                  <ul lang={project.lang}>
                    {project.facts.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
                <ul className="sources">
                  {project.sources.map((s) => (
                    <li key={s.url}>
                      <a href={s.url} target="_blank" rel="noopener noreferrer">
                        <Icon name="link" size={14} /> {s.title}
                      </a>
                    </li>
                  ))}
                </ul>
                {project.suggestions && <iframe className="suggest" title="Google search suggestions" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={`<base target="_blank">${project.suggestions}`} />}
              </details>
            )}
            {project.scenes.map((s, i) => (
              <SceneCard
                key={s.id}
                scene={s}
                index={i}
                count={project.scenes.length}
                lang={project.lang}
                duration={timeline.items[i].duration}
                image={media.images[s.id]}
                ai={ai}
                busy={!!busy || exporting}
                onChange={(patch) => updateScene(s.id, patch)}
                onFocus={() => preview.current?.seek(i)}
                onMove={(d) => move(i, d)}
                onDelete={() => update((p) => ({ scenes: p.scenes.filter((x) => x.id !== s.id) }))}
                onError={setError}
                onListen={listen}
                onAudio={(part, blob) =>
                  task('Saving audio…', async () => {
                    const id = await storeMedia(await checkAudio(blob));
                    updateScene(s.id, (cur) => ({ voice: { ...cur.voice, [part]: { id, source: 'own' } } }));
                  })
                }
                onClearAudio={(part) => updateScene(s.id, (cur) => ({ voice: { ...cur.voice, [part]: undefined } }))}
                onImage={(file) =>
                  task('Saving image…', async () => {
                    const id = await storeMedia(await prepareImage(file));
                    updateScene(s.id, { image: { id, source: 'own' } });
                  })
                }
                onAiImage={() => task('Creating image…', () => aiImage(s))}
              />
            ))}
            <div className="row between wrap">
              <button type="button" className="btn" onClick={addScene} disabled={project.scenes.length >= LIMITS.scenes}>
                <Icon name="plus" size={16} /> Add scene
              </button>
              <button type="button" className="btn primary" onClick={() => { setTab('style'); window.scrollTo(0, 0); }}>
                Next: voice and style
              </button>
            </div>
          </>
        )}

        {tab === 'style' && (
          <>
            <section className="panel form">
              <h2>Voiceover</h2>
              <p className="hint">{missing.length ? `${missing.length} clip${missing.length > 1 ? 's have' : ' has'} no voiceover.` : 'Every scene has a voiceover.'}</p>
              {ai ? (
                <div className="row wrap">
                  <select aria-label="AI voice" value={project.voiceName} onChange={(e) => update({ voiceName: e.target.value })}>
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn primary" disabled={!!busy || !voiceJobs.length} onClick={makeVoices}>
                    <Icon name="volume" size={16} /> {missing.length ? 'Generate AI voiceover' : 'Regenerate AI voiceover'}
                  </button>
                  {voiceJobs.length > 0 && <span className="hint">About ₹{Math.max(1, Math.round(voiceCost))}</span>}
                </div>
              ) : (
                <p>Connect AI to generate a voiceover, or record and upload your own voice on each scene in the Script step.</p>
              )}
              {missing.length > 0 && (
                <label className="check">
                  <input type="checkbox" checked={browserVoice} onChange={(e) => setBrowserVoice(e.target.checked)} />
                  Read missing lines aloud in the preview with your browser’s voice (not included in the exported video)
                </label>
              )}
            </section>
            <section className="panel form">
              <h2>Look</h2>
              <div className="swatches" role="group" aria-label="Colour theme">
                {Object.entries(THEMES).map(([id, th]) => (
                  <button key={id} type="button" aria-label={th.name} title={th.name} aria-pressed={theme === id} className={theme === id ? 'on' : ''} style={{ background: `linear-gradient(135deg, ${th.bg2} 50%, ${th.accent} 50%)` }} onClick={() => update({ theme: id })} />
                ))}
              </div>
              <label className="field">
                <span>Channel or class name on the video (optional)</span>
                <input maxLength={32} value={channel} placeholder={cat.name} onChange={(e) => update({ channel: e.target.value })} />
              </label>
              <label className="check">
                <input type="checkbox" checked={captions} onChange={(e) => update({ captions: e.target.checked })} /> Show captions
              </label>
              <label className="check">
                <input type="checkbox" checked={aiLabel} onChange={(e) => update({ aiLabel: e.target.checked })} /> Show a “Made with AI” label
              </label>
              {ai && noImage.length > 0 && (
                <div className="row wrap">
                  <button type="button" className="btn" disabled={!!busy} onClick={makeImages}>
                    <Icon name="wand" size={16} /> Add AI images to {noImage.length} scene{noImage.length === 1 ? '' : 's'}
                  </button>
                  <span className="hint">About ₹{Math.round(noImage.length * COST.image)}</span>
                </div>
              )}
            </section>
            <section className="panel form">
              <h2>Background music</h2>
              <Segmented label="Background music" value={music} onChange={(m) => update({ music: m })} options={MUSIC} />
            </section>
            <div className="row end">
              <button type="button" className="btn primary" onClick={() => { setTab('export'); window.scrollTo(0, 0); }}>
                Next: export
              </button>
            </div>
          </>
        )}

        {tab === 'export' && (
          <>
            <section className="panel form">
              <h2>Create the video</h2>
              {empty && <Notice kind="warn">Some scenes have no narration. Fill them in or delete them first.</Notice>}
              {missing.length > 0 && <Notice kind="warn">{missing.length} clip{missing.length > 1 ? 's' : ''} will have no voiceover in the exported video.</Notice>}
              {timeline.duration > 180 && <Notice kind="warn">This is longer than 3 minutes, so YouTube won’t treat it as a Short.</Notice>}
              <Segmented label="Resolution" value={height} onChange={(h) => !exporting && setHeight(h)} options={[{ id: 1920, label: '1080p' }, { id: 1280, label: '720p (faster)' }]} />
              <label className="check">
                <input type="checkbox" checked={project.reviewed} onChange={(e) => update({ reviewed: e.target.checked })} /> I have checked the facts in this script.
              </label>
              {exporting ? (
                <div className="row">
                  <progress max="1" value={progress} aria-label="Export progress" />
                  <span className="time">{Math.round(progress * 100)}%</span>
                  <button type="button" className="btn" onClick={() => abort.current?.abort()}>
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="row wrap">
                  {result ? (
                    <>
                      <a className="btn primary big" href={result.url} download={result.name}>
                        <Icon name="download" /> Download {result.ext.toUpperCase()} ({(result.size / 1e6).toFixed(1)} MB)
                      </a>
                      <a className="btn" href="https://studio.youtube.com/" target="_blank" rel="noopener noreferrer">
                        Open YouTube Studio
                      </a>
                    </>
                  ) : (
                    <button type="button" className="btn primary big" disabled={!project.reviewed || empty || !!busy} onClick={render}>
                      Create video
                    </button>
                  )}
                </div>
              )}
              {exporting && <p className="hint">Keep this tab open while the video is created.</p>}
              {result && <video className="result" src={result.url} controls playsInline />}
            </section>
            <section className="panel form">
              <h2>YouTube details</h2>
              <div className="field">
                <div className="row between">
                  <label htmlFor="yt-title">Title</label>
                  <CopyButton text={project.title} label="title" />
                </div>
                <input id="yt-title" lang={project.lang} maxLength={100} value={project.title} onChange={(e) => update({ title: e.target.value })} />
              </div>
              <div className="field">
                <div className="row between">
                  <label htmlFor="yt-desc">Description</label>
                  <CopyButton text={desc} label="description" />
                </div>
                <textarea id="yt-desc" lang={project.lang} rows={3} maxLength={1500} value={project.description} onChange={(e) => update({ description: e.target.value })} />
              </div>
              <label className="field">
                <span>Hashtags</span>
                <input
                  defaultValue={project.tags.join(' ')}
                  onBlur={(e) => update({ tags: e.target.value.split(/[\s,]+/).map((t) => t.replace(/^#/, '')).filter(Boolean).slice(0, 8) })}
                />
              </label>
              <pre className="desc" lang={project.lang}>{desc}</pre>
              <p className="hint">When uploading, answer YouTube’s questions about altered or synthetic content and whether the video is made for kids.</p>
            </section>
          </>
        )}
      </div>
      <aside className="editor-side">
        <Preview ref={preview} project={project} timeline={timeline} images={media.images} getAudio={getAudio} speak={browserVoice ? (id, part) => !media.voices[id]?.[part] : null} />
      </aside>
    </div>
  );
}
