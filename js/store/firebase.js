// Firebase store: Google sign-in + Firestore at users/{uid}/binders/{id}.
// Pockets are a map keyed by index; savePockets writes only the changed field
// paths (e.g. pockets.5.status), so edits from two devices don't overwrite each
// other. Size is never written down: it is worked out on read (normaliseBinder).
// Writes are not awaited for navigation: offline, Firestore only resolves them
// once the server confirms, but applies them locally straight away.
import { normaliseBinder } from '../lib/binder.js';
const V = '13.4.0';
const SDK = `https://www.gstatic.com/firebasejs/${V}`;

export async function createFirebaseStore(config) {
  const [{ initializeApp }, auth, fs] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);
  const app = initializeApp(config);
  const a = auth.getAuth(app);
  const db = fs.initializeFirestore(app, {
    localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
  });
  const uid = () => a.currentUser.uid;
  const col = () => fs.collection(db, 'users', uid(), 'binders');
  const ref = id => fs.doc(db, 'users', uid(), 'binders', id);
  const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);

  return {
    kind: 'firebase',
    async signIn() {
      const provider = new auth.GoogleAuthProvider();
      try {
        return (await auth.signInWithPopup(a, provider)).user;
      } catch (e) {
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment'].includes(e.code)) {
          return auth.signInWithRedirect(a, provider);
        }
        throw e;
      }
    },
    signOut: () => auth.signOut(a),
    onUser(cb) {
      return auth.onAuthStateChanged(a, u => cb(u ? { uid: u.uid, name: u.displayName || u.email } : null));
    },
    async listBinders() {
      const snap = await fs.getDocs(fs.query(col(), fs.orderBy('updatedAt', 'desc')));
      return snap.docs.map(d => normaliseBinder(d.data())).map((b, k) => ({ id: snap.docs[k].id, name: b.name, size: b.size }));
    },
    watchBinder(id, cb, onError) {
      return fs.onSnapshot(ref(id),
        d => cb(d.exists() ? normaliseBinder({ ...d.data(), id: d.id }) : null),
        err => { console.error(err); onError?.(err); });
    },
    async createBinder(binder) {
      const { id: _drop, ...data } = binder;
      const r = fs.doc(col());
      fs.setDoc(r, { ...data, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() }).catch(e => console.error(e));
      return r.id;
    },
    renameBinder: (id, name) => fs.updateDoc(ref(id), { name, updatedAt: fs.serverTimestamp() }),
    deleteBinder: id => fs.deleteDoc(ref(id)),
    savePockets(id, binder, changed) {
      const update = { updatedAt: fs.serverTimestamp() };
      for (const path of changed) update[`pockets.${path}`] = getPath(binder.pockets, path) ?? null;
      return fs.updateDoc(ref(id), update);
    },
  };
}
