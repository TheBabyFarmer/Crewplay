// Live mode: signs the player in anonymously and talks to Firebase Realtime
// Database. Each browser gets its own permanent player id (the Firebase uid);
// database.rules.json decides what that id may read and write.
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, push, onValue, query, orderByKey, limitToLast, connectDatabaseEmulator } from 'firebase/database';
import { WK } from '../week.js';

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
  // Reuse the saved anonymous player if this browser has one, else make one.
  const user = await new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });
  const uid = (user || (await signInAnonymously(auth)).user).uid;
  const R = p => ref(db, p);

  return {
    demo:false,
    uid: () => uid,
    // Returns null if the data is missing OR this player isn't allowed to see it.
    async get(p){ try{ return (await get(R(p))).val(); }catch(e){ if(denied(e)) return null; throw e; } },
    set:(p,v) => set(R(p),v),
    push:(p,v) => push(R(p),v),
    // Writes the whole crew; false if the code is already taken.
    async createCrew(code, data){ try{ await set(R('crews/'+code), data); return true; }catch(e){ if(denied(e)) return false; throw e; } },
    // Adds this player to a crew; false if no crew has that code.
    async joinCrew(code, member){ try{ await set(R(`crews/${code}/members/${uid}`), member); return true; }catch(e){ if(denied(e)) return false; throw e; } },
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
