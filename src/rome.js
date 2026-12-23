// The wallpaper: a small Roman city at night. It burns while the disc does.
const W = 384, H = 216, FPS = 18;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rand = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
const FIRE = ['#000000', '#2b0a12', '#4d0f14', '#7a1712', '#a82710', '#d2400e', '#f0620f', '#ff8a1c', '#ffb237', '#ffd866', '#fff3b8'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const NIGHT = [[9, 9, 30], [15, 15, 44], [24, 22, 60], [38, 30, 78], [58, 40, 92]];

function city() {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), r = rand(64);
  const box = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const WALL = '#130f22', LIT = '#1d1733', HOLE = '#ff00ff';
  const arch = (x, y, w, h) => { c.fillStyle = HOLE; for (let i = 0; i < w; i++) { const u = (i + .5 - w / 2) / (w / 2), t = Math.round(y + (1 - Math.sqrt(1 - u * u)) * w / 2); c.fillRect(Math.round(x) + i, t, 1, y + h - t); } };
  // hills
  for (let x = 0; x < W; x++) { const y = 150 + 9 * Math.sin(x / 41) + 6 * Math.sin(x / 17 + 2); box(x, y, 1, H - y, '#17122b'); }
  const block = (x, w, h) => { const y = 192 - h; box(x, y, w, h + 30, WALL); box(x - 1, y, w + 2, 2, LIT); for (let j = y + 6; j < 188; j += 8) for (let i = x + 4; i < x + w - 4; i += 7) if (r() < .55) box(i, j, 2, 4, r() < .28 ? '#ffcf6b' : HOLE); };
  const roof = (x, w, y, h) => { c.fillStyle = LIT; for (let i = 0; i < h; i++) c.fillRect(Math.round(x + w / 2 * (1 - i / h)), y + i, Math.round(w * i / h), 1); };
  const temple = (x, w, h) => { const y = 190 - h; roof(x - 4, w + 8, y - 13, 13); box(x - 3, y, w + 6, 4, LIT); box(x, y + 4, w, h + 20, WALL); for (let i = x + 4; i < x + w - 3; i += 8) box(i, y + 7, 4, h - 9, HOLE); box(x - 5, 188, w + 10, 6, LIT); };
  // aqueduct, right into the city
  box(0, 138, 150, 4, LIT); box(0, 142, 150, 60, WALL);
  for (let x = 3; x < 146; x += 12) { arch(x, 145, 8, 11); }
  for (let x = 3; x < 146; x += 24) arch(x, 160, 19, 40);
  block(128, 26, 74); block(150, 20, 52);
  // the round one, with a broken upper ring
  const cx = 226, rx = 58;
  for (let lev = 0; lev < 4; lev++) {
    const y = 178 - lev * 17, from = lev === 3 ? cx - rx : cx - rx, to = lev === 3 ? cx + 4 : cx + rx;
    box(from, y, to - from, 17 + (lev ? 0 : 30), WALL); box(from - 1, y, to - from + 2, 2, LIT);
    for (let a = -8; a <= 8; a++) { const p = Math.sin(a / 8.6 * Math.PI / 2), x = cx + p * (rx - 3), w = Math.max(2, 7 * Math.cos(a / 8.6 * Math.PI / 2)); if (x + w / 2 < to - 1) { if (lev === 3) box(x - 1, y + 6, 2, 4, HOLE); else arch(Math.round(x - w / 2), y + 5, Math.round(w), 11); } }
  }
  for (let i = 0; i < 12; i++) box(cx + 4 + i, 127 + i * 1.4, 1, 18, WALL);
  temple(300, 46, 40); block(290, 9, 30); block(350, 22, 62); block(370, 20, 40);
  // a column and a pine
  box(284, 96, 6, 100, WALL); box(281, 94, 12, 3, LIT); box(285, 86, 4, 8, LIT);
  for (const [x, y] of [[176, 150], [340, 140], [22, 128]]) { box(x, y, 2, 60, WALL); for (let i = -11; i < 12; i++) { const h = Math.sqrt(121 - i * i) * .55; box(x + i, y - h, 1, h * 1.5, '#0e1420'); } }
  box(0, 196, W, 20, '#0b0916');
  return c.getImageData(0, 0, W, H).data;
}

export class Rome {
  constructor(cv) {
    cv.width = W; cv.height = H; this.c = cv.getContext('2d'); this.img = this.c.createImageData(W, H);
    this.map = city(); this.heat = new Float32Array(W * H); this.roof = new Int16Array(W).fill(H - 20);
    for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (this.map[(y * W + x) * 4 + 3]) { this.roof[x] = y; break; }
    const r = rand(9); this.stars = new Uint8Array(W * H); for (let i = 0; i < 190; i++) this.stars[Math.floor(r() * 130) * W + Math.floor(r() * W)] = 1 + r() * 3;
    this.order = Array.from({ length: W }, (_, x) => x / W * .85 + .15 * Math.sin(x * .7) ** 2);
    this.burn = 0; this.wild = 0; this.level = 0; this.last = 0; this.n = 0; this.draw();
  }
  tick(now) {
    if (now - this.last < 1000 / FPS) return; this.last = now; this.n++;
    this.level += (this.burn - this.level) * .06; if (!this.burn && this.level < .02) this.level = 0; this.wild *= .95;
    const h = this.heat;
    for (let x = 0; x < W; x++) {
      const on = this.level > .004 && this.order[x] < this.level * 1.05;
      const y = this.roof[x], hot = on ? (.45 + .3 * this.level + .5 * this.wild) * (Math.random() < .7 ? 1 : .3) : 0;
      for (let j = 0; j < 4; j++) h[(y + j) * W + x] = hot;
      h[193 * W + x] = hot * .8;
    }
    const lean = Math.random() < .7 ? 1 : 0;
    for (let y = 0; y < 194; y++) for (let x = 0; x < W; x++) {
      const r = Math.random(), sx = Math.min(W - 1, Math.max(0, x + Math.floor(r * 3) - 1 - lean)), v = h[(y + 1) * W + sx] - r * .036;
      if (y < this.roof[x] || (y > this.roof[x] + 3 && y < 193)) h[y * W + x] = v > 0 ? v : 0;
    }
    this.draw();
  }
  draw() {
    const d = this.img.data, m = this.map, g = this.level;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const p = i * 4, b = BAYER[(y & 3) * 4 + (x & 3)] / 16; let R, G, B;
      const f = this.heat[i], solid = m[p + 3] && !(m[p] === 255 && m[p + 2] === 255);
      const flame = () => { const c = FIRE[Math.min(10, Math.floor(f * 10 + b))]; R = c[0]; G = c[1]; B = c[2]; };
      if (solid && f < .12) {
        R = m[p]; G = m[p + 1]; B = m[p + 2];
        const near = Math.max(0, 1 - (y - this.roof[x]) / 60) * g;
        if (R < 100 && near > .25 + b * .9) { R += 62; G += 14; }
      } else if (m[p + 3] && !solid) {
        if (this.order[x] < g * 1.05) { const c = FIRE[4 + Math.floor(b * 3 + Math.random() * 1.6)]; R = c[0]; G = c[1]; B = c[2]; } else { R = 7; G = 6; B = 18; }
      } else if (f > .1) flame();
      else {
        const s = NIGHT[Math.min(4, Math.floor(y / 190 * 4 + b))]; R = s[0]; G = s[1]; B = s[2];
        const glow = g * Math.max(0, y - 30) / 150; if (glow > .03 + b * 1.1) { R += 70; G += 14; B -= 6; }
        if (this.stars[i] && g < .5) { const t = (this.n + x * 7) % 60 < 4 ? 90 : 150 + this.stars[i] * 26; R = t; G = t; B = t + 20; }
        const mx = x - 318, my = y - 38; if (mx * mx + my * my < 196 && (mx + 6) ** 2 + (my + 3) ** 2 > 150) { R = 240; G = 232 - g * 90; B = 200 - g * 130; }
      }
      d[p] = R; d[p + 1] = G; d[p + 2] = B; d[p + 3] = 255;
    }
    this.c.putImageData(this.img, 0, 0);
  }
}
