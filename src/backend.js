// Lapisan data: Firebase Auth (email/password) + Firestore dengan cache offline.
// API sederhana: db.doc(path).set(data, merge)/delete/get/onSnapshot, db.collection(path).onSnapshot
import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signOut
} from 'firebase/auth';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, setDoc, deleteDoc, getDoc, onSnapshot, serverTimestamp, increment, deleteField
} from 'firebase/firestore';

// Konfigurasi aplikasi web Firebase (proyek arisan-2026). Ini bukan rahasia:
// keamanan data dijaga oleh aturan Firestore (firestore.rules).
const firebaseConfig = {
  apiKey: 'AIzaSyAFjd-lYbVoKKjHzuEgrBiJQyEGgW_6yN0',
  authDomain: 'arisan-2026.firebaseapp.com',
  projectId: 'arisan-2026',
  storageBucket: 'arisan-2026.firebasestorage.app',
  messagingSenderId: '808700830027',
  appId: '1:808700830027:web:c5d7532c926c9309da88ce'
};

export function createBackend() {
  const app = initializeApp(firebaseConfig);
  let fs;
  try {
    fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch (e) {
    fs = initializeFirestore(app, {});
  }
  const auth = getAuth(app);
  auth.languageCode = 'id';

  const wrapDoc = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: s.metadata });
  const D = p => ({
    set: (v, merge = true) => setDoc(doc(fs, p), v, { merge }),
    delete: () => deleteDoc(doc(fs, p)),
    get: () => getDoc(doc(fs, p)).then(wrapDoc),
    onSnapshot: (cb, err) => onSnapshot(doc(fs, p), { includeMetadataChanges: true }, s => cb(wrapDoc(s)), err),
  });
  const C = p => ({
    onSnapshot: (cb, err) => onSnapshot(collection(fs, p), { includeMetadataChanges: true }, s => cb({ docs: s.docs.map(wrapDoc), metadata: s.metadata }), err),
  });
  // ts: jam server; inc: tambah/kurang dihitung di server (aman bila dua HP menekan bersamaan); del: hapus satu kolom
  const db = { doc: D, collection: C, ts: () => serverTimestamp(), inc: n => increment(n), del: () => deleteField() };

  const who = u => u && { email: u.email, emailVerified: u.emailVerified };
  const A = {
    onChange: cb => onAuthStateChanged(auth, u => cb(who(u))),
    signIn: (e, p) => signInWithEmailAndPassword(auth, e, p),
    signUp: async (e, p) => { const r = await createUserWithEmailAndPassword(auth, e, p); await sendEmailVerification(r.user); },
    sendVerify: () => sendEmailVerification(auth.currentUser),
    reset: e => sendPasswordResetEmail(auth, e),
    // Muat ulang status verifikasi dan perbarui token supaya aturan keamanan melihatnya
    refresh: async () => { const u = auth.currentUser; if (!u) return null; await u.reload(); await u.getIdToken(true); return who(auth.currentUser); },
    signOut: () => signOut(auth),
  };
  return { db, auth: A };
}
