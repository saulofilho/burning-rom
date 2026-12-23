// The burn itself: a small buffer, a hungry drive, and a PC that is easily distracted.
import { rpm, radiusAt } from './disc.js';
export const CLOCK = 9;           // one second here is nine seconds in front of the real thing
const SUPPLY = 20;                // how many "x" an idle PC can read from its hard disk
export class Burner {
  // job: { items:[{title,len}], total, cap, speed, protect, test }
  constructor(job, on) {
    Object.assign(this, job); this.on = on; this.phase = 'cache'; this.t = 0; this.written = 0; this.buffer = 0; this.fid = 0; this.drag = 0; this.busy = []; this.open = 0;
    this.links = []; this.track = -1; this.paused = false; this.angle = 0; this.low = 100; this.load = 0; this.warned = false;
    let a = 0; this.marks = this.items.map(i => { const s = a; a += i.len; return s; });
    // short jobs would be over in a blink, so they get a slower clock
    this.rate = Math.min(this.speed * CLOCK, this.total / (112 / this.speed));
    on.log(`Buffering ${this.items.length} ${this.items.length === 1 ? 'item' : 'items'} from drive C:`);
  }
  get rpm() { return this.phase === 'cache' ? 0 : rpm(this.speed, radiusAt(this.written, this.cap)); }
  get left() { return Math.max(0, (this.total - this.written) / this.rate); }
  get hot() { return this.phase === 'write' && !this.paused; }
  hog(load, secs) { this.busy.push({ load, secs }); }
  note() { this.fid += .22; }
  drain(dt) {
    this.fid *= Math.exp(-dt * 1.1); this.drag = Math.max(0, this.drag - dt * 1.6);
    this.busy = this.busy.filter(b => (b.secs -= dt) > 0);
    this.load = Math.min(1, .04 + this.fid + this.drag * .6 + this.open * .2 + this.busy.reduce((a, b) => a + b.load, 0));
    const use = this.paused || this.phase !== 'write' ? 0 : this.speed;
    this.buffer = Math.max(0, Math.min(100, this.buffer + (SUPPLY * (1 - this.load) - use) * 4 * dt));
  }
  tick(dt) {
    if (this.phase === 'done') return;
    this.t += dt; this.drain(dt); this.angle += this.rpm / 60 * dt * .9;
    if (this.phase === 'cache') { if (this.t > 2.2 && this.buffer >= 95) { this.phase = 'leadin'; this.t = 0; this.on.log(`Laser power calibrated. Lead-in at ${this.speed}x (${(this.speed * 150).toLocaleString('en')} KB/s)`); this.on.phase('leadin'); } return; }
    if (this.phase === 'leadin') { if (this.t > 2) { this.phase = 'write'; this.t = 0; this.on.log(this.test ? 'Simulation started. The laser is on low power.' : 'Burning started. Please do not breathe.'); this.on.phase('write'); } return; }
    if (this.phase === 'leadout') { if (this.t > 2.4) this.finish(true); return; }
    this.low = Math.min(this.low, this.buffer);
    if (this.buffer < 25 && !this.warned) { this.warned = true; this.on.log(`Buffer at ${Math.round(this.buffer)}%. Hands off the PC!`, 'warn'); }
    if (this.buffer > 60) this.warned = false;
    if (this.paused) { if (this.buffer > 70) { this.paused = false; this.on.log('Buffer full again. Laser back on.'); } return; }
    if (this.buffer <= 0) {
      if (!this.protect) return this.finish(false, 'Buffer underrun');
      this.paused = true; this.links.push(this.written); this.on.log('Buffer empty. Laser off, waiting for data.', 'warn'); return;
    }
    this.written = Math.min(this.total, this.written + this.rate * dt);
    let n = this.track; while (n + 1 < this.items.length && this.marks[n + 1] <= this.written) n++;
    if (n !== this.track) { this.track = n; this.on.log(`Writing ${String(n + 1).padStart(2, '0')}  ${this.items[n].title}`); this.on.phase('track'); }
    if (this.written >= this.total) { this.phase = 'leadout'; this.t = 0; this.on.log('Lead-out. Closing the disc.'); this.on.phase('leadout'); }
  }
  cancel() { this.finish(false, 'Cancelled by hand'); }
  finish(ok, reason = '') { if (this.phase === 'done') return; this.phase = 'done'; this.on.log(ok ? (this.test ? 'Simulation finished. The disc is still blank.' : 'Burn finished successfully.') : `${reason}. The burn has failed.`, ok ? 'good' : 'bad'); this.on.done(ok, reason); }
}
