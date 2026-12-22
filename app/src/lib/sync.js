import { useCallback, useEffect, useRef, useState } from 'react';

// סנכרון בענן (Firebase). אותו פרויקט ואותו מסמך כמו בגרסה הישנה,
// לכן שתי הגרסאות רואות בדיוק את אותם נתונים.
// הקונפיגורציה של אפליקציית ווב היא ציבורית מעצם טבעה. האבטחה נשענת על
// כללי Firestore והגבלת האימייל, לא על הסתרת המפתח.
const FB_CONFIG = {
  apiKey: 'AIzaSyBfACiMAAdY44FMn5C6SdqNDl-8dQ-O5_M',
  authDomain: 'healthy-tasty-47b32.firebaseapp.com',
  projectId: 'healthy-tasty-47b32',
  storageBucket: 'healthy-tasty-47b32.firebasestorage.app',
  messagingSenderId: '248806161639',
  appId: '1:248806161639:web:2e70a59b4636d9aef5f642',
};
export const SYNC_EMAIL = 'pycr5685@gmail.com';
const SYNC_KEYS = ['products', 'packs', 'bundles', 'ledger', 'opening'];

const localJson = (d, k) => (k === 'opening' ? String(d.opening) : JSON.stringify(d[k]));
const isEmpty = (d, k) => (k === 'opening' ? !d.opening : !d[k].length);

// store = ערכת הנתונים מ-useData
export function useSync(store) {
  const [status, setStatus] = useState('לא מחובר');
  const [signedIn, setSignedIn] = useState(false);
  const S = useRef({ fb: null, user: null, ready: false, applying: false, timers: {} });
  const storeRef = useRef(store);
  storeRef.current = store;

  const write = useCallback(k => {
    const s = S.current;
    return s.fb.fs.setDoc(
      s.fb.ref,
      { [k]: localJson(storeRef.current.ref.current, k), ['t_' + k]: Date.now() },
      { merge: true }
    );
  }, []);

  const push = useCallback(k => {
    const s = S.current;
    if (!s.fb || !s.user || !s.ready || s.applying) return;
    clearTimeout(s.timers[k]);
    s.timers[k] = setTimeout(() => {
      write(k).then(() => setStatus('מסונכרן ✓')).catch(() => setStatus('השמירה בענן נכשלה, בדוק חיבור'));
    }, 400);
  }, [write]);

  useEffect(() => {
    store.pushRef.current = push;
    return () => { store.pushRef.current = null; };
  }, [push, store.pushRef]);

  const start = useCallback(() => {
    const s = S.current;
    const fb = s.fb;
    s.ready = false;
    if (fb.unsub) fb.unsub();
    setStatus('מתחבר…');
    fb.unsub = fb.fs.onSnapshot(fb.ref, snap => {
      if (snap.metadata.hasPendingWrites) return;
      const cloudData = snap.exists() ? snap.data() : {};
      const first = !s.ready;
      s.applying = true;
      try {
        SYNC_KEYS.forEach(k => {
          const cloud = cloudData[k];
          const cur = storeRef.current.ref.current;
          if (typeof cloud === 'string') {
            if (cloud !== localJson(cur, k)) storeRef.current.applyCloud(k, cloud);
          } else if (first && !isEmpty(cur, k)) {
            write(k).catch(() => {});
          }
        });
      } catch (e) { /* ignore */ }
      s.applying = false;
      s.ready = true;
      setStatus('מסונכרן ✓ (' + new Date().toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) + ')');
    }, err => {
      setStatus(err && err.code === 'permission-denied' ? 'אין הרשאה, בדוק את הכללים ב-Firebase' : 'שגיאה בחיבור לענן');
    });
  }, [write]);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const [appM, authM, fs] = await Promise.all([
          import('firebase/app'), import('firebase/auth'), import('firebase/firestore'),
        ]);
        if (dead) return;
        const app = appM.initializeApp(FB_CONFIG);
        const auth = authM.getAuth(app);
        const db = fs.initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
        const s = S.current;
        s.fb = { auth, authM, fs, ref: fs.doc(db, 'sync', 'main'), unsub: null };
        authM.onAuthStateChanged(auth, user => {
          if (user && (user.email || '').toLowerCase() !== SYNC_EMAIL) {
            authM.signOut(auth);
            setStatus('החשבון הזה לא מורשה');
            return;
          }
          s.user = user;
          setSignedIn(!!user);
          if (user) start();
          else {
            if (s.fb.unsub) { s.fb.unsub(); s.fb.unsub = null; }
            s.ready = false;
            setStatus('לא מחובר');
          }
        });
      } catch (e) {
        setStatus('לא זמין (אין חיבור?)');
      }
    })();
    return () => { dead = true; };
  }, [start]);

  const toggle = useCallback(() => {
    const s = S.current;
    if (!s.fb) { setStatus('לא זמין (אין חיבור?)'); return; }
    if (s.user) { s.fb.authM.signOut(s.fb.auth); return; }
    const provider = new s.fb.authM.GoogleAuthProvider();
    provider.setCustomParameters({ login_hint: SYNC_EMAIL });
    s.fb.authM.signInWithPopup(s.fb.auth, provider).catch(e => {
      setStatus(e && e.code === 'auth/unauthorized-domain' ? 'הדומיין לא מאושר ב-Firebase' : 'ההתחברות נכשלה');
    });
  }, []);

  return { status, signedIn, toggle };
}
