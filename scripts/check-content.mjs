// Checks every week in content/weeks/ before it goes anywhere:
// right number of questions, nothing missing, and no trivia question or puzzle
// used in more than one week. Prints which upcoming weeks still need writing.
// Run: npm run check:content     (exits with an error if anything is wrong)
import { checkWeek, sameKey } from '../src/content-check.js';
import { readWeeks, currentWeek, weekAfter } from './content-lib.mjs';

const weeks = readWeeks();
let bad = 0;
const seenQ = new Map(), seenP = new Map();
for(const { wk, file, data, parseError } of weeks){
  const errs = parseError ? [`Not valid JSON: ${parseError}`] : checkWeek(data, wk);
  if(!parseError && data){
    for(const t of data.trivia || []){ const k = sameKey(t.q); if(seenQ.has(k)) errs.push(`Trivia repeats a question from ${seenQ.get(k)}: "${t.q}"`); else seenQ.set(k, wk); }
    for(const p of data.puzzles || []){ const k = sameKey(p.q); if(seenP.has(k)) errs.push(`Puzzle repeats one from ${seenP.get(k)}: "${p.q.slice(0, 60)}…"`); else seenP.set(k, wk); }
  }
  if(errs.length){ bad++; console.log(`✗ ${file}`); errs.forEach(e => console.log(`   - ${e}`)); }
  else console.log(`✓ ${file} (${data.status || 'draft'})`);
}
const now = currentWeek(), have = new Set(weeks.map(w => w.wk));
const missing = [0, 1, 2].map(n => weekAfter(now, n)).filter(wk => !have.has(wk));
console.log(`\nThis week is ${now}.` + (missing.length ? ` Still to write: ${missing.join(', ')}.` : ' This week and the next two are written.'));
if(bad){ console.log(`\n${bad} week file(s) need fixing.`); process.exit(1); }
