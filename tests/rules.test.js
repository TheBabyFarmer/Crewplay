// Checks database.rules.json against the local Firebase emulator.
// Run with: npm run test:rules   (starts the emulator, runs this, stops it)
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, push, connectDatabaseEmulator } from 'firebase/database';

const cfg = { apiKey:'demo-key', projectId:'demo-crewplay', databaseURL:'http://127.0.0.1:9000/?ns=demo-crewplay-default-rtdb' };
const WK = 'wk20261130';
const CODE = 'T' + Math.random().toString(36).slice(2,7).toUpperCase();

async function player(name){
  const app = initializeApp(cfg, name + Math.random());
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true });
  const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000);
  const uid = (await signInAnonymously(auth)).user.uid;
  const r = p => ref(db, `crews/${CODE}${p}`);
  return { uid, r, db };
}
const ok = p => assert.doesNotReject(p);
const no = p => assert.rejects(p, /permission/i);
const member = name => ({ name, color:'#2340ff', joined:Date.now() });

let A, B, C;
before(async () => { [A, B, C] = await Promise.all([player('a'), player('b'), player('c')]); });

test('creating a crew', async () => {
  await ok(set(A.r(''), { name:'Rules test', created:Date.now(), members:{ [A.uid]:member('A') } }));
  await no(set(B.r(''), { name:'Hijack', created:Date.now(), members:{ [B.uid]:member('B') } }));
  await no(set(ref(B.db, 'crews/FAKE01'), { name:'x', created:1, members:{ [B.uid]:member('B'), [C.uid]:member('C') } }));
});

test('joining', async () => {
  await no(get(B.r('')));                                         // can't peek before joining
  await no(set(ref(B.db, `crews/NOPE99/members/${B.uid}`), member('B'))); // no such crew
  await ok(set(B.r(`/members/${B.uid}`), member('B')));
  await ok(get(B.r('')));
  await no(set(B.r(`/members/${A.uid}`), member('A')));            // can't take over someone else
  await no(get(C.r('')));                                         // outsiders still locked out
});

test('scores', async () => {
  await no(set(B.r(`/scores/${WK}/trivia/${A.uid}`), { score:10 }));
  await no(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:99999 }));
  await ok(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:3000, correct:8, at:1 }));
  await no(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:3100, correct:8, at:2 })); // one go per week
  await no(set(C.r(`/scores/${WK}/escape/${C.uid}`), { score:10 }));                  // not a member
});

test('chat and reactions', async () => {
  await no(push(B.r('/feed'), { type:'chat', mid:A.uid, text:'fake', at:1 }));
  const msg = await push(A.r('/feed'), { type:'chat', mid:A.uid, text:'hi', at:1 });
  await ok(set(B.r(`/feed/${msg.key}/r/fire/${B.uid}`), true));
  await ok(set(B.r(`/feed/${msg.key}/r/fire/${B.uid}`), null));
  await no(set(B.r(`/feed/${msg.key}/r/fire/${A.uid}`), true));
  await no(set(B.r(`/feed/${msg.key}/text`), 'edited'));
});

test('drawings and guesses', async () => {
  const img = 'data:image/jpeg;base64,AAAA';
  await ok(set(A.r(`/drawings/${WK}/${A.uid}`), { prompt:'sun', img, at:1 }));
  await no(set(A.r(`/guesses/${WK}/${A.uid}/${A.uid}`), { guess:'sun', correct:true, at:1 })); // own drawing
  await no(set(B.r(`/guesses/${WK}/${B.uid}/${A.uid}`), { guess:'sun', correct:true, at:1 })); // as someone else
  await ok(set(B.r(`/guesses/${WK}/${A.uid}/${B.uid}`), { guess:'sun', correct:true, at:1 }));
  await no(set(B.r(`/guesses/${WK}/${A.uid}/${B.uid}`), { guess:'sun', correct:true, at:2 })); // one guess only
});

test('everything else is closed', async () => {
  await no(get(ref(A.db, 'crews')));          // can't list every crew
  await no(set(ref(A.db, 'junk'), 1));
  await no(set(A.r('/junk'), 1));
});


