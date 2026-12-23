// 3D-looking (isometric) pictures of the ramp frame, with lettered callouts and a key.
// They show WHAT each part is and how the parts sit together. The measured drawings in framedraw.js give the numbers.
// Everything is drawn from the frame geometry that materials.js records (plan.geom), so it matches the cut list.
import { fmtFtIn, fmtIn } from './geometry.js';
import { boundsOf } from './ramp.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = (x) => x.toFixed(1);

/** One colour family per kind of part. The same colours are used in the measured drawings and the legend. */
export const PART_COLORS = {
  post: { top: '#8794a2', a: '#46505b', b: '#5f6b78', name: 'Post (4x4)' },
  beam: { top: '#d99a58', a: '#8d4c13', b: '#b5651d', name: 'Beam (two 2x6 boards)' },
  joist: { top: '#f3dcb0', a: '#c9a565', b: '#e2c48d', name: 'Joist (2x6 on edge)' },
  rim: { top: '#ecc77f', a: '#a8782a', b: '#cf9c45', name: 'Rim joist (2x6 on edge)' },
  gc: { top: '#a9cfa4', a: '#4f7d4a', b: '#74a46e', name: 'Ground-contact block, sleeper or toe' },
  block: { top: '#c9b7e0', a: '#6c5591', b: '#9b84bd', name: 'Blocking (short 2x6)' },
  hanger: { top: '#d5dbe1', a: '#7d8893', b: '#a9b3bd', name: 'Joist hanger (metal)' },
  ghost: { top: '#f1f3f5', a: '#d3d8de', b: '#e3e7eb', name: 'Already built' },
  deck: { top: '#e9d3a6', a: '#a88a55', b: '#c9ab76', name: 'Deck boards' },
  curb: { top: '#d7b678', a: '#946f32', b: '#b8924f', name: 'Curb' },
  floorz: { top: '#bfe6d3', a: '#7fb79c', b: '#9fd0b8', name: 'Level floor space' },
};

/* ---------- tiny 3D engine: convex prisms, painter's sort ---------- */


/**
 * A prism: a convex profile drawn in the plane of two axes and pushed along the third.
 * axis 'y': profile points are [x, z], pushed from y0 to y1. axis 'x': profile points are [y, z], pushed from x0 to x1.
 */
function prism(axis, prof, a0, a1, color, tag) {
  const to3 = (p, a) => (axis === 'y' ? [p[0], a, p[1]] : axis === 'z' ? [p[0], p[1], a] : [a, p[0], p[1]]);
  const v0 = prof.map((p) => to3(p, a0)), v1 = prof.map((p) => to3(p, a1));
  const faces = [v0.slice().reverse(), v1];
  for (let i = 0; i < prof.length; i++) {
    const j = (i + 1) % prof.length;
    faces.push([v0[i], v0[j], v1[j], v1[i]]);
  }
  const all = [...v0, ...v1];
  const mn = [0, 1, 2].map((k) => Math.min(...all.map((v) => v[k]))), mx = [0, 1, 2].map((k) => Math.max(...all.map((v) => v[k])));
  return { faces, mn, mx, color, tag, c: [0, 1, 2].map((k) => (mn[k] + mx[k]) / 2) };
}
const box = (x0, x1, y0, y1, z0, z1, color, tag) => prism('y', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, color, tag);

function normal(f, ctr) {
  const [a, b, c] = f;
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const fc = [0, 1, 2].map((k) => f.reduce((s, p) => s + p[k], 0) / f.length);
  if ((fc[0] - ctr[0]) * nn[0] + (fc[1] - ctr[1]) * nn[1] + (fc[2] - ctr[2]) * nn[2] < 0) nn = nn.map((x) => -x);
  return nn;
}

/** Draw order: a solid that is fully on the far side of another along any axis goes first. */
function sortSolids(list, view = [1, 1, 1]) {
  const eps = 0.6;
  const behind = (A, B) => { for (let k = 0; k < 3; k++) if (A.mx[k] <= B.mn[k] + eps) return true; return false; };
  const sum = (s) => s.c[0] * view[0] + s.c[1] * view[1] + s.c[2] * view[2];
  const nodes = list.map((s, i) => ({ s, i, out: [], indeg: 0 }));
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const A = list[i], B = list[j];
    const ab = behind(A, B), ba = behind(B, A);
    if (ab && !ba) { nodes[i].out.push(j); nodes[j].indeg++; } else if (ba && !ab) { nodes[j].out.push(i); nodes[i].indeg++; } else if (!ab && !ba) {
      if (sum(A) <= sum(B)) { nodes[i].out.push(j); nodes[j].indeg++; } else { nodes[j].out.push(i); nodes[i].indeg++; }
    }
  }
  const out = [], ready = nodes.filter((x) => !x.indeg).sort((a, b) => sum(a.s) - sum(b.s));
  const done = new Set();
  while (out.length < nodes.length) {
    let nd = ready.shift();
    if (!nd) { nd = nodes.filter((x) => !done.has(x.i)).sort((a, b) => a.indeg - b.indeg || sum(a.s) - sum(b.s))[0]; } // break a cycle
    if (done.has(nd.i)) continue;
    done.add(nd.i); out.push(nd.s);
    for (const j of nd.out) { nodes[j].indeg--; if (nodes[j].indeg <= 0 && !done.has(j)) ready.push(nodes[j]); }
    ready.sort((a, b) => sum(a.s) - sum(b.s));
  }
  return out;
}

function render(solids, extras, callouts, opts = {}) {
  const az = ((opts.az ?? 45) * Math.PI) / 180, el = ((opts.el ?? 32) * Math.PI) / 180;
  const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el);
  const P = ([x, y, z]) => [x * ca - y * sa, (x * sa + y * ca) * se - z * ce];
  const view = [sa * ce, ca * ce, se];
  const sorted = sortSolids(solids, view);
  // Bounds of everything drawn.
  const pts = [];
  for (const s of solids) for (const f of s.faces) for (const v of f) pts.push(P(v));
  for (const e of extras) for (const v of e.pts) pts.push(P(v));
  const minX = Math.min(...pts.map((p) => p[0])), maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1])), maxY = Math.max(...pts.map((p) => p[1]));
  const tb = opts.callouts === 'topbottom';
  const W = opts.width || 760;
  const textW = (a) => Math.max(...a.lines.map((w) => w.length)) * 11;
  const labelW = (a) => 44 + textW(a) + 18;
  // Top/bottom rows: the higher half of the parts get labels above, the rest below. A row that is too long splits in two.
  const raw = callouts.map((c) => ({ ...c, r: P(c.at), lines: String(c.text).split('\n') })).sort((a, b) => a.r[1] - b.r[1]);
  const upperR = tb ? raw.slice(0, Math.ceil(raw.length / 2)) : [], lowerR = tb ? raw.slice(Math.ceil(raw.length / 2)) : [];
  const rowsOf = (list) => (list.reduce((t, a) => t + labelW(a), 0) > W - 30 ? 2 : list.length ? 1 : 0);
  const rowsU = rowsOf(upperR), rowsL = rowsOf(lowerR);
  const side = callouts.length && !tb ? (opts.side ?? 175) : 20, top = tb ? 16 + rowsU * 46 : 24, bottom = tb ? 16 + rowsL * 46 : 24;
  const sc = Math.min((W - 2 * side) / (maxX - minX), (opts.maxH || 430) / (maxY - minY));
  const ox = side + ((W - 2 * side) - (maxX - minX) * sc) / 2 - minX * sc, oy = top - minY * sc;
  const S = (v) => { const p = P(v); return [ox + p[0] * sc, oy + p[1] * sc]; };
  const H = top + (maxY - minY) * sc + bottom;
  const body = [];
  for (const e of extras.filter((x) => x.under)) body.push(e.draw(S));
  for (const s of sorted) {
    for (const f of s.faces) {
      const nn = normal(f, s.c);
      const len = Math.hypot(...nn);
      if ((nn[0] * view[0] + nn[1] * view[1] + nn[2] * view[2]) / len <= 1e-6) continue; // faces away from the viewer
      const up = nn[2] / len, fx = nn[0] / len;
      const fill = up > 0.55 ? s.color.top : fx > 0.3 ? s.color.a : s.color.b;
      const ghost = s.color === PART_COLORS.ghost;
      body.push(`<polygon points="${f.map((v) => S(v).map(n).join(',')).join(' ')}" fill="${fill}" stroke="${ghost ? '#9aa3ad' : '#2b2f36'}" stroke-width="${ghost ? 0.8 : 0.7}" stroke-linejoin="round"${ghost ? ' stroke-dasharray="4 3"' : ''}/>`);
    }
  }
  for (const e of extras.filter((x) => !x.under)) body.push(e.draw(S));
  // Callouts: a lettered circle and a name, with a line to the part.
  const anchors = raw.map((a) => ({ ...a, p: S(a.at) }));
  const leader = (a, x1, y1) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(a.p[0])}" y2="${n(a.p[1])}" stroke="#c2185b" stroke-width="1.6"/><circle cx="${n(a.p[0])}" cy="${n(a.p[1])}" r="3.5" fill="#c2185b"/>`;
  const bubble = (a) => `<circle cx="${n(a.lx)}" cy="${n(a.ly)}" r="17" fill="#fff" stroke="#c2185b" stroke-width="2.5"/><text x="${n(a.lx)}" y="${n(a.ly + 7)}" text-anchor="middle" class="i-letter">${esc(a.letter)}</text>`;
  if (tb) {
    const upper = anchors.filter((a) => upperR.some((u) => u.letter === a.letter)).sort((a, b) => a.p[0] - b.p[0]);
    const lower = anchors.filter((a) => !upper.includes(a)).sort((a, b) => a.p[0] - b.p[0]);
    const row = (list, y) => {
      let last = -Infinity;
      for (const a of list) { a.lx = Math.max(a.p[0] - 20, last, 22); a.ly = y; last = a.lx + labelW(a); }
      const over = last - W;
      if (over > 0) { let shift = over; for (let i = list.length - 1; i >= 0 && shift > 0; i--) { list[i].lx -= shift; const prev = list[i - 1]; if (prev) shift = Math.max(0, prev.lx + labelW(prev) - list[i].lx); } }
      for (const a of list) {
        const ty = y + 6 - (a.lines.length - 1) * 9;
        body.push(`<g class="callout">${leader(a, a.lx, y < H / 2 ? a.ly + 17 : a.ly - 17)}${bubble(a)}${a.lines.map((w, i) => `<text x="${n(a.lx + 22)}" y="${n(ty + i * 19)}" class="i-call">${esc(w)}</text>`).join('')}</g>`);
      }
    };
    const rows = (list, nRows, y0, dir) => { if (nRows < 2) return row(list, y0); row(list.filter((_, i) => i % 2 === 0), y0); row(list.filter((_, i) => i % 2 === 1), y0 + dir * 46); };
    rows(upper, rowsU, 30, 1); rows(lower, rowsL, H - 30, -1);
  } else {
    const mid = W / 2;
    const left = anchors.filter((a) => (a.side ? a.side === 'left' : a.p[0] < mid)).sort((a, b) => a.p[1] - b.p[1]);
    const right = anchors.filter((a) => !left.includes(a)).sort((a, b) => a.p[1] - b.p[1]);
    const place = (list, x) => {
      let last = -Infinity;
      for (const a of list) { a.ly = Math.max(a.p[1], last + 46, 30); last = a.ly; a.lx = x; }
      const over = last - (H - 20);
      if (over > 0) for (const a of list) a.ly -= over;
    };
    place(left, 22); place(right, W - 22);
    for (const a of [...left, ...right]) {
      const isL = a.lx < mid;
      const tx = isL ? a.lx + 24 : a.lx - 24;
      const ty = a.ly + 6 - (a.lines.length - 1) * 9;
      const end = isL ? tx + textW(a) + 6 : tx - textW(a) - 6;
      body.push(`<g class="callout">${leader(a, end, a.ly)}${bubble(a)}${a.lines.map((w, i) => `<text x="${n(tx)}" y="${n(ty + i * 19)}" text-anchor="${isL ? 'start' : 'end'}" class="i-call">${esc(w)}</text>`).join('')}</g>`);
    }
  }
  return { svg: `<svg viewBox="0 0 ${W} ${n(H)}" class="isopic" role="img" aria-label="${esc(opts.label || '3D picture')}">${body.join('')}</svg>`, S };
}

/** HTML key that goes under a picture: letter, name, what it does, which labels in the cut list. */
function keyTable(items) {
  return `<table class="isokey"><tbody>${items.map((k) => `<tr><td class="kl"><span class="kletter">${esc(k.letter)}</span></td><td class="ks"><span class="swatch" style="background:${k.color.b}"></span></td><td><strong>${esc(k.name)}</strong>${k.labels ? ` <span class="klabels">${esc(k.labels)}</span>` : ''}<br>${esc(k.what)}</td></tr>`).join('')}</tbody></table>`;
}


/** A pale wall standing along one side of a part, for the window-wall grab rail. */
function wallPlane(x0, x1, y, h, label) {
  return { under: true, pts: [[x0, y, 0], [x1, y, h]], draw: (S) => {
    const q = [[x0, y, 0], [x1, y, 0], [x1, y, h], [x0, y, h]].map(S);
    const t = S([(x0 + x1) / 2, y, h - 6]);
    return `<polygon points="${q.map((p) => p.map(n).join(',')).join(' ')}" fill="#ece6da" stroke="#9b958a"/><text x="${n(t[0])}" y="${n(t[1])}" text-anchor="middle" class="i-note">${label}</text>`;
  } };
}

/* ---------- one landing ---------- */

function landingSolids(g, x0 = 0, y0 = 0, color = null, withBlocks = true) {
  const s = [], C = (k) => color || PART_COLORS[k];
  const jt = g.joistTop, jb = jt - g.J, half = g.post / 2;
  // Rims across the joist ends (along y), joists between them (along x).
  s.push(box(x0, x0 + 1.5, y0, y0 + g.dy, jb, jt, C('rim'), 'rim'));
  s.push(box(x0 + g.dx - 1.5, x0 + g.dx, y0, y0 + g.dy, jb, jt, C('rim'), 'rim'));
  for (let i = 0; i < g.nJ; i++) {
    const yc = Math.min(g.dy - 0.75, Math.max(0.75, i * g.spacing));
    s.push(box(x0 + 1.5, x0 + g.dx - 1.5, y0 + yc - 0.75, y0 + yc + 0.75, jb, jt, C('joist'), i === g.nJ - 1 ? 'joistNear' : 'joist'));
  }
  for (let k = 0; k < g.nLines; k++) {
    const x = x0 + (g.lineX ? g.lineX[k] : k * g.lineGap);
    const short = (e) => (g.shortPosts || []).includes(`${k}${e}`);
    for (const [ya, yb, e] of [[y0 - g.post, y0, 'lo'], [y0 + g.dy, y0 + g.dy + g.post, 'hi']]) s.push(box(x - half, x + half, ya, yb, 0, short(e) ? g.joistTop : g.fullPost, C('post'), short(e) ? 'postShort' : e === 'hi' ? 'postNear' : 'post'));
    if (g.hasBeams) for (const [xa, xb] of [[x - half - 1.5, x - half], [x + half, x + half + 1.5]]) s.push(box(xa, xb, y0 - g.post, y0 + g.dy + g.post, g.beamTop - g.J, g.beamTop, C('beam'), xa > x ? 'beamNear' : 'beam'));
    if ((g.midAll || (k > 0 && k < g.nLines - 1)) && g.middlePosts) s.push(box(x - half, x + half, y0 + g.dy / 2 - half, y0 + g.dy / 2 + half, 0, g.beamTop, C('post'), 'post'));
    // Blocking between the outer joist and the next one, at each post.
    if (withBlocks) for (const yb of [[1.5, 1.5 + 9.125], [g.dy - 1.5 - 9.125, g.dy - 1.5]]) {
      if (short(yb[0] > 2 ? 'hi' : 'lo')) continue;
      const xa = Math.min(Math.max(x - 0.75, x0 + 1.5), x0 + g.dx - 3);
      s.push(box(xa, xa + 1.5, y0 + yb[0], y0 + Math.min(yb[1], g.spacing - 0.75 + yb[0] - 1.5 + 0.75), jb, jt, C('block'), 'block'));
    }
  }
  return s;
}

export function landingIso(g, railH) {
  const solids = landingSolids(g);
  const near = (tag) => solids.filter((s) => s.tag === tag).sort((a, b) => (b.c[0] + b.c[1]) - (a.c[0] + a.c[1]))[0];
  const pN = near('postNear'), bN = near('beamNear') || near('beam'), rim = solids.filter((s) => s.tag === 'rim')[1], jN = near('joistNear'), blk = near('block');
  const extras = [];
  if ((g.walls || []).some((w) => w.side === '-y')) extras.push(wallPlane(-6, g.dx + 44, -g.post - 2, g.z + 20, 'back wall (grab rail on the wall)'));
  if (g.isTop) {
    // The house wall behind the landing, with the door.
    const wallH = g.z + 30;
    extras.push({ under: true, pts: [[-6, -10, 0], [-6, g.dy + 10, wallH]], draw: (S) => {
      const q = [[-6, -10, 0], [-6, g.dy + 10, 0], [-6, g.dy + 10, wallH], [-6, -10, wallH]].map(S);
      const dz = g.z, door = [[-6, 6, dz], [-6, g.dy - 6, dz], [-6, g.dy - 6, wallH], [-6, 6, wallH]].map(S);
      return `<polygon points="${q.map((p) => p.map(n).join(',')).join(' ')}" fill="#e7dcc9" stroke="#8a7a60"/><polygon points="${door.map((p) => p.map(n).join(',')).join(' ')}" fill="#fff" stroke="#8a7a60" stroke-dasharray="5 4"/><text x="${n(door[3][0] + 8)}" y="${n(door[3][1] + 26)}" class="i-note">house door</text>`;
    } });
  }
  extras.push(floorPlate(-14, g.dx + 14, -14, g.dy + 14));
  if ((g.walls || []).some((w) => w.side === '+x')) extras.push({ ...wallPlane(-g.post, g.dy + g.post, 0, 0, ''), pts: [[g.dx + g.post + 2, -g.post, 0], [g.dx + g.post + 2, g.dy + g.post, g.z + 44]], draw: (S) => { const X = g.dx + g.post / 2 + 4; const q = [[X, -g.post - 4, 0], [X, g.dy + g.post + 4, 0], [X, g.dy + g.post + 4, g.z + 44], [X, -g.post - 4, g.z + 44]].map(S); const r = [[X - 0.1, -g.post, g.z + 34], [X - 0.1, g.dy + g.post, g.z + 34]].map(S); return `<polygon points="${q.map((p) => p.map(n).join(',')).join(' ')}" fill="#ece6da" stroke="#9b958a" opacity=".85"/><line x1="${n(r[0][0])}" y1="${n(r[0][1])}" x2="${n(r[1][0])}" y2="${n(r[1][1])}" stroke="#8e99a3" stroke-width="6" stroke-linecap="round"/>`; } });
  const callouts = [
    { letter: 'A', at: [pN.c[0], pN.mx[1], g.fullPost - 6], text: 'Post', side: 'right' },
    ...(g.hasBeams ? [{ letter: 'B', at: [bN.mx[0], bN.mx[1] - 2, (bN.mn[2] + bN.mx[2]) / 2], text: 'Beam', side: 'right' }] : []),
    { letter: 'C', at: [rim.mx[0], rim.c[1] - 6, rim.mx[2] - 1], text: 'Rim joist', side: 'right' },
    { letter: 'D', at: [jN.c[0] - 6, jN.mx[1], jN.mx[2] - 1.5], text: 'Joist', side: 'left' },
    ...(blk ? [{ letter: 'E', at: [blk.mx[0], blk.c[1], blk.mx[2] - 2], text: 'Blocking', side: 'left' }] : []),
  ];
  const { svg } = render(solids, extras, callouts, { label: `${g.label}: 3D picture of the frame` });
  const key = [
    { letter: 'A', color: PART_COLORS.post, name: 'Post', labels: `${g.id}-P, ${fmtFtIn(g.fullPost)} long`, what: 'A 4x4 standing on the floor at each corner. It holds up the beam now and the handrail later, so it is much taller than the frame.' },
    ...(g.hasBeams ? [{ letter: 'B', color: PART_COLORS.beam, name: 'Beam', labels: `${g.id}-B, two boards per beam`, what: `Two 2x6 boards, one bolted to each side of a pair of posts. Its top is ${fmtIn(g.beamTop)} above the floor. The joists sit on it.` }] : []),
    { letter: 'C', color: PART_COLORS.rim, name: 'Rim joist', labels: `${g.id}-R`, what: 'A 2x6 on edge that closes each end of the joists. Screws go through it into the end of each joist.' },
    { letter: 'D', color: PART_COLORS.joist, name: 'Joist', labels: `${g.id}-J`, what: `2x6 boards on edge between the two rims, about ${fmtIn(g.spacing)} apart. The deck boards are screwed to their tops.` },
    { letter: 'E', color: PART_COLORS.block, name: 'Blocking', labels: `${g.id}-BK`, what: 'A short 2x6 between the outer joist and the next joist, next to each handrail post. The hold-down (a metal tie) bolts the post to it, so the handrail post cannot be pried loose.' },
  ];
  const notes = [
    ...(g.wallPost ? [`The ${g.shortPosts.length === 1 ? 'short post' : `${g.shortPosts.length} short posts`} against the wall (${g.id}-PW, ${fmtFtIn(g.joistTop)} long) only hold up the beam: the handrail on that side screws to the wall.`] : []),
    ...(g.middlePosts ? [`The short post${g.middlePosts > 1 ? 's' : ''} under the middle of ${g.midAll ? 'each beam' : 'each inside beam'} (${g.id}-PM, ${fmtFtIn(g.beamTop)} long, standing between the two beam plies) ${g.middlePosts > 1 ? 'keep' : 'keeps'} the beam span short.`] : []),
  ];
  return `<figure class="isofig">${svg}<figcaption>A 3D view of the ${esc(g.label.toLowerCase())} frame, before the deck boards go on. The handrail posts are drawn full height because they carry the handrail later.${notes.length ? ' ' + esc(notes.join(' ')) : ''}</figcaption>${keyTable(key)}</figure>`;
}

function floorPlate(x0, x1, y0, y1) {
  return { under: true, pts: [[x0, y0, 0], [x1, y1, 0]], draw: (S) => `<polygon points="${[[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]].map((v) => S(v).map(n).join(',')).join(' ')}" fill="#eceae4" stroke="#b9b4a8"/>` };
}

/* ---------- one ramp run ---------- */

export function runIso(g, railH) {
  const s = [];
  const h = (x) => g.zTop - x / g.slope - g.deckThick; // joist top at distance x from the top end
  const half = g.post / 2;
  const jEnd = g.joistEnd;
  // Cut each joist where it crosses a support so the picture draws in the right order.
  const cutsAt = [0, jEnd];
  for (const ln of g.lines) if (ln.s < jEnd) cutsAt.push(Math.max(0, ln.s - 3.25), Math.min(jEnd, ln.s + 3.25));
  const cuts = [...new Set(cutsAt.map((x) => Math.round(x * 100) / 100))].sort((a, b) => a - b);
  const joistY = Array.from({ length: g.nJ }, (_, i) => Math.min(g.wd - 0.75, Math.max(0.75, i * g.spacing)));
  const cutLow = (g.cutOuter || []).includes('low'), cutHigh = (g.cutOuter || []).includes('high');
  joistY.forEach((yc, i) => {
    const start = (i === 0 && cutLow) || (i === g.nJ - 1 && cutHigh) ? g.overlapTop : 0;
    for (let k = 0; k < cuts.length - 1; k++) {
      const a = Math.max(cuts[k], start), b = cuts[k + 1];
      if (b - a < 0.01) continue;
      s.push(prism('y', [[a, h(a) - g.J], [b, h(b) - g.J], [b, h(b)], [a, h(a)]], yc - 0.75, yc + 0.75, PART_COLORS.joist, i === g.nJ - 1 ? 'joistNear' : 'joist'));
    }
  });
  // Tapered toe pieces, sleeper and splice blocks at the low end.
  if (g.sFlat != null) {
    const zTall = h(g.sFlat);
    joistY.forEach((yc, i) => {
      const segs = [g.sFlat, ...g.posts.filter((p) => p.s > g.sFlat && p.s < g.runLen).flatMap((p) => [p.s - half, p.s + half]), g.runLen];
      for (let k = 0; k < segs.length - 1; k++) {
        const a = segs[k], b = segs[k + 1];
        const za = Math.max(0.25, zTall - (a - g.sFlat) / g.slope), zb = Math.max(0.25, zTall - (b - g.sFlat) / g.slope);
        s.push(prism('y', [[a, 0], [b, 0], [b, zb], [a, za]], yc - 0.75, yc + 0.75, PART_COLORS.gc, i === g.nJ - 1 ? 'toeNear' : 'toe'));
      }
      s.push(box(g.sFlat - 9, g.sFlat + 9, i === g.nJ - 1 ? yc - 2.25 : yc + 0.75, i === g.nJ - 1 ? yc - 0.75 : yc + 2.25, zTall - 5.5, zTall, PART_COLORS.gc, i === g.nJ - 1 ? 'spliceNear' : 'splice'));
    });
  }
  for (const ln of g.lines) {
    if (ln.type === 'beam') for (const [xa, xb] of [[ln.s - half - 1.5, ln.s - half], [ln.s + half, ln.s + half + 1.5]]) s.push(box(xa, xb, -g.post, g.wd + g.post, ln.beamTop - 5.5, ln.beamTop, PART_COLORS.beam, xa > ln.s ? 'beamNear' : 'beam'));
    if (ln.type === 'block') joistY.forEach((yc) => s.push(box(ln.s - 1.75, ln.s + 1.75, yc - 0.75, yc + 0.75, 0, ln.joistBottom, PART_COLORS.gc, 'support')));
    if (ln.type === 'sleeper') s.push(box(ln.s - 7.25, ln.s, 0, g.wd, 0, 1.5, PART_COLORS.gc, 'sleeper'));
  }
  for (const p of g.posts) for (const [ya, yb] of [[-g.post, 0], [g.wd, g.wd + g.post]]) {
    const onWall = g.wallLocal && ((g.wallLocal === 'low') === (yb <= 1));
    if (onWall && !p.wallH) continue; // rail-only post: not needed with a wall rail
    s.push(box(p.s - half, p.s + half, ya, yb, 0, onWall ? p.wallH : p.h, PART_COLORS.post, onWall ? 'postShort' : yb > 1 ? 'postNear' : 'post'));
  }
  // Return posts where a landing is wider than this run.
  for (const r of g.returns || []) {
    const [xa, xb] = [r.s0 + 0.1, r.s0 + g.post - 0.1];
    const [ya, yb] = r.local === 'low' ? [-g.post, 0] : [g.wd, g.wd + g.post];
    s.push(box(xa, xb, ya, yb, 0, r.h, PART_COLORS.post, 'postReturn'));
  }
  // Blocking next to each post, between the outer joist and the next.
  for (const p of g.posts) if (p.s < jEnd - 1) for (const [ya, yb] of [[1.5, joistY[1] - 0.75], [joistY[g.nJ - 2] + 0.75, g.wd - 1.5]]) {
    if (g.wallLocal && ((g.wallLocal === 'low') === (ya < 2))) continue; // no hold-down on the wall side
    const zt = h(p.s), xa = Math.max(0, p.s - 0.75);
    s.push(prism('y', [[xa, zt - g.J + 0.3], [xa + 1.5, zt - g.J + 0.3 - 1.5 / g.slope], [xa + 1.5, zt - 1.5 / g.slope - 0.3], [xa, zt - 0.3]], ya, yb, PART_COLORS.block, 'block'));
  }
  // Hangers at the top end (and bottom end when it meets a landing).
  const hangerAt = (x, dirOut) => joistY.map((yc) => box(dirOut < 0 ? x - 0.15 : x, dirOut < 0 ? x : x + 0.15, yc - 1.4, yc + 1.4, h(x) - g.J + 0.3, h(x) - 0.4, PART_COLORS.hanger, 'hanger'));
  if (g.hangTop) s.push(...hangerAt(0, -1).map((b, i) => b));
  if (g.hangBottom) s.push(...hangerAt(jEnd, 1));
  // The landing(s) it hangs from, as "already built" ghosts.
  if (g.hangTop) s.push(box(-30, -0.2, -g.post, g.wd + g.post, h(0) - g.J, g.zTop - g.deckThick, PART_COLORS.ghost, 'ghostTop'));
  if (g.hangBottom) s.push(box(jEnd + 0.2, jEnd + 30, -g.post, g.wd + g.post, h(jEnd) - g.J, h(jEnd), PART_COLORS.ghost, 'ghostBottom'));
  const extras = [floorPlate(g.hangTop ? -32 : -10, g.runLen + (g.hangBottom ? 32 : 12), -14, g.wd + 14)];
  if (g.wallLocal === 'low') extras.push(wallPlane(-10, g.runLen + 12, -g.post - 2, g.zTop + 14, `${g.wallName || 'window wall'} (grab rail goes on the wall)`));
  const endTag = (x, z, t) => ({ under: false, pts: [[x, g.wd + 16, z]], draw: (S) => { const q = S([x, g.wd + 16, z]); return `<text x="${n(q[0])}" y="${n(q[1])}" text-anchor="middle" class="i-end">${t}</text>`; } });
  extras.push(endTag(4, 0, 'TOP end (high)'), endTag(g.runLen - 4, 0, 'BOTTOM end (low)'));
  const near = (tag) => s.filter((x) => x.tag === tag).sort((a, b) => (b.c[0] + b.c[1]) - (a.c[0] + a.c[1]))[0];
  const far = (tag) => s.filter((x) => x.tag === tag).sort((a, b) => (a.c[0] + a.c[1]) - (b.c[0] + b.c[1]))[0];
  const pN = s.filter((x) => x.tag === 'postNear').sort((a, b) => a.c[0] - b.c[0])[0];
  const jN = s.filter((x) => x.tag === 'joistNear').sort((a, b) => a.c[0] - b.c[0]);
  const jMid = jN[Math.floor(jN.length / 3)] || jN[0];
  const call = [];
  const key = [];
  let L = 'A';
  const next = () => { const c = L; L = String.fromCharCode(L.charCodeAt(0) + 1); return c; };
  if (pN) { const c = next(); call.push({ letter: c, at: [pN.c[0], pN.mx[1], pN.mx[2] - 5], text: 'Post' }); key.push({ letter: c, color: PART_COLORS.post, name: 'Post', labels: g.posts.map((p) => p.label).join(', '), what: 'A 4x4 on each side of the ramp, standing on the floor. It holds up the beam or blocks and later the handrail, so it is taller than the frame. Each post is a different length: see the table.' }); }
  const bN = near('beamNear');
  if (bN) { const c = next(); call.push({ letter: c, at: [bN.mx[0], bN.mx[1] - 1, (bN.mn[2] + bN.mx[2]) / 2], text: 'Beam' }); key.push({ letter: c, color: PART_COLORS.beam, name: 'Beam', labels: `${g.id}-B`, what: 'Two 2x6 boards across the ramp, one bolted to each side of a pair of posts. The joists rest on top of it.' }); }
  if (jMid) { const c = next(); call.push({ letter: c, at: [jMid.c[0], jMid.mx[1], jMid.mx[2] - 2], text: 'Joist\n(slopes down)' }); key.push({ letter: c, color: PART_COLORS.joist, name: 'Joist', labels: `${g.id}-J`, what: `2x6 boards on edge that slope down 1 in for every ${g.slope} in. The deck boards are screwed across their tops.` }); }
  const blk = near('block');
  if (blk) { const c = next(); call.push({ letter: c, at: [blk.c[0], blk.mx[1], blk.mx[2] - 1], text: 'Blocking' }); key.push({ letter: c, color: PART_COLORS.block, name: 'Blocking', labels: `${g.id}-BK`, what: 'A short 2x6 between the outer joist and the next joist, next to each post. The hold-down (a metal tie) bolts the post to it.' }); }
  if (g.hangTop) { const hg = far('hanger'); const c = next(); call.push({ letter: c, at: [hg.mx[0], hg.mx[1], hg.c[2]], text: 'Hanger' }); key.push({ letter: c, color: PART_COLORS.hanger, name: 'Joist hanger', labels: 'Simpson LUS26Z', what: 'A metal cup screwed to the face of the landing. The end of each joist drops into it.' }); }
  if (g.hangTop) { const gh = near('ghostTop'); const c = next(); call.push({ letter: c, at: [gh.c[0], gh.mn[1] + 6, gh.mx[2]], text: 'Landing above\n(already built)' }); key.push({ letter: c, color: PART_COLORS.ghost, name: 'Landing above', labels: '', what: 'Built in the step before this one. Shown pale here so you can see where this run attaches.' }); }
  if (g.hangBottom) { const gh = near('ghostBottom'); const c = next(); call.push({ letter: c, at: [gh.c[0], gh.mx[1], gh.mx[2] - 1], text: 'Next landing' }); key.push({ letter: c, color: PART_COLORS.ghost, name: 'Next landing down', labels: '', what: 'Build it next. The low end of these joists hangs from it the same way.' }); }
  const sup = near('support');
  if (sup) { const c = next(); call.push({ letter: c, at: [sup.mx[0], sup.c[1], sup.c[2]], text: 'Support block' }); key.push({ letter: c, color: PART_COLORS.gc, name: 'Support block', labels: g.lines.filter((l) => l.type === 'block').map((_, i) => `${g.id}-K${i + 1}`).join(', '), what: 'A short ground-contact 4x4 standing on the floor under each joist where the ramp is too low for a beam.' }); }
  const sl = near('sleeper');
  if (sl) { const c = next(); call.push({ letter: c, at: [sl.c[0], sl.mx[1] - 3, sl.mx[2]], text: 'Sleeper' }); key.push({ letter: c, color: PART_COLORS.gc, name: 'Sleeper', labels: `${g.id}-S`, what: 'A ground-contact 2x6 lying flat on the floor across the ramp. The low ends of the 2x6 joists rest on it.' }); }
  const toe = s.filter((x) => x.tag === 'toeNear').sort((a, b) => b.c[0] - a.c[0])[0];
  if (toe) { const c = next(); call.push({ letter: c, at: [toe.c[0], toe.mx[1], Math.max(0.5, toe.mx[2] * 0.4)], text: 'Tapered toe' }); key.push({ letter: c, color: PART_COLORS.gc, name: 'Tapered toe', labels: `${g.id}-T`, what: `Where the ramp gets too low for a 2x6, each joist continues as a ground-contact board ripped to a long taper. It ends ${fmtIn(Math.max(0.125, g.toeLowH))} thick at the floor.` }); }
  const sp = near('spliceNear');
  if (sp) { const c = next(); call.push({ letter: c, at: [sp.c[0], sp.mx[1], sp.c[2]], text: 'Splice block' }); key.push({ letter: c, color: PART_COLORS.gc, name: 'Splice block', labels: `${g.id}-SP`, what: 'A short board screwed across the joint where each joist meets its toe piece, on one side, to hold them in line.' }); }
  const { svg } = render(s, extras, call, { label: `${g.label}: 3D picture of the frame`, maxH: 420, az: 22, el: 30, callouts: 'topbottom' });
  return `<figure class="isofig">${svg}<figcaption>A 3D view of ${esc(g.label.toLowerCase())}, before the deck boards go on. The TOP end is at the back, against the landing. The ramp comes down toward you.${g.wallLocal ? ` On the ${esc(g.wallName || 'window wall')} side the handrail screws to the wall: posts there that hold up a beam or blocks are cut flush with the joist tops (labels ending in W), and the rest are left out.` : ''}${(g.returns || []).length ? ` The tall post${g.returns.length > 1 ? 's' : ''} at the ${[...new Set(g.returns.map((r) => r.end === 'top' ? 'top' : 'bottom'))].join(' and ')} corner (${g.returns.map((r) => r.label).join(', ')}) ${g.returns.length > 1 ? 'are return posts' : 'is a return post'}: the landing there is wider than this run, so a short curb and handrail close its open edge.` : ''}</figcaption>${keyTable(key)}</figure>`;
}

/* ---------- the whole ramp, finished ---------- */

/** The whole finished ramp in the garage corner: deck, curbs and handrail lines. */
export function overviewIso(plan) {
  const v = plan.v;
  const segs = plan.access.segs;
  const geom = plan.geom || [];
  const solids = [], extras = [];
  const labels = [];
  for (const sg of segs) {
    const b = boundsOf(sg.r);
    const g = geom.find((x) => x.id === sg.id);
    if (sg.kind === 'floor') {
      extras.push({ under: true, pts: [[b.x0, b.y0, 0], [b.x1, b.y1, 0]], draw: (S) => `<polygon points="${[[b.x0, b.y0, 0], [b.x1, b.y0, 0], [b.x1, b.y1, 0], [b.x0, b.y1, 0]].map((p) => S(p).map(n).join(',')).join(' ')}" fill="${PART_COLORS.floorz.top}" stroke="#4f8a70" stroke-dasharray="5 4"/>` });
      labels.push({ at: [(b.x0 + b.x1) / 2, b.y1, 0], text: `Level floor at\nthe bottom (${Math.round(b.y1 - b.y0)} in)`, id: sg.id });
      continue;
    }
    if (sg.kind === 'landing') {
      solids.push(box(b.x0, b.x1, b.y0, b.y1, 0, sg.z, PART_COLORS.deck, sg.id));
      labels.push({ at: [b.x1, (b.y0 + b.y1) / 2, sg.z], text: `${sg.id}: ${sg.label}`, id: sg.id });
    } else {
      const zt = sg.zTop, zb = sg.zBot;
      if (sg.dir === '+x') solids.push(prism('y', [[b.x0, 0], [b.x1, 0], [b.x1, zb], [b.x0, zt]], b.y0, b.y1, PART_COLORS.deck, sg.id));
      else if (sg.dir === '-x') solids.push(prism('y', [[b.x0, 0], [b.x1, 0], [b.x1, zt], [b.x0, zb]], b.y0, b.y1, PART_COLORS.deck, sg.id));
      else if (sg.dir === '+y') solids.push(prism('x', [[b.y0, 0], [b.y1, 0], [b.y1, zb], [b.y0, zt]], b.x0, b.x1, PART_COLORS.deck, sg.id));
      else solids.push(prism('x', [[b.y0, 0], [b.y1, 0], [b.y1, zt], [b.y0, zb]], b.x0, b.x1, PART_COLORS.deck, sg.id));
      labels.push({ at: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (zt + zb) / 2], text: `${sg.id}: ${sg.label}, goes down ${fmtIn(zt - zb)}`, id: sg.id });
    }
  }
  // Room: floor, back wall, house-door wall, window wall (low, so the ramp shows).
  const W = v.garageWidth, D = Math.min(v.garageDepth || 282, Math.max(...segs.map((s) => boundsOf(s.r).y1)) + 24), nw = v.notchWidth, nd = v.notchDepth || 101.4;
  const wallH = v.rise + 40;
  extras.unshift({ under: true, pts: [[nw, 0, 0], [W, D, 0], [nw, 0, wallH]], draw: (S) => {
    const poly = (pts, fill, stroke, extra = '') => `<polygon points="${pts.map((p) => S(p).map(n).join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" ${extra}/>`;
    const dy0 = v.doorFromBackWall, dy1 = v.doorFromBackWall + v.doorClearWidth;
    return poly([[nw, 0, 0], [W, 0, 0], [W, D, 0], [nw, D, 0]], '#eceae4', '#b9b4a8')
      + poly([[nw, 0, 0], [W, 0, 0], [W, 0, wallH], [nw, 0, wallH]], '#e9e5dc', '#9b958a')
      + poly([[nw, 0, 0], [nw, nd, 0], [nw, nd, wallH], [nw, 0, wallH]], '#e7dcc9', '#8a7a60')
      + poly([[nw, dy0, v.rise], [nw, dy1, v.rise], [nw, dy1, wallH], [nw, dy0, wallH]], '#fff', '#8a7a60', 'stroke-dasharray="5 4"');
  } });
  extras.push({ under: false, pts: [], draw: (S) => { const p = S([nw, v.doorFromBackWall + v.doorClearWidth / 2, v.rise + 30]); return `<text x="${n(p[0] - 10)}" y="${n(p[1])}" text-anchor="end" class="i-note">house door</text>`; } });
  const callouts = labels.map((l, i) => ({ letter: l.id, at: l.at, text: l.text.replace(/^[A-Z0-9]+: /, '').replace(', goes', '\ngoes') }));
  const { svg } = render(solids, extras, callouts, { label: 'The whole ramp, finished', maxH: 440, side: 200 });
  return `<figure class="isofig">${svg}<figcaption>The finished ramp, seen from the garage door side. You walk out of the house door onto ${esc(segs[0].id)}, then down each part in order: ${segs.filter((s) => s.kind !== 'floor').map((s) => s.id).join(' → ')}. Handrails and curbs are left out so the shape is easy to see.</figcaption></figure>`;
}

export { prism, box, render };
