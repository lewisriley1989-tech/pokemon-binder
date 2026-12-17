// Picks the store: demo (in memory) for #demo links or before Firebase is set up.
import { firebaseConfig } from '../firebase-config.js';
import { createMemoryStore } from './memory.js';

let storePromise = null;

export const isDemo = () => location.hash.startsWith('#demo') || firebaseConfig.apiKey.startsWith('PASTE');

export function getStore() {
  storePromise ??= isDemo()
    ? Promise.resolve(createMemoryStore())
    : import('./firebase.js').then(m => m.createFirebaseStore(firebaseConfig));
  return storePromise;
}
