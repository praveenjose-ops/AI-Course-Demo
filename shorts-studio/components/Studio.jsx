'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getCategory } from '../lib/categories.mjs';
import { THEMES } from '../lib/render.mjs';
import { deleteProject, listProjects, saveProject } from '../lib/store.mjs';
import Create from './Create.jsx';
import Editor from './Editor.jsx';
import { Icon, Notice } from './ui.jsx';

export default function Studio() {
  const [status, setStatus] = useState(null);
  const [view, setView] = useState('create');
  const [project, setProject] = useState(null);
  const [saved, setSaved] = useState([]);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const pending = useRef(null);

  const refresh = useCallback(() => listProjects().then(setSaved, () => setError('This browser is blocking storage, so videos can’t be saved.')), []);

  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then(setStatus, () => setStatus({ ai: false, reason: 'offline' }));
    refresh();
  }, [refresh]);

  const flush = useCallback(() => {
    const p = pending.current;
    pending.current = null;
    return p ? saveProject(p).catch(() => setError('Your latest changes could not be saved. Browser storage may be full.')) : Promise.resolve();
  }, []);

  useEffect(() => {
    if (!project) return;
    pending.current = project;
    const t = setTimeout(flush, 400);
    return () => clearTimeout(t);
  }, [project, flush]);

  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [flush]);

  const go = async (v) => {
    await flush();
    await refresh();
    setProject(null);
    setConfirm(null);
    setView(v);
    window.scrollTo(0, 0);
  };
  const open = (p) => {
    pending.current = p;
    flush().then(refresh);
    setProject(p);
    setView('edit');
    window.scrollTo(0, 0);
  };

  return (
    <>
      <header className="top">
        <button type="button" className="brand" onClick={() => go('create')}>
          <span className="logo">
            <Icon name="play" size={16} />
          </span>
          Gyaan Shorts
        </button>
        <nav className="row tight">
          <button type="button" className={`btn ghost ${view === 'create' ? 'active' : ''}`} onClick={() => go('create')}>
            <Icon name="plus" size={16} /> New
          </button>
          <button type="button" className={`btn ghost ${view === 'library' ? 'active' : ''}`} onClick={() => go('library')}>
            <Icon name="folder" size={16} /> My videos{saved.length ? ` (${saved.length})` : ''}
          </button>
        </nav>
      </header>
      <main>
        {status && !status.ai && view === 'create' && (
          <Notice>
            <strong>Sample mode.</strong>{' '}
            {status.reason === 'no-access'
              ? 'AI generation only works when this app is published privately.'
              : status.reason === 'offline'
                ? 'The server could not be reached.'
                : 'Add a Gemini API key to generate scripts, voiceovers and images on any topic.'}
          </Notice>
        )}
        {error && (
          <Notice kind="error" onClose={() => setError('')}>
            {error}
          </Notice>
        )}
        {view === 'create' && <Create ai={!!status?.ai} onCreate={open} />}
        {view === 'edit' && project && <Editor key={project.id} project={project} setProject={setProject} ai={!!status?.ai} onBack={() => go('library')} />}
        {view === 'library' && (
          <section className="library">
            <h1>My videos</h1>
            <p className="hint">Videos are saved in this browser only.</p>
            {saved.length === 0 ? (
              <div className="panel empty">
                <p>You haven’t made a video yet.</p>
                <button type="button" className="btn primary" onClick={() => go('create')}>
                  Create your first Short
                </button>
              </div>
            ) : (
              <div className="lib-grid">
                {saved.map((p) => {
                  const c = getCategory(p.category);
                  const th = THEMES[p.theme] || THEMES.ocean;
                  return (
                    <div key={p.id} className="panel lib">
                      <button type="button" className="lib-open" onClick={() => open(p)}>
                        <span className="lib-art" style={{ background: th.bg2, color: th.accent }}>
                          <Icon name={c.icon} size={28} />
                        </span>
                        <span>
                          <strong lang={p.lang}>{p.title || 'Untitled'}</strong>
                          <small>
                            {c.name} · {p.lang === 'hi' ? 'हिन्दी' : 'English'} · {new Date(p.updated).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                          </small>
                        </span>
                      </button>
                      {confirm === p.id ? (
                        <div className="row tight">
                          <button
                            type="button"
                            className="btn small rec"
                            onClick={async () => {
                              await deleteProject(p);
                              setConfirm(null);
                              refresh();
                            }}
                          >
                            Delete
                          </button>
                          <button type="button" className="btn small" onClick={() => setConfirm(null)}>
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="icon-btn" aria-label={`Delete ${p.title}`} onClick={() => setConfirm(p.id)}>
                          <Icon name="trash" size={16} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>
    </>
  );
}
