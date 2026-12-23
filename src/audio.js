// Everything you hear is synthesized: the drive, the fiddle and the songs.
let ac, master, noise; let muted = false;
export const audio = () => {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = muted ? 0 : .8;
    const lim = ac.createDynamicsCompressor(); master.connect(lim).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
};
export const setMuted = v => { muted = v; if (ac) master.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .02); };
const hz = n => 440 * 2 ** ((n - 69) / 12);
const env = (t, peak, a, d, out = master) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0004, t + a + d); g.connect(out); return g; };
const osc = (type, f, t, len, out) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(out); o.start(t); o.stop(t + len); return o; };
const hiss = (t, len, type, f, q, out) => { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(out); s.start(t, Math.random()); s.stop(t + len); };

// ---- the drive
let motor;
export const drive = {
  start() {
    audio(); drive.stop();
    const o = ac.createOscillator(), n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), og = ac.createGain();
    o.type = 'triangle'; o.frequency.value = 30; og.gain.value = .16; n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = 300; f.Q.value = 1.2; g.gain.value = 0;
    o.connect(og).connect(g); n.connect(f).connect(g); g.connect(master); g.gain.linearRampToValueAtTime(.12, ac.currentTime + 1); o.start(); n.start();
    motor = { o, n, f, g };
  },
  spin(rpm) { if (!motor) return; const t = ac.currentTime; motor.o.frequency.setTargetAtTime(rpm / 60 * 2.2 + 20, t, .4); motor.f.frequency.setTargetAtTime(220 + rpm * .22, t, .4); },
  stop() { if (!motor) return; const { o, n, g } = motor, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .35); o.frequency.setTargetAtTime(15, t, .4); o.stop(t + 2); n.stop(t + 2); motor = null; },
  seek() { audio(); const t = ac.currentTime; for (let i = 0; i < 3; i++) hiss(t + i * .05, .03, 'bandpass', 1500 + i * 300, 4, env(t + i * .05, .2, .002, .03)); },
  tray() { audio(); const t = ac.currentTime; hiss(t, .7, 'bandpass', 520, 3, env(t, .22, .08, .6)); osc('sawtooth', 92, t, .6, env(t, .05, .05, .5)).frequency.linearRampToValueAtTime(120, t + .5); hiss(t + .62, .08, 'lowpass', 500, 1, env(t + .62, .5, .002, .07)); },
};
export const knock = () => { audio(); const t = ac.currentTime; for (const [i, n] of [76, 72].entries()) osc('square', hz(n), t + i * .11, .12, env(t + i * .11, .05, .004, .09)); };

// ---- the fiddle: a bowed saw through three body resonances
const bows = new Map();
function bow(note, t, out = master) {
  const o = ac.createOscillator(), v = ac.createOscillator(), vg = ac.createGain(), g = ac.createGain(), s = ac.createBufferSource(), sg = ac.createGain();
  o.type = 'sawtooth'; const f = hz(note); o.frequency.setValueAtTime(f * .975, t); o.frequency.setTargetAtTime(f, t, .025);
  v.frequency.value = 5.4 + Math.random() * .6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .009, t + .5); v.connect(vg).connect(o.frequency);
  s.buffer = noise; s.loop = true; sg.gain.value = .035; s.connect(sg);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.2, t + .06);
  for (const [bf, q, a] of [[290, 2, .8], [470, 3, .8], [1100, 1.2, .6], [2700, 1.4, .35]]) { const b = ac.createBiquadFilter(), bg = ac.createGain(); b.type = 'bandpass'; b.frequency.value = bf; b.Q.value = q; bg.gain.value = a; o.connect(b); sg.connect(b); b.connect(bg).connect(g); }
  g.connect(out); o.start(t); v.start(t); s.start(t);
  return { end(at) { g.gain.setTargetAtTime(0, at, .07); for (const x of [o, v, s]) x.stop(at + .6); } };
}
// D harmonic minor, from the open D string up
const SCALE = [62, 64, 65, 67, 69, 70, 73, 74, 76, 77];
export const fiddle = {
  size: SCALE.length,
  down(i) { audio(); if (!bows.has(i)) bows.set(i, bow(SCALE[i], ac.currentTime)); },
  up(i) { const b = bows.get(i); if (b) { b.end(ac.currentTime); bows.delete(i); } },
  quiet() { for (const i of [...bows.keys()]) fiddle.up(i); },
};
export function fanfare(ok) {
  audio(); const t = ac.currentTime + .1;
  const line = ok ? [[62, 0, .22], [65, .22, .2], [69, .42, .2], [74, .62, .5], [73, 1.1, .16], [74, 1.28, 1.1], [69, 1.28, 1.1], [66, 1.28, 1.1]] : [[69, 0, .3], [68, .34, .3], [67, .68, .3], [66, 1.02, 1.2]];
  for (const [n, a, d] of line) bow(n, t + a).end(t + a + d);
}

// ---- the songs: a four-bar loop grown from the song's own name
const seedOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = s => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; return ((s ^ s >>> 13) >>> 0) / 4294967296; };
const PROGS = [[0, 5, 2, 6], [0, 3, 5, 4], [0, 6, 5, 4], [0, 2, 3, 5]];
let song;
function compose(track) {
  const r = rng(seedOf(track.id)), minor = [0, 2, 3, 5, 7, 8, 10], root = 45 + Math.floor(r() * 9), prog = PROGS[Math.floor(r() * PROGS.length)];
  const deg = d => root + minor[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const lead = Array.from({ length: 32 }, (_, i) => r() < (i % 4 === 0 ? .85 : i % 2 ? .3 : .55) ? prog[Math.floor(i / 8)] + [0, 2, 4, 7, 1][Math.floor(r() * 5)] : null);
  return { deg, prog, lead };
}
function step(p, i, t, out) {
  const { style } = p.track, bar = Math.floor(i / 16) % 4, s = i % 16, sec = 60 / p.track.bpm / 4, ch = p.c.prog[bar], intro = i < 64;
  const tone = (type, n, len, peak, a = .005, cut = 2400) => { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.connect(env(t, peak, a, len, out)); osc(type, hz(n), t, len + a + .05, f); };
  const kick = () => osc('sine', 130, t, .25, env(t, .7, .002, .2, out)).frequency.exponentialRampToValueAtTime(42, t + .1);
  const snare = v => hiss(t, .16, 'highpass', 1400, .7, env(t, v, .001, .13, out)), hat = v => hiss(t, .05, 'highpass', 7500, .7, env(t, v, .001, .035, out));
  const l = s % 2 === 0 && !intro ? p.c.lead[bar * 8 + s / 2] : null;
  if (style === 'dance') { if (s % 4 === 0) kick(); if (s % 4 === 2) { hat(.2); tone('sawtooth', p.c.deg(ch) - 12, .12, .3, .003, 700); } if (s % 8 === 4) snare(.2); if (s % 3 === 0) for (const k of [0, 2, 4]) tone('sawtooth', p.c.deg(ch + k) + 12, .13, .06, .003, 2600); if (l != null) tone('square', p.c.deg(l) + 24, .2, .09, .005, 3200); }
  else if (style === 'rock') { if (s === 0 || s === 6 || s === 10) kick(); if (s % 8 === 4) snare(.4); if (s % 2 === 0) { hat(.12); for (const n of [0, 7, 12]) tone('sawtooth', p.c.deg(ch) + n, .16, .1, .003, 1500); } if (l != null) tone('sawtooth', p.c.deg(l) + 24, .3, .08, .01, 2200); }
  else if (style === 'chip') { if (s % 8 === 0) kick(); if (s % 8 === 4) snare(.15); tone('square', p.c.deg(ch + [0, 2, 4, 7][s % 4]) + 12, .07, .06, .002, 5000); if (s % 4 === 0) tone('triangle', p.c.deg(ch) - 12, .22, .35, .003, 1200); if (l != null) tone('square', p.c.deg(l) + 24, .14, .08, .002, 6000); }
  else { if (s === 0) { kick(); for (const k of [0, 2, 4]) tone('triangle', p.c.deg(ch + k) + 12, sec * 15, .1, .3, 1200); } if (s === 8) snare(.12); if (s % 2 === 0) tone('sine', p.c.deg(ch + [0, 2, 4, 7, 4, 2, 4, 7][s / 2]) + 12, .5, .11, .005); if (l != null && s % 4 === 0) tone('triangle', p.c.deg(l) + 24, .7, .14, .03, 2600); }
}
export const player = {
  // track: a library song, {url} for the visitor's own file, or {tune} for a hidden track
  play(track, onEnd) {
    player.stop(); audio(); const out = ac.createGain(); out.gain.value = .55; out.connect(master);
    const p = song = { track, out, at: ac.currentTime + .08, i: 0, dur: track.dur, onEnd };
    if (track.url) { p.el = new Audio(track.url); p.el.muted = muted; p.el.play().catch(() => {}); }
    else if (track.tune) { p.bows = []; for (const [i, a, d] of track.tune) { const b = bow(SCALE[i], p.at + a, out); b.end(p.at + a + d); } }
    else p.c = compose(track);
    p.timer = setInterval(() => {
      if (p.c) { const sec = 60 / track.bpm / 4; while (p.at + p.i * sec < ac.currentTime + .25 && p.i * sec < track.dur) { step(p, p.i, p.at + p.i * sec, out); p.i++; } }
      if (p.el) p.el.muted = muted;
      if (player.time() >= p.dur) { player.stop(); onEnd?.(); }
    }, 60);
  },
  time() { return !song ? 0 : song.el ? song.el.ended ? song.dur : song.el.currentTime : Math.max(0, ac.currentTime - song.at); },
  track: () => song?.track,
  stop() { if (!song) return; clearInterval(song.timer); song.el?.pause(); const o = song.out; o.gain.setTargetAtTime(0, ac.currentTime, .03); setTimeout(() => o.disconnect(), 300); song = null; },
};
