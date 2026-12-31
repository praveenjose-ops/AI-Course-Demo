'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, getCategory } from '../lib/categories.mjs';
import { SAMPLES } from '../lib/samples.mjs';
import { LIMITS, safeUrl, splitScript } from '../lib/script.mjs';
import { newProject, sampleProject, COST } from '../lib/project.mjs';
import { buildTimeline } from '../lib/timeline.mjs';
import { THEMES } from '../lib/render.mjs';
import { api, durations, loadProjectMedia } from '../lib/client.mjs';
import { mix } from '../lib/audio.mjs';
import Preview from './Preview.jsx';
import { Icon, Notice, Segmented } from './ui.jsx';

const NO_IMAGES = {};

export default function Create({ ai, onCreate }) {
  const [category, setCategory] = useState('business');
  const [lang, setLang] = useState('en');
  const [mode, setMode] = useState('topic');
  const [length, setLength] = useState(30);
  const [topic, setTopic] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [angle, setAngle] = useState('');
  const [own, setOwn] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sampleId, setSampleId] = useState('amul');
  const abort = useRef(null);

  const cat = getCategory(category);
  const samples = SAMPLES.filter((s) => s.category === category);
  const sample = samples.find((s) => s.id === sampleId) || samples[0];
  const demo = useMemo(() => sampleProject(sample.id, lang), [sample.id, lang]);
  const [voices, setVoices] = useState({});
  useEffect(() => {
    let on = true;
    setVoices({});
    loadProjectMedia(demo).then((m) => on && setVoices(m.voices));
    return () => {
      on = false;
    };
  }, [demo]);
  const demoTimeline = useMemo(() => buildTimeline(demo.scenes, lang, durations(voices)), [demo, lang, voices]);
  const demoAudio = useCallback(() => mix(demoTimeline, voices, demo.music), [demoTimeline, voices, demo]);
  const modeNow = !ai && mode === 'link' ? 'topic' : mode;

  useEffect(() => () => abort.current?.abort(), []);

  const pick = (id) => {
    setCategory(id);
    setTopic('');
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (modeNow === 'own') {
      const script = splitScript(own, category, topic.trim());
      if (!script) return setError('Write or paste your script first.');
      if (!ai) return onCreate(newProject(script, { category, lang, origin: 'own' }));
    } else if (modeNow === 'link') {
      if (!safeUrl(url.trim())) return setError('Enter a full link starting with https://');
    } else if (!topic.trim() && !notes.trim()) {
      return setError('Enter a topic or pick one of the ideas.');
    }
    const body = { category, lang, length, topic, angle };
    if (modeNow === 'own') Object.assign(body, { ownScript: own, angle: '' });
    else body.notes = notes;
    if (modeNow === 'link') body.url = url.trim();
    setBusy(true);
    abort.current = new AbortController();
    try {
      const res = await api('script', body, abort.current.signal);
      const script = await res.json();
      onCreate({ ...newProject(script, { category, lang, origin: 'ai' }), spent: COST.script });
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="create">
      <div className="create-main">
        <div className="hero">
          <h1>Turn one idea into a Short</h1>
          <p>Business stories and bite-sized lessons in English and Hindi.</p>
        </div>

        {['Stories', 'Learning'].map((g) => (
          <section key={g} className="group">
            <h2>{g}</h2>
            <div className={`cats ${g === 'Stories' ? 'single' : ''}`}>
              {CATEGORIES.filter((c) => c.group === g).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`cat ${c.id === category ? 'on' : ''}`}
                  aria-pressed={c.id === category}
                  onClick={() => pick(c.id)}
                  disabled={busy}
                  style={{ '--c': THEMES[c.theme].accent, '--cbg': THEMES[c.theme].bg2 }}
                >
                  <span className="cat-icon">
                    <Icon name={c.icon} size={20} />
                  </span>
                  <span>
                    <strong>{c.name}</strong>
                    <small>{c.blurb}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}

        <form className="panel form" onSubmit={submit}>
          <div className="row wrap between">
            <Segmented
              label="Start from"
              value={modeNow}
              onChange={(m) => {
                setMode(m);
                setError('');
              }}
              options={[
                { id: 'topic', label: ai ? 'Topic' : 'Sample topics' },
                ...(ai ? [{ id: 'link', label: 'Web link' }] : []),
                { id: 'own', label: 'My own script' },
              ]}
            />
            <Segmented label="Language" value={lang} onChange={setLang} options={[{ id: 'en', label: 'English' }, { id: 'hi', label: 'हिन्दी' }]} />
          </div>

          {!ai && modeNow === 'topic' && (
            <div className="samples">
              {samples.map((s) => (
                <div key={s.id} className={`sample ${s.id === sample.id ? 'on' : ''}`} onMouseEnter={() => setSampleId(s.id)} onFocus={() => setSampleId(s.id)}>
                  <div>
                    <strong lang={lang}>{s[lang].title}</strong>
                    <small lang={lang}>{s[lang].description}</small>
                  </div>
                  <button type="button" className="btn primary" onClick={() => onCreate(sampleProject(s.id, lang))}>
                    Use this script
                  </button>
                </div>
              ))}
              <p className="hint">Writing scripts on any topic needs AI to be connected. Until then, use a sample or paste your own script.</p>
            </div>
          )}

          {ai && modeNow === 'topic' && (
            <>
              <label className="field">
                <span>What is the video about?</span>
                <input value={topic} maxLength={LIMITS.topic} onChange={(e) => setTopic(e.target.value)} placeholder={cat.ideas[0]} />
              </label>
              <div className="chips">
                {cat.ideas.map((i) => (
                  <button key={i} type="button" className="chip" onClick={() => setTopic(i)}>
                    {i}
                  </button>
                ))}
              </div>
            </>
          )}

          {modeNow === 'link' && (
            <>
              <label className="field">
                <span>Link to an article or page</span>
                <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
              </label>
              <label className="field">
                <span>Focus (optional)</span>
                <input value={topic} maxLength={LIMITS.topic} onChange={(e) => setTopic(e.target.value)} placeholder="The part of the page to cover" />
              </label>
            </>
          )}

          {ai && modeNow !== 'own' && (
            <>
              <label className="field">
                <span>Your own angle or example (optional)</span>
                <input value={angle} maxLength={LIMITS.angle} onChange={(e) => setAngle(e.target.value)} placeholder="An opinion, classroom example or tip that makes this yours" />
              </label>
              <details>
                <summary>Add your notes</summary>
                <label className="field">
                  <span className="sr-only">Your notes</span>
                  <textarea rows={5} value={notes} maxLength={LIMITS.notes} onChange={(e) => setNotes(e.target.value)} placeholder="Paste lesson notes or facts the script should use" />
                </label>
              </details>
              <div className="row wrap">
                <span className="label">Length</span>
                <Segmented label="Length" value={length} onChange={setLength} options={[{ id: 30, label: 'About 30 sec' }, { id: 60, label: 'About 60 sec' }]} />
              </div>
            </>
          )}

          {modeNow === 'own' && (
            <>
              <label className="field">
                <span>Title (optional)</span>
                <input lang={lang} value={topic} maxLength={100} onChange={(e) => setTopic(e.target.value)} />
              </label>
              <label className="field">
                <span>Script</span>
                <textarea lang={lang} rows={8} value={own} maxLength={LIMITS.script} onChange={(e) => setOwn(e.target.value)} placeholder={lang === 'hi' ? 'अपनी स्क्रिप्ट यहाँ लिखें या पेस्ट करें' : 'Write or paste what will be said. About 75 words fills 30 seconds.'} />
                <small className="hint">{own.trim() ? own.trim().split(/\s+/).length : 0} words</small>
              </label>
            </>
          )}

          {error && <Notice kind="error">{error}</Notice>}

          {(ai || modeNow === 'own') && (
            <div className="row wrap">
              <button className="btn primary big" disabled={busy}>
                {busy ? <span className="spin" /> : <Icon name="sparkles" />}
                {busy ? (modeNow === 'own' ? 'Designing scenes…' : 'Researching and writing…') : modeNow === 'own' ? 'Create scenes' : 'Write my script'}
              </button>
              {busy && (
                <button type="button" className="btn" onClick={() => abort.current?.abort()}>
                  Cancel
                </button>
              )}
              {ai && !busy && <span className="hint">Your input is sent to Google Gemini. Costs about ₹{COST.script}.</span>}
            </div>
          )}
        </form>
      </div>
      <aside className="create-side">
        <p className="label">Sample: {cat.name}</p>
        <Preview key={demo.id} project={demo} timeline={demoTimeline} images={NO_IMAGES} getAudio={demoAudio} />
      </aside>
    </div>
  );
}
