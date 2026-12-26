// The shape of a week's game content, and a checker for it.
// Used by the app (to ignore a broken week), by scripts/check-content.mjs (before
// anything is uploaded) and by the admin page (before saving an edit).
//
// A week looks like this (content/weeks/wk20261228.json):
// {
//   "week": "wk20261228",
//   "status": "draft" | "approved",
//   "trivia":  [ { "q": "Question?", "a": "Right answer", "wrong": ["x","y","z"], "cat": "Geography" }, ... 8 of them ],
//   "puzzles": [ { "q": "Riddle", "a": ["answer", "other accepted spelling"], "h": "Hint" }, ... 3 of them ],
//   "words":   [ "lighthouse", "pancake", ... at least 12 drawing words ]
// }

export const COUNTS = { trivia: 8, puzzles: 3, minWords: 12 };
const isStr = (v, max = 300) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const squash = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Returns a list of problems in plain English. An empty list means the week is good.
export function checkWeek(w, wk){
  const errs = [];
  if(!w || typeof w !== 'object') return ['The week is empty.'];
  if(!/^wk\d{8}$/.test(w.week || '')) errs.push('"week" must look like wk20261228.');
  if(wk && w.week !== wk) errs.push(`"week" says ${w.week} but the file is for ${wk}.`);
  if(w.status !== undefined && !['draft', 'approved'].includes(w.status)) errs.push('"status" must be "draft" or "approved".');

  const T = Array.isArray(w.trivia) ? w.trivia : [];
  if(T.length !== COUNTS.trivia) errs.push(`Needs exactly ${COUNTS.trivia} trivia questions (has ${T.length}).`);
  T.forEach((t, i) => {
    const n = `Trivia ${i + 1}`;
    if(!isStr(t?.q)) errs.push(`${n}: the question is missing.`);
    if(!isStr(t?.a, 80)) errs.push(`${n}: the right answer is missing.`);
    if(!Array.isArray(t?.wrong) || t.wrong.length !== 3 || !t.wrong.every(x => isStr(x, 80))) errs.push(`${n}: needs exactly 3 wrong answers.`);
    else if(new Set([t.a, ...t.wrong].map(squash)).size !== 4) errs.push(`${n}: the 4 answers must all be different.`);
  });

  const P = Array.isArray(w.puzzles) ? w.puzzles : [];
  if(P.length !== COUNTS.puzzles) errs.push(`Needs exactly ${COUNTS.puzzles} Lockbox puzzles (has ${P.length}).`);
  P.forEach((p, i) => {
    const n = `Puzzle ${i + 1}`;
    if(!isStr(p?.q, 500)) errs.push(`${n}: the riddle is missing.`);
    if(!Array.isArray(p?.a) || !p.a.length || !p.a.every(x => isStr(x, 40) && squash(x))) errs.push(`${n}: needs at least one accepted answer (letters or numbers).`);
    if(!isStr(p?.h, 200)) errs.push(`${n}: the hint is missing.`);
  });

  const W = Array.isArray(w.words) ? w.words : [];
  if(W.length < COUNTS.minWords) errs.push(`Needs at least ${COUNTS.minWords} drawing words (has ${W.length}).`);
  if(!W.every(x => isStr(x, 30))) errs.push('Every drawing word must be short text.');
  if(new Set(W.map(squash)).size !== W.length) errs.push('Drawing words must not repeat.');
  return errs;
}

// Turns a checked week into what the games use: trivia as [question, [right, ...wrong]].
export function toGameSet(w){
  return {
    trivia: w.trivia.map(t => [t.q, [t.a, ...t.wrong]]),
    puzzles: w.puzzles.map(p => ({ q: p.q, a: p.a, h: p.h })),
    words: w.words.slice(),
  };
}

// Simplified text used to spot the same question or word turning up twice.
export const sameKey = squash;
