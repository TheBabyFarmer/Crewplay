// Works out which game week it is. A new week opens every Monday at 6:00am
// Townsville time (AEST, UTC+10, no daylight saving), for every player wherever
// they are. WK is the key this week's scores and drawings are filed under,
// e.g. "wk20261207" = the week that opened Monday 7 Dec 2026.
import { pad } from './util.js';

const AEST_OFFSET_H = 10;   // Queensland time is always UTC+10
const OPENS_AT_H = 6;       // games open at 6am

// Returns the Monday (as a UTC date at midnight) that opened the week containing `ms`.
export function weekStartFor(ms = Date.now()){
  // Shift the clock so that "Monday 6am AEST" lines up with "Monday 00:00 UTC".
  const d = new Date(ms + (AEST_OFFSET_H - OPENS_AT_H) * 3600e3);
  const dow = (d.getUTCDay() + 6) % 7;           // Monday = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
}
export const weekKey = (ms = Date.now()) => { const s = weekStartFor(ms); return `wk${s.getUTCFullYear()}${pad(s.getUTCMonth()+1)}${pad(s.getUTCDate())}`; };

export const WK = weekKey();
export const WK_LABEL = weekStartFor().toLocaleDateString(undefined, { day:'numeric', month:'short', timeZone:'UTC' });
