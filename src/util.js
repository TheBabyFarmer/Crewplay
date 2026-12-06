// Small helpers shared across the app: DOM lookup, HTML escaping, local storage,
// random ids, seeded randomness and number/time formatting.

export const $ = s => document.querySelector(s);
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const LS = {
  get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch{ return null; } },
  set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch{} },
};
export const rid = (n=8) => Array.from({length:n}, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.random()*31|0]).join('');
export const COLORS = ['#2340ff','#ff5a4e','#14a3a1','#d9a400','#9b3dd1','#e0457b','#1a9e5c','#ff8a1f'];
export const norm = s => String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'').replace(/s$/,'');

// ---------- seeded random ----------
export function hash(s){ let h=1779033703^s.length; for(let i=0;i<s.length;i++){ h=Math.imul(h^s.charCodeAt(i),3432918353); h=h<<13|h>>>19; } return h>>>0; }
export function rng(seed){ let a=hash(seed); return () => { a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export function pick(arr, n, r){ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=r()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a.slice(0,n); }

// ---------- formatting ----------
export const pad = n => String(n).padStart(2,'0');
export const fmt = n => n.toLocaleString();
export const mmss = s => `${Math.floor(s/60)}:${pad(Math.floor(s%60))}`;
export const ordinal = n => { const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
export const ago = t => { const m=Math.round((Date.now()-t)/6e4); return m<1?'just now':m<60?m+'m ago':m<1440?Math.round(m/60)+'h ago':Math.round(m/1440)+'d ago'; };
