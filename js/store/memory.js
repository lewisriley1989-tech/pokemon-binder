// In-memory store: used for demo mode and tests. Same interface as the Firebase store.
// Pockets are merged per index, like Firestore field-path updates.

const clone = v => structuredClone(v);

export function createMemoryBackend() {
  return { binders: new Map(), watchers: new Map(), nextId: 1 };
}

export function createMemoryStore(backend = createMemoryBackend()) {
  let user = null;
  const userCbs = new Set();
  const emitUser = () => userCbs.forEach(cb => cb(user));
  const notify = id => {
    const b = backend.binders.get(id);
    (backend.watchers.get(id) || new Set()).forEach(cb => cb(b ? clone(b) : null));
  };

  return {
    kind: 'memory',
    async signIn() { user = { uid: 'demo', name: 'Demo collector' }; emitUser(); return user; },
    async signOut() { user = null; emitUser(); },
    onUser(cb) { userCbs.add(cb); cb(user); return () => userCbs.delete(cb); },

    async listBinders() {
      return [...backend.binders.values()]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map(({ id, name, size }) => ({ id, name, size }));
    },
    watchBinder(id, cb) {
      if (!backend.watchers.has(id)) backend.watchers.set(id, new Set());
      backend.watchers.get(id).add(cb);
      const b = backend.binders.get(id);
      cb(b ? clone(b) : null);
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
      for (const i of changed) b.pockets[i] = clone(binder.pockets[i]);
      b.size = Math.max(b.size, binder.size);
      b.updatedAt = Date.now();
      notify(id);
    },
  };
}
