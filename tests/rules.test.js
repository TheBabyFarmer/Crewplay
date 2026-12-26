// Checks database.rules.json against the local Firebase emulator.
// Run with: npm run test:emulator   (starts the emulator, runs this, stops it)
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCredential, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth';
import { getDatabase, ref, get, set, push, update, connectDatabaseEmulator } from 'firebase/database';

const cfg = { apiKey:'demo-key', projectId:'demo-crewplay', databaseURL:'http://127.0.0.1:9000/?ns=demo-crewplay-default-rtdb' };
const WK = 'wk20261130';
const CODE = 'T' + Math.random().toString(36).slice(2,7).toUpperCase();
const LEGACY = 'L' + Math.random().toString(36).slice(2,7).toUpperCase();

// A player signed in with a (fake, emulator-only) Google account. `profile: false` = no profile yet.
async function player(name, { anonymous = false, profile = true } = {}){
  const app = initializeApp(cfg, name + Math.random());
  const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings:true });
  const db = getDatabase(app); connectDatabaseEmulator(db, '127.0.0.1', 9000);
  const sub = name + Math.random().toString(36).slice(2);
  const { user } = anonymous ? await signInAnonymously(auth)
    : await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email:`${sub}@example.com`, email_verified:true })));
  const p = { uid:user.uid, db, name, r: path => ref(db, `crews/${CODE}${path}`), me: path => ref(db, `users/${user.uid}${path}`) };
  if(profile) await set(p.me(''), { name, color:'#2340ff', turf:'townsville', created:Date.now() });
  return p;
}
const ok = p => assert.doesNotReject(p);
const no = p => assert.rejects(p, /permission/i);
const member = name => ({ name, color:'#2340ff', joined:Date.now() });
// Joining, creating and leaving write the player's profile and the crew together.
const joinAs = (P, code, name = P.name) => update(ref(P.db), { [`users/${P.uid}/crew`]: code, [`crews/${code}/members/${P.uid}`]: member(name) });
const createAs = (P, code, extra = {}) => update(ref(P.db), { [`users/${P.uid}/crew`]: code, [`crews/${code}`]: { name:'Crew '+code, turf:'townsville', created:Date.now(), members:{ [P.uid]:member(P.name) }, ...extra } });
const leaveAs = (P, code) => update(ref(P.db), { [`users/${P.uid}/crew`]: null, [`crews/${code}/members/${P.uid}`]: null });

let A, B, C, Anon, NoProfile;
before(async () => {
  [A, B, C, Anon, NoProfile] = await Promise.all([player('A'), player('B'), player('C'), player('Old', { anonymous:true, profile:false }), player('New', { profile:false })]);
});

test('profiles', async () => {
  await no(set(ref(Anon.db, `users/${Anon.uid}`), { name:'Old', color:'#2340ff', turf:'townsville', created:1 }));  // must sign in properly first
  await no(set(NoProfile.me(''), { name:'New', color:'#2340ff', turf:'brisbane', created:1 }));                    // not a turf yet
  await no(set(NoProfile.me(''), { name:'New', color:'blue', turf:'townsville', created:1 }));                     // colour must be hex
  await ok(set(NoProfile.me(''), { name:'New', color:'#2340ff', turf:'townsville', created:1 }));
  await ok(set(A.me('/color'), '#ff5a4e'));                         // can change colour
  await no(set(A.me('/turf'), 'brisbane'));                         // turf is locked once chosen
  await no(get(ref(A.db, `users/${B.uid}`)));                       // can't read other people's profiles
  await no(set(ref(A.db, `users/${B.uid}/name`), 'hacked'));        // or change them
});

test('creating a crew', async () => {
  await no(createAs(A, CODE, { turf:null }));                                     // must have a turf
  await no(update(ref(A.db), { [`crews/${CODE}`]: { name:'x', turf:'townsville', created:1, members:{ [A.uid]:member('A') } } })); // profile must point at it
  await no(set(ref(Anon.db, 'crews/ANON01'), { name:'x', turf:'townsville', created:1, members:{ [Anon.uid]:member('Old') } })); // no profile
  await ok(createAs(A, CODE));
  await no(createAs(B, CODE));                                                    // code taken
  await no(update(ref(B.db), { [`users/${B.uid}/crew`]: 'FAKE01', [`crews/FAKE01`]: { name:'x', turf:'townsville', created:1, members:{ [B.uid]:member('B'), [C.uid]:member('C') } } }));
  await no(set(A.r('/turf'), 'brisbane'));                                        // crew turf is locked too
  await no(createAs(A, 'SECOND'));                                                // one crew at a time
});

test('joining', async () => {
  await no(get(B.r('')));                                           // can't peek before joining
  await no(joinAs(B, 'NOPE99'));                                    // no such crew
  await no(set(B.r(`/members/${B.uid}`), member('B')));             // profile must point at the crew too
  await no(joinAs(B, CODE, 'Someone else'));                        // name must match your profile
  await ok(joinAs(B, CODE));
  await ok(get(B.r('')));
  await no(set(B.r(`/members/${A.uid}`), member('A')));              // can't take over someone else
  await no(get(C.r('')));                                           // outsiders still locked out
  await no(joinAs(Anon, CODE, 'Old'));                              // must have a profile
});

test('one crew at a time: leave before joining another', async () => {
  const OTHER = 'O' + Math.random().toString(36).slice(2,7).toUpperCase();
  await ok(createAs(C, OTHER));
  await no(joinAs(B, OTHER));                                       // B is already in a crew
  await no(set(B.me('/crew'), OTHER));                              // can't just repoint the profile
  await no(set(C.r(`/members/${B.uid}`), null));                    // can't remove someone else
  await ok(leaveAs(B, CODE));
  await no(get(B.r('')));                                           // gone means gone
  await ok(joinAs(B, OTHER));
  await ok(leaveAs(B, OTHER));
  await ok(joinAs(B, CODE));                                        // back again for the tests below
});

test('crews from before turfs get their turf set once, by a member', async () => {
  // Make a crew the old way (no turf), using the emulator's admin override.
  const url = `http://127.0.0.1:9000/crews/${LEGACY}.json?ns=demo-crewplay-default-rtdb`;
  const res = await fetch(url, { method:'PUT', headers:{ Authorization:'Bearer owner' },
    body: JSON.stringify({ name:'Legacy', created:1, members:{ [A.uid]:member('A') } }) });
  assert.equal(res.status, 200);
  await ok(leaveAs(B, CODE));
  await no(joinAs(B, LEGACY));                                                  // can't join until it has a turf
  await no(set(ref(C.db, `crews/${LEGACY}/turf`), 'townsville'));             // non-members can't set it
  await ok(set(ref(A.db, `crews/${LEGACY}/turf`), 'townsville'));             // a member sets it to their turf
  await no(set(ref(A.db, `crews/${LEGACY}/turf`), null));                     // then it's locked
  await ok(joinAs(B, LEGACY));                                                  // and locals can join
  await ok(leaveAs(B, LEGACY)); await ok(joinAs(B, CODE));
});

test('scores', async () => {
  await no(set(B.r(`/scores/${WK}/trivia/${A.uid}`), { score:10 }));
  await no(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:99999 }));
  await ok(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:3000, correct:8, at:1 }));
  await no(set(B.r(`/scores/${WK}/trivia/${B.uid}`), { score:3100, correct:8, at:2 })); // first score only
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

test('renaming yourself updates your crews', async () => {
  await ok(set(B.me('/name'), 'Bee'));
  await ok(update(B.r(`/members/${B.uid}`), { name:'Bee' }));
  await no(update(B.r(`/members/${B.uid}`), { name:'Not my name' }));
});

test('everything else is closed', async () => {
  await no(get(ref(A.db, 'crews')));          // can't list every crew
  await no(get(ref(A.db, 'users')));          // or every player
  await no(set(ref(A.db, 'junk'), 1));
  await no(set(A.r('/junk'), 1));
});

// Weekly content: written by the upload script (which skips the rules) or by an admin.
// `owner` writes straight to the emulator, the way the upload script writes to the real database.
const asOwner = (path, val) => fetch(`http://127.0.0.1:9000/${path}.json?ns=demo-crewplay-default-rtdb`,
  { method:'PUT', headers:{ Authorization:'Bearer owner' }, body:JSON.stringify(val) }).then(r => assert.ok(r.ok));
const weekSet = (wk, opens) => ({ week:wk, status:'draft', opensAt:opens, trivia:[{ q:'q', a:'a', wrong:['b','c','d'] }], puzzles:[{ q:'r', a:['x'], h:'h' }], words:['a'] });

test('weekly content: only opened weeks can be read, only admins can edit', async () => {
  const past = 'wk20200106', future = 'wk20990105';
  await asOwner(`content/${past}`, { ...weekSet(past, 1), trivia:[{ q:'q', a:'a', wrong:['b','c','d'] }] });
  await asOwner(`content/${future}`, { ...weekSet(future, Date.now() + 864e5 * 365), trivia:[{ q:'q', a:'a', wrong:['b','c','d'] }] });
  await ok(get(ref(A.db, `content/${past}`)));          // an opened week can be read
  await no(get(ref(A.db, `content/${future}`)));        // no peeking at next week's answers
  await no(get(ref(A.db, 'content')));                  // or listing every week
  await no(set(ref(A.db, `content/${past}/status`), 'approved'));   // players can't edit
  await no(set(ref(A.db, `admins/${A.uid}`), true));               // or make themselves admin

  await asOwner(`admins/${C.uid}`, true);
  await ok(get(ref(C.db, `content/${future}`)));        // an admin can review upcoming weeks
  await ok(set(ref(C.db, `content/${future}`), { ...weekSet(future, 1), edited:true }));
  await no(set(ref(C.db, `content/${future}`), { status:'draft' }));      // must stay a full week
  await no(set(ref(C.db, 'content/not-a-week'), weekSet('not-a-week', 1)));
  await no(get(ref(A.db, `admins/${C.uid}`)));          // the admin list isn't public
});
