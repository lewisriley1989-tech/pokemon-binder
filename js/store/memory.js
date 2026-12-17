// In-memory store: used for demo mode and tests. Same interface as the Firebase store.
// savePockets writes field paths exactly like Firestore's updateDoc does, so the
// tests see the same merging behaviour as the real database.
import { normaliseBinder } from '../lib/binder.js';

const clone = v => structuredClone(v);
const getPath = (obj, parts) => parts.reduce((o, k) => o?.[k], obj);
function setPath(obj, parts, value) {
  let o = obj;
  for (const k of parts.slice(0, -1)) {
    if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
    o = o[k];
  }
  o[parts.at(-1)] = clone(value);
}

export function createMemoryBackend() {
  return { binders: new Map(), watchers: new Map(), nextId: 1 };
}

export function createMemoryStore(backend = createMemoryBackend()) {
  let user = null;
  const userCbs = new Set();
  const emitUser = () => userCbs.forEach(cb => cb(user));
  const notify = id => {
    const b = backend.binders.get(id);
    (backend.watchers.get(id) || new Set()).forEach(cb => cb(b ? normaliseBinder(clone(b)) : null));
  };

  return {
    kind: 'memory',
    async signIn() { user = { uid: 'demo', name: 'Demo collector' }; emitUser(); return user; },
    async signOut() { user = null; emitUser(); },
    onUser(cb) { userCbs.add(cb); cb(user); return () => userCbs.delete(cb); },

    async listBinders() {
      return [...backend.binders.values()]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(b => normaliseBinder(b))
        .map(({ id, name, size }) => ({ id, name, size }));
    },
    watchBinder(id, cb) {
      if (!backend.watchers.has(id)) backend.watchers.set(id, new Set());
      backend.watchers.get(id).add(cb);
      const b = backend.binders.get(id);
      cb(b ? normaliseBinder(clone(b)) : null);
      return () => backend.watchers.get(id)?.delete(cb);
    },
    async createBinder(binder) {
      const id = 'b' + backend.nextId++;
      backend.binders.set(id, { ...clone(binder), id, updatedAt: Date.now() });
      return id;
    },
    async renameBinder(id, name) {
      const b = backend.binders.get(id);
      if (b) { b.name = name; b.updatedAt = Date.now(); notify(id); }
    },
    async deleteBinder(id) { backend.binders.delete(id); notify(id); },
    async savePockets(id, binder, changed) {
      const b = backend.binders.get(id);
      if (!b) throw new Error('Binder not found');
      for (const path of changed) {
        const parts = path.split('.');
        setPath(b.pockets, parts, getPath(binder.pockets, parts) ?? null);
      }
      b.updatedAt = Date.now();
      notify(id);
    },
  };
}
