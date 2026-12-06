// Live mode: signs the player in anonymously and talks to Firebase Realtime
// Database. Each browser gets its own permanent player id (the Firebase uid);
// database.rules.json decides what that id may read and write.
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, onAuthStateChanged, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, push, onValue, connectDatabaseEmulator } from 'firebase/database';

const denied = e => /permission.denied/i.test(e?.code || e?.message || '');

export async function fbStore(cfg, { emulator = false } = {}){
  const app = initializeApp(cfg);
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
    sub(code, cb){ return onValue(R('crews/'+code), s => cb(s.val()), () => cb(null)); },
  };
}
