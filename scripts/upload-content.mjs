// Copies the week files into Firebase (content/<week>) so the app can read them.
// Runs automatically on GitHub (.github/workflows/content.yml) whenever content/
// changes on main. It needs the Firebase service-account key in the
// FIREBASE_SERVICE_ACCOUNT environment variable (a GitHub secret, never in the repo).
//
// - Past weeks are left alone.
// - A week edited on the admin page is NOT overwritten (the admin edit wins),
//   unless its file has "force": true.
// - content/admins.json lists the player ids allowed to use the admin page.
import { readFileSync, existsSync } from 'node:fs';
import { initializeApp, cert } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { checkWeek } from '../src/content-check.js';
import { readWeeks, currentWeek, opensAt } from './content-lib.mjs';

const env = Object.fromEntries(readFileSync(new URL('../.env.production', import.meta.url), 'utf8')
  .split('\n').filter(l => /^\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const key = process.env.FIREBASE_SERVICE_ACCOUNT;
if(!key){ console.error('FIREBASE_SERVICE_ACCOUNT is not set. Add it as a GitHub secret (see README → Weekly content).'); process.exit(1); }

initializeApp({ credential: cert(JSON.parse(key)), databaseURL: env.VITE_FIREBASE_DATABASE_URL });
const db = getDatabase();
const now = currentWeek();

const adminsFile = new URL('../content/admins.json', import.meta.url);
if(existsSync(adminsFile)){
  const ids = JSON.parse(readFileSync(adminsFile, 'utf8')).admins || [];
  await db.ref('admins').set(Object.fromEntries(ids.map(id => [id, true])));
  console.log(`Admins set: ${ids.length}`);
}

let failed = 0;
for(const { wk, data, parseError } of readWeeks()){
  if(wk < now){ continue; }
  const errs = parseError ? [parseError] : checkWeek(data, wk);
  if(errs.length){ failed++; console.log(`✗ ${wk} not uploaded:`, errs); continue; }
  const live = (await db.ref(`content/${wk}`).get()).val();
  if(live?.edited && !data.force){ console.log(`- ${wk} skipped: it was edited on the admin page.`); continue; }
  const { force, ...rest } = data;
  await db.ref(`content/${wk}`).set({ ...rest, opensAt: opensAt(wk), uploadedAt: Date.now() });
  console.log(`✓ ${wk} uploaded (opens ${new Date(opensAt(wk)).toISOString()})`);
}
process.exit(failed ? 1 : 0);
