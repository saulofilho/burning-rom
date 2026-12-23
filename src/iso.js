// A small ISO 9660 writer with a Joliet tree: one flat root folder.
// buildIso() returns a Blob that mounts as a real CD image.
const S = 2048;
const sectors = n => Math.ceil(n / S);

function names83(files) {
  const used = new Set();
  return files.map(f => {
    const dot = f.name.lastIndexOf('.');
    const clean = s => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9_]/g, '_').replace(/_+/g, '_');
    const base = clean(dot > 0 ? f.name.slice(0, dot) : f.name).slice(0, 8) || 'FILE';
    const ext = dot > 0 ? clean(f.name.slice(dot + 1)).slice(0, 3) : '';
    let name = base, n = 1;
    while (used.has(`${name}.${ext}`)) { const t = `_${n++}`; name = base.slice(0, 8 - t.length) + t; }
    used.add(`${name}.${ext}`);
    return `${name}.${ext};1`;
  });
}

function namesJoliet(files) {
  const used = new Set();
  return files.map(f => {
    const safe = f.name.replace(/[*/:;?\\\x00-\x1f]/g, '_');
    const dot = safe.lastIndexOf('.');
    const ext = dot > 0 ? safe.slice(dot).slice(0, 12) : '';
    const base = (dot > 0 ? safe.slice(0, dot) : safe).slice(0, 60 - ext.length) || 'file';
    let name = base + ext, n = 2;
    while (used.has(name.toLowerCase())) name = `${base.slice(0, 54 - ext.length)} (${n++})${ext}`;
    used.add(name.toLowerCase());
    return `${name};1`;
  });
}

const ascii = s => Uint8Array.from(s, c => c.charCodeAt(0) & 127);
const ucs2 = s => { const b = new Uint8Array(s.length * 2); for (let i = 0; i < s.length; i++) { b[i * 2] = s.charCodeAt(i) >> 8; b[i * 2 + 1] = s.charCodeAt(i) & 255; } return b; };
const both32 = (v, o, n) => { v.setUint32(o, n, true); v.setUint32(o + 4, n, false); };
const both16 = (v, o, n) => { v.setUint16(o, n, true); v.setUint16(o + 2, n, false); };

function record(id, lba, size, isDir, d) {
  const len = 33 + id.length + (id.length % 2 ? 0 : 1);
  const b = new Uint8Array(len), v = new DataView(b.buffer);
  b[0] = len; both32(v, 2, lba); both32(v, 10, size);
  b.set([d.getUTCFullYear() - 1900, d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), 0], 18);
  b[25] = isDir ? 2 : 0; both16(v, 28, 1); b[32] = id.length; b.set(id, 33);
  return b;
}

// Records may not cross a sector boundary, so sizes are packed first.
function packedSize(lengths) {
  let at = 0;
  for (const n of lengths) { if (at % S + n > S) at = sectors(at) * S; at += n; }
  return sectors(at) * S;
}
function pack(records) {
  const out = new Uint8Array(packedSize(records.map(r => r.length)));
  let at = 0;
  for (const r of records) { if (at % S + r.length > S) at = sectors(at) * S; out.set(r, at); at += r.length; }
  return out;
}

export function buildIso(files, volume = 'MY DISC', date = new Date()) {
  const compare = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; };
  const tree = (ids) => files.map((f, i) => ({ i, id: ids[i] })).sort((a, b) => compare(a.id, b.id));
  const plain = tree(names83(files).map(ascii)), long = tree(namesJoliet(files).map(ucs2));
  const sizeOf = t => packedSize([34, 34, ...t.map(e => 33 + e.id.length + (e.id.length % 2 ? 0 : 1))]);
  const plainSize = sizeOf(plain), longSize = sizeOf(long);
  const plainAt = 23, longAt = plainAt + plainSize / S;
  let next = longAt + longSize / S;
  const at = files.map(f => { const a = f.size ? next : 0; next += sectors(f.size); return a; });
  const total = next;

  const dir = (t, lba, size) => pack([record([0], lba, size, true, date), record([1], lba, size, true, date),
    ...t.map(e => record(e.id, at[e.i], files[e.i].size, false, date))]);

  const p2 = (n, w = 2) => String(n).padStart(w, '0');
  const stamp = ascii(p2(date.getUTCFullYear(), 4) + p2(date.getUTCMonth() + 1) + p2(date.getUTCDate()) + p2(date.getUTCHours()) + p2(date.getUTCMinutes()) + p2(date.getUTCSeconds()) + '00');
  const descriptor = (joliet, rootAt, rootSize, tableAt) => {
    const b = new Uint8Array(S), v = new DataView(b.buffer);
    const text = (s, o, n) => {
      if (joliet) { const u = ucs2(s.slice(0, n >> 1).padEnd(n >> 1)); b.set(u, o); }
      else b.set(ascii(s.slice(0, n).padEnd(n)), o);
    };
    b[0] = joliet ? 2 : 1; b.set(ascii('CD001'), 1); b[6] = 1;
    text('', 8, 32);
    text(joliet ? volume : volume.normalize('NFD').toUpperCase().replace(/[^A-Z0-9_]/g, '_'), 40, 32);
    both32(v, 80, total);
    if (joliet) b.set([0x25, 0x2f, 0x45], 88);
    both16(v, 120, 1); both16(v, 124, 1); both16(v, 128, S); both32(v, 132, 10);
    v.setUint32(140, tableAt, true); v.setUint32(148, tableAt + 1, false);
    b.set(record([0], rootAt, rootSize, true, date), 156);
    for (const [o, n] of [[190, 128], [318, 128], [446, 128]]) text('', o, n);
    text('OREN BURNING ROM', 574, 128);
    for (const o of [702, 739, 776]) text('', o, joliet ? 36 : 37);
    for (const o of [813, 830, 847, 864]) b.set(o === 847 ? ascii('0'.repeat(16)) : stamp, o);
    b[881] = 1;
    return b;
  };
  const table = (rootAt, little) => {
    const b = new Uint8Array(S), v = new DataView(b.buffer);
    b[0] = 1; v.setUint32(2, rootAt, little); v.setUint16(6, 1, little);
    return b;
  };
  const end = new Uint8Array(S); end[0] = 255; end.set(ascii('CD001'), 1); end[6] = 1;

  const parts = [new Uint8Array(16 * S), descriptor(false, plainAt, plainSize, 19), descriptor(true, longAt, longSize, 21), end,
    table(plainAt, true), table(plainAt, false), table(longAt, true), table(longAt, false),
    dir(plain, plainAt, plainSize), dir(long, longAt, longSize)];
  for (const f of files) { parts.push(f); const pad = sectors(f.size) * S - f.size; if (pad) parts.push(new Uint8Array(pad)); }
  return new Blob(parts, { type: 'application/x-iso9660-image' });
}
