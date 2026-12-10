// Live mode: signs players in (Google or an emailed link) and talks to Firebase
// Realtime Database. Each person has one permanent player id (the Firebase uid);
// database.rules.json decides what that id may read and write.
import { initializeApp } from 'firebase/app';
import {
  getAuth, onAuthStateChanged, connectAuthEmulator, signOut, signInAnonymously,
  GoogleAuthProvider, signInWithPopup, linkWithPopup, signInWithCredential,
  sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, linkWithCredential, EmailAuthProvider,
} from 'firebase/auth';
import { getDatabase, ref, get, set, push, update, onValue, query, orderByKey, limitToLast, connectDatabaseEmulator } from 'firebase/database';
import { WK } from '../week.js';
import { LS } from '../util.js';

// What each phone keeps in sync with the database:
// - WHOLE: small parts, synced in full (all-time scores power the Season leaderboard).
// - WEEKLY: big per-week game data (pictures, game boards). Only this week is synced.
//   Any new game that stores large data per week should be added here.
// - The chat feed: only the latest FEED_LIMIT messages.
// Everything older stays saved in the database; it just isn't downloaded on every open.
export const WHOLE = ['name', 'created', 'members', 'scores', 'guesses'];
export const WEEKLY = ['drawings'];
export const FEED_LIMIT = 80;

const denied = e => /permission.denied/i.test(e?.code || e?.message || '');

export async function fbStore(cfg, { emulator = false, name } = {}){
  const app = initializeApp(cfg, name);   // `name` lets tests run several players at once
  const auth = getAuth(app);
  const db = getDatabase(app);
  if(emulator){
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
  }
  // Wait for Firebase to restore whoever was signed in on this browser last time.
  await new Promise(res => { const off = onAuthStateChanged(auth, () => { off(); res(); }); });
  const R = p => ref(db, p);
  const uid = () => auth.currentUser?.uid;
  const isAnon = () => !!auth.currentUser?.isAnonymous;
  // Players from before sign-in existed have an "anonymous" id. Signing in upgrades
  // that same id (linking), so their crews and scores come with them. If the Google
  // account or email already has a Crewplay profile, we switch to that one instead.
  const inUse = e => /credential-already-in-use|email-already-in-use|provider-already-linked/.test(e?.code || '');

  return {
    demo:false,
    auth,   // for tests only
    uid,
    // null = nobody signed in. `anonymous` = an old pre-sign-in player who still needs to sign in.
    account: () => auth.currentUser && { uid: uid(), anonymous: isAnon(), email: auth.currentUser.email },

    async signInGoogle(){
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      if(!isAnon()) return signInWithPopup(auth, provider);
      try{ return await linkWithPopup(auth.currentUser, provider); }
      catch(e){ if(!inUse(e)) throw e; return signInWithCredential(auth, GoogleAuthProvider.credentialFromError(e)); }
    },
    // Emails a one-tap sign-in link that comes back to this page.
    async sendEmailLink(email){
      await sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
      LS.set('cp_email', email);
    },
    // True when this page was opened from a sign-in email.
    emailLinkPending: () => isSignInWithEmailLink(auth, location.href),
    rememberedEmail: () => LS.get('cp_email'),
    async finishEmailLink(email){
      const href = location.href;
      if(isAnon()){
        try{ await linkWithCredential(auth.currentUser, EmailAuthProvider.credentialWithLink(email, href)); }
        catch(e){ if(!inUse(e)) throw e; await signInWithEmailLink(auth, email, href); }
      } else await signInWithEmailLink(auth, email, href);
      LS.set('cp_email', null);
    },
    signOut: () => signOut(auth),
    // Emulator only: make an old-style anonymous player, to test upgrading them.
    testAnon: emulator ? () => signInAnonymously(auth) : undefined,
    // Emulator only: sign in with a fake Google account (same upgrade rules as the real button).
    testGoogle: emulator ? async sub => {
      const cred = GoogleAuthProvider.credential(JSON.stringify({ sub, email:`${sub}@example.com`, email_verified:true }));
      if(!isAnon()) return signInWithCredential(auth, cred);
      try{ return await linkWithCredential(auth.currentUser, cred); }
      catch(e){ if(!inUse(e)) throw e; return signInWithCredential(auth, cred); }
    } : undefined,

    // Returns null if the data is missing OR this player isn't allowed to see it.
    async get(p){ try{ return (await get(R(p))).val(); }catch(e){ if(denied(e)) return null; throw e; } },
    set:(p,v) => set(R(p),v),
    push:(p,v) => push(R(p),v),
    // Several places at once: all of them change, or none do.
    update: map => update(ref(db), map),
    // Creates a crew and makes it this player's crew; false if refused (code taken).
    async createCrew(code, data){ try{ await update(ref(db), { [`crews/${code}`]: data, [`users/${uid()}/crew`]: code }); return true; }catch(e){ if(denied(e)) return false; throw e; } },
    // Joins a crew; false if refused (no such crew, wrong turf, or already in a crew).
    async joinCrew(code, member){ try{ await update(ref(db), { [`crews/${code}/members/${uid()}`]: member, [`users/${uid()}/crew`]: code }); return true; }catch(e){ if(denied(e)) return false; throw e; } },
    // Leaves the crew: removes you from it and clears your profile's crew together.
    leaveCrew: code => update(ref(db), { [`crews/${code}/members/${uid()}`]: null, [`users/${uid()}/crew`]: null }),
    // Keeps the crew in sync, piece by piece, so opening the app stays fast as history grows.
    sub(code, cb){
      const parts = {}, loaded = new Set(), offs = [];
      const total = WHOLE.length + WEEKLY.length + 1;
      let gone = false, queued = false;
      const emit = () => {
        if(gone || loaded.size < total || queued) return;
        queued = true;   // several parts often change together: send one update
        queueMicrotask(() => { queued = false; if(!gone) cb(parts.name == null ? null : structuredClone(parts)); });
      };
      const listen = (q, put) => offs.push(onValue(q,
        s => { put(s.val()); loaded.add(q); emit(); },
        () => { if(!gone){ gone = true; cb(null); } }));   // removed from the crew

      for(const k of WHOLE) listen(R(`crews/${code}/${k}`), v => { parts[k] = v; });
      for(const k of WEEKLY){ const q = R(`crews/${code}/${k}/${WK}`); listen(q, v => { parts[k] = v ? { [WK]: v } : null; }); }
      listen(query(R(`crews/${code}/feed`), orderByKey(), limitToLast(FEED_LIMIT)), v => { parts.feed = v; });
      return () => { gone = true; offs.forEach(off => off()); };
    },
  };
}
