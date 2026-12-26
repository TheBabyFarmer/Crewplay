// The admin page (open the app with #admin on the end of the address, or use the
// button on your profile). Admins can review this week and the next three, fix
// any question, and mark a week approved. Who counts as an admin is set in
// content/admins.json; the database rules refuse edits from anyone else.
import { WK } from './week.js';
import { checkWeek } from './content-check.js';

const weekAfter = (wk, n) => {
  const d = new Date(Date.UTC(+wk.slice(2, 6), +wk.slice(6, 8) - 1, +wk.slice(8, 10) + 7 * n));
  return `wk${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
};
const label = wk => new Date(Date.UTC(+wk.slice(2, 6), +wk.slice(6, 8) - 1, +wk.slice(8, 10))).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

export const isAdmin = async store => !store.demo && (await store.get(`admins/${store.uid()}`)) === true;

export async function adminPage({ store, ov, head, esc, $ }){
  if(!await isAdmin(store)){
    const id = store.uid() || '';
    ov(`${head('Admin')}<div class="card"><b>You're not an admin yet.</b>
      <p class="muted">Your player id is below. Send it to Claude, or add it to <code>content/admins.json</code>, to get access.</p>
      <input type="text" readonly value="${esc(id)}" id="aid"><button class="btn alt" id="acp" style="margin-top:10px">Copy id</button><p class="muted" id="acm"></p></div>`);
    $('#acp').onclick = async () => { try{ await navigator.clipboard.writeText(id); $('#acm').textContent = 'Copied.'; }catch{ $('#aid').select(); $('#acm').textContent = 'Select and copy the id above.'; } };
    return;
  }
  const wks = [0, 1, 2, 3].map(n => weekAfter(WK, n));
  const sets = await Promise.all(wks.map(wk => store.get(`content/${wk}`)));
  ov(`${head('Weekly content')}<p class="muted">New sets are written each week and uploaded automatically. Review them here, fix anything, then approve.</p>
    ${wks.map((wk, i) => { const s = sets[i];
      const st = !s ? '<span style="color:var(--coral);font-weight:700">Missing: backup lists will be used</span>'
        : `${s.status === 'approved' ? '✓ Approved' : 'Draft'}${s.edited ? ' · edited here' : ''}`;
      return `<button class="card opt" data-i="${i}" style="display:block"><b>${i ? 'Week of ' : 'This week · '}${esc(label(wk))}</b><br><span class="muted">${st}</span></button>`; }).join('')}`);
  document.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; if(sets[i]) editor(wks[i], sets[i]); });

  function editor(wk, s){
    const live = wk === WK;
    const lab = (id, t, good) => `<label for="${id}" class="muted" style="display:block;font-size:13px;margin-top:8px;${good ? 'color:var(--good);font-weight:700' : ''}">${t}</label>`;
    const inp = (id, v, ph = '', t = ph, good = false) => `${lab(id, t, good)}<input type="text" id="${id}" value="${esc(v)}" placeholder="${esc(ph)}">`;
    const area = (id, v, ph) => `${lab(id, ph)}<textarea id="${id}" rows="3" placeholder="${esc(ph)}" style="width:100%;padding:12px 14px;border:2px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:inherit;font-size:16px">${esc(v)}</textarea>`;
    ov(`${head('Week of ' + label(wk))}
      ${live ? '<p class="err" style="font-weight:700">This week is live. Changes reach players who haven\'t played yet.</p>' : ''}
      <h3>Trivia</h3>${s.trivia.map((t, i) => `<div class="card"><b>Q${i + 1}</b>${t.cat ? ` <span class="muted">· ${esc(t.cat)}</span>` : ''}${area(`tq${i}`, t.q, 'Question')}
        ${inp(`ta${i}`, t.a, 'Right answer', '✓ Right answer', true)}${t.wrong.map((w, j) => inp(`tw${i}_${j}`, w, 'Wrong answer', `Wrong answer ${j + 1}`)).join('')}</div>`).join('')}
      <h3>Lockbox puzzles</h3>${s.puzzles.map((p, i) => `<div class="card"><b>Lock ${i + 1}</b>${area(`pq${i}`, p.q, 'Riddle')}
        ${inp(`pa${i}`, p.a.join(', '), 'Accepted answers, separated by commas')}${inp(`ph${i}`, p.h, 'Hint')}</div>`).join('')}
      <h3>Drawing words</h3><div class="card">${inp('ww', s.words.join(', '), 'Words, separated by commas')}</div>
      <p class="err" id="ae"></p>
      <div class="row" style="flex-wrap:wrap;padding-bottom:30px"><button class="btn" id="asv">Save</button><button class="btn" id="aap" style="background:var(--good)">Save and approve</button><button class="btn alt" id="abk">Back</button></div>`);
    const v = id => $('#' + id).value.trim();
    const read = status => ({
      ...s, status,
      trivia: s.trivia.map((t, i) => ({ ...t, q: v(`tq${i}`), a: v(`ta${i}`), wrong: t.wrong.map((_, j) => v(`tw${i}_${j}`)) })),
      puzzles: s.puzzles.map((p, i) => ({ q: v(`pq${i}`), a: v(`pa${i}`).split(',').map(x => x.trim()).filter(Boolean), h: v(`ph${i}`) })),
      words: v('ww').split(',').map(x => x.trim()).filter(Boolean),
      edited: true, editedAt: Date.now(),
    });
    const save = async status => {
      const w = read(status), errs = checkWeek(w, wk);
      if(errs.length){ $('#ae').textContent = errs.join(' '); return; }
      try{ await store.set(`content/${wk}`, w); $('#ae').textContent = ''; adminPage({ store, ov, head, esc, $ }); }
      catch(e){ console.error(e); $('#ae').textContent = "Couldn't save. Check you're still signed in, then try again."; }
    };
    $('#asv').onclick = () => save(s.status || 'draft');
    $('#aap').onclick = () => save('approved');
    $('#abk').onclick = () => adminPage({ store, ov, head, esc, $ });
  }
}
