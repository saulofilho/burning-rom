// The recordable side of a CD-R, and the side you write on.
// The spiral runs from 25 mm to 58 mm, so written time maps to area, not to radius.
const IN = 25, OUT = 58, EDGE = 60, TAU = Math.PI * 2;
export const radiusAt = (t, cap) => Math.sqrt(IN * IN + (OUT * OUT - IN * IN) * Math.min(1, t / cap));
// Constant linear speed: 1x is about 1.25 m/s, so the disc slows down as the laser moves out.
export const rpm = (speed, r) => speed * 1.25 / (TAU * r / 1000) * 60;

const ring = (c, a, b, fill) => { c.beginPath(); c.arc(0, 0, b, 0, TAU); c.arc(0, 0, a, 0, TAU, true); c.fillStyle = fill; c.fill(); };

export function drawDisc(cv, d, angle = 0, laser = 0) {
  const c = cv.getContext('2d'), n = cv.width, k = n / 126;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n);
  c.setTransform(k, 0, 0, k, n / 2, n / 2);
  ring(c, 7.5, EDGE, '#aebfba');
  const dye = c.createRadialGradient(0, 0, 22, 0, 0, OUT);
  dye.addColorStop(0, '#8fb9ae'); dye.addColorStop(1, '#a5c9b4');
  ring(c, 22, 59, dye);
  if (d.written > 0) {
    // what the laser has touched turns darker: you can see how full a disc is
    const r = Math.max(IN + .7, radiusAt(d.written, d.cap));
    ring(c, 23, r, '#3f7f78');
    c.lineWidth = .22;
    for (const t of d.marks || []) if (t > 0 && t < d.written) { c.strokeStyle = 'rgba(190,230,214,.55)'; c.beginPath(); c.arc(0, 0, radiusAt(t, d.cap), 0, TAU); c.stroke(); }
    for (const t of d.links || []) { c.strokeStyle = 'rgba(255,190,90,.9)'; c.beginPath(); c.arc(0, 0, radiusAt(t, d.cap), 0, TAU); c.stroke(); }
    if (d.ok === false) {
      c.lineWidth = .9; c.strokeStyle = '#1b1210'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    }
  }
  // grooves
  c.lineWidth = .12; c.strokeStyle = 'rgba(255,255,255,.13)';
  for (let r = 24; r < 59; r += 1.4) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  // diffraction: fixed to the room's light, so it does not turn with the disc
  if (c.createConicGradient) {
    const g = c.createConicGradient(-.5, 0, 0), stops = [];
    for (const at of [.1, .6]) stops.push([at - .09, 'rgba(255,60,60,0)'], [at - .06, 'rgba(255,70,60,.42)'], [at - .035, 'rgba(255,210,70,.5)'], [at - .01, 'rgba(110,255,130,.5)'], [at + .015, 'rgba(70,220,255,.55)'], [at + .045, 'rgba(120,90,255,.45)'], [at + .08, 'rgba(200,60,255,0)']);
    for (const [a, col] of stops) g.addColorStop(a, col);
    c.globalCompositeOperation = 'hard-light'; ring(c, 22, 59, g);
    const w = c.createConicGradient(.4, 0, 0);
    for (const a of [.18, .68]) { w.addColorStop(a - .05, 'rgba(255,255,255,0)'); w.addColorStop(a, 'rgba(255,255,255,.5)'); w.addColorStop(a + .05, 'rgba(255,255,255,0)'); }
    c.globalCompositeOperation = 'source-over'; ring(c, 7.5, EDGE, w);
  }
  // hub: this part turns
  ring(c, 7.5, 22, 'rgba(226,236,233,.72)');
  c.lineWidth = .3; c.strokeStyle = 'rgba(60,80,80,.5)';
  for (const r of [7.5, 17, 22, EDGE]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  c.save(); c.rotate(angle); c.fillStyle = 'rgba(40,60,64,.8)'; c.font = '2.1px Menlo, monospace'; c.textAlign = 'center';
  for (const ch of `OREN CD-R ${Math.round(d.cap / 60)} MIN  LOT 0064 07 18`) { c.rotate(.105); c.fillText(ch, 0, -19); }
  c.fillRect(-.3, -16, .6, 5);
  c.restore();
  if (laser) {
    const r = Math.max(IN + .7, radiusAt(d.written, d.cap));
    c.fillStyle = '#26262b'; c.fillRect(-4.5, 23, 9, 38);
    c.fillStyle = '#4b4b54'; c.fillRect(-3.4, r - 3.6, 6.8, 7.2);
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, r, 0, 0, r, 8); g.addColorStop(0, `rgba(255,240,200,${laser})`); g.addColorStop(.2, `rgba(255,80,20,${.8 * laser})`); g.addColorStop(1, 'rgba(255,30,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, r, 8, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  if (d.ok === false && !laser) {
    // somebody has already put a mug on it
    c.save(); c.translate(13, 9); c.rotate(1);
    c.strokeStyle = 'rgba(74,38,12,.62)'; c.lineWidth = 2.1; c.beginPath(); c.arc(0, 0, 31, .2, 5.7); c.stroke();
    c.strokeStyle = 'rgba(74,38,12,.35)'; c.lineWidth = .8; c.beginPath(); c.arc(.8, .4, 29, 1, 6.6); c.stroke();
    c.fillStyle = 'rgba(74,38,12,.55)'; for (const [x, y, r] of [[36, 5, 1.6], [39, 9, .8], [-5, -36, 1]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.restore();
  }
}

export function drawLabel(cv, text, ok = true) {
  const c = cv.getContext('2d'), n = cv.width, k = n / 126;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n);
  c.setTransform(k, 0, 0, k, n / 2, n / 2);
  const g = c.createLinearGradient(-50, -60, 50, 60); g.addColorStop(0, '#e9e2cb'); g.addColorStop(.5, '#cfc5a6'); g.addColorStop(1, '#ece6d2');
  ring(c, 7.5, EDGE, '#c9c1a8'); ring(c, 11, 58.6, g); ring(c, 7.5, 17, 'rgba(236,240,238,.85)');
  c.strokeStyle = '#8d8465'; c.lineWidth = .3;
  for (const r of [7.5, 17, 58.6, EDGE]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  c.fillStyle = '#8d8465'; c.textAlign = 'center'; c.font = 'bold 4px Georgia, serif'; c.fillText('Oren', 0, 50); c.font = '2.4px Arial, sans-serif'; c.fillText('COMPACT · RECORDABLE', 0, 54);
  // the marker
  c.fillStyle = ok ? '#1b2a7a' : '#8a1212';
  const words = (text || '').split(/\s+/), lines = [''];
  const font = z => `${z}px "Marker Felt", "Segoe Print", "Comic Sans MS", cursive`;
  c.font = font(10);
  for (const w of words) { const l = lines.length - 1, t = `${lines[l]} ${w}`.trim(); if (lines[l] && c.measureText(t).width > 74) lines.push(w); else lines[l] = t; }
  // keep clear of the hole: first half above it, the rest below
  const top = Math.ceil(lines.length / 2);
  lines.forEach((l, i) => {
    const y = i < top ? -23 - (top - 1 - i) * 10.5 : 29 + (i - top) * 10.5;
    const room = 2 * Math.sqrt(Math.max(100, 55 * 55 - (Math.abs(y) + 5) ** 2));
    c.font = font(10); const z = Math.min(10, 10 * room / Math.max(1, c.measureText(l).width));
    c.save(); c.translate(0, y); c.rotate(-.045 + (i % 3) * .02); c.font = font(z); c.fillText(l, 0, 0); c.restore();
  });
}

// ---- the microscope -------------------------------------------------------
// CDs store each byte as 14 bits with 2 to 10 zeros between ones. There are 267
// such words; we take the first 256 in numeric order. Same rule as a real disc,
// but not the same table.
const WORDS = [];
for (let w = 0; w < 16384 && WORDS.length < 256; w++) {
  const s = w.toString(2).padStart(14, '0');
  if (!/11|101/.test(s) && !/0{11}/.test(s)) WORDS.push(s);
}
export function pits(text) {
  const out = []; let level = 0, run = 0;
  for (const b of new TextEncoder().encode(text || ' ')) for (const bit of `${WORDS[b]}001`) {
    if (bit === '1' && run >= 2) { level ^= 1; run = 0; } else run++;
    out.push(level);
  }
  return out;
}
export function drawPits(cv, bits, at, hot) {
  const c = cv.getContext('2d'), w = cv.width, h = cv.height, step = 6, row = h / 5, spot = Math.round(w * .62);
  c.fillStyle = '#3d6a60'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 5; y++) {
    const cy = row * (y + .5); c.fillStyle = '#4c8073'; c.fillRect(0, cy - 7, w, 14);
    if (y > 2) continue;
    const base = Math.floor(at) + y * 977; c.fillStyle = '#10201f';
    for (let i = -1; i < w / step + 1; i++) {
      const x = i * step - (at % 1) * step;
      if (y === 2 && x + step > spot) break;
      const j = base + i; if (j >= 0 && bits[j % bits.length]) c.fillRect(Math.floor(x), cy - 5, step + 1, 10);
    }
  }
  if (hot) {
    const y = row * 2.5, g = c.createRadialGradient(spot, y, 1, spot, y, 26); g.addColorStop(0, '#fff6d8'); g.addColorStop(.3, 'rgba(255,90,20,.85)'); g.addColorStop(1, 'rgba(255,40,0,0)');
    c.fillStyle = g; c.fillRect(spot - 26, y - 26, 52, 52);
  }
}
