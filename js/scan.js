// LiDAR scan loading. Runs only in the browser; the file never leaves the person's device and is never saved.
// Supports a RoomPlan-style scan.json (walls/doors with transform + dimensions, metres) and DXF (LINE / LWPOLYLINE).
// The result is a set of 2D lines in inches, squared to the axes and moved so the corner is at 0,0.
// Scan sizes are shown for comparison only. They are never treated as confirmed.

const M = 39.3701; // inches per metre

export function parseScanText(name, text) {
  const lower = name.toLowerCase();
  if (lower.endsWith('.json')) return fromRoomPlan(JSON.parse(text));
  if (lower.endsWith('.dxf')) return fromDxf(text);
  throw new Error('Pick a scan.json or a .dxf file.');
}

function fromRoomPlan(d) {
  const room = (d.rooms && d.rooms[0]) || d;
  const segs = [];
  const add = (list, kind) => {
    for (const w of list || []) {
      const t = w.transform, dim = w.dimensions;
      if (!t || !dim) continue;
      // simd float4x4, column-major: column 0 = local x axis, column 3 = position. Floor plane = x/z.
      const ax = t[0], az = t[2], px = t[12], pz = t[14];
      const half = dim[0] / 2;
      segs.push({ kind, a: [(px - ax * half) * M, (pz - az * half) * M], b: [(px + ax * half) * M, (pz + az * half) * M], len: dim[0] * M });
    }
  };
  add(room.walls, 'wall');
  add(room.doors, 'door');
  add(room.windows, 'window');
  add(room.openings, 'door');
  if (!segs.length) throw new Error('No walls found in this scan file.');
  return normalise(segs);
}

function fromDxf(text) {
  const lines = text.split(/\r?\n/).map((s) => s.trim());
  const segs = [];
  let units = 'm';
  for (let i = 0; i < lines.length - 1; i++) {
    if (lines[i] === '$INSUNITS') { const u = Number(lines[i + 2]); units = u === 1 ? 'in' : u === 4 ? 'mm' : u === 5 ? 'cm' : u === 2 ? 'ft' : 'm'; }
  }
  const k = { in: 1, ft: 12, mm: M / 1000, cm: M / 100, m: M }[units];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === 'LINE' && lines[i - 1] === '0') {
      const g = {};
      for (let j = i + 1; j < lines.length - 1 && lines[j] !== '0'; j += 2) g[lines[j]] = Number(lines[j + 1]);
      if ([10, 20, 11, 21].every((c) => isFinite(g[c]))) {
        const a = [g[10] * k, g[20] * k], b = [g[11] * k, g[21] * k];
        segs.push({ kind: 'wall', a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
      }
    }
    if (lines[i] === 'LWPOLYLINE' && lines[i - 1] === '0') {
      const pts = []; let closed = false;
      for (let j = i + 1; j < lines.length - 1 && lines[j] !== '0'; j += 2) {
        if (lines[j] === '10') pts.push([Number(lines[j + 1]) * k, null]);
        if (lines[j] === '20' && pts.length) pts[pts.length - 1][1] = Number(lines[j + 1]) * k;
        if (lines[j] === '70') closed = (Number(lines[j + 1]) & 1) === 1;
      }
      for (let p = 0; p < pts.length - 1 + (closed ? 1 : 0); p++) {
        const a = pts[p], b = pts[(p + 1) % pts.length];
        segs.push({ kind: 'wall', a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) });
      }
    }
  }
  if (!segs.length) throw new Error('No lines found in this DXF file.');
  return normalise(segs);
}

/** Square the drawing to the axes using the longest wall, then move it so its corner is at 0,0. */
function normalise(segs) {
  const walls = segs.filter((s) => s.kind === 'wall');
  const longest = walls.reduce((m, s) => (s.len > m.len ? s : m), walls[0] || segs[0]);
  const ang = Math.atan2(longest.b[1] - longest.a[1], longest.b[0] - longest.a[0]);
  const c = Math.cos(-ang), s = Math.sin(-ang);
  const rot = ([x, y]) => [x * c - y * s, x * s + y * c];
  let out = segs.map((g) => ({ ...g, a: rot(g.a), b: rot(g.b) }));
  const xs = out.flatMap((g) => [g.a[0], g.b[0]]), ys = out.flatMap((g) => [g.a[1], g.b[1]]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  out = out.map((g) => ({ ...g, a: [g.a[0] - x0, g.a[1] - y0], b: [g.b[0] - x0, g.b[1] - y0] }));
  const W = Math.max(...xs) - x0, D = Math.max(...ys) - y0;
  return { segs: out, width: W, depth: D };
}

/** Lines for the top view, with optional flips and a quarter turn so the person can line it up by eye. */
export function scanLines(scan, { flipX = false, flipY = false, turn = false } = {}) {
  if (!scan) return null;
  let W = scan.width, D = scan.depth;
  const tf = ([x, y]) => {
    let p = turn ? [y, W - x] : [x, y];
    const w = turn ? D : W, d = turn ? W : D;
    if (flipX) p = [w - p[0], p[1]];
    if (flipY) p = [p[0], d - p[1]];
    return p;
  };
  return scan.segs.map((g) => { const a = tf(g.a), b = tf(g.b); return [a[0], a[1], b[0], b[1], g.kind]; });
}
