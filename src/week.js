// Works out which game week it is. A new week opens every Monday at 6:00am on
// the crew's turf clock (see turfs.js), for every member wherever they are.
// WK is the key this week's scores and drawings are filed under, e.g.
// "wk20261207" = the week that opened Monday 7 Dec 2026.
import { pad } from './util.js';
import { TURFS, DEFAULT_TURF } from './turfs.js';

const OPENS_AT_H = 6;   // games open at 6am

// The wall-clock time in `tz` at instant `ms`, written as if it were UTC.
const fmts = {};
function wallClock(ms, tz){
  const f = fmts[tz] ??= new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
  const p = Object.fromEntries(f.formatToParts(ms).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
}

// The Monday (as a UTC date at midnight) that opened the week containing `ms` in timezone `tz`.
export function weekStartFor(ms, tz){
  const d = new Date(wallClock(ms, tz) - OPENS_AT_H * 3600e3);   // 6am counts as the start of the day
  const dow = (d.getUTCDay() + 6) % 7;                            // Monday = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
}
export const weekKey = (ms, tz) => { const s = weekStartFor(ms, tz); return `wk${s.getUTCFullYear()}${pad(s.getUTCMonth()+1)}${pad(s.getUTCDate())}`; };
export const weekLabel = (ms, tz) => weekStartFor(ms, tz).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });

// The current week for the turf of the crew that's open. Call setTurf when opening a crew.
export let TURF, WK, WK_LABEL;
export function setTurf(id){
  TURF = TURFS[id] ? id : DEFAULT_TURF;
  const tz = TURFS[TURF].tz, now = Date.now();
  WK = weekKey(now, tz); WK_LABEL = weekLabel(now, tz);
}
setTurf(DEFAULT_TURF);
