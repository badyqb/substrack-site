// A small working copy of the app's Ledger, with made-up perks. Wording and rules follow Model.swift.
const $ = (s, r = document) => r.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- dates, as yyyy-mm-dd in local time
const today = new Date(); today.setHours(0, 0, 0, 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const inDays = (n, from = today) => iso(new Date(from.getFullYear(), from.getMonth(), from.getDate() + n));
const days = s => s ? Math.round((parse(s) - today) / 864e5) : null;
const long = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const short = s => Math.abs(days(s)) <= 365
  ? parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  : parse(s).toLocaleDateString('en-GB', { month: 'short' }) + " '" + s.slice(2, 4);

// ---- the sample ledger
const fresh = () => [
  { name: 'Halfmoon', value: 96, status: 'active', kind: 'renewal', date: inDays(12), fit: 'Low', note: 'Sleep sounds. Opened twice since spring.' },
  { name: 'Paperkite', value: 180, status: 'active', kind: 'access', date: inDays(26), fit: 'High', note: 'Slide maker. Good for the monthly review.' },
  { name: 'Tidewell', value: 144, status: 'active', kind: 'none', date: '', fit: 'Medium', note: 'Email for side projects. Look up the date on the billing page.' },
  { name: 'Marginalia', value: 120, status: 'active', kind: 'renewal', date: inDays(171), fit: 'High', note: 'Reading notes, used most days.' },
  { name: 'Inkling Desk', value: 240, status: 'unclaimed', kind: 'none', date: '', fit: 'High', note: 'Save for the portfolio rebuild.' },
  { name: 'Lanternfish', value: 300, status: 'unclaimed', kind: 'none', date: '', fit: 'Medium', note: 'Only if the podcast happens.' },
  { name: 'Oddment', value: 60, status: 'unclaimed', kind: 'none', date: '', fit: 'Low', note: 'Nice to have.' },
  { name: 'Birdseed', value: 84, status: 'year1', kind: 'ended', date: inDays(-40), fit: '', note: 'Used up last year.' },
];
let perks = fresh();
const LABEL = { unclaimed: 'Unclaimed', active: 'Active', canceled: 'Cancelled', ended: 'Ended', year1: 'Year 1' };
const TINT = { unclaimed: '--lil', active: '--sag', canceled: '--pnk', ended: '--gry', year1: '--sky' };
const KIND = { renewal: 'Renews', access: 'Access ends' };
const lean = n => [...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 9 - 4 || 2;
const sticker = n => `<span class="sticker" aria-hidden="true" style="--lean:${lean(n)}deg">${esc(n[0])}</span>`;
const usd = n => 'US$' + n.toLocaleString('en-US');
const sum = l => l.reduce((a, p) => a + p.value, 0);

const undated = p => p.status === 'active' && !p.date;
const due = () => perks.filter(p => p.status === 'active' && (undated(p) || (days(p.date) >= 0 && days(p.date) <= (p.kind === 'renewal' ? 90 : 60))))
  .sort((a, b) => (days(a.date) ?? 1e5) - (days(b.date) ?? 1e5));

function lead(p) {
  if (undated(p)) return [`${p.name} has <mark>no renewal date</mark>`, "Add it from the billing page so it can't charge you by surprise."];
  const n = days(p.date), t = n === 0 ? 'today' : n === 1 ? '1 day' : `${n} days`;
  if (p.kind === 'renewal') return [`${p.name} renews ${n ? 'in ' : ''}<mark>${t}</mark>`, `It charges you on ${long(p.date)}. Cancel by ${long(inDays(-7, parse(p.date)))} if you won't keep it.`];
  return [`${p.name} access ends ${n ? 'in ' : ''}<mark>${t}</mark>`, `Access runs to ${long(p.date)} with no charge, so use it while you can.`];
}

// ---- sounds: the app's own takes, off until asked for
const CUES = { soft: [4, .65], sweep: [3, .69], snap: [7, .49] };
const takes = {}, last = {};
let sounds = false;
function play(cue, force = .8, pitch = 1) {
  const [n, level] = CUES[cue];
  takes[cue] ??= Array.from({ length: n }, (_, i) => new Audio(`sounds/${cue}-${i + 1}.wav`));
  let i; do i = Math.floor(Math.random() * n); while (i === last[cue]);   // never the same take twice running
  last[cue] = i;
  const a = takes[cue][i];
  a.preservesPitch = false; a.playbackRate = pitch * (.98 + Math.random() * .04);
  a.volume = level * (.45 + .55 * Math.min(1, force)); a.currentTime = 0;
  a.play().catch(() => {});
}
$('#sound').onclick = e => {
  sounds = !sounds;
  e.currentTarget.setAttribute('aria-pressed', sounds);
  e.currentTarget.textContent = `Sounds: ${sounds ? 'on' : 'off'}`;
  if (sounds) play('soft');
};
document.querySelectorAll('[data-cue]').forEach(b => b.onclick = () => {
  if (b.dataset.cue === 'snap') for (let i = 0; i < 6; i++) setTimeout(play, i * 75, 'snap');
  else play(b.dataset.cue);
});

// ---- the pile: poses and thresholds from Pile.swift
const pile = $('#pile'), said = $('#said');
const PAPER = ['#f6efda', '#e6eef2', '#f6e6e2'], TAPE = [['teal', 5], ['yellow', -3], ['green', 4]];
const REST = [[1, -.6, 0, 0], [.985, 1.7, 3, 6], [.97, -1.8, -2, 11]];
let notes = [], dx = 0, width = 400;

function drawPile(settle) {
  const list = due(), some = list.slice(0, 3);
  pile.replaceChildren();
  notes = (some.length ? some : [null]).map((p, i) => {
    const el = document.createElement('article');
    el.className = 'note'; el.style.setProperty('--tint', PAPER[i]);
    const [head, body] = p ? lead(p) : ['Nothing needs a decision this quarter.', 'That was the last one. The rest can wait.'];
    el.innerHTML = `<img class="tape" src="img/tape-${TAPE[i][0]}.webp" alt="" draggable="false" style="transform:rotate(${TAPE[i][1]}deg)">
      <p class="caps">${p ? `Memo · ${i + 1} of ${list.length} to decide` : 'Memo'}</p>
      <h2>${p ? sticker(p.name) : ''}<span>${head}</span></h2><p>${body}</p>
      <div class="acts">${p ? '<button type="button" class="btn primary">Review</button>' : '<button type="button" class="btn">Start over</button>'}</div>`;
    $('button', el).onclick = () => p ? review(p) : restart();
    pile.append(el);
    return el;
  });
  $('#next').hidden = notes.length < 2;
  $('#hint').textContent = notes.length > 1 ? 'Flick the note, or tap Review to decide.' : some.length ? 'One left. Tap Review to decide.' : 'All clear.';
  dx = 0;
  if (settle && !still.matches) {      // starts squared up, almost where it ends
    notes.forEach(n => { n.style.transition = 'none'; n.style.transform = 'translateY(-5px) rotate(-.6deg)'; });
    pile.offsetWidth;
    pose(.55);
  } else pose(0);
}

function pose(time = 0, ease = 'cubic-bezier(.22,.8,.28,1)') {
  width = pile.offsetWidth || 400;
  notes.forEach((n, d) => {
    if (n.away) return;
    let s, r, x, y;
    if (d === 0) [s, r, x, y] = [1, -.6 + dx / width * 14, dx, Math.abs(dx) * .05];
    else {      // a note rises a little as the one above is pulled away
      const e = Math.max(0, d - Math.min(1, Math.abs(dx) / (width * .6))), lo = Math.min(1, Math.floor(e)), f = Math.min(1, e - lo);
      [s, r, x, y] = REST[lo].map((v, i) => v + (REST[lo + 1][i] - v) * f);
    }
    n.style.transition = time ? `transform ${time}s ${ease}` : 'none';
    n.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`;
    n.style.zIndex = 10 - d;
    n.inert = d > 0;
    n.classList.toggle('live', d === 0 && notes.length > 1);
    n.classList.toggle('fresh', d === 0);
    $('.tape', n).style.opacity = d === 0 ? .92 : Math.min(.92, Math.abs(dx) / 30);
  });
}

function flick(way, speed = 1440) {
  if (notes.length < 2) return;
  const n = notes.shift(); notes.push(n);
  dx = 0;
  if (sounds) play('soft', speed / 1800, [.94, .98, 1.02][PAPER.length - notes.length] ?? 1);
  fly(n, way, () => pose(0));
  const top = notes[0];
  if (top.away) { clearTimeout(top.away); top.away = 0; top.style.opacity = 1; }
  pose(.3);
}
function fly(n, way, then) {
  n.inert = true;
  n.style.zIndex = 20;
  n.style.transition = 'transform .28s ease-out, opacity .28s ease-in';
  if (still.matches) n.style.transition = 'none';
  n.style.transform = `translate(${way * Math.max(width, innerWidth * .4) * 1.2}px, 18px) rotate(${16 * way}deg)`;
  n.style.opacity = 0;
  n.away = setTimeout(() => { n.away = 0; n.style.transition = 'none'; n.style.opacity = 1; then(); }, still.matches ? 0 : 290);
}

let grab = null;
pile.addEventListener('pointerdown', e => {
  if (e.button || e.target.closest('button')) return;
  grab = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.timeStamp, lastX: e.clientX, v: 0, on: false };
});
pile.addEventListener('pointermove', e => {
  if (!grab || e.pointerId !== grab.id) return;
  const mx = e.clientX - grab.x, my = e.clientY - grab.y;
  if (!grab.on) {
    if (Math.hypot(mx, my) < 6) return;
    if (Math.abs(mx) < Math.abs(my) * 1.2) { grab = null; return; }
    grab.on = true; pile.setPointerCapture(e.pointerId); notes[0].classList.add('held');
  }
  const dt = e.timeStamp - grab.t;
  if (dt > 0) { grab.v = (e.clientX - grab.lastX) / dt * 1000; grab.t = e.timeStamp; grab.lastX = e.clientX; }
  dx = notes.length > 1 ? mx : mx / (1 + Math.abs(mx) / 60);
  pose(0);
});
function drop(e) {
  if (!grab || e.pointerId !== grab.id) return;
  const g = grab; grab = null;
  if (!g.on) return;
  notes[0].classList.remove('held');
  const v = e.timeStamp - g.t > 90 ? 0 : g.v;
  if (e.type === 'pointerup' && notes.length > 1 && (Math.abs(dx) > width * .22 || (Math.abs(v) > 420 && v * dx > 0))) { said.textContent = ''; flick(Math.sign(dx), Math.abs(v)); }
  else { dx = 0; pose(.32); }
}
pile.addEventListener('pointerup', drop);
pile.addEventListener('pointercancel', drop);
$('#next').onclick = () => {
  flick(-1);
  said.textContent = '';
  $('#heard').textContent = $('h2 > span:last-child', notes[0]).textContent;
};
addEventListener('resize', () => pose(0));

// ---- the ledger
function drawLedger(moved) {
  const inSec = { un: p => p.status === 'unclaimed', cl: p => ['active', 'canceled'].includes(p.status), en: p => ['ended', 'year1'].includes(p.status) };
  const secs = [['Decide soon', '--pnk', due(), 'Nothing to decide right now.'],
    ['Unclaimed', '--lil', perks.filter(inSec.un), 'Nothing left to claim.'],
    ['Claimed', '--sag', perks.filter(inSec.cl), 'Nothing claimed.'],
    ['Ended', '--sky', perks.filter(inSec.en), 'Nothing has ended.']];
  $('#tables').innerHTML = secs.map(([title, band, rows, empty]) => `<table>
    <caption class="caps" style="--band:var(${band})">${title}<span>${rows.length} · ${usd(sum(rows))}</span></caption>
    <thead><tr><th scope="col">Perk</th><th scope="col">Status</th><th scope="col">Date</th><th scope="col">Days</th><th scope="col">USD</th></tr></thead>
    <tbody>${rows.map(p => {
      const over = inSec.en(p), n = days(p.date), live = p.status === 'active' && n !== null && n >= 0;
      const sub = [live ? KIND[p.kind] : '', p.fit && !over ? `${p.fit} priority` : ''].filter(Boolean).join(' · ');
      return `<tr class="${over ? 'over' : ''} "${p.name === moved ? ' data-moved' : ''}>
        <td><button type="button" class="perk" data-perk="${esc(p.name)}">${sticker(p.name)}<span><b>${esc(p.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span></button></td>
        <td><span class="tag" style="background:var(${TINT[p.status]})">${LABEL[p.status]}</span></td>
        <td class="${over || !p.date ? 'dim' : ''}">${p.date ? short(p.date) : '–'}</td>
        <td class="${live ? (n <= 30 ? 'hot' : '') : 'dim'}">${live ? n : undated(p) ? '?' : '–'}</td>
        <td class="${over ? 'dim' : ''}">${p.value}</td></tr>`;
    }).join('') || `<tr><td class="none" colspan="5">${empty}</td></tr>`}</tbody></table>`).join('');
  document.querySelectorAll('[data-moved]').forEach(t => seen.observe(t));
  const parts = [['Unclaimed', '--lil', sum(perks.filter(inSec.un))], ['Claimed', '--sag', sum(perks.filter(inSec.cl))], ['Ended', '--sky', sum(perks.filter(inSec.en))]];
  $('#sum').innerHTML = `<p class="caps">Summary</p><p class="total">${usd(sum(perks))}</p>
    <p class="small">Total retail value · ${usd(parts[0][2])} still unclaimed</p>
    <div class="bar" aria-hidden="true">${parts.map(([, c, v]) => `<i style="flex:${v} 0 0;background:var(${c})"></i>`).join('')}</div>
    <ul class="key">${parts.map(([l, c, v]) => `<li><i style="background:var(${c})"></i>${l} ${usd(v)}</li>`).join('')}</ul>`;
}
$('#tables').onclick = e => { const b = e.target.closest('[data-perk]'); if (b) review(perks.find(p => p.name === b.dataset.perk)); };

// a changed row is marked the first time it is actually seen
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('moved'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -15% 0px' });
said.onclick = e => {
  const a = e.target.closest('[data-row]'); if (!a) return;
  e.preventDefault();
  const b = [...document.querySelectorAll('[data-perk]')].filter(x => x.dataset.perk === a.dataset.row).pop();
  reveal(b); b.focus({ preventScroll: true });
};

// ---- the review sheet
const dlg = $('#review'), status = $('#r-status'), date = $('#r-date');
let open = null, from = null;
function review(p) {
  open = p; from = document.activeElement;
  $('#r-meta').textContent = `Edit entry · ${LABEL[p.status]}`;
  $('#r-name').textContent = p.name;
  $('#r-sticker').textContent = p.name[0];
  $('#r-note').textContent = p.note;
  const opts = p.status === 'unclaimed' ? ['unclaimed', 'active'] : p.status === 'year1' ? ['year1'] : ['active', 'canceled', 'ended'];
  status.innerHTML = opts.map(o => `<option value="${o}">${LABEL[o]}</option>`).join('');
  status.value = p.status;
  date.value = p.date;
  $('#r-datelabel').textContent = KIND[p.kind] || (p.status === 'unclaimed' ? 'Key date' : p.date ? 'Ended' : 'Renews');
  dlg.showModal();
}
status.onchange = () => {      // a free year starts the day you claim it
  if (open.status === 'unclaimed') date.value = status.value === 'active' ? iso(new Date(today.getFullYear() + 1, today.getMonth(), today.getDate())) : '';
};
$('#r-close').onclick = () => dlg.close('');
dlg.onclick = e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(''); } };
$('#r-form').onsubmit = e => { e.preventDefault(); dlg.close('save'); };
dlg.onclose = () => {
  const p = open, back = from; open = null;
  if (dlg.returnValue !== 'save' || !p) return;
  dlg.returnValue = '';
  if (p.status === status.value && p.date === date.value) { said.textContent = `${p.name} is unchanged.`; return; }
  const was = due().includes(p), old = p.status;
  p.status = status.value; p.date = date.value;
  if (p.status === 'canceled' || p.status === 'ended') { p.kind = 'ended'; if (p.status === 'ended') p.date = p.date && days(p.date) < 0 ? p.date : iso(today); }
  else if (p.status === 'active' && p.date && !KIND[p.kind]) p.kind = 'renewal';
  const now = due().includes(p);
  const what = old === 'unclaimed' ? 'claimed' : p.status === 'active' ? 'updated' : LABEL[p.status].toLowerCase();
  said.innerHTML = `${esc(p.name)} ${what === 'updated' ? '' : 'marked '}${what}. <a href="#ledger" data-row="${esc(p.name)}">See its row</a>`;
  drawLedger(p.name);
  const top = notes[0], onTop = $('h2', top).textContent.includes(p.name);
  if (was && !now && onTop) {
    if (sounds) play('soft');
    fly(top, -1, () => drawPile(false));
    notes.shift(); pose(.3);
  } else drawPile(false);
  // focus goes back to where it came from, or to the redrawn copy of it
  const row = back?.dataset?.perk && $(`[data-perk="${back.dataset.perk}"]`);
  if (row) row.focus({ preventScroll: true });
  else if (!back?.isConnected || back.closest('.note')) setTimeout(() => $('button', notes[0])?.focus({ preventScroll: true }), 320);
};
$('#nearest').onclick = () => { const p = due()[0]; if (p) review(p); else { restart(); review(due()[0]); } };
function restart() { perks = fresh(); said.textContent = ''; drawLedger(); drawPile(true); }

// ---- stacking sheets
const sheets = [...document.querySelectorAll('.sheet:not(.last)')];
const measure = () => sheets.forEach(s => s.style.setProperty('--stick', `${Math.round(innerHeight * .46 - s.offsetHeight)}px`));
new ResizeObserver(measure).observe(document.body);
sheets.forEach(s => new ResizeObserver(measure).observe(s));
addEventListener('resize', measure);
// where something lies when its sheet is open, not where the stack is holding it
function reveal(el, glide = true) {
  const s = el.closest('.sheet'), lies = s.previousElementSibling.getBoundingClientRect().top + scrollY;
  scrollTo({ top: lies + el.getBoundingClientRect().top - s.getBoundingClientRect().top - innerHeight * .3, behavior: glide && !still.matches ? 'smooth' : 'auto' });
}
// if keyboard focus lands on a sheet that another one covers, scroll back to where it lies open
document.addEventListener('focusin', e => {
  const s = e.target.closest?.('.sheet');
  if (!s || still.matches || !e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  if (hit && s.contains(hit)) return;
  reveal(e.target, false);
});

drawLedger();
drawPile(true);
measure();
