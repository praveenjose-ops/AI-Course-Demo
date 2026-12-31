// Projects and their media are kept in this browser's IndexedDB.

let dbp;
function db() {
  dbp ||= new Promise((resolve, reject) => {
    const r = indexedDB.open('gyaan-shorts', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('projects', { keyPath: 'id' });
      r.result.createObjectStore('media');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  return dbp;
}

async function run(store, mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export const listProjects = async () => (await run('projects', 'readonly', (s) => s.getAll())).sort((a, b) => b.updated - a.updated);
export const saveProject = (p) => run('projects', 'readwrite', (s) => s.put(p));
export const putMedia = (id, blob) => run('media', 'readwrite', (s) => s.put(blob, id));
export const getMedia = (id) => run('media', 'readonly', (s) => s.get(id));

export function mediaIds(p) {
  return p.scenes.flatMap((s) => [s.image?.id, s.voice?.main?.id, s.voice?.reveal?.id]).filter(Boolean);
}

export async function deleteProject(p) {
  await run('projects', 'readwrite', (s) => s.delete(p.id));
  await run('media', 'readwrite', (s) => {
    for (const id of mediaIds(p)) s.delete(id);
  });
}
