// Shared helpers for the content scripts: reading the week files and working out dates.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { weekKey } from '../src/week.js';
import { TURFS, DEFAULT_TURF } from '../src/turfs.js';

export const WEEKS_DIR = new URL('../content/weeks/', import.meta.url);
export const TZ = TURFS[DEFAULT_TURF].tz;

// Every week file, sorted oldest first: [{ wk, file, data }]
export function readWeeks(){
  if(!existsSync(WEEKS_DIR)) return [];
  return readdirSync(WEEKS_DIR).filter(f => f.endsWith('.json')).sort().map(file => {
    const wk = file.replace(/\.json$/, '');
    let data = null, parseError = null;
    try{ data = JSON.parse(readFileSync(new URL(file, WEEKS_DIR), 'utf8')); }catch(e){ parseError = e.message; }
    return { wk, file, data, parseError };
  });
}

// The game week that is open right now (and the following ones), on the turf clock.
export const currentWeek = (ms = Date.now()) => weekKey(ms, TZ);
export const weekAfter = (wk, n = 1) => {
  const d = new Date(Date.UTC(+wk.slice(2, 6), +wk.slice(6, 8) - 1, +wk.slice(8, 10) + 7 * n));
  return `wk${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
};

// The exact moment a week opens: Monday 6:00am on the turf clock, as milliseconds.
export function opensAt(wk){
  const guess = Date.UTC(+wk.slice(2, 6), +wk.slice(6, 8) - 1, +wk.slice(8, 10), 6);
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(guess).map(x => [x.type, x.value]));
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return guess - (wall - guess);   // shift by the turf's UTC offset
}
