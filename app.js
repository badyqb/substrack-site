// Paste the TestFlight or App Store address here. Every "coming soon" then becomes a "Get the app" button.
const APP_LINK = '';

if (APP_LINK) for (const s of document.querySelectorAll('[data-get]')) {
  const a = document.createElement('a');
  a.className = s.className; a.href = APP_LINK; a.textContent = 'Get the app';
  s.replaceWith(a);
}

const $ = id => document.getElementById(id);
const all = (q, el = document) => [...el.querySelectorAll(q)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- Dates: every perk keeps its distance from today, everywhere on the page
const on = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const say = (d, o) => d.toLocaleDateString('en-GB', o);
all('[data-in]').forEach(e => { e.textContent = say(on(+e.dataset.in), { day: 'numeric', month: 'long' in e.dataset ? 'long' : 'short' }).replace('Sept', 'Sep'); });

// ---- Motion 2.1, from docs/motion.md
const SMALL = 180, SHEET = 280, PAGE = 420, LAND = 'cubic-bezier(.2,.8,.2,1)', LEAVE = 'cubic-bezier(.5,0,.8,.4)';
const go = (el, frames, duration, easing = LAND, o = {}) => el.animate(frames, { duration: still.matches ? 1 : duration, easing, fill: 'both', ...o }).finished.catch(() => {});
function bezier(x1, y1, x2, y2) {
  const at = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return x => { let lo = 0, hi = 1; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; at(x1, x2, m) < x ? lo = m : hi = m; } return at(y1, y2, (lo + hi) / 2); };
}
const nib = bezier(.6, 0, .32, 1);

// ---- The pen. One confident pull: it touches down and pools, starts slowly, thins out as it speeds up, and lifts off.
function stroke(svg, seed) {
  const w = svg.clientWidth, h = svg.clientHeight, r = n => { const v = Math.sin(seed * 91.7 + n * 37.3) * 9301; return (v - Math.floor(v)) * 2 - 1; };
  const a = [-6 + r(1) * 2, h * .64 + r(2) * 1.2], b = [w + 8 + r(3) * 3, h * .36 + r(4) * 1.6];
  const c = [w * (.46 + r(5) * .08), (a[1] + b[1]) / 2 - 1.6 + r(6) * 1.5];          // a slight arc from the wrist, never a wave
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), heavy = 1.62 + r(7) * .12;
  const point = t => [0, 1].map(k => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]);
  const half = t => heavy * (1 + .2 * Math.exp(-t * len / 8) - .42 * Math.sin(Math.PI * Math.min(1, t * 1.08)) ** 1.4 - .52 * clamp((t - .86) / .14, 0, 1) ** 1.6);
  const path = svg.firstElementChild;
  const draw = (p, press = 1) => {
    const L = [], R = [], n = Math.max(2, Math.ceil(44 * p));
    for (let i = 0; i <= n; i++) {
      const t = p * i / n, [x, y] = point(t), [x2, y2] = point(t + .004), d = Math.hypot(x2 - x, y2 - y) || 1, k = half(t) * press;
      L.push([x - (y2 - y) / d * k, y + (x2 - x) / d * k]); R.unshift([x + (y2 - y) / d * k, y - (x2 - x) / d * k]);
    }
    const f = q => q.map(v => v.toFixed(2)).join(' '), e = (half(p) * press).toFixed(2), s = (half(0) * press).toFixed(2);
    path.setAttribute('d', `M${f(L[0])}L${L.slice(1).map(f).join('L')}A${e} ${e} 0 0 0 ${f(R[0])}L${R.slice(1).map(f).join('L')}A${s} ${s} 0 0 0 ${f(L[0])}Z`);
  };
  return { draw, ms: 160 + len / 600 * 1000, rest: 80 };
}
const strokes = new WeakMap();
function ink(svg, seed) {                                  // resolves when the pen leaves the paper
  const s = stroke(svg, seed), run = {}; strokes.set(svg, run); svg.getAnimations().forEach(a => a.cancel());
  if (still.matches) { s.draw(1); return Promise.resolve(true); }
  return new Promise(done => {
    let t0;
    const f = t => {
      if (strokes.get(svg) !== run) return done(false);
      t0 ??= t; const u = t - t0;
      if (u < s.rest) s.draw(.004, .35 + .65 * u / s.rest); else s.draw(Math.max(.004, nib(Math.min(1, (u - s.rest) / s.ms))));
      u < s.rest + s.ms ? requestAnimationFrame(f) : done(true);
    };
    requestAnimationFrame(f);
  });
}
async function unink(svg) {
  const run = {}; strokes.set(svg, run);
  await go(svg, [{ opacity: 1 }, { opacity: 0 }], SMALL * .7, LEAVE);
  if (strokes.get(svg) === run) { svg.firstElementChild.removeAttribute('d'); svg.getAnimations().forEach(a => a.cancel()); }
}

// ---- The slip. The pen says what happened; then the bill rolls to its new figure.
const rows = all('.row'), total = $('total');
let shown = '';
function roll(text) {
  const old = shown; shown = text; total.setAttribute('aria-label', text);
  const from = [...old.padStart(text.length)], to = [...text], cells = [];
  total.replaceChildren(...to.map(ch => { const s = document.createElement('span'); s.textContent = ch; cells.push(s); return s; }));
  if (!old || still.matches) return;
  const shift = from.length - to.length;
  cells.forEach((s, i) => { if (from[i + shift] !== to[i]) s.animate([{ transform: 'translateY(.24em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: SHEET, delay: i * 26, easing: LAND, fill: 'backwards' }); });
}
const sum = l => l.reduce((n, r) => n + +r.dataset.cost, 0);
function add() {
  const cut = rows.filter(r => r.getAttribute('aria-pressed') === 'true'), due = sum(rows) - sum(cut);
  $('kept').textContent = !cut.length ? 'If you forget all five' : due ? `$${sum(cut)} you keep` : 'Nothing left to use, either';
  if (shown !== '$' + due) roll('$' + due);
}
let marks = 0;
async function cross(r) {
  const was = r.getAttribute('aria-pressed') === 'true', svg = r.querySelector('.pen');
  r.setAttribute('aria-pressed', !was);
  was ? unink(svg) : await ink(svg, rows.indexOf(r) + 1 + marks++ * .37);
  add();
}
add();
rows.forEach(r => r.addEventListener('click', () => { clearTimeout(hint); cross(r); }));
const hint = setTimeout(() => cross(rows[1]), 1500);       // the first one is crossed out for you, to show how

// The headline's words rise into place
const h1 = document.querySelector('h1');
if (!still.matches) { const words = h1.textContent.trim().split(/\s+/); h1.setAttribute('aria-label', words.join(' ')); h1.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><span style="--n:${i}">${w}</span></span>`).join(' '); }

// ---- Sheets stack: foot at 46% of the screen, then shrink up to 6% while the next slides over
const leaves = all('.leaf');
function seat() { leaves.forEach(l => l.style.setProperty('--stick', Math.round(innerHeight * .46 - l.offsetHeight) + 'px')); pack(); }
let due = false;
function pack() {
  due = false;
  if (still.matches) return;
  leaves.forEach((l, i) => {
    const next = leaves[i + 1]; if (!next) return;
    const over = innerHeight * .46 + 14 - next.getBoundingClientRect().top;
    l.style.scale = (1 - .06 * clamp(over / (innerHeight * .46), 0, 1)).toFixed(4);
  });
}
addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(pack); } }, { passive: true });
new ResizeObserver(seat).observe(document.querySelector('.stack')); addEventListener('resize', seat);
// Tabbing back to something under a later sheet brings its own sheet back out
document.addEventListener('focusin', e => {
  const l = e.target.closest('.leaf'); if (!l || still.matches || !e.target.matches(':focus-visible')) return;
  const y = l.previousElementSibling.getBoundingClientRect().top + e.target.getBoundingClientRect().top - l.getBoundingClientRect().top;
  if (y < 60 || y > innerHeight - 80) scrollBy(0, y - innerHeight * .4);
});
const whenSeen = (el, part, f, margin = '0px') => new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); f(); } }, { threshold: part, rootMargin: margin }).observe(el);

// ---- Halftone: logos redrawn as print dots on a 45 degree grid, as Halftone.make does in the app
all('.tone').forEach(async c => {
  const id = c.dataset.tone, sym = $(id), bg = document.querySelector(`[data-logo=${id}]`).style.backgroundColor;
  const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 24 24"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs><rect width="24" height="24" fill="${bg}"/><rect width="24" height="24" fill="url(#g)"/>${sym.innerHTML}</svg>`);
  await img.decode();
  const N = 200, src = new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true }); src.drawImage(img, 0, 0, N, N);
  const px = src.getImageData(0, 0, N, N).data, size = 52, cell = 2.5, z = 4, x = c.getContext('2d'); c.width = c.height = size * z; x.scale(z, z);
  const tone = (u, v) => {
    let s = 0, n = 0;
    for (let j = -3; j <= 3; j += 2) for (let i = -3; i <= 3; i += 2) { const a = Math.round(u / size * N) + i, b = Math.round(v / size * N) + j; if (a < 0 || b < 0 || a >= N || b >= N) continue; const k = (b * N + a) * 4; s += (.299 * px[k] + .587 * px[k + 1] + .114 * px[k + 2]) / 255; n++; }
    return n ? Math.max(.09, clamp((1 - s / n - .04) / .86, 0, 1)) : 0;
  };
  x.fillStyle = '#f4f1ea'; x.fillRect(0, 0, size, size); x.fillStyle = '#1c1a17'; x.beginPath();
  const q = Math.SQRT1_2, reach = size * 2 / cell;
  for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) {
    const u = (a + .5) * cell, v = (b + .5) * cell, X = u * q + v * q, Y = v * q - u * q;
    if (X < -cell || Y < -cell || X > size + cell || Y > size + cell) continue;
    const r = cell * .64 * Math.sqrt(tone(X, Y)); x.moveTo(X + r, Y); x.arc(X, Y, r, 0, 7);
  }
  x.fill();
});

// ---- The memo pile, after Pile.swift
const pile = $('pile'), notes = all('.note'), next = $('next'), LAST = notes.length - 1;
let turn = 0, dx = 0, dropped = false;
const REST = [[1, -.6, 0, 0], [.985, 1.7, 3, 7], [.97, -1.8, -2, 13], [.955, 1.3, 2, 19]], AIR = [[1.13, 5, 14, -60], [1.13, -7, -16, -54], [1.13, 6, 10, -48], [1.13, -5, -8, -42]];
const css = ([s, r, x, y]) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
const away = () => pile.getBoundingClientRect().right + 90;
function pose(d) {
  const w = pile.clientWidth, home = turn > 0 ? clamp(dx / (w * .95), 0, 1) : 0;
  if (d < 0) { const out = 1 - (d === -1 ? home : 0); return [1, -.6 - 15.4 * out, -away() * out, 18 * out]; }
  if (d === 0 && !home) return [1, -.6 + dx / w * 14, dx, Math.abs(dx) * .05];
  const e = Math.max(0, d - clamp(-dx / (w * .6), 0, 1) + home), lo = Math.min(2, Math.floor(e)), f = Math.min(1, e - lo);
  return REST[lo].map((v, k) => v + (REST[lo + 1][k] - v) * f);
}
function place(ms = 0, ease = 'ease-out') {
  notes.forEach((n, i) => {
    const d = i - turn;
    n.style.transition = ms && !still.matches ? `transform ${ms}ms ${ease}, box-shadow ${ms}ms` : 'none';
    n.style.transform = css(pose(d)); n.style.zIndex = 10 - i;
    n.style.boxShadow = d === 0 && dx ? '0 12px 20px rgb(0 0 0 / .17)' : '';
    n.querySelector('.tape').style.opacity = d <= 0 ? 1 : clamp(-dx / 30, 0, 1);
    n.setAttribute('aria-hidden', d !== 0); n.style.visibility = d < -1 ? 'hidden' : '';
  });
  next.textContent = turn === LAST ? 'Take them out again' : 'Next note';
}
const light = () => { const n = notes[turn]; if (n.classList.contains('wait')) n.classList.replace('wait', 'ink'); };
async function drop() {                                    // bottom note first, quick and flat, no bounce
  dropped = true; turn = 0; dx = 0; notes.forEach(n => { n.classList.remove('ink'); n.classList.add('wait'); }); place();
  if (!still.matches) await Promise.all(notes.map((n, i) => {
    const delay = 160 + 100 * (LAST - i), end = css(REST[i]);
    n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 80, delay, fill: 'backwards' });
    return n.animate([{ transform: css(AIR[i]), boxShadow: '0 44px 34px rgb(0 0 0 / .2)' }, { transform: end, boxShadow: '0 2px 4px rgb(0 0 0 / .13)' }], { duration: 240, delay, easing: 'cubic-bezier(.45,.05,.6,1)', fill: 'backwards' }).finished;
  }));
  light();
}
function step(by, speed = 0) {                             // a flicked card keeps the finger's speed
  const left = away() - Math.abs(dx), ms = speed ? clamp(left / speed * 1.5, 190, 400) : 340;
  turn = clamp(turn + by, 0, LAST); dx = 0; place(ms); setTimeout(light, ms * .7);
}
notes.forEach(n => n.classList.add('wait')); place(); next.hidden = false;
next.addEventListener('click', () => turn === LAST ? drop() : step(1));
let held = null;
pile.addEventListener('pointerdown', e => { if (e.button) return; held = { id: e.pointerId, x: e.clientX, t: e.timeStamp, v: 0, last: e.clientX }; pile.setPointerCapture(e.pointerId); });
pile.addEventListener('pointermove', e => {
  if (!held || e.pointerId !== held.id) return;
  const x = e.clientX - held.x, dt = e.timeStamp - held.t;
  if (dt > 0) { held.v = held.v * .4 + (e.clientX - held.last) / dt * .6; held.last = e.clientX; held.t = e.timeStamp; }
  const stuck = (x > 0 && turn === 0) || (x < 0 && turn === LAST); dx = stuck ? x / (1 + Math.abs(x) / 90) : x;
  if (Math.abs(x) > 3) { pile.classList.add('held'); place(); }
});
const release = e => {
  if (!held || e.pointerId !== held.id) return;
  const { v } = held, far = Math.abs(dx) > pile.clientWidth * .22 || (Math.abs(v) > .42 && v * dx > 0); held = null; pile.classList.remove('held');
  if (e.type === 'pointerup' && far && dx < 0 && turn < LAST) step(1, Math.abs(v));
  else if (e.type === 'pointerup' && far && dx > 0 && turn > 0) step(-1, Math.abs(v));
  else if (dx) { dx = 0; place(SHEET, LAND); }
};
pile.addEventListener('pointerup', release); pile.addEventListener('pointercancel', release);
whenSeen(pile, .6, drop);

// ---- Stamp ink, after InkPress.swift: dark along a wandering rim, pale and blotchy inside, a faint bleed into the paper
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function noise(w, h, cell, seed) {
  const gw = Math.floor(w / cell) + 3, gh = Math.floor(h / cell) + 3; let s = (seed * 2654435761 >>> 0) || 1;
  const g = Float32Array.from({ length: gw * gh }, () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const fy = y / cell, iy = Math.floor(fy), ty = smooth(fy - iy, 0, 1);
    for (let x = 0; x < w; x++) { const fx = x / cell, ix = Math.floor(fx), tx = smooth(fx - ix, 0, 1), q = iy * gw + ix, t = g[q] + (g[q + 1] - g[q]) * tx, b = g[q + gw] + (g[q + gw + 1] - g[q + gw]) * tx; out[y * w + x] = t + (b - t) * ty; } }
  return out;
}
function blur(a, w, h, r) {
  let src = a, dst = new Float32Array(a.length); const n = 2 * r + 1;
  const pass = (count, len, st, nx) => { for (let j = 0; j < count; j++) { const o = j * nx; let s = 0; for (let i = -r; i <= r; i++) s += src[o + clamp(i, 0, len - 1) * st]; for (let i = 0; i < len; i++) { dst[o + i * st] = s / n; s += src[o + Math.min(len - 1, i + r + 1) * st] - src[o + Math.max(0, i - r) * st]; } } [src, dst] = [dst, src === a ? new Float32Array(a.length) : src]; };
  for (let k = 0; k < 2; k++) { pass(h, w, 1, w); pass(w, h, w, 1); }
  return src;
}
const PAD = 4, SIZE = [132, 46];
function press(canvas, z, seed) {
  const k = clamp(z * (devicePixelRatio || 1), 2.4, 5), w = Math.round((SIZE[0] + PAD * 2) * k), h = Math.round((SIZE[1] + PAD * 2) * k), c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  c.scale(k, k); c.translate(PAD, PAD); c.lineWidth = 2.9; c.beginPath(); c.roundRect(1.45, 1.45, SIZE[0] - 2.9, SIZE[1] - 2.9, 2.6); c.stroke();
  const line = (text, font, gap, y) => { c.font = font; const ws = [...text].map(ch => c.measureText(ch).width + gap); let x = (SIZE[0] - ws.reduce((a, b) => a + b, 0) + gap) / 2; [...text].forEach((ch, i) => { c.fillText(ch, x, y); if (!gap) c.fillText(ch, x + .35, y); x += ws[i]; }); };
  line('DATES CHECKED', '700 9.5px -apple-system, system-ui, sans-serif', .8, 18.2);
  line(say(on(0), { day: '2-digit', month: 'short', year: 'numeric' }).replace('Sept', 'Sep').toUpperCase(), '500 15.5px "DM Mono", monospace', 0, 35.6);
  const px = c.getImageData(0, 0, w, h).data, R = n => Math.max(1, Math.round(n * k / 3));
  const wx = noise(w, h, 2.3 * k, seed), wy = noise(w, h, 2.3 * k, seed + 1), blot = noise(w, h, 2.6 * k, seed + 2), fine = noise(w, h, 1.1 * k, seed + 3), patch = noise(w, h, 26 * k, seed + 4);
  let a = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; a[i] = px[(clamp(y + Math.trunc((wy[i] - .5) * 1.5 * k), 0, h - 1) * w + clamp(x + Math.trunc((wx[i] - .5) * 1.5 * k), 0, w - 1)) * 4 + 3] / 255; }
  a = blur(a, w, h, R(1)).map(v => smooth(v, .26, .6));
  const near = blur(a, w, h, R(2)), wide = blur(a, w, h, R(4)), out = new ImageData(w, h);
  for (let i = 0; i < a.length; i++) {
    const core = smooth(near[i], .7, .98), mid = .3 + .62 * smooth(blot[i] * .72 + fine[i] * .28, .26, .74);
    out.data.set([212, 36, 27, 255 * Math.min(1, Math.max(a[i] * (.96 * (1 - core) + mid * core) * (.86 + .14 * smooth(patch[i], .2, .55)), .11 * wide[i]))], i * 4);
  }
  canvas.width = w; canvas.height = h; canvas.getContext('2d').putImageData(out, 0, 0);
}

// ---- The stamper: across, a wind-up, a chop, a rest, and an unhurried lift
const sums = $('sums'), print = $('print'), tool = $('stamper'), SEATS = [[0, -4, -3], [-1, -3, -2.2], [2, -6, -4], [-1, -4, -1.6]];
[['dd', { day: '2-digit' }], ['mm', { month: 'short' }], ['yy', { year: 'numeric' }]].forEach(([id, o]) => { $(id).textContent = say(on(0), o).replace('Sept', 'Sep').toUpperCase(); });
let presses = 0, busy = false, where;
function aim() {                                           // over the end of the total, as wide against it as in the app
  const g = $('grand').getBoundingClientRect(), s = sums.getBoundingClientRect(), k = s.width / sums.offsetWidth || 1, z = clamp((sums.offsetWidth - (g.right - s.left) / k + 6) / (SIZE[0] - 9), .85, parseFloat(getComputedStyle($('grand')).fontSize) / 40);
  const [sx, sy, tilt] = SEATS[Math.max(0, presses - 1) % 4], W = SIZE[0] * z;
  const x = Math.min((g.right - s.left) / k - 9 * z + sx * z, sums.offsetWidth - W + 6), y = (g.top - s.top) / k + g.height / k * .5 - SIZE[1] * z / 2 + sy * z;
  where = { z, tilt, cx: x + W / 2, cy: y + SIZE[1] * z / 2 };
  Object.assign(print.style, { width: (SIZE[0] + PAD * 2) * z + 'px', height: (SIZE[1] + PAD * 2) * z + 'px', transform: `translate(${x - PAD * z}px,${y - PAD * z}px) rotate(${tilt}deg)` });
}
async function stamp() {
  if (busy) return; busy = true; presses++;
  await document.fonts.load('500 15.5px "DM Mono"');
  if (presses > 1) await go(print, [{ opacity: .86 }, { opacity: 0 }], SMALL * .7, LEAVE);
  aim(); press(print, where.z, presses * 7 + 3);
  const { z, cx, cy, tilt } = where, at = (x, y, r, s) => ({ transform: `translate(${cx - 64 + x * z}px,${cy - 68 + y * z}px) rotate(${r}deg) scale(${s * z})` });
  const show = () => go(print, [{ opacity: 1 }, { opacity: .86 }], 700, 'ease-out');
  if (still.matches) { show(); busy = false; return; }
  print.getAnimations().forEach(a => a.cancel()); print.style.opacity = 0;
  const shade = tool.firstElementChild, air = { opacity: .17, filter: 'blur(8px)', transform: 'translateY(13px)' }, high = { opacity: .11, filter: 'blur(12px)', transform: 'translateY(24px)' }, flat = { opacity: .34, filter: 'blur(3px)', transform: 'translateY(2px)' };
  tool.getAnimations().forEach(a => a.cancel()); tool.style.visibility = 'visible';
  const start = at(46, -118, 12, 1.2), hover = at(0, -24, 5, 1.14), top = at(0, -44, 8, 1.22), down = at(0, 0, tilt, 1), off = at(5, -66, 4, 1.1);
  go(tool, [{ opacity: 0 }, { opacity: 1 }], 120, 'linear');
  go(shade, [air, air], 1); await go(tool, [start, hover], 300, 'cubic-bezier(.3,.28,.2,1)');
  go(shade, [air, high], 180, 'cubic-bezier(.2,.6,.3,1)'); await go(tool, [hover, top], 180, 'cubic-bezier(.2,.6,.3,1)'); await wait(36);
  go(shade, [high, flat], 70, 'cubic-bezier(.7,0,1,.7)'); await go(tool, [top, down], 70, 'cubic-bezier(.7,0,1,.7)');
  print.style.opacity = ''; show();
  sums.animate([{ transform: 'none' }, { transform: 'translateY(1.5px)' }, { transform: 'none' }], { duration: 200, easing: 'ease-out' });      // the page gives a little
  await wait(165);
  go(shade, [flat, { ...air, opacity: 0 }], PAGE, 'cubic-bezier(.6,0,.4,1)'); go(tool, [{ opacity: 1 }, { opacity: 1, offset: .55 }, { opacity: 0 }], PAGE, 'linear');
  await go(tool, [down, off], PAGE, 'cubic-bezier(.6,0,.4,1)');
  tool.style.visibility = ''; busy = false;
}
$('stampit').addEventListener('click', stamp);
whenSeen($('stampit'), 1, async () => { await wait(350); stamp(); }, '0px 0px -28% 0px');
addEventListener('resize', () => { if (presses && !busy) aim(); });

// ---- The dark ledger is written in from the left; then one perk is let go
const led = $('led'), lines = all('tbody tr', led), flips = led.querySelector('.flips');
const letGo = () => { flips.textContent = 'Cancelled'; flips.classList.add('off'); };
if (still.matches) letGo();
else {
  lines.forEach(l => { l.style.clipPath = 'inset(0 100% 0 0)'; });
  whenSeen(led, .45, async () => {
    await Promise.all(lines.map((l, i) => go(l, [{ clipPath: 'inset(-4px 100% -4px 0)' }, { clipPath: 'inset(-4px -4px -4px 0)' }], PAGE, 'cubic-bezier(.6,0,.32,1)', { delay: i * 110 })));
    lines.forEach(l => { l.style.clipPath = ''; l.getAnimations().forEach(a => a.cancel()); });
    await wait(500); await go(flips, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-6px)' }], SMALL * .4, LEAVE);
    letGo(); go(flips, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], SMALL);
  });
}

// ---- The last sheet is torn off along the bottom, with paler fibres showing
const sheet = document.querySelector('.last .paper i'), fibre = document.createElement('i');
function tear() {
  const w = sheet.offsetWidth, n = Math.round(w / 9); let y = 8;
  const edge = Array.from({ length: n + 1 }, (_, i) => { y = clamp(y + (Math.random() - .5) * 5, 3, 15); return [i / n * 100, y]; });
  const poly = d => `polygon(0 0,100% 0,${[...edge].reverse().map(([x, v]) => `${x.toFixed(2)}% calc(100% - ${(v + d + (d ? Math.random() * 2 : 0)).toFixed(1)}px)`).join()})`;
  sheet.style.clipPath = poly(2.5); fibre.style.clipPath = poly(0);
}
fibre.style.background = '#fdfcf9'; sheet.before(fibre); tear();
seat(); document.fonts.ready.then(seat);
