// Firebase store: Google sign-in + Firestore at users/{uid}/binders/{id}.
// Pockets are a map keyed by index; savePockets writes only the changed
// pockets by field path, so two devices editing different pockets never clash.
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
  let user = null;
  auth.onAuthStateChanged(a, u => { user = u; });

  const col = () => fs.collection(db, 'users', user.uid, 'binders');
  const ref = id => fs.doc(db, 'users', user.uid, 'binders', id);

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
      return snap.docs.map(d => ({ id: d.id, name: d.data().name, size: d.data().size }));
    },
    watchBinder(id, cb) {
      return fs.onSnapshot(ref(id), d => cb(d.exists() ? { ...d.data(), id: d.id } : null));
    },
    async createBinder(binder) {
      const { id: _drop, ...data } = binder;
      const d = await fs.addDoc(col(), { ...data, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
      return d.id;
    },
    renameBinder: (id, name) => fs.updateDoc(ref(id), { name, updatedAt: fs.serverTimestamp() }),
    deleteBinder: id => fs.deleteDoc(ref(id)),
    savePockets(id, binder, changed) {
      const update = { size: binder.size, updatedAt: fs.serverTimestamp() };
      for (const i of changed) update[`pockets.${i}`] = binder.pockets[i];
      return fs.updateDoc(ref(id), update);
    },
  };
}
