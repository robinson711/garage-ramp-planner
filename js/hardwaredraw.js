// 3D pictures of the hardware, in the same style as the frame pictures.
// These are generic drawings, not product photos and not to scale: the item you buy may look a little different.
import { prism, box, render } from './isodraw.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const C = {
  steel: { top: '#e6eaee', a: '#8e99a3', b: '#b9c2ca' },
  zinc: { top: '#f0e9c8', a: '#9c9266', b: '#c9c093' },
  black: { top: '#7a7f86', a: '#2a2d31', b: '#4a4f56' },
  ceramic: { top: '#c9b48c', a: '#6f5d3c', b: '#9b8660' },
  hole: { top: '#30343a', a: '#30343a', b: '#30343a' },
  wood: { top: '#f3dcb0', a: '#c9a565', b: '#e2c48d' },
  rim: { top: '#ecc77f', a: '#a8782a', b: '#cf9c45' },
  beam: { top: '#d99a58', a: '#8d4c13', b: '#b5651d' },
  post: { top: '#8794a2', a: '#46505b', b: '#5f6b78' },
  rubber: { top: '#55595f', a: '#1e2023', b: '#36393e' },
  grip: { top: '#3d4045', a: '#1b1c1f', b: '#2b2d31' },
  can: { top: '#b9d8b2', a: '#3f7a3a', b: '#5e9c58' },
};

/** A round rod (or a hex one with sides = 6). axis 'x', 'y' or 'z'; (u, v) is the center in the other two axes. */
function rod(axis, u, v, r, a0, a1, color, sides = 14) {
  const prof = Array.from({ length: sides }, (_, i) => { const t = (i / sides) * Math.PI * 2 + (sides === 6 ? Math.PI / 6 : 0); return [u + r * Math.cos(t), v + r * Math.sin(t)]; });
  if (axis === 'x') return prism('x', prof, a0, a1, color);
  if (axis === 'z') return prism('z', prof, a0, a1, color);
  return prism('y', prof, a0, a1, color);
}

const draw = (solids, callouts, opts = {}) => render(solids, [], callouts, { width: opts.width || 420, maxH: opts.maxH || 190, az: opts.az ?? 35, el: opts.el ?? 28, callouts: 'topbottom', label: opts.label }).svg;

/* ---------- single items ---------- */

function boltSet() {
  const s = [];
  s.push(rod('x', 0, 0, 0.62, -0.28, -0.12, C.zinc), rod('x', 0, 0, 0.5, -0.12, 0, C.zinc)); // domed head
  s.push(box(0, 0.5, -0.25, 0.25, -0.25, 0.25, C.zinc)); // square neck
  s.push(rod('x', 0, 0, 0.25, 0.5, 4.2, C.zinc));
  s.push(rod('x', 0, 0, 0.62, 4.6, 4.7, C.zinc)); // washer
  s.push(rod('x', 0, 0, 0.45, 5.1, 5.55, C.zinc, 6)); // nut
  s.push(rod('x', 0, 0, 0.25, 4.2, 4.6, C.zinc), rod('x', 0, 0, 0.25, 4.7, 5.1, C.zinc), rod('x', 0, 0, 0.25, 5.55, 6.2, C.zinc));
  return draw(s, [{ letter: '1', at: [-0.2, 0, 0.5], text: 'Carriage bolt' }, { letter: '2', at: [4.65, 0.3, 0.55], text: 'Washer' }, { letter: '3', at: [5.3, 0.2, 0.4], text: 'Nut' }], { label: 'Carriage bolt, washer and nut' });
}

function screw(len, headR, shankR, color, hex, label) {
  const s = [];
  const tipStart = len - 0.35;
  s.push(hex ? rod('x', 0, 0, headR, -0.22, 0, color, 6) : rod('x', 0, 0, headR, -0.12, 0, color));
  const threadFrom = len * 0.4;
  s.push(rod('x', 0, 0, shankR, 0, threadFrom, color));
  for (let x = threadFrom; x < tipStart - 0.05; x += 0.22) { s.push(rod('x', 0, 0, shankR * 1.5, x, x + 0.07, color, 10)); s.push(rod('x', 0, 0, shankR, x + 0.07, Math.min(tipStart, x + 0.22), color, 10)); }
  s.push(rod('x', 0, 0, shankR * 0.6, tipStart, tipStart + 0.2, color, 10), rod('x', 0, 0, shankR * 0.25, tipStart + 0.2, len, color, 8));
  return draw(s, [{ letter: '1', at: [-0.1, 0, headR * 0.8], text: label }], { label, maxH: 120 });
}

function hangerSolids(x0 = 0, w = 1.5, h = 4.5, d = 2) {
  const t = 0.07, s = [];
  const y0 = -w / 2 - t, y1 = w / 2 + t;
  s.push(box(x0, x0 + d, y0, y1, -t, 0, C.steel)); // seat
  s.push(box(x0, x0 + d, y0, y0 + t, 0, h, C.steel), box(x0, x0 + d, y1 - t, y1, 0, h, C.steel)); // sides
  s.push(box(x0, x0 + t, y0 - 1, y0, 0, h, C.steel), box(x0, x0 + t, y1, y1 + 1, 0, h, C.steel)); // flanges
  for (const z of [0.9, 2.1, 3.3]) for (const yc of [y0 - 0.5, y1 + 0.5]) s.push(rod('x', yc, z, 0.11, x0 + t, x0 + t + 0.01, C.hole, 8));
  for (const z of [1.2, 2.6]) s.push(rod('y', x0 + d * 0.55, z, 0.11, y1, y1 + 0.01, C.hole, 8));
  return s;
}

function hanger() {
  const s = hangerSolids();
  return draw(s, [{ letter: '1', at: [0.07, 1.6, 3.8], text: 'Nails to landing' }, { letter: '2', at: [1.4, 0.82, 2], text: 'Joist goes here' }], { label: 'Joist hanger', maxH: 200, az: 55, width: 300 });
}

function holdDown() {
  const s = [], t = 0.1;
  s.push(box(0, t, 0, 1.6, 0, 7, C.zinc)); // back plate (against the post)
  s.push(box(t, 1.7, 0, 1.6, 0, 0.18, C.zinc)); // seat
  s.push(box(t, 1.7, 0, t, 0.18, 2.2, C.zinc), box(t, 1.7, 1.6 - t, 1.6, 0.18, 2.2, C.zinc)); // sides
  s.push(rod('z', 1.0, 0.8, 0.32, 0.18, 0.19, C.hole, 10));
  for (const z of [2.8, 3.8, 4.8, 5.8, 6.6]) s.push(rod('x', 0.8, z, 0.1, t, t + 0.01, C.hole, 8));
  return draw(s, [{ letter: '1', at: [t, 1.2, 5.8], text: 'Screws to post' }, { letter: '2', at: [1.1, 0.8, 0.19], text: 'Bolt hole' }], { label: 'Hold-down (tension tie)', maxH: 210, az: 50, width: 300 });
}

function bracketSolids(x0 = 0, withRail = true) {
  const s = [];
  s.push(box(x0, x0 + 0.18, -0.45, 0.45, 0, 1.8, C.black)); // plate on the post
  for (const z of [0.35, 1.45]) s.push(rod('x', 0, z, 0.1, x0 + 0.18, x0 + 0.19, C.hole, 8));
  s.push(box(x0 + 0.18, x0 + 2.4, -0.16, 0.16, 0.8, 1.1, C.black)); // arm
  s.push(box(x0 + 2.0, x0 + 2.9, -0.4, 0.4, 1.1, 1.3, C.black)); // saddle
  if (withRail) s.push(rod('y', x0 + 2.45, 2.0, 0.69, -10, 1.2, C.steel, 18));
  return s;
}

function bracket() {
  return draw(bracketSolids(0, false), [{ letter: '1', at: [0.18, 0, 1.6], text: 'Screws to the post' }, { letter: '2', at: [2.6, 0.3, 1.3], text: 'Rail sits here' }], { label: 'Handrail bracket', maxH: 150, az: 40 });
}

function railParts() {
  const s = [];
  s.push(rod('x', 0, 0, 0.69, 0, 6, C.steel, 18));
  s.push(rod('x', 0, 0, 0.76, 6, 9, C.steel, 18)); // splice sleeve over the joint
  s.push(rod('x', 0, 0, 0.69, 9, 15, C.steel, 18));
  s.push(rod('x', 0, 0, 0.76, 15, 15.6, C.steel, 18), rod('x', 0, 0, 0.6, 15.6, 15.8, C.steel, 18)); // end cap
  return draw(s, [{ letter: '1', at: [2.5, 0, 0.69], text: 'Round rail (1-3/8 in)' }, { letter: '2', at: [7.5, 0, 0.76], text: 'Splice sleeve' }, { letter: '3', at: [15.4, 0, 0.76], text: 'End cap' }], { label: 'Round handrail, splice sleeve and end cap', maxH: 120, az: 20 });
}

function gripStrip() {
  const s = [rod('y', 0, 1.4, 1.4, 0, 4, C.grip, 18), box(1.0, 9, 0, 4, 0, 0.06, C.grip)];
  return draw(s, [{ letter: '1', at: [5, 2, 0.06], text: 'Gritty side up, sticky side down' }], { label: 'Grip strip', maxH: 130 });
}

function toeRamp() {
  const s = [prism('y', [[0, 0], [6, 0], [6, 1.25], [4.5, 1.25], [0, 0.08]], 0, 18, C.rubber)];
  return draw(s, [{ letter: '1', at: [3, 9, 0.75], text: 'Thin edge on the floor' }, { letter: '2', at: [6, 9, 1.0], text: 'Tall edge against the ramp' }], { label: 'Rubber threshold ramp', maxH: 130, az: 30 });
}

function canSolids() { return [rod('z', 0, 0, 3, 0, 7, C.can, 20), rod('z', 0, 0, 0.8, 7, 7.6, C.steel, 12)]; }
function preservative() { return draw(canSolids(), [{ letter: '1', at: [2.5, 1.6, 4], text: 'Brush on cut ends' }], { label: 'Wood preservative', maxH: 150 }); }

/** One picture per hardware key. Keys that share a picture share an id. */
const PICTURE_OF = { hangerNail: 'hangerNail', bolt8: 'boltSet8', grk8: 'grk8', railElbow: 'rail', bolt: 'boltSet', nut: 'boltSet', washer: 'boltSet', grk: 'grk', deckScrew: 'deckScrew', deckScrew3: 'deckScrew3', trexScrew: 'trexScrew', sdScrew: 'sdScrew', hanger: 'hanger', holdDown: 'holdDown', bracket: 'bracket', rail: 'rail', railCap: 'rail', railSleeve: 'rail', grip: 'grip', toeRamp: 'toeRamp', copper: 'copper' };
const PICTURES = {
  boltSet: { title: 'Carriage bolt, washer and nut', make: boltSet, what: 'Holds beam boards to posts, and posts to joists. Drill a 1/2 in hole, tap the bolt through, then put the washer and nut on the far side and tighten.' },
  boltSet8: { title: 'Carriage bolt, 8 in long', make: boltSet, what: 'For the beam joints: ply, post and ply are 6-1/2 in thick, too much for the 6 in bolt. Same hole, washer and nut as the 6 in bolts.' },
  grk8: { title: 'Structural screw (5/16 x 8 in)', make: () => screw(8, 0.32, 0.12, C.ceramic, false, 'Long structural screw'), what: 'Goes straight down through a joist into the beam under it (5-1/2 in of joist), and down through a curb and the deck into the joist (6-1/2 in). Drive it with an impact driver.' },
  grk: { title: 'Structural screw (5/16 x 4 in)', make: () => screw(4, 0.32, 0.12, C.ceramic, false, 'Structural screw'), what: 'Joins framing: rim to joist ends, curbs to posts. Drive it with an impact driver; no pilot hole needed.' },
  deckScrew: { title: 'Deck screw (#10 x 2-1/2 in)', make: () => screw(2.5, 0.24, 0.1, C.ceramic, false, 'Deck screw'), what: 'Fastens deck boards to joists (and spindles to rails). Head goes flush with the surface.' },
  deckScrew3: { title: 'Deck screw (#10 x 3 in)', make: () => screw(3, 0.24, 0.1, C.ceramic, false, 'Deck screw, 3 in'), what: 'For the untreated 2x6 deck boards laid flat.' },
  trexScrew: { title: 'Trex deck screw', make: () => screw(2.5, 0.22, 0.1, C.black, false, 'Composite deck screw'), what: 'Made for Trex boards: the head does not mushroom the surface.' },
  hangerNail: { title: 'Joist hanger nail (10d, hot-dip galvanized)', make: () => screw(1.5, 0.15, 0.06, C.zinc, true, 'Hanger nail'), what: 'Fastens the joist hanger: 4 into the landing, 4 driven at an angle through the joist into the landing. Use only the nails the hanger label lists.' },
  sdScrew: { title: 'Connector screw (#9 x 1-1/2 in)', make: () => screw(1.5, 0.24, 0.1, C.zinc, true, 'Connector screw'), what: 'The only screw to use in joist hangers and hold-downs. One in every hole.' },
  hanger: { title: 'Joist hanger', make: hanger, what: 'A metal cup nailed to the face of a landing (or to a landing post). The end of a ramp joist drops into it.' },
  holdDown: { title: 'Hold-down (tension tie)', make: holdDown, what: 'Ties each handrail post to the frame so a hard push on the rail cannot pry the post loose. Where it goes on this ramp is not settled yet: see the pro check list.' },
  bracket: { title: 'Handrail bracket', make: bracket, what: 'Screws to the inside face of a post and holds the round rail.' },
  rail: { title: 'Round handrail, splice sleeve and end cap', make: railParts, what: 'The rail people grip. Sleeves join two pieces; caps cover every end.' },
  grip: { title: 'Grip strip', make: gripStrip, what: 'Stick it across the ramp so shoes, canes and walker feet do not slip.' },
  toeRamp: { title: 'Rubber threshold ramp', make: toeRamp, what: 'Smooths the step where the bottom of the ramp meets the floor.' },
  copper: { title: 'Wood preservative', make: preservative, what: 'Brush it on every cut end of treated wood.' },
};

const cache = {};
function picture(id) { if (!cache[id]) cache[id] = PICTURES[id].make(); return cache[id]; }

/** Picture id for a hardware key, or null. */
export const hardwarePictureId = (key) => PICTURE_OF[key] || null;

/** A card: picture, name, what it does. */
export function hardwareCard(key, opts = {}) {
  const id = PICTURE_OF[key];
  if (!id) return '';
  const p = PICTURES[id];
  return `<figure class="hwcard">${picture(id)}<figcaption><strong>${esc(opts.title || p.title)}</strong>${opts.item ? ` <span class="klabels">Lowe's item ${esc(opts.item)}</span>` : ''}${opts.qty ? `<br><span class="hwqty">${esc(opts.qty)}</span>` : ''}<br>${esc(p.what)}</figcaption></figure>`;
}

/** Cards for a list of hardware keys, with the shared pictures shown once. */
export function hardwareCards(list) {
  const seen = new Set();
  const out = [];
  for (const h of list) {
    const id = PICTURE_OF[h.key];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(hardwareCard(h.key, h));
  }
  return out.length ? `<div class="hwgrid">${out.join('')}</div>` : '';
}

/* ---------- how pieces join (close-ups) ---------- */

/** Beam boards bolted to a post. */
export function joinBeamPost() {
  const s = [];
  s.push(box(-1.75, 1.75, 0, 3.5, 0, 12, C.post));
  s.push(box(-3.25, -1.75, -7, 10.5, 3, 8.5, C.beam), box(1.75, 3.25, -7, 10.5, 3, 8.5, C.beam));
  for (const z of [4.4, 7.1]) {
    s.push(rod('x', 1.75, z, 0.62, 3.25, 3.35, C.zinc), rod('x', 1.75, z, 0.45, 3.35, 3.8, C.zinc, 6), rod('x', 1.75, z, 0.25, 3.8, 4.2, C.zinc));
  }
  const svg = render(s, [], [
    { letter: '1', at: [0, 1.75, 12], text: 'Post' },
    { letter: '2', at: [3.25, 9, 6], text: 'Beam board (one on each side)' },
    { letter: '3', at: [3.8, 1.75, 4.6], text: 'Bolt, washer, nut' },
  ], { width: 520, maxH: 260, az: 40, el: 26, callouts: 'topbottom', label: 'Beam boards bolted to a post' }).svg;
  return `<figure class="isofig joinfig">${svg}<figcaption>Close-up: the two beam boards clamp the post between them. Two bolts go through board, post and board, with the washer and nut on the far side.</figcaption></figure>`;
}

/** A ramp joist sitting in a hanger on the face of a landing. */
export function joinHanger() {
  const s = [];
  s.push(box(-1.5, 0, -6, 6, 0, 5.5, C.rim));
  s.push(...hangerSolids(0, 1.5, 4.6, 2.2));
  s.push(box(0.08, 14, -0.75, 0.75, 0.01, 5.5, C.wood));
  const svg = render(s, [], [
    { letter: '1', at: [-0.2, -5, 5.5], text: 'Landing (its outside joist or rim)' },
    { letter: '2', at: [0.07, 1.4, 3.8], text: 'Joist hanger' },
    { letter: '3', at: [9, 0.75, 4.5], text: 'Ramp joist' },
  ], { width: 520, maxH: 240, az: 50, el: 26, callouts: 'topbottom', label: 'Ramp joist in a hanger' }).svg;
  return `<figure class="isofig joinfig">${svg}<figcaption>Close-up: nail the hanger to the landing first (4 nails), its top even with the landing joist tops. Drop the joist in, then drive the 4 joist nails at an angle through the joist into the landing, as the hanger label shows.</figcaption></figure>`;
}

/** The round rail on a bracket on a post. */
export function joinRail() {
  const s = [box(-3.5, 0, -1.75, 1.75, -9, 5, C.post), ...bracketSolids(0, true)];
  const svg = render(s, [], [
    { letter: '1', at: [-1.75, 0, 4], text: 'Post' },
    { letter: '2', at: [1.2, 0.16, 1.1], text: 'Bracket' },
    { letter: '3', at: [2.45, -6, 2.69], text: 'Round handrail (cut short here)' },
  ], { width: 520, maxH: 240, az: 28, el: 30, callouts: 'topbottom', label: 'Handrail bracket on a post' }).svg;
  return `<figure class="isofig joinfig">${svg}<figcaption>Close-up: the bracket screws to the inside face of each post. The rail lies in the bracket and the strap closes over it.</figcaption></figure>`;
}
