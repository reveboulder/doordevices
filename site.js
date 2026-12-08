/* REVE Boulder — Door Devices (resident map).
   data.json   map drawings, devices, groups, export photos (from REVE Office › Download Page)
   photos.json photos added, replaced or removed here in Admin mode: { deviceId: { wide|std|device: {src,w,h} | {removed:true} } }
   admin.json  the GitHub token, encrypted with the Admin password (AES-GCM, PBKDF2 600k); created by Admin setup.
   Admin mode commits photos and photos.json straight to the repository through the GitHub API. */
(function () {
'use strict';
const REPO = 'reveboulder/doordevices', BRANCH = 'main', API = 'https://api.github.com/repos/' + REPO;
const VIEWS = [{ kind: 'wide', label: 'Wide' }, { kind: '', label: 'Standard' }, { kind: 'device', label: 'Device' }];
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const kindKey = k => k || 'std';
let DATA = null, EXTRA = {}, level = '1', query = '', byId = {}, lvName = {}, token = null;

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
  const cl = e.target.closest('[data-close]'); if (cl) { cl.closest('.dlg').classList.remove('open'); return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { document.querySelectorAll('.dlg.open').forEach(x => x.classList.remove('open')); closeView(); }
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
  const W = body.clientWidth - 28, H = Math.max(220, Math.min(W * ref.h / ref.w, innerHeight - (token ? 360 : 190)));
  const stage = body.querySelector('.stage'); if (!stage) return;
  stage.style.width = W + 'px'; stage.style.height = H + 'px';
  V.st.forEach((s, i) => { s.r = fitBox(s.w, s.h, W, H); Object.assign(s.el.style, { left: s.r.x + 'px', top: s.r.y + 'px', width: s.r.w + 'px', height: s.r.h + 'px', transform: 'none', opacity: i === V.cur ? 1 : 0 }); s.el.getAnimations().forEach(a => a.cancel()); });
  chips();
}
function chips() {
  $('vChips').innerHTML = V && V.st.length > 1 ? V.st.map((s, i) => '<button type="button" class="chip' + (i === V.cur ? ' active' : '') + '" data-stage="' + i + '">' + esc(s.label) + '</button>').join('') + '<button type="button" class="chip" data-replay="1">↻ Replay</button>' : '';
}
async function step(from, to) {
  const A = V.st[from], B = V.st[to], fwd = to > from, outer = fwd ? A : B, inner = fwd ? B : A, bx = box(V.d, outer, inner);
  const s = inner.r.w / (bx.w * outer.r.w), tx = inner.r.x - outer.r.x - s * bx.x * outer.r.w, ty = inner.r.y - outer.r.y - s * bx.y * outer.r.h;
  const t = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
  const quick = matchMedia('(prefers-reduced-motion: reduce)').matches, zm = quick ? 1 : 1400, fd = quick ? 1 : 520;
  outer.el.style.transformOrigin = '0 0'; outer.el.style.opacity = 1;
  let z, f;
  if (fwd) { z = outer.el.animate([{ transform: 'none' }, { transform: t }], { duration: zm, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }); f = inner.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fd, delay: Math.max(0, zm - fd * .8), easing: 'ease-out', fill: 'forwards' }); }
  else { f = inner.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: fd, easing: 'ease-in', fill: 'forwards' }); z = outer.el.animate([{ transform: t }, { transform: 'none' }], { duration: zm, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }); }
  await Promise.all([z.finished, f.finished]).catch(() => {});
  V.cur = to; V.st.forEach((x, i) => { x.el.getAnimations().forEach(a => a.cancel()); x.el.style.transform = 'none'; x.el.style.opacity = i === to ? 1 : 0; });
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
  renderAdminSlots(d);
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

/* ---------- Admin: encrypted token, GitHub commits ---------- */
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ITER = 600000;
async function deriveKey(pw, salt, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function sealToken(tok, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pw, salt, ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ token: tok })));
  return { v: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct), updated: new Date().toISOString() };
}
async function openToken(rec, pw) {
  const key = await deriveKey(pw, unb64(rec.salt), rec.iter || ITER);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(rec.iv) }, key, unb64(rec.ct));
  return JSON.parse(new TextDecoder().decode(pt)).token;
}
async function gh(path, opts, tok) {
  const r = await fetch(API + path, Object.assign({}, opts, { headers: Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + (tok || token), 'X-GitHub-Api-Version': '2022-11-28' }, opts && opts.body ? { 'Content-Type': 'application/json' } : {}) }));
  if (!r.ok) { const e = new Error('GitHub ' + r.status + (r.status === 401 ? ' (token not accepted — it may have expired)' : r.status === 403 || r.status === 404 ? ' (token can\'t write to ' + REPO + ')' : '')); e.status = r.status; throw e; }
  return r.status === 204 ? null : r.json();
}
// One commit with several files (path -> base64 content, or null to delete).
async function commitFiles(files, message, tok) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const ref = await gh('/git/ref/heads/' + BRANCH, null, tok);
      const parent = await gh('/git/commits/' + ref.object.sha, null, tok);
      const tree = [];
      for (const [path, content] of Object.entries(files)) {
        if (content === null) { tree.push({ path, mode: '100644', type: 'blob', sha: null }); continue; }
        const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content, encoding: 'base64' }) }, tok);
        tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      const nt = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: parent.tree.sha, tree }) }, tok);
      const nc = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: nt.sha, parents: [ref.object.sha] }) }, tok);
      await gh('/git/refs/heads/' + BRANCH, { method: 'PATCH', body: JSON.stringify({ sha: nc.sha }) }, tok);
      return nc.sha;
    } catch (e) { if (attempt === 0 && e.status === 422) continue; throw e; }
  }
}
const utf8b64 = s => btoa(unescape(encodeURIComponent(s)));
async function readRepoJson(path) {
  try { const f = await gh('/contents/' + path + '?ref=' + BRANCH); return JSON.parse(decodeURIComponent(escape(atob(f.content.replace(/\n/g, ''))))); }
  catch (e) { if (e.status === 404) return null; throw e; }
}
function setAdmin(on) {
  $('adminBar').classList.toggle('on', on);
  $('adminLink').textContent = on ? 'Admin (signed in)' : 'Admin';
  if (openId) openView(openId);
}
async function adminRecord() {
  const r = await fetch('admin.json?t=' + Date.now(), { cache: 'no-store' });
  return r.ok ? r.json() : null;
}
$('adminLink').addEventListener('click', async () => {
  if (token) { $('adminBar').scrollIntoView({ behavior: 'smooth' }); return; }
  const rec = await adminRecord().catch(() => null);
  if (rec) { $('loginErr').textContent = ''; $('loginPw').value = ''; $('dlgLogin').classList.add('open'); $('loginPw').focus(); }
  else openSetup(false);
});
$('dlgLogin').querySelector('form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = e.target.querySelector('[type=submit]'); btn.disabled = true; $('loginErr').textContent = 'Checking…';
  try {
    const rec = await adminRecord();
    token = await openToken(rec, $('loginPw').value);
    $('dlgLogin').classList.remove('open'); setAdmin(true);
  } catch (err) { $('loginErr').textContent = 'Incorrect password.'; }
  finally { btn.disabled = false; }
});
let setupChange = false;
function openSetup(change) {
  setupChange = change;
  $('setupTitle').textContent = change ? 'Change token / password' : 'Set up Admin';
  $('setupToken').required = !change;
  $('setupToken').placeholder = change ? 'Leave blank to keep the current token' : '';
  ['setupToken', 'setupPw', 'setupPw2'].forEach(id => { $(id).value = ''; });
  $('setupErr').textContent = '';
  $('dlgSetup').classList.add('open'); $(change ? 'setupPw' : 'setupToken').focus();
}
$('adminChange').addEventListener('click', () => openSetup(true));
$('adminOut').addEventListener('click', () => { token = null; setAdmin(false); });
$('dlgSetup').querySelector('form').addEventListener('submit', async e => {
  e.preventDefault();
  const tok = $('setupToken').value.trim() || (setupChange ? token : ''), pw = $('setupPw').value;
  if (!tok) return void ($('setupErr').textContent = 'Paste the GitHub token.');
  if (pw.length < 12) return void ($('setupErr').textContent = 'Use at least 12 characters.');
  if (pw !== $('setupPw2').value) return void ($('setupErr').textContent = 'The two passwords don\'t match.');
  const btn = $('setupGo'); btn.disabled = true; $('setupErr').textContent = 'Checking the token…';
  try {
    if (!setupChange && await adminRecord().catch(() => null)) throw new Error('Admin is already set up — sign in instead.');
    const repo = await gh('', null, tok);
    if (repo.permissions && !repo.permissions.push) throw new Error('This token can read but not write to ' + REPO + '. Give it Contents: Read and write.');
    $('setupErr').textContent = 'Saving…';
    const rec = await sealToken(tok, pw);
    await commitFiles({ 'admin.json': utf8b64(JSON.stringify(rec, null, 1)) }, setupChange ? 'Admin: change token / password' : 'Admin: set up', tok);
    token = tok; $('dlgSetup').classList.remove('open'); setAdmin(true);
    alert(setupChange ? 'Saved. Use the new password from now on.' : 'Admin is set up. Use this password to sign in from now on.');
  } catch (err) { $('setupErr').textContent = err.message || String(err); }
  finally { btn.disabled = false; }
});

/* ---------- Admin: photo slots in the viewer ---------- */
function renderAdminSlots(d) {
  const box = $('vAdmin');
  if (!token) { box.hidden = true; box.innerHTML = ''; return; }
  box.hidden = false;
  const have = Object.fromEntries(photosOf(d).map(p => [kindKey(p.kind), p]));
  box.innerHTML = '<div class="adm"><h4>Admin · Photos</h4><div class="slots">' + VIEWS.map(v => {
    const p = have[kindKey(v.kind)];
    return '<div class="slot"><b>' + v.label + '</b><div class="th"' + (p ? ' style="background-image:url(\'' + esc(p.src) + '\')"' : '') + '>' + (p ? '' : 'None') + '</div><div class="acts">'
      + '<button type="button" class="primary" data-up="' + kindKey(v.kind) + '">' + (p ? 'Replace' : 'Upload') + '</button>'
      + (p ? '<button type="button" data-rm="' + kindKey(v.kind) + '">Remove</button>' : '') + '</div></div>';
  }).join('') + '</div><div class="adm-status" id="admStatus">Wide = the building-wide view, Standard = the door, Device = the reader up close. Photos are scaled to 1600px.</div><input type="file" id="admFile" accept="image/*" hidden></div>';
}
function toJpeg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res({ dataUrl: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height });
    };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('That file isn\'t an image this browser can read.')); };
    im.src = url;
  });
}
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'device';
let pendingKind = null;
$('vAdmin').addEventListener('click', async e => {
  const up = e.target.closest('[data-up]'), rm = e.target.closest('[data-rm]');
  if (up) { pendingKind = up.dataset.up; $('admFile').value = ''; $('admFile').click(); return; }
  if (rm && openId) {
    const d = byId[openId], k = rm.dataset.rm, label = VIEWS.find(v => kindKey(v.kind) === k).label;
    if (!confirm('Remove the ' + label + ' photo of ' + d.name + '?')) return;
    await saveSlot(d, k, { removed: true }, null);
  }
});
$('vAdmin').addEventListener('change', async e => {
  if (e.target.id !== 'admFile' || !e.target.files[0] || !openId || !pendingKind) return;
  const d = byId[openId], k = pendingKind;
  try {
    status('Preparing the photo…');
    const img = await toJpeg(e.target.files[0]);
    const path = 'photos/up-' + slug(d.name) + '-' + (k === 'std' ? 'standard' : k) + '-' + Date.now().toString(36) + '.jpg';
    await saveSlot(d, k, { src: path, w: img.w, h: img.h }, { path, b64: img.dataUrl.split(',')[1], dataUrl: img.dataUrl });
  } catch (err) { status(err.message || String(err), true); }
});
function status(msg, bad) { const s = $('admStatus'); if (s) { s.textContent = msg; s.style.color = bad ? '#c0392b' : ''; } }
async function saveSlot(d, k, entry, file) {
  status('Saving to the site…');
  try {
    const latest = (await readRepoJson('photos.json')) || {};
    latest[d.id] = Object.assign({}, latest[d.id], { [k]: entry });
    const files = { 'photos.json': utf8b64(JSON.stringify(latest, null, 1)) };
    if (file) files[file.path] = file.b64;
    const label = VIEWS.find(v => kindKey(v.kind) === k).label;
    await commitFiles(files, (entry.removed ? 'Remove ' : 'Add ') + label + ' photo: ' + d.name);
    EXTRA = latest;
    if (file) EXTRA[d.id][k] = Object.assign({}, entry, { src: file.dataUrl });   // show it now; the live copy follows in about a minute
    render(); openView(d.id);
    status('Saved. Everyone sees it in about a minute, once GitHub Pages refreshes.');
  } catch (err) { status('Couldn\'t save: ' + (err.message || err), true); }
}

load().catch(err => { $('map').innerHTML = '<div class="na">The map couldn\'t load (' + esc(err.message || err) + '). Refresh to try again.</div>'; });
})();
