// Demo mode: keeps the whole database in this browser's localStorage so the app
// works with no backend. Seeds a sample crew (code DEMO42) to try things out.
import { LS, rid, COLORS } from '../util.js';
import { WK } from '../week.js';

function setPath(o, path, v){ const k=path.split('/'); let x=o; for(let i=0;i<k.length-1;i++){ x=x[k[i]] ??= {}; } if(v===null) delete x[k.at(-1)]; else x[k.at(-1)]=v; }
function getPath(o, path){ return path.split('/').reduce((x,k)=>x?.[k], o); }

export function demoStore(){
  let root = LS.get('cp_demo') || {};
  const subs = new Set();
  const save = () => { LS.set('cp_demo', root); subs.forEach(f => f()); };
  // Stand-in for a signed-in player: one per browser, no real sign-in needed.
  let uid = LS.get('cp_uid'); if(!uid){ uid = rid(); LS.set('cp_uid', uid); }
  return {
    demo:true,
    uid: () => uid,
    account: () => ({ uid, anonymous:false, email:null }),
    emailLinkPending: () => false,
    signOut: async () => { LS.set('cp_uid', null); },
    async update(map){ for(const [p,v] of Object.entries(map)) setPath(root,p,structuredClone(v)); save(); },
    async createCrew(code, data){ if(root.crews?.[code] || root.users?.[uid]?.crew) return false; setPath(root,'crews/'+code,structuredClone(data)); setPath(root,`users/${uid}/crew`,code); save(); return true; },
    async joinCrew(code, member){ if(!root.crews?.[code] || root.users?.[uid]?.crew) return false; setPath(root,`crews/${code}/members/${uid}`,structuredClone(member)); setPath(root,`users/${uid}/crew`,code); save(); return true; },
    async leaveCrew(code){ setPath(root,`crews/${code}/members/${uid}`,null); setPath(root,`users/${uid}/crew`,null); save(); },
    async get(p){ return structuredClone(getPath(root,p) ?? null); },
    async set(p,v){ setPath(root,p,structuredClone(v)); save(); },
    async push(p,v){ setPath(root,p+'/'+Date.now().toString(36)+rid(4),structuredClone(v)); save(); },
    sub(code, cb){ const f=()=>cb(structuredClone(root.crews?.[code]||null)); subs.add(f); f(); return () => subs.delete(f); },
  };
}

function doodle(kind){
  const c=document.createElement('canvas'); c.width=c.height=300; const g=c.getContext('2d');
  g.fillStyle='#fff'; g.fillRect(0,0,300,300); g.lineWidth=6; g.lineCap='round'; g.lineJoin='round';
  if(kind==='sun'){ g.fillStyle='#ffc929'; g.beginPath(); g.arc(150,150,55,0,7); g.fill(); g.strokeStyle='#ff8a1f'; for(let i=0;i<12;i++){ const a=i/12*6.283; g.beginPath(); g.moveTo(150+Math.cos(a)*75,150+Math.sin(a)*75); g.lineTo(150+Math.cos(a)*115,150+Math.sin(a)*115); g.stroke(); } }
  if(kind==='house'){ g.strokeStyle='#14142b'; g.strokeRect(70,140,160,120); g.beginPath(); g.moveTo(55,145); g.lineTo(150,60); g.lineTo(245,145); g.stroke(); g.fillStyle='#ff5a4e'; g.fillRect(130,200,40,60); g.strokeRect(90,165,35,30); }
  if(kind==='fish'){ g.fillStyle='#14a3a1'; g.beginPath(); g.ellipse(140,150,85,50,0,0,7); g.fill(); g.beginPath(); g.moveTo(215,150); g.lineTo(270,105); g.lineTo(270,195); g.closePath(); g.fill(); g.fillStyle='#fff'; g.beginPath(); g.arc(95,138,10,0,7); g.fill(); }
  return c.toDataURL('image/jpeg',.7);
}
export async function seedDemo(store){
  if(await store.get('crews/DEMO42')) return;
  const now=Date.now(), H=3600e3;
  const m = {f1:['Mia',1],f2:['Jordan',2],f3:['Sam',3],f4:['Priya',5]};
  const members={}; for(const [id,[name,c]] of Object.entries(m)) members[id]={name,color:COLORS[c],joined:now-90*24*H};
  const lastWk='wk_prev';
  await store.set('crews/DEMO42',{
    name:'The Regulars', turf:'townsville', created:now-90*24*H, members,
    scores:{[WK]:{trivia:{f1:{score:3120,correct:7},f2:{score:2480,correct:6},f3:{score:3550,correct:8}},escape:{f1:{score:1210,secs:230,hints:1},f4:{score:1335,secs:165,hints:0}}},
            [lastWk]:{trivia:{f1:{score:2900},f2:{score:3300},f3:{score:2100},f4:{score:2700}},escape:{f2:{score:1100},f3:{score:1250},f4:{score:900}}}},
    drawings:{[WK]:{f1:{prompt:'sun',img:doodle('sun'),at:now-20*H},f2:{prompt:'house',img:doodle('house'),at:now-9*H},f3:{prompt:'fish',img:doodle('fish'),at:now-4*H}}},
    guesses:{[WK]:{f1:{f2:{guess:'sun',correct:true},f3:{guess:'sun',correct:true}},f2:{f1:{guess:'hut',correct:false},f4:{guess:'house',correct:true}}}},
    feed:{
      a1:{type:'sys',mid:'f3',text:'aced Trivia Sprint — 8/8 for 3,550 pts',at:now-30*H,r:{fire:{f1:true,f2:true}}},
      a2:{type:'chat',mid:'f2',text:'Who wrote these escape room riddles, a sphinx??',at:now-22*H,r:{lol:{f4:true}}},
      a3:{type:'sys',mid:'f4',text:'escaped the Lockbox in 2:45 with no hints — 1,335 pts',at:now-10*H,r:{clap:{f1:true,f3:true}}},
      a4:{type:'chat',mid:'f1',text:'Jordan your house looks like a haunted shed 😂',at:now-6*H},
    }
  });
}
