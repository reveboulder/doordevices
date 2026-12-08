/* REVE Boulder — Door Devices (resident map).
   data.json   map drawings, devices, groups, export photos (from REVE Office › Download Page)
   photos.json photos added, replaced or removed by hand in the repository: { deviceId: { wide|std|device: {src,w,h} | {removed:true} } } */
(function () {
'use strict';
const VIEWS = [{ kind: 'wide', label: 'Wide' }, { kind: '', label: 'Standard' }, { kind: 'device', label: 'Device' }];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const kindKey = k => k || 'std';
let DATA = null, EXTRA = {}, level = '1', query = '', byId = {}, lvName = {};

/* ---------- data ---------- */
function photosOf(d) {
  const ov = EXTRA[d.id] || {};
  return VIEWS.map(v => {
    const o = ov[kindKey(v.kind)];
    if (o && o.removed) return null;
    if (o && o.src) return { kind: v.kind, label: v.label, src: o.src, w: o.w, h: o.h };
    const p = (d.photos || []).find(x => (x.kind || '') === v.kind);
    return p ? Object.assign({}, p, { label: v.label }) : null;
  }).filter(Boolean);
}
async function load() {
  const [data, extra] = await Promise.all([
    fetch('data.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()),
    fetch('photos.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
  ]);
  DATA = data; EXTRA = extra || {};
  const st = document.createElement('style'); st.textContent = DATA.mapCss || ''; document.head.appendChild(st);
  byId = Object.fromEntries(DATA.devices.map(d => [d.id, d]));
  lvName = Object.fromEntries(DATA.levels.map(l => [l.id, l.name]));
  level = DATA.levels[0].id;
  $('upd').textContent = DATA.updated;
  render();
}

/* ---------- map, list, search ---------- */
const matches = d => !!query && d.name.toLowerCase().includes(query);
const shortName = l => l.id === '1' ? '1' : l.id === '2' ? '2' : l.id;
function render() {
  $('floors').innerHTML = '<span class="floors-lbl">Floor</span>' + DATA.levels.map(l => '<button type="button" class="fl' + (l.id === level ? ' active' : '') + '" data-lv="' + l.id + '" title="' + esc(l.name) + '" aria-label="' + esc(l.name) + '" aria-pressed="' + (l.id === level) + '">' + esc(shortName(l)) + '</button>').join('');
  const L = DATA.levels.find(l => l.id === level);
  $('map').innerHTML = '<svg viewBox="20 150 1120 760" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' + esc(L.name) + '">' + L.svg + '</svg>';
  $('map').querySelectorAll('[data-door]').forEach(g => {
    const d = byId[g.dataset.door]; if (!d) return;
    g.classList.toggle('has-photo', photosOf(d).length > 0);
    if (query) g.classList.add(matches(d) ? 'match' : 'dim');
    g.insertAdjacentHTML('beforeend', '<title>' + esc(d.name) + '</title>');
  });
  if ($('mapStage').classList.contains('fit')) fitSize();
  const hits = DATA.devices.filter(matches);
  $('note').innerHTML = query ? hits.length + ' match' + (hits.length === 1 ? '' : 'es') + DATA.levels.filter(l => l.id !== level && hits.some(d => d.level === l.id)).map(l => ' · <button type="button" class="chip" data-lv="' + l.id + '">' + hits.filter(d => d.level === l.id).length + ' on ' + esc(l.name) + '</button>').join('') : '';
  $('list').innerHTML = DATA.groups.map(g => {
    const items = DATA.devices.filter(d => d.group === g.id && (!query || matches(d)));
    if (!items.length) return '';
    return '<div class="grp">' + esc(g.label) + '</div>' + items.map(d => '<button type="button" class="item' + (matches(d) ? ' match' : '') + '" data-dev="' + esc(d.id) + '">' + esc(d.name) + (d.level !== level ? ' <span class="lvl">' + esc(lvName[d.level]) + '</span>' : '') + (photosOf(d).length ? '<span class="cam" aria-label="Has photos">📷</span>' : '') + '</button>').join('');
  }).join('') || '<div class="na">No devices match.</div>';
}
// Center: fit the whole floor on screen and scroll it into view.
function fitSize() {
  const svg = $('map').querySelector('svg'); if (!svg) return;
  const availH = window.innerHeight - 24 - 18, availW = $('map').clientWidth - 18;
  svg.style.width = Math.max(220, Math.min(availW, availH * 1120 / 760)) + 'px';
}
function fit() {
  $('mapStage').classList.add('fit'); fitSize();
  $('map').scrollLeft = 0;
  const r = $('mapStage').getBoundingClientRect();
  window.scrollTo({ top: Math.max(0, window.scrollY + r.top - Math.max(12, (window.innerHeight - r.height) / 2)), behavior: 'smooth' });
}
addEventListener('resize', () => { if ($('mapStage').classList.contains('fit')) fitSize(); layout(); });

document.addEventListener('click', e => {
  const lv = e.target.closest('[data-lv]'); if (lv) { level = lv.dataset.lv; render(); return; }
  const dot = e.target.closest('[data-door]'); if (dot) { openView(dot.dataset.door); return; }
  const it = e.target.closest('[data-dev]'); if (it) { const d = byId[it.dataset.dev]; if (d.level !== level) { level = d.level; render(); } openView(d.id); return; }
  const ch = e.target.closest('[data-stage]'); if (ch && V) { goTo(+ch.dataset.stage); return; }
  if (e.target.closest('[data-replay]') && V) { replay(); return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeView(); }
  const dot = e.target.closest && e.target.closest('[data-door]');
  if (dot && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openView(dot.dataset.door); }
});
$('q').addEventListener('input', e => { query = e.target.value.trim().toLowerCase(); render(); });
$('centerBtn').addEventListener('click', fit);
$('vClose').onclick = () => closeView();
$('view').addEventListener('click', e => { if (e.target.id === 'view') closeView(); });

/* ---------- photo viewer: Wide -> Standard -> Device zoom ---------- */
let V = null, vtoken = 0, openId = null;
const fitBox = (w, h, W, H) => { const s = Math.min(W / w, H / h); return { x: (W - w * s) / 2, y: (H - h * s) / 2, w: w * s, h: h * s }; };
function box(d, A, B) {
  const s = (d.zoom || {})[kindKey(A.kind) + '>' + kindKey(B.kind)];
  const custom = EXTRA[d.id] && (EXTRA[d.id][kindKey(A.kind)] || EXTRA[d.id][kindKey(B.kind)]);
  if (s && !custom) return { x: s[0], y: s[1], w: s[2], h: s[3] };
  const aspect = (B.w / B.h) / (A.w / A.h); let w = 0.45, h = w / aspect; if (h > 0.9) { h = 0.9; w = h * aspect; }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
}
function layout() {
  if (!V) return;
  const body = $('vBody'), ref = V.st.find(s => s.kind === '') || V.st[V.st.length - 1];
  const W = body.clientWidth - 28, H = Math.max(220, Math.min(W * ref.h / ref.w, innerHeight - 190));
  const stage = body.querySelector('.stage'); if (!stage) return;
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  V.st.forEach((s, i) => { s.r = fitBox(s.w, s.h, W, H); Object.assign(s.el.style, { left: s.r.x + 'px', top: s.r.y + 'px', width: s.r.w + 'px', height: s.r.h + 'px', transform: 'none', opacity: i === V.cur ? 1 : 0 }); s.el.getAnimations().forEach(a => a.cancel()); });
  chips();
}
function chips() {
  $('vChips').innerHTML = V && V.st.length > 1 ? V.st.map((s, i) => '<button type="button" class="chip' + (i === V.cur ? ' active' : '') + '" data-stage="' + i + '">' + esc(s.label) + '</button>').join('') + '<button type="button" class="chip" data-replay="1">↻ Replay</button>' : '';
}
async function step(from, to) {
  const v = V, A = v.st[from], B = v.st[to], fwd = to > from, outer = fwd ? A : B, inner = fwd ? B : A, bx = box(v.d, outer, inner);
  const s = inner.r.w / (bx.w * outer.r.w), tx = inner.r.x - outer.r.x - s * bx.x * outer.r.w, ty = inner.r.y - outer.r.y - s * bx.y * outer.r.h;
  const t = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches, zm = quick ? 1 : 1400, fd = quick ? 1 : 520;
  outer.el.style.transformOrigin = '0 0'; outer.el.style.opacity = 1;
  let z, f;
  if (fwd) { z = outer.el.animate([{ transform: 'none' }, { transform: t }], { duration: zm, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }); f = inner.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fd, delay: Math.max(0, zm - fd * .8), easing: 'ease-out', fill: 'forwards' }); }
  else { f = inner.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fd, easing: 'ease-in', fill: 'forwards' }); z = outer.el.animate([{ transform: t }, { transform: 'none' }], { duration: zm, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }); }
  await Promise.all([z.finished, f.finished]).catch(() => {});
  if (V !== v) return;   // closed or switched while animating
  v.cur = to; v.st.forEach((x, i) => { x.el.getAnimations().forEach(a => a.cancel()); x.el.style.transform = 'none'; x.el.style.opacity = i === to ? 1 : 0; });
  chips();
}
async function goTo(target, tk) {
  if (!V || V.busy) return; V.busy = true; const my = tk || vtoken;
  try { while (V && V.cur !== target && my === vtoken) { await step(V.cur, V.cur + (target > V.cur ? 1 : -1)); if (V && V.cur !== target) await new Promise(r => setTimeout(r, 350)); } } finally { if (V) V.busy = false; }
}
async function replay() { if (!V || V.busy) return; const last = V.st.length - 1; await goTo(0); setTimeout(() => goTo(last), 300); }
function openView(id) {
  const d = byId[id]; if (!d) return;
  openId = id;
  const g = DATA.groups.find(x => x.id === d.group);
  $('vName').textContent = d.name;
  $('vWhere').textContent = g && g.label.indexOf(lvName[d.level]) >= 0 ? g.label : (g ? g.label + ' · ' : '') + lvName[d.level];
  $('view').classList.add('open'); $('view').setAttribute('aria-hidden', 'false');
  const my = ++vtoken; V = null; $('vChips').innerHTML = '';
  const photos = photosOf(d);
  if (!photos.length) { $('vBody').innerHTML = '<div class="na">No photo for this device yet. Its location is shown on the map.</div>'; return; }
  $('vBody').innerHTML = '<div class="stage"></div>';
  const stage = $('vBody').querySelector('.stage');
  const st = photos.map(p => Object.assign({}, p));
  let left = st.length;
  st.forEach(s => { s.el = new Image(); s.el.alt = d.name + ' — ' + s.label; s.el.onload = s.el.onerror = () => { if (--left === 0 && my === vtoken) start(); }; s.el.src = s.src; stage.appendChild(s.el); });
  function start() { V = { d, st, cur: 0, busy: false }; layout(); setTimeout(() => goTo(st.length - 1, my), 500); }
}
function closeView() { vtoken++; V = null; openId = null; $('view').classList.remove('open'); $('view').setAttribute('aria-hidden', 'true'); }

load().catch(err => { $('map').innerHTML = '<div class="na">The map couldn\'t load (' + esc(err.message || err) + '). Refresh to try again.</div>'; });
})();
