// Checks what a phone downloads when it opens a crew (the "speed fix"):
// this week's drawings only, the latest 80 chat messages, and live updates.
// Needs the emulator: run with npm run test:emulator
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { signInWithCredential, GoogleAuthProvider } from 'firebase/auth';
import { fbStore, FEED_LIMIT } from '../src/store/firebase.js';
import { WK } from '../src/week.js';

const cfg = { apiKey:'demo-key', projectId:'demo-crewplay', databaseURL:'http://127.0.0.1:9000/?ns=demo-crewplay-default-rtdb' };
const CODE = 'S' + Math.random().toString(36).slice(2,7).toUpperCase();
const img = 'data:image/jpeg;base64,AAAA';
let A, B;

// Waits for the next update from a subscription that matches `ok`.
const nextUpdate = (store, ok = () => true) => new Promise(res => {
  let off; off = store.sub(CODE, c => { if(ok(c)){ queueMicrotask(() => off()); res(c); } });
});

before(async () => {
  A = await fbStore(cfg, { emulator:true, name:'a' });
  B = await fbStore(cfg, { emulator:true, name:'b' });
  for(const [s, n] of [[A,'A'],[B,'B']]){   // sign in with fake Google accounts and make profiles
    const sub = n + Math.random().toString(36).slice(2);
    await signInWithCredential(s.auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email:`${sub}@example.com`, email_verified:true })));
    await s.set(`users/${s.uid()}`, { name:n, color:'#2340ff', turf:'townsville', created:Date.now() });
  }
  const uid = A.uid(), now = Date.now();
  assert.ok(await A.createCrew(CODE, { name:'Sync test', turf:'townsville', created:now, members:{ [uid]:{ name:'A', color:'#2340ff', joined:now } } }));
  await A.set(`crews/${CODE}/drawings/wk20200106/${uid}`, { prompt:'sun', img, at:1 });    // an old week
  await A.set(`crews/${CODE}/drawings/${WK}/${uid}`, { prompt:'fish', img, at:2 });         // this week
  await A.set(`crews/${CODE}/scores/wk20200106/trivia/${uid}`, { score:1000, correct:5, at:1 });
  for(let i=0;i<FEED_LIMIT+10;i++) await A.push(`crews/${CODE}/feed`, { type:'chat', mid:uid, text:'msg '+i, at:now+i });
});

test('opening a crew downloads only this week of drawings', async () => {
  const c = await nextUpdate(A);
  assert.equal(c.name, 'Sync test');
  assert.deepEqual(Object.keys(c.drawings), [WK]);
  assert.equal(c.drawings[WK][A.uid()].prompt, 'fish');
});

test('old scores still count for the Season leaderboard', async () => {
  const c = await nextUpdate(A);
  assert.equal(c.scores.wk20200106.trivia[A.uid()].score, 1000);
});

test('chat loads only the latest messages', async () => {
  const c = await nextUpdate(A);
  const texts = Object.values(c.feed).map(f => f.text);
  assert.equal(texts.length, FEED_LIMIT);
  assert.ok(texts.includes(`msg ${FEED_LIMIT+9}`) && !texts.includes('msg 0'));
});

test('new messages arrive live', async () => {
  const p = nextUpdate(A, c => Object.values(c.feed).some(f => f.text === 'live one'));
  await A.push(`crews/${CODE}/feed`, { type:'chat', mid:A.uid(), text:'live one', at:Date.now() });
  assert.ok(await p);
});

test('non-members get nothing', async () => {
  assert.equal(await nextUpdate(B), null);
});
