// The Crewplay app: joining/creating a crew, the home screen (game tiles,
// leaderboard, chat) and the three games. Data goes through `store`, which is
// either Firebase (live) or localStorage (demo mode).
import './style.css';
import { $, esc, LS, rid, COLORS, norm, rng, pick, pad, fmt, mmss, ordinal, ago } from './util.js';
import { WK, WK_LABEL, TURF, setTurf } from './week.js';
import { TURFS, DEFAULT_TURF } from './turfs.js';
import { weekContent, promptFor } from './content.js';
import { demoStore, seedDemo } from './store/demo.js';

// Firebase settings come from environment variables (see .env.example).
// With no database URL set, the app runs in demo mode on this device only.
const FIREBASE_CONFIG = import.meta.env.VITE_FIREBASE_DATABASE_URL ? {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
} : null;
const USE_EMULATOR = import.meta.env.VITE_USE_EMULATOR === '1';
const APP = 'Crewplay';

// ---------- app state ----------
let store, crew=null, code=null, me=LS.get('cp_me'), tab='play', board='week', unsub=null;
const meId = () => me?.id;

function weekPoints(c, wk, mid){
  const s=c?.scores?.[wk]||{}; let p=(s.trivia?.[mid]?.score||0)+(s.escape?.[mid]?.score||0);
  const G=c?.guesses?.[wk]||{};
  for(const [artist,gs] of Object.entries(G)) for(const [g,v] of Object.entries(gs)){ if(!v.correct) continue; if(g===mid) p+=300; if(artist===mid) p+=150; }
  return p;
}
function allWeeks(c){ return [...new Set([...Object.keys(c?.scores||{}),...Object.keys(c?.guesses||{})])]; }
function standings(c, mode){
  const ms=Object.entries(c?.members||{});
  const wks = mode==='week' ? [WK] : allWeeks(c);
  return ms.map(([id,m]) => ({id, ...m, pts: wks.reduce((t,w)=>t+weekPoints(c,w,id),0)})).sort((a,b)=>b.pts-a.pts);
}
const av = (m) => `<div class="av" style="background:${esc(m?.color||'#888')}">${esc((m?.name||'?')[0].toUpperCase())}</div>`;

// ---------- onboarding ----------
function renderJoin(err=''){
  $('#app').innerHTML = `${store.demo?'<div class="demo">Demo mode: everything is saved on this device. A sample crew is ready to try with code DEMO42.</div>':''}
  <div class="hero"><div class="wrap" style="padding-block:40px">
    <p class="logo">Crew<b>play</b></p>
    <h1>A new round of games for your crew every week.</h1>
    <p class="sub">Trivia, escape rooms and draw-and-guess. Play anytime this week, then compare scores and trash-talk in the chat.</p>
    <div class="card" style="margin-top:22px">
      <label class="muted" for="nm">Your name</label>
      <input type="text" id="nm" maxlength="20" value="${esc(me?.name||'')}" placeholder="e.g. Eric">
      <p class="muted" style="margin:14px 0 6px">Join a crew with its code</p>
      <div class="send" style="margin:0"><input type="text" id="cd" maxlength="8" placeholder="DEMO42" style="text-transform:uppercase"><button class="btn" id="jn">Join</button></div>
      <p class="muted" style="margin:14px 0 6px">…or start a new one</p>
      <div class="send" style="margin:0"><input type="text" id="cn" maxlength="28" placeholder="Crew name"><button class="btn alt" id="mk">Create</button></div>
      <p id="er" style="color:var(--coral);margin:10px 0 0;font-weight:700">${esc(err)}</p>
    </div>
  </div></div>`;
  $('#jn').onclick = () => join($('#cd').value.trim().toUpperCase());
  $('#mk').onclick = create;
}
function nameOk(){ const n=$('#nm').value.trim(); if(!n){ $('#er').textContent='Add your name first.'; return null; } return n; }
async function join(c){
  const n=nameOk(); if(!n) return; if(!c){ $('#er').textContent='Enter a crew code.'; return; }
  const id=store.uid();
  // Already a member (e.g. rejoining)? Then we can read the crew straight away.
  // Only the member list is read here, not the whole crew (which holds all the drawings).
  let ms = await store.get(`crews/${c}/members`), isNew = !ms?.[id];
  if(isNew){
    if(!await store.joinCrew(c, {name:n, color:COLORS[0], joined:Date.now()})){ $('#er').textContent='No crew found with that code.'; return; }
    ms = await store.get(`crews/${c}/members`);
  }
  const others = Object.entries(ms||{}).filter(([k])=>k!==id).map(([,m])=>m.color);
  const mem = {...ms[id], name:n};
  if(isNew) mem.color = COLORS.find(x=>!others.includes(x)) || COLORS[others.length%8];
  await store.set(`crews/${c}/members/${id}`, mem);
  if(isNew) await store.push(`crews/${c}/feed`, {type:'sys',mid:id,text:'joined the crew',at:Date.now()});
  me={id,name:n,crew:c}; LS.set('cp_me',me); open(c);
}
async function create(){
  const n=nameOk(); if(!n) return; const cn=$('#cn').value.trim()||`${n}'s crew`;
  const id=store.uid(), now=Date.now();
  const data = {name:cn,created:now,members:{[id]:{name:n,color:COLORS[0],joined:now}},feed:{a0:{type:'sys',mid:id,text:'started the crew',at:now}}};
  // A refused write usually means the code is taken, so try a few fresh codes, then give up.
  let c, tries=0;
  do{ if(++tries>5){ $('#er').textContent="Couldn't create the crew. Try again in a moment."; return; } c=rid(6).toUpperCase(); }
  while(!await store.createCrew(c, data));
  me={id,name:n,crew:c}; LS.set('cp_me',me); open(c);
}
function open(c){ code=c; unsub?.(); unsub = store.sub(c, v => { crew=v; if(!crew){ renderJoin('That crew no longer exists.'); return; } render(); }); }

// ---------- home ----------
const ICON = {
  trivia:'<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#fff" opacity=".25"/><text x="24" y="33" text-anchor="middle" font-size="26" font-weight="800" fill="#fff" font-family="Rubik">?</text></svg>',
  escape:'<svg viewBox="0 0 48 48"><rect x="10" y="20" width="28" height="22" rx="5" fill="#fff" opacity=".9"/><path d="M16 20v-5a8 8 0 0 1 16 0v5" stroke="#fff" stroke-width="4" fill="none"/><circle cx="24" cy="30" r="3" fill="#14a3a1"/></svg>',
  draw:'<svg viewBox="0 0 48 48"><path d="M8 40l4-12L32 8l8 8-20 20z" fill="#14142b"/><path d="M8 40l4-12 8 8z" fill="#ff5a4e"/></svg>',
};
function gameStatus(){
  const s=crew.scores?.[WK]||{}, id=meId();
  const t=s.trivia?.[id], e=s.escape?.[id], d=crew.drawings?.[WK]?.[id];
  const toGuess = Object.keys(crew.drawings?.[WK]||{}).filter(a=>a!==id && !crew.guesses?.[WK]?.[a]?.[id]).length;
  return {
    trivia: t?`Done · ${fmt(t.score)} pts`:'8 questions · ~3 min',
    escape: e?`Escaped · ${fmt(e.score)} pts`:'3 locks · beat the clock',
    draw: !d?'Draw yours · guess theirs': toGuess?`${toGuess} drawing${toGuess>1?'s':''} to guess`:'All caught up',
  };
}
function render(){
  // Keep a half-typed chat message when the screen redraws because someone else did something.
  const draft=$('#mt'), keep = draft && {v:draft.value, f:document.activeElement===draft};
  if(!crew.members?.[meId()]){ renderJoin(); return; }
  const st=gameStatus(), lb=standings(crew,board), mine=lb.findIndex(x=>x.id===meId())+1;
  $('#app').innerHTML = `${store.demo?'<div class="demo">Demo mode: saved on this device only. Add a Firebase config to play with friends.</div>':''}
  <header><div class="wrap">
    <div class="top"><span class="logo">Crew<b>play</b></span><button class="pill" id="inv">Invite · ${esc(code)}</button></div>
    <h1>${esc(crew.name)}</h1>
    <p class="sub">Week of ${esc(WK_LABEL)} · you're ${mine?ordinal(mine):'–'} of ${lb.length} with ${fmt(lb[mine-1]?.pts||0)} pts</p>
  </div></header>
  <div class="wrap">
    <div class="tiles">
      <button class="tile t1" data-g="trivia">${ICON.trivia}<div><h3>Trivia Sprint</h3><p>Fast answers score more</p></div><span class="st">${esc(st.trivia)}</span></button>
      <button class="tile t2" data-g="escape">${ICON.escape}<div><h3>The Lockbox</h3><p>Mini escape room</p></div><span class="st">${esc(st.escape)}</span></button>
      <button class="tile t3" data-g="draw">${ICON.draw}<div><h3>Sketch &amp; Guess</h3><p>Draw yours, guess theirs</p></div><span class="st">${esc(st.draw)}</span></button>
    </div>
    <div class="tabs"><button data-t="play" class="${tab==='play'?'on':''}">Leaderboard</button><button data-t="chat" class="${tab==='chat'?'on':''}">Chat</button></div>
    <div id="tb">${tab==='play'?boardHTML(lb):chatHTML()}</div>
    <p class="muted center" style="padding:24px 0">New games every Monday 6am (${esc(TURFS[TURF].name)} time) · ${esc(APP)}</p>
  </div>`;
  document.querySelectorAll('.tile').forEach(b => b.onclick = () => ({trivia:playTrivia,escape:playEscape,draw:drawHub})[b.dataset.g]());
  document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab=b.dataset.t; render(); });
  $('#inv').onclick = invite;
  if(tab==='play'){ document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{ board=b.dataset.b; render(); }); $('#shr').onclick=shareResults; }
  else { bindChat(); if(keep){ $('#mt').value=keep.v; if(keep.f) $('#mt').focus(); } }
}
function boardHTML(lb){
  return `<div class="card lb">
    <div class="row" style="justify-content:space-between;flex-wrap:wrap"><div class="seg"><button data-b="week" class="${board==='week'?'on':''}">This week</button><button data-b="season" class="${board==='season'?'on':''}">Season</button></div><button class="btn alt" id="shr" style="min-height:38px;padding:6px 14px">Share to group chat</button></div>
    ${lb.map((m,i)=>`<div class="row"><span class="rank">${i+1}</span>${av(m)}<span class="n">${esc(m.name)}${m.id===meId()?' <span class="muted">(you)</span>':''}</span><span class="p">${fmt(m.pts)}</span></div>`).join('')}
    <p class="muted" style="margin:10px 0 0">Trivia and Lockbox scores count once each week. Sketch &amp; Guess: +300 for each drawing you guess, +150 each time someone guesses yours.</p>
  </div>`;
}
const RX = {fire:'🔥',lol:'😂',clap:'👏'};
function chatHTML(){
  const items = Object.entries(crew.feed||{}).sort((a,b)=>a[1].at-b[1].at).slice(-80);
  return `<div class="card"><div class="feed" id="fd">${items.map(([k,f])=>{ const m=crew.members?.[f.mid]; return `<div class="msg ${f.type==='sys'?'sys':''}">${av(m)}<div class="b"><b>${esc(m?.name||'Someone')}</b> ${f.type==='sys'?esc(f.text):''} <small>${ago(f.at)}</small>${f.type!=='sys'?`<div>${esc(f.text)}</div>`:''}
    <div class="rx">${Object.entries(RX).map(([rk,e])=>{ const r=f.r?.[rk]||{}; const n=Object.keys(r).length; return `<button data-k="${esc(k)}" data-r="${rk}" class="${r[meId()]?'me':''}" aria-label="react">${e}${n?' '+n:''}</button>`; }).join('')}</div></div></div>`; }).join('') || '<p class="muted">No messages yet.</p>'}</div>
  <form class="send" id="sf"><input type="text" id="mt" maxlength="300" placeholder="Say something…" autocomplete="off"><button class="btn">Send</button></form></div>`;
}
function bindChat(){
  const fd=$('#fd'); if(fd) fd.scrollTop=fd.scrollHeight;
  $('#sf').onsubmit = e => { e.preventDefault(); const t=$('#mt').value.trim(); if(!t) return; $('#mt').value=''; store.push(`crews/${code}/feed`,{type:'chat',mid:meId(),text:t,at:Date.now()}); };
  document.querySelectorAll('.rx button').forEach(b => b.onclick = () => { const p=`crews/${code}/feed/${b.dataset.k}/r/${b.dataset.r}/${meId()}`; store.set(p, b.classList.contains('me')?null:true); });
}
function sysPost(text){ return store.push(`crews/${code}/feed`,{type:'sys',mid:meId(),text,at:Date.now()}); }

// ---------- overlay helpers ----------
function ov(html){ $('#ovb').innerHTML=html; $('#ov').classList.add('show'); $('#ov').scrollTop=0; const x=$('#ovx'); if(x) x.onclick=closeOv; }
function closeOv(){ run++; clearInterval(timer); $('#ov').classList.remove('show'); render(); }
const head = (t) => `<div class="ovh"><b>${esc(t)}</b><button class="btn alt" id="ovx" style="min-height:40px;padding:6px 14px">Close</button></div>`;
let timer=null, run=0; // `run` changes whenever a game closes, so leftover delayed steps know to stop
function resultScreen(title, score, line){
  ov(`${head(title)}<div class="center" style="padding:30px 0"><p class="muted">Your score</p><p class="big">${fmt(score)}</p><p>${esc(line)}</p><button class="btn" id="bk">Back to the crew</button></div>`);
  $('#bk').onclick=closeOv;
}

// ---------- Trivia Sprint ----------
function playTrivia(){
  const done=crew.scores?.[WK]?.trivia?.[meId()]; if(done) return resultScreen('Trivia Sprint',done.score,`You got ${done.correct}/8 this week. New questions on Monday.`);
  const myRun=++run;
  const qs = weekContent(code).trivia.map(([q,opts]) => { const r=rng(q+meId()); return {q, right:opts[0], opts:pick(opts,4,r)}; });
  let i=0, score=0, correct=0;
  const next = () => {
    if(i>=qs.length) return finish();
    const Q=qs[i], T=20; let left=T, locked=false;
    ov(`${head('Trivia Sprint')}<div class="row" style="justify-content:space-between"><span class="lock">Question ${i+1} of ${qs.length}</span><span class="lock">${fmt(score)} pts</span></div>
      <div class="bar" style="margin-top:8px"><i id="tb2" style="width:100%"></i></div><p class="q">${esc(Q.q)}</p>
      ${Q.opts.map((o,k)=>`<button class="opt" data-k="${k}">${esc(o)}</button>`).join('')}`);
    const answer = (k) => {
      if(locked) return; locked=true; clearInterval(timer);
      const btns=[...document.querySelectorAll('.opt')];
      btns.forEach(b=>{ if(Q.opts[b.dataset.k]===Q.right) b.classList.add('ok'); });
      if(k!=null && Q.opts[k]===Q.right){ correct++; score+=200+Math.round(left*15); } else if(k!=null) btns[k].classList.add('no');
      setTimeout(()=>{ if(myRun!==run) return; i++; next(); }, 1100);
    };
    document.querySelectorAll('.opt').forEach(b=>b.onclick=()=>answer(+b.dataset.k));
    timer=setInterval(()=>{ left-=.25; const el=$('#tb2'); if(el) el.style.width=Math.max(0,left/T*100)+'%'; if(left<=0) answer(null); },250);
  };
  const finish = async () => {
    await store.set(`crews/${code}/scores/${WK}/trivia/${meId()}`,{score,correct,at:Date.now()});
    await sysPost(`finished Trivia Sprint — ${correct}/8 for ${fmt(score)} pts`);
    resultScreen('Trivia Sprint',score,`${correct}/8 correct. Faster answers earn bonus points.`);
  };
  next();
}

// ---------- The Lockbox ----------
function playEscape(){
  const done=crew.scores?.[WK]?.escape?.[meId()]; if(done) return resultScreen('The Lockbox',done.score,`You escaped in ${mmss(done.secs)} with ${done.hints} hint${done.hints===1?'':'s'}.`);
  const P=weekContent(code).puzzles; let i=0, hints=0, start=Date.now(), shown=false;
  const draw = () => {
    shown=false;
    ov(`${head('The Lockbox')}<div class="row" style="justify-content:space-between"><span class="lock">Lock ${i+1} of 3</span><span class="lock" id="clk">0:00</span></div>
      <p class="q">${esc(P[i].q)}</p>
      <form id="ef" class="send"><input type="text" id="ea" autocomplete="off" placeholder="Your answer"><button class="btn">Unlock</button></form>
      <p id="hn" class="muted"></p><button class="btn alt" id="hb">Hint (+60s)</button>`);
    $('#ea').focus();
    $('#hb').onclick = () => { if(shown) return; shown=true; hints++; $('#hn').textContent='Hint: '+P[i].h; $('#hb').disabled=true; };
    $('#ef').onsubmit = e => { e.preventDefault(); const v=norm($('#ea').value);
      if(P[i].a.some(a=>norm(a)===v)){ i++; i<3?draw():finish(); }
      else { const f=$('#ef'); f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); $('#ea').select(); } };
  };
  clearInterval(timer); timer=setInterval(()=>{ const el=$('#clk'); if(el) el.textContent=mmss((Date.now()-start)/1000+hints*60); },500);
  const finish = async () => {
    clearInterval(timer); const secs=Math.round((Date.now()-start)/1000); const total=secs+hints*60;
    const score=Math.max(100, 1500-total);
    await store.set(`crews/${code}/scores/${WK}/escape/${meId()}`,{score,secs,hints,at:Date.now()});
    await sysPost(`escaped the Lockbox in ${mmss(secs)}${hints?` with ${hints} hint${hints>1?'s':''}`:' with no hints'} — ${fmt(score)} pts`);
    resultScreen('The Lockbox',score,`Escaped in ${mmss(secs)}. Each hint adds 60 seconds.`);
  };
  draw();
}

// ---------- Sketch & Guess ----------
function drawHub(){
  const id=meId(), D=crew.drawings?.[WK]||{}, G=crew.guesses?.[WK]||{};
  const others = Object.entries(D).filter(([a])=>a!==id);
  const mine=D[id];
  const myHits = Object.values(G[id]||{}).filter(v=>v.correct).length;
  ov(`${head('Sketch & Guess')}
    <div class="card">${mine?`<div class="row"><img src="${esc(mine.img)}" alt="Your drawing" style="width:90px;border-radius:10px"><div><b>You drew: ${esc(mine.prompt)}</b><p class="muted" style="margin:2px 0 0">${myHits} correct guess${myHits===1?'':'es'} so far</p></div></div>`
      :`<b>Your secret word is ready.</b><p class="muted">Draw it so your crew can guess. No letters allowed.</p><button class="btn" id="go">Start drawing</button>`}</div>
    <h3>Guess your crew's drawings</h3>
    ${others.length?`<div class="grid">${others.map(([a,d])=>{ const g=G[a]?.[id]; const m=crew.members?.[a]; return `<button class="dr" data-a="${esc(a)}" ${g?'disabled':''}><img src="${esc(d.img)}" alt="Drawing by ${esc(m?.name)}"><small>${esc(m?.name||'Someone')} · ${g?(g.correct?'✓ '+esc(d.prompt):'✗ it was '+esc(d.prompt)):'tap to guess'}</small></button>`; }).join('')}</div>`:'<p class="muted">Nobody has drawn yet this week.</p>'}`);
  const go=$('#go'); if(go) go.onclick=drawPad;
  document.querySelectorAll('.dr:not([disabled])').forEach(b=>b.onclick=()=>guess(b.dataset.a));
}
function guess(a){
  const d=crew.drawings[WK][a], m=crew.members?.[a];
  ov(`${head('Guess the drawing')}<p class="muted">By ${esc(m?.name||'Someone')} · one guess only</p><img src="${esc(d.img)}" alt="drawing" style="width:100%;max-width:420px;border-radius:14px;border:2px solid var(--line)">
    <form id="gf" class="send"><input type="text" id="ga" maxlength="60" autocomplete="off" placeholder="What is it?"><button class="btn">Guess</button></form>`);
  $('#ga').focus();
  $('#gf').onsubmit = async e => { e.preventDefault(); const v=$('#ga').value.trim(); if(!v) return;
    const ok = norm(v)===norm(d.prompt) || norm(v).includes(norm(d.prompt));
    await store.set(`crews/${code}/guesses/${WK}/${a}/${meId()}`,{guess:v,correct:ok,at:Date.now()});
    ov(`${head('Guess the drawing')}<div class="center" style="padding:30px 0"><p class="big">${ok?'Nailed it':'Not quite'}</p><p>It was <b>${esc(d.prompt)}</b>. ${ok?'+300 for you, +150 for '+esc(m?.name||'them')+'.':''}</p><button class="btn" id="bk">Keep guessing</button></div>`);
    $('#bk').onclick=drawHub; };
}
function drawPad(){
  const word=promptFor(code,meId()); const cols=['#14142b','#ff5a4e','#2340ff','#14a3a1','#ffc929','#8a5a2b'];
  ov(`${head('Sketch & Guess')}<p>Draw: <b style="font-size:22px">${esc(word)}</b></p><canvas id="cv" width="600" height="600"></canvas>
    <div class="tools">${cols.map((c,k)=>`<button class="sw ${k?'':'on'}" data-c="${c}" style="background:${c}" aria-label="colour"></button>`).join('')}
    <button class="btn alt" id="sz">Thick</button><button class="btn alt" id="un">Undo</button><button class="btn alt" id="cl">Clear</button></div>
    <button class="btn" id="sb">Submit drawing</button>`);
  const cv=$('#cv'), g=cv.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,600,600); g.lineCap=g.lineJoin='round';
  let col=cols[0], w=8, down=false, hist=[], drew=false;
  const pt = e => { const r=cv.getBoundingClientRect(); return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*600/r.height]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); hist.push(g.getImageData(0,0,600,600)); if(hist.length>25) hist.shift(); down=true; drew=true; const [x,y]=pt(e); g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.moveTo(x,y); g.lineTo(x+.1,y); g.stroke(); };
  cv.onpointermove = e => { if(!down) return; const [x,y]=pt(e); g.lineTo(x,y); g.stroke(); };
  cv.onpointerup = cv.onpointercancel = () => { down=false; };
  document.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{ document.querySelectorAll('.sw').forEach(x=>x.classList.remove('on')); b.classList.add('on'); col=b.dataset.c; });
  $('#sz').onclick = () => { w = w===8?22:8; $('#sz').textContent = w===8?'Thick':'Thin'; };
  $('#un').onclick = () => { const h=hist.pop(); if(h) g.putImageData(h,0,0); };
  $('#cl').onclick = () => { hist.push(g.getImageData(0,0,600,600)); g.fillStyle='#fff'; g.fillRect(0,0,600,600); };
  $('#sb').onclick = async () => {
    if(!drew) return;
    const s=document.createElement('canvas'); s.width=s.height=300; s.getContext('2d').drawImage(cv,0,0,300,300);
    await store.set(`crews/${code}/drawings/${WK}/${meId()}`,{prompt:word,img:s.toDataURL('image/jpeg',.7),at:Date.now()});
    await sysPost('posted a drawing — go guess it');
    drawHub();
  };
}

// ---------- sharing ----------
function shareText(){
  const lb=standings(crew,board);
  return `${crew.name} · ${APP} ${board==='week'?'week of '+WK_LABEL:'season'}\n` + lb.slice(0,5).map((m,i)=>`${i+1}. ${m.name} — ${fmt(m.pts)}`).join('\n') + `\n\nPlay this week's games: crew code ${code}`;
}
function shareSheet(title, text){
  ov(`${head(title)}<div class="card"><pre style="white-space:pre-wrap;margin:0;font:15px/1.5 Rubik,sans-serif">${esc(text)}</pre></div>
    <div class="row" style="flex-wrap:wrap"><a class="btn" style="text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Open in WhatsApp</a><button class="btn alt" id="cp">Copy text</button></div><p class="muted" id="cpm"></p>`);
  $('#cp').onclick = async () => { try{ await navigator.clipboard.writeText(text); $('#cpm').textContent='Copied.'; }catch{ $('#cpm').textContent='Copy blocked here — select the text above instead.'; } };
}
const shareResults = () => shareSheet('Share standings', shareText());
const invite = () => shareSheet('Invite your crew', `Join ${crew.name} on ${APP} — new trivia, escape rooms and drawing games every week.\nCrew code: ${code}\n${location.href.split('#')[0]}`);

// ---------- boot ----------
(async () => {
  try{
    store = FIREBASE_CONFIG
      ? await (await import('./store/firebase.js')).fbStore(FIREBASE_CONFIG, { emulator: USE_EMULATOR })
      : demoStore();
  }catch(e){
    console.error(e);
    $('#app').innerHTML = `<div class="hero"><div class="wrap"><p class="logo">Crew<b>play</b></p><p>Couldn't connect. Check your internet and reload.</p></div></div>`;
    return;
  }
  if(store.demo) await seedDemo(store);
  // The player id always comes from the store (Firebase sign-in, or this browser in demo mode).
  if(me) me.id = store.uid();
  if(me?.crew && await store.get(`crews/${me.crew}/members/${me.id}`)) open(me.crew); else renderJoin();
})();
