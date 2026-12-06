// Works out which game week it is. Weeks start on Monday (device's local time).
// WK is the key scores and drawings are filed under, e.g. "wk20261130".
import { pad } from './util.js';

export function weekStart(d=new Date()){ const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()); const dow=(x.getDay()+6)%7; x.setDate(x.getDate()-dow); return x; }
export const WK = (() => { const s=weekStart(); return `wk${s.getFullYear()}${pad(s.getMonth()+1)}${pad(s.getDate())}`; })();
export const WK_LABEL = weekStart().toLocaleDateString(undefined,{day:'numeric',month:'short'});
