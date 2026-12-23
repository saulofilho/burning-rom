import { MUSIC, FILES, byId, clock, bytes } from './library.js';
import { Rome } from './rome.js';
import { drawDisc, drawLabel, drawPits, pits } from './disc.js';
import { Burner, CLOCK } from './burner.js';
import { audio, setMuted, drive, fiddle, fanfare, knock, player } from './audio.js';
import { buildIso } from './iso.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SECTOR_RATE = 153600;                       // 1x data: 150 KB per second
const GAP = 2;                                    // two seconds of silence before each track

// ---- windows ---------------------------------------------------------------
let z = 10, burner = null;
const front = w => { document.querySelectorAll('.win').forEach(x => x.classList.toggle('front', x === w)); w.style.zIndex = ++z; trayState(); };
const trayState = () => document.querySelectorAll('#tray [data-open]').forEach(b => b.classList.toggle('on', !$(b.dataset.open).hidden));
function center(w, dx = 0, dy = 0) {
  const { width, height } = w.getBoundingClientRect();
  w.style.left = `${Math.max(0, Math.min(innerWidth - width, (innerWidth - width) / 2 + dx))}px`;
  w.style.top = `${Math.max(0, Math.min(innerHeight - 30 - height, (innerHeight - 30 - height) / 2 + dy))}px`;
}
function open(id) { const w = $(id), was = w.hidden; w.hidden = false; if (id === 'shelf') renderShelf(); if (id === 'main') render(); if (was) center(w, id === 'main' ? 30 : id === 'readme' ? 80 : 0); front(w); }
function close(w) { w.hidden = true; if (w.id === 'shelf') stopPlay(); if (w.id === 'main' && !playing) player.stop(), render(); const top = [...document.querySelectorAll('.win:not([hidden])')].sort((a, b) => b.style.zIndex - a.style.zIndex)[0]; top ? front(top) : trayState(); }
document.addEventListener('pointerdown', e => {
  const w = e.target.closest('.win'); if (w) front(w);
  const h = e.target.closest('.win > header'); if (!h || e.target.closest('button') || innerWidth <= 800) return;
  const box = w.getBoundingClientRect(), dx = e.clientX - box.left, dy = e.clientY - box.top;
  h.setPointerCapture(e.pointerId);
  const move = ev => {
    w.style.left = `${Math.max(60 - box.width, Math.min(innerWidth - 60, ev.clientX - dx))}px`; w.style.top = `${Math.max(0, Math.min(innerHeight - 56, ev.clientY - dy))}px`;
    if (burner) burner.drag = Math.min(1.2, burner.drag + .06);   // "show window contents while dragging"
  };
  h.addEventListener('pointermove', move);
  h.addEventListener('lostpointercapture', () => h.removeEventListener('pointermove', move), { once: true });
});
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { const w = $(o.dataset.open); if (o.closest('#tray') && !w.hidden && w.classList.contains('front') && w.id !== 'burning') close(w); else open(o.dataset.open); }
  if (e.target.closest('[data-close]')) close(e.target.closest('.win'));
});

function popup({ title, text, mark = 'i', cls = '', buttons = ['OK'], dx = 0, dy = 0, focus = true }) {
  return new Promise(done => {
    const w = el('section', `win pop ${cls}`); w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-label', title);
    const h = el('header'); h.append(el('h1', '', title));
    const b = el('div', 'body'); b.append(el('b', '', mark), el('p', '', text));
    const f = el('footer'); w.append(h, b, f);
    w.finish = i => { if (!w.isConnected) return; w.remove(); done(i); };
    buttons.forEach((t, i) => { const x = el('button', i ? '' : 'default', t); x.onclick = () => w.finish(i); f.append(x); });
    $('pops').append(w); center(w, dx, dy); front(w); if (focus) f.firstChild.focus();
    popup.last = w;
  });
}

// ---- lists -------------------------------------------------------------------
function list(box, rows, selected, pick, act, drag) {
  const top = box.scrollTop; box.replaceChildren();
  rows.forEach((r, i) => {
    const d = el('div', `item ${r.cls || ''}`); d.setAttribute('role', 'option'); d.setAttribute('aria-selected', i === selected);
    d.append(el('span', '', r.n), el('span', '', r.title), el('span', '', r.end)); d.title = r.title;
    d.onclick = () => { pick(i); }; d.ondblclick = () => act?.(i);
    if (drag) { d.draggable = true; d.ondragstart = e => { pick(i, true); e.dataTransfer.setData('text/plain', `${drag}:${i}`); }; }
    box.append(d);
  });
  box.scrollTop = top;
  box.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = Math.max(0, Math.min(rows.length - 1, selected + (e.key === 'ArrowDown' ? 1 : -1))); if (rows.length) { pick(n); box.children[n]?.scrollIntoView({ block: 'nearest' }); } }
    if (e.key === 'Enter' && selected >= 0) { e.preventDefault(); act?.(selected); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && box.id === 'mix') { e.preventDefault(); $('remove').click(); }
  };
}

// ---- the compilation -----------------------------------------------------------
let kind = 'audio', mix = MUSIC.slice(0, 3), selMix = -1, selFile = 0, own = [];
const source = () => [...own.filter(f => f.kind === kind), ...(kind === 'audio' ? MUSIC : FILES)];
const lenOf = i => kind === 'audio' ? i.dur + GAP : Math.max(.02, i.size / SECTOR_RATE);
const total = () => mix.reduce((a, i) => a + lenOf(i), 0);
const FULL = 79 * 60 + 57;
$('disc-name').value = 'Untitled mix';

function render() {
  const t = total(), size = mix.reduce((a, i) => a + (i.size || 0), 0), end = i => kind === 'audio' ? clock(i.dur) : bytes(i.size);
  $('kind').textContent = kind === 'audio' ? 'Audio CD' : 'Data CD'; $('folder').textContent = kind === 'audio' ? 'C:\\My Music' : 'C:\\My Files';
  list($('mix'), mix.map((i, n) => ({ n: String(n + 1).padStart(2, '0'), title: i.title, end: end(i) })), selMix, i => { selMix = i; render(); }, null, 'mix');
  if (!mix.length) $('mix').append(el('p', 'empty', 'An empty disc. Double-click things on the right, or drop files from your own computer.'));
  const src = source(); selFile = Math.min(selFile, src.length - 1);
  list($('files'), src.map(i => ({ n: i.file ? '★' : '♪≡'[+(kind === 'data')], title: i.name, end: end(i), cls: player.track() === i ? 'playing' : '' })), selFile, i => { selFile = i; render(); }, i => add(src[i]), 'files');
  const over = t > FULL;
  $('st-1').textContent = kind === 'audio' ? `${mix.length} ${mix.length === 1 ? 'track' : 'tracks'}, ${clock(t)} of 74:00` : `${mix.length} ${mix.length === 1 ? 'file' : 'files'}, ${bytes(size)} of 650 MB`;
  $('st-2').textContent = over ? 'Too much. Something has to go.' : t > 4440 ? 'Needs an 80-minute blank' : t > 4200 ? 'A perfect fit' : 'Fits on a 74-minute blank';
  $('burn').disabled = !mix.length || over || !!burner; $('remove').disabled = $('up').disabled = $('down').disabled = selMix < 0;
  $('listen').hidden = kind !== 'audio'; $('listen').textContent = player.track() && !playing ? 'Stop' : 'Listen';
  gauge(t);
}
function gauge(t) {
  const cv = $('cap'), r = devicePixelRatio || 1, w = cv.clientWidth; if (!w) return;
  cv.width = w * r; cv.height = 34 * r; const c = cv.getContext('2d'); c.scale(r, r);
  const max = 90 * 60, x = s => 1 + Math.min(1, s / max) * (w - 2);
  c.fillStyle = '#fff'; c.fillRect(0, 0, w, 17);
  const seg = (a, b, col) => { if (t > a) { c.fillStyle = col; c.fillRect(x(a), 1, x(Math.min(t, b)) - x(a), 15); } };
  seg(0, 4440, '#1f3fa8'); seg(4440, FULL, '#f0b400'); seg(FULL, 1e9, '#d21313');
  c.fillStyle = 'rgba(255,255,255,.55)'; let a = 0; if (kind === 'audio') for (const i of mix) { a += lenOf(i); c.fillRect(x(a), 1, 1, 15); }
  c.strokeStyle = '#333'; c.strokeRect(.5, .5, w - 1, 16); c.font = '10px Tahoma, Geneva, sans-serif'; c.textAlign = 'center';
  for (let m = 5; m < 90; m += 5) { c.fillStyle = '#55504a'; c.fillRect(x(m * 60), 17, 1, m % 10 ? 3 : 5); if (m % 10 === 0 && m !== 70 && m !== 80) c.fillText(kind === 'audio' ? `${m} min` : `${Math.round(m * 8.79)} MB`, x(m * 60), 32); }
  for (const [s, lab, col] of [[4440, kind === 'audio' ? '74' : '650', '#a07000'], [4800, kind === 'audio' ? '80' : '700', '#d21313']]) { c.fillStyle = col; c.fillRect(x(s) - 1, 0, 2, 22); c.fillText(lab, x(s), 32); }
  cv.setAttribute('aria-label', $('st-1').textContent);
}
function add(i) {
  if (!i) return; if (i.kind !== kind) return;
  if (kind === 'data' && mix.includes(i)) return void popup({ title: 'Oren Burning ROM', mark: '!', text: `“${i.name}” is already on this disc.` });
  mix.push(i); selMix = mix.length - 1; render(); $('mix').scrollTop = 1e5;
}
function fresh(k) { if (kind !== k) player.stop(); kind = k; mix = []; selMix = -1; selFile = 0; $('disc-name').value = k === 'audio' ? 'Untitled mix' : 'BACKUP_1999'; render(); }
$('new-audio').onclick = () => fresh('audio'); $('new-data').onclick = () => fresh('data');
$('add').onclick = () => add(source()[selFile]);
$('remove').onclick = () => { if (selMix < 0) return; mix.splice(selMix, 1); selMix = Math.min(selMix, mix.length - 1); render(); };
const shift = d => { const j = selMix + d; if (selMix < 0 || j < 0 || j >= mix.length) return; [mix[selMix], mix[j]] = [mix[j], mix[selMix]]; selMix = j; render(); };
$('up').onclick = () => shift(-1); $('down').onclick = () => shift(1);
$('fill').onclick = () => {
  if (kind === 'data') { for (const f of FILES) if (!mix.includes(f)) mix.push(f); return render(); }
  for (const s of MUSIC.filter(s => !mix.includes(s)).sort(() => Math.random() - .5)) if (total() + lenOf(s) <= 4440) mix.push(s);
  render();
};
$('listen').onclick = () => { if (player.track() && !playing) player.stop(); else { stopPlay(); player.play(source()[selFile], render); if (burner) burner.hog(.3, 6); } render(); };
$('own').onclick = () => $('pick').click();
$('pick').onchange = e => { take(e.target.files); e.target.value = ''; };
async function take(files) {
  const bad = [];
  for (const file of files) {
    if (kind === 'data') { const i = { kind: 'data', id: '', title: file.name, name: file.name, size: file.size, file }; own.unshift(i); mix.push(i); continue; }
    const url = URL.createObjectURL(file), a = new Audio();
    const dur = await new Promise(ok => { a.onloadedmetadata = () => ok(a.duration); a.onerror = () => ok(0); a.src = url; });
    if (!(dur > 0 && dur < 1e5)) { bad.push(file.name); URL.revokeObjectURL(url); continue; }
    const i = { kind: 'audio', id: '', title: file.name.replace(/\.\w+$/, ''), name: file.name, dur, url, file }; own.unshift(i); mix.push(i);
  }
  render();
  if (bad.length) popup({ title: 'Oren Burning ROM', mark: '!', text: `Not a song this browser can play: ${bad.join(', ')}. It can still go on a data CD.` });
}
addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) $('drop').hidden = false; });
addEventListener('dragleave', e => { if (!e.relatedTarget) $('drop').hidden = true; });
addEventListener('drop', e => {
  e.preventDefault(); $('drop').hidden = true;
  if (e.dataTransfer.files.length) { if (!burner) open('main'); return void take([...e.dataTransfer.files]); }
  const [from, n] = e.dataTransfer.getData('text/plain').split(':'); if (!e.target.closest('#mix')) return;
  if (from === 'files') add(source()[+n]);
  if (from === 'mix') { const row = e.target.closest('.item'), to = row ? [...$('mix').children].indexOf(row) : mix.length - 1; mix.splice(to, 0, mix.splice(+n, 1)[0]); selMix = to; render(); }
});

// ---- burning ---------------------------------------------------------------------
const SPEEDS = { 2: 'Slow and safe. Bring a book.', 4: 'The speed of people who learned the hard way.', 8: 'What the box says it can do.', 16: 'A dare. One open message can ruin it.' };
for (const s of Object.keys(SPEEDS)) { const l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'speed'; r.value = s; r.checked = s === '8'; l.append(r, `${s}x`); $('speeds').append(l); }
const speed = () => +document.querySelector('[name=speed]:checked').value;
const pretty = s => s < 90 ? `${Math.max(1, Math.round(s))} seconds` : `${Math.round(s / 60)} minutes`;
const note = () => {
  const t = total(), here = t / Math.min(speed() * CLOCK, t / (112 / speed()));
  $('speed-note').textContent = `${SPEEDS[speed()]} About ${pretty(here)} here, ${pretty(t / speed() + 60)} in 1999.`;
};
$('speeds').onchange = note;
$('burn').onclick = () => {
  const t = total(); $('summary').textContent = `“${$('disc-name').value || 'Untitled'}”: ${$('st-1').textContent}. ${t > 4440 ? '80' : '74'}-minute blank in the drive.`;
  note(); open('setup'); $('go').focus();
};

const KEYS = 'asdfghjkl;'; const held = new Map(); let tune = [], rec = null;
[...KEYS].forEach((k, i) => {
  const b = el('button', '', k.toUpperCase()); b.setAttribute('aria-label', `Fiddle note ${i + 1}`);
  b.onpointerdown = e => { b.setPointerCapture(e.pointerId); bowDown(i); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => bowUp(i);
  $('strings').append(b);
});
function bowDown(i) {
  if (!burner || held.has(i)) return; fiddle.down(i); burner.note(); rome.wild = Math.min(1, rome.wild + .35); $('strings').children[i].classList.add('on');
  rec ??= performance.now(); held.set(i, (performance.now() - rec) / 1000);
}
function bowUp(i) {
  if (!held.has(i)) return; const a = held.get(i); held.delete(i); fiddle.up(i); $('strings').children[i].classList.remove('on');
  if (tune.length < 400) tune.push([i, +a.toFixed(2), +Math.max(.08, (performance.now() - rec) / 1000 - a).toFixed(2)]);
}
const letGo = () => { for (const i of [...held.keys()]) bowUp(i); };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.target.matches?.('input')) return; const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0 && burner) { e.preventDefault(); bowDown(i); } });
addEventListener('keyup', e => { const i = KEYS.indexOf(e.key.toLowerCase()); if (i >= 0) bowUp(i); });
addEventListener('blur', letGo);

// The outside world. "ok" is the button that keeps your disc alive.
const WORLD = [
  { title: 'pizza_rat says', mark: '?', text: 'u there??', buttons: ['Say nothing', 'Reply'], cost: [.6, 3] },
  { title: 'Disk Defragmenter', text: 'Drive C: is 14% fragmented. Now would be a great time.', buttons: ['Not now', 'Defragment'], cost: [.75, 6] },
  { title: 'New mail', mark: '@', text: 'FW: FW: FW: FW: kitten.exe', buttons: ['Delete', 'Open it'], cost: [.8, 4.5] },
  { title: 'Virus scanner', mark: '!', text: 'Your definitions are 412 days old. Scan the whole disk?', buttons: ['Later', 'Scan'], cost: [.75, 6] },
  { title: 'Dial-up', mark: '☏', text: 'Somebody picked up the phone downstairs. Redial?', buttons: ['Leave it', 'Redial'], cost: [.6, 4] },
  { title: 'Screen saver', text: 'You have been still for a while. Show the flying pipes?', buttons: ['No pipes', 'Pipes'], cost: [.8, 5] },
  { title: 'pizza_rat says', mark: '?', text: 'hey what does this button do', buttons: ['Say nothing', 'DO NOT'], cost: [.5, 3] },
  { title: 'System', mark: '!', text: 'You moved the mouse. Restart now for the change to take effect?', buttons: ['No', 'Restart'], cost: [.9, 6] },
];
let nextPop = 0, bag = [], bits = [], pops = new Set(), testRun = false;
function interrupt() {
  if (!bag.length) bag = [...WORLD].sort(() => Math.random() - .5);
  const w = bag.pop(), b = burner; knock();
  popup({ ...w, focus: false, dx: (Math.random() - .5) * 420, dy: (Math.random() - .5) * 260 }).then(i => { pops.delete(node); if (i === 1 && b === burner && b) b.hog(...w.cost); });
  const node = popup.last; pops.add(node);
}
const logLine = (text, cls = '') => { const p = el('p', cls); const n = new Date(); p.append(el('time', '', n.toTimeString().slice(0, 8)), el('span', '', text)); $('log').append(p); $('log').scrollTop = 1e6; };

$('go').onclick = () => {
  if (burner || !mix.length) return;
  const items = mix.map(i => ({ ...i, len: lenOf(i) })), t = total(), name = $('disc-name').value.trim() || 'Untitled', k = kind;
  testRun = document.querySelector('[name=mode]:checked').value === 'test';
  close($('setup')); close($('main')); $('shelf').hidden = true; stopPlay(); player.stop(); audio(); drive.tray();
  $('log').replaceChildren(); tune = []; rec = null; bag = []; nextPop = 12; bits = pits(items.map(i => i.title).join(' / '));
  $('t-burning').textContent = `${testRun ? 'Simulating' : 'Burning'} “${name}”`;
  document.querySelector('#tray [data-open=burning]').hidden = false;
  const cap = t > 4440 ? 4800 : 4440;
  const b = burner = new Burner({ items, total: t, cap, speed: speed(), protect: $('protect').checked, test: testRun }, {
    log: logLine,
    phase: p => { if (p === 'leadin') drive.start(); drive.seek(); },
    done: (ok, reason) => finished(b, { name, kind: k, items, ok, reason }),
  });
  window.coaster.burner = b; open('burning');
};
$('cancel').onclick = async () => { const b = burner; if (!b) return; if (b.test || await popup({ title: 'Oren Burning ROM', mark: '!', text: 'Stop now and this disc is a coaster. Stop anyway?', buttons: ['Keep burning', 'Stop'] })) if (b === burner) b.cancel(); };

function finished(b, { name, kind: k, items, ok, reason }) {
  letGo(); for (const p of pops) p.finish(0); pops.clear(); drive.stop(); fiddle.quiet(); paintBurn(b);
  const hidden = k === 'audio' && ok && tune.length >= 3 ? tune : null;
  setTimeout(async () => {
    burner = null; drive.tray(); fanfare(ok); $('burning').hidden = true; document.querySelector('#tray [data-open=burning]').hidden = true; rome.burn = 0;
    if (b.test) { await popup({ title: 'Oren Burning ROM', cls: ok ? 'good' : '', mark: ok ? '✓' : '!', text: ok ? `It would have worked. The buffer never went below ${Math.round(b.low)}%. The disc is still blank.` : 'It would have failed. Good thing the laser was on low power: the disc is still blank.' }); return open('main'); }
    const d = { id: Date.now().toString(36), name, label: ok ? name : 'COASTER', kind: k, ok, reason, speed: b.speed, cap: b.cap, total: b.total, written: b.written, marks: b.marks, links: b.links, low: Math.round(b.low), date: new Date().toISOString(),
      items: items.map(i => ({ id: i.id, title: i.title, name: i.name, dur: i.dur, size: i.size })), hidden };
    live.set(d.id, items); discs.unshift(d); discs = discs.slice(0, 60); save(); selDisc = 0; side = 'data'; open('shelf');
    if (ok) popup({ title: 'Oren Burning ROM', cls: 'good', mark: '✓', text: `“${name}” is burned. ${b.links.length ? `Protection saved it ${b.links.length === 1 ? 'once' : `${b.links.length} times`}. ` : `The buffer never went below ${d.low}%. `}${hidden ? 'Your fiddling is on it too, after the last song.' : 'Turn it over and write on it before you forget what it is.'}` });
    else popup({ title: 'Oren Burning ROM', cls: 'bad', mark: '×', text: `${reason} at ${Math.round(b.written / b.total * 100)}%. The disc cannot be read or used again. It will hold a mug, though.` });
  }, 1400);
}
function meter(id, v) { $(`b-${id}`).firstChild.style.width = `${v}%`; $(`o-${id}`).textContent = `${Math.round(v)}%`; }
function paintBurn(b) {
  drawDisc($('platter'), { cap: b.cap, written: b.test ? 0 : b.written, marks: b.marks, links: b.links }, calm ? 0 : b.angle, b.hot ? (b.test ? .35 : .85 + Math.random() * .15) : .12);
  drawPits($('pits'), bits, b.test ? 0 : b.written * 60 / Math.max(1, b.rate / 1.2), b.hot);
  meter('done', b.written / b.total * 100); meter('buf', b.buffer); meter('cpu', b.load * 100); $('b-buf').classList.toggle('low', b.buffer < 35);
  $('d-speed').textContent = b.paused ? 'waiting' : `${b.speed}x`; $('d-rpm').textContent = `${Math.round(b.rpm).toLocaleString('en')} rpm`; $('d-left').textContent = clock(b.left);
}

// ---- the shelf ----------------------------------------------------------------------
const KEY = 'coaster.v1', live = new Map(); let discs = [], selDisc = 0, side = 'data', playing = null;
try { discs = JSON.parse(localStorage.getItem(KEY)) || []; } catch { discs = []; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(discs)); } catch { /* private window */ } };
const itemsOf = d => live.get(d.id) || d.items.map(i => i.id ? byId(i.id) : null);
function renderShelf() {
  const d = discs[selDisc], bad = discs.filter(x => !x.ok).length;
  list($('rack'), discs.map(x => ({ n: x.ok ? '●' : '✕', title: x.label || x.name, end: x.ok ? (x.kind === 'audio' ? clock(x.total) : bytes(x.items.reduce((a, i) => a + i.size, 0))) : 'coaster', cls: x.ok ? '' : 'bad' })), selDisc, i => { if (i !== selDisc) stopPlay(); selDisc = i; renderShelf(); }, () => $('play').click());
  if (!discs.length) $('rack').append(el('p', 'empty', 'No discs yet. Burn one. If it goes wrong, it still goes here.'));
  $('sh-1').textContent = `${discs.length - bad} good, ${bad} ${bad === 1 ? 'coaster' : 'coasters'}`;
  $('sh-2').textContent = d ? `${new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}, ${d.speed}x${d.ok ? '' : `, ${d.reason.toLowerCase()}`}` : '';
  for (const id of ['flip', 'png', 'bin', 'marker']) $(id).disabled = !d;
  if (document.activeElement !== $('marker')) $('marker').value = d?.label || '';
  $('play').hidden = $('next').hidden = d?.kind === 'data'; $('iso').hidden = d?.kind !== 'data';
  $('play').disabled = !d?.ok; $('next').disabled = !playing; $('play').textContent = playing ? 'Stop' : 'Play';
  const src = d ? itemsOf(d) : []; $('iso').disabled = !d?.ok || src.some(i => !i);
  $('iso').title = src.some(i => !i) ? 'Your own files are forgotten when the page is reloaded' : '';
  const rows = d ? d.items.map((i, n) => ({ n: String(n + 1).padStart(2, '0'), title: i.title + (src[n] ? '' : ' (file no longer here)'), end: d.kind === 'audio' ? clock(i.dur) : bytes(i.size), cls: playing?.n === n ? 'playing' : '' })) : [];
  if (d && playing && playing.n >= d.items.length) rows.push({ n: '??', title: 'hidden track', end: '', cls: 'playing' });
  list($('tracks'), rows, playing ? playing.n : -1, i => { if (d.ok && d.kind === 'audio') playFrom(i); });
  paintShelf();
}
let spin = 0;
function paintShelf() {
  const d = discs[selDisc], cv = $('view');
  if (!d) return drawDisc(cv, { cap: 4440, written: 0 }, spin);
  if (side === 'label') drawLabel(cv, d.label, d.ok); else drawDisc(cv, d, spin);
}
function playFrom(n) {
  const d = discs[selDisc], src = itemsOf(d); while (n < src.length && !src[n]) n++;
  let track = src[n];
  if (n >= src.length) { if (!d.hidden || n > src.length) return stopPlay(); const end = Math.max(...d.hidden.map(([, a, l]) => a + l)); track = { tune: d.hidden, dur: end + 1 }; }
  playing = { n }; player.play(track, () => playFrom(n + 1)); renderShelf();
}
function stopPlay() { if (!playing) return; playing = null; player.stop(); if (!$('shelf').hidden) renderShelf(); }
$('play').onclick = () => playing ? stopPlay() : discs[selDisc]?.ok && discs[selDisc].kind === 'audio' && playFrom(0);
$('next').onclick = () => playing && playFrom(playing.n + 1);
$('flip').onclick = () => { side = side === 'label' ? 'data' : 'label'; paintShelf(); };
$('marker').onfocus = () => { side = 'label'; paintShelf(); };
$('marker').oninput = e => { const d = discs[selDisc]; if (d) { d.label = e.target.value; side = 'label'; save(); renderShelf(); } };
$('bin').onclick = async () => { const d = discs[selDisc]; if (!d || !await popup({ title: 'My discs', mark: '!', text: `Throw away “${d.label || d.name}”? It cannot be brought back.`, buttons: ['Keep it', 'Throw away'] })) return; stopPlay(); discs.splice(discs.indexOf(d), 1); live.delete(d.id); selDisc = Math.max(0, Math.min(selDisc, discs.length - 1)); save(); renderShelf(); };
function download(blob, name) { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2e4); }
const fileName = d => (d.label || d.name).replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'disc';
const isoOf = d => buildIso(itemsOf(d).map(i => Object.assign(i.file ? i.file.slice() : new Blob([i.body]), { name: i.name })), d.name, new Date(d.date));
$('iso').onclick = () => { const d = discs[selDisc]; download(isoOf(d), `${fileName(d)}.iso`); };
$('png').onclick = () => { const d = discs[selDisc], cv = el('canvas'); cv.width = cv.height = 1600; side === 'label' ? drawLabel(cv, d.label, d.ok) : drawDisc(cv, d); cv.toBlob(b => download(b, `${fileName(d)}.png`)); };

// ---- the clock --------------------------------------------------------------------------
$('mute').onclick = e => { const m = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', m); e.target.textContent = m ? 'Sound off' : 'Sound on'; setMuted(m); };
const time = () => { $('time').textContent = new Date().toTimeString().slice(0, 5); }; time(); setInterval(time, 5000);
const rome = new Rome($('rome'));
function advance(dt) {
  const b = burner; if (!b) return;
  b.open = [...pops].filter(p => p.isConnected).length;
  if (b.phase === 'write') { nextPop -= dt; if (nextPop <= 0 && b.left > 5 && pops.size < 4) { interrupt(); nextPop = 6 + Math.random() * 9; } }
  b.tick(dt); if (b.phase !== 'done') { drive.spin(b.rpm); rome.burn = b.phase === 'cache' || b.test ? 0 : .06 + .94 * b.written / b.total; }
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  advance(dt); if (burner && burner.phase !== 'done') paintBurn(burner);
  if (playing && !$('shelf').hidden && side === 'data' && !calm) { spin += dt * 5; paintShelf(); }
  if (!calm || !(Math.floor(now / 100) % 10)) rome.tick(now);
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { document.querySelectorAll('.win:not([hidden])').forEach(w => center(w)); render(); });
addEventListener('beforeunload', e => { if (burner && !burner.test) e.preventDefault(); });
window.coaster = { rome, advance, paintBurn, get discs() { return discs; }, isoOf };
open('main'); requestAnimationFrame(frame);
