// Dimensioned framing drawings for the build instructions: one plan (from above) and one side view per ramp part.
// Everything comes from the frame geometry that materials.js records, so the drawings match the cut list.
import { fmtFtIn, fmtIn } from './geometry.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const n = (x) => x.toFixed(1);
const L = (x) => fmtFtIn(x);
const I = (x) => fmtIn(x);

function dimH(x1, x2, y, label, up = true) {
  const t = up ? y - 6 : y + 16;
  return `<g class="dim"><line x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}"/><line x1="${n(x1)}" y1="${n(y - 5)}" x2="${n(x1)}" y2="${n(y + 5)}"/><line x1="${n(x2)}" y1="${n(y - 5)}" x2="${n(x2)}" y2="${n(y + 5)}"/><text x="${n((x1 + x2) / 2)}" y="${n(t)}" text-anchor="middle">${esc(label)}</text></g>`;
}
function dimV(x, y1, y2, label, left = true) {
  return `<g class="dim"><line x1="${n(x)}" y1="${n(y1)}" x2="${n(x)}" y2="${n(y2)}"/><line x1="${n(x - 5)}" y1="${n(y1)}" x2="${n(x + 5)}" y2="${n(y1)}"/><line x1="${n(x - 5)}" y1="${n(y2)}" x2="${n(x + 5)}" y2="${n(y2)}"/><text x="${n(left ? x - 8 : x + 8)}" y="${n((y1 + y2) / 2 + 5)}" text-anchor="${left ? 'end' : 'start'}">${esc(label)}</text></g>`;
}
const tag = (x, y, t, anchor = 'start') => {
  const w = String(t).length * 9.4 + 8;
  const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w + 4 : x - 4;
  return `<rect x="${n(x0)}" y="${n(y - 16)}" width="${n(w)}" height="21" rx="3" class="lblbg"/><text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" class="f-tag">${esc(t)}</text>`;
};

/** Colour key shown under the measured drawings. */
export function frameLegend(kinds) {
  const all = { post: ['f-post', 'Post (4x4)'], beam: ['f-beam', 'Beam (two 2x6)'], rim: ['f-rim', 'Rim joist'], joist: ['f-joist', 'Joist'], gc: ['f-toe', 'Ground-contact block, sleeper or toe'], dim: ['dim', 'Measurement'], rail: ['rail', 'Top of handrail'] };
  return `<ul class="flegend">${kinds.filter((k) => all[k]).map((k) => `<li><svg viewBox="0 0 30 16" width="30" height="16" aria-hidden="true">${k === 'dim' ? '<line x1="2" y1="8" x2="28" y2="8" stroke="#c2185b" stroke-width="2"/><line x1="2" y1="3" x2="2" y2="13" stroke="#c2185b" stroke-width="2"/><line x1="28" y1="3" x2="28" y2="13" stroke="#c2185b" stroke-width="2"/>' : k === 'rail' ? '<line x1="2" y1="8" x2="28" y2="8" stroke="#c2185b" stroke-width="3" stroke-dasharray="6 4"/>' : `<rect x="1" y="1" width="28" height="14" class="${all[k][0]}"/>`}</svg>${esc(all[k][1])}</li>`).join('')}</ul>`;
}
const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" class="framepic" role="img" aria-label="${esc(label)}">${body}</svg>`;

/** Plan view of a run: top end on the left, bottom end on the right. */
export function runPlan(g) {
  const W = 760, padL = 110, padR = 80, sc = (W - padL - padR) / g.along;
  const deckTop = g.wallLocal === 'low' ? 128 : 100, wd = g.wd * sc, post = g.post * sc;
  const X = (s) => padL + s * sc;
  const Y = (y) => deckTop + y * sc;
  const H = deckTop + wd + post + 110;
  const parts = [];
  // Deck outline and joists.
  parts.push(`<rect x="${n(X(0))}" y="${n(Y(0))}" width="${n(g.runLen * sc)}" height="${n(wd)}" class="f-deck"/>`);
  for (let i = 0; i < g.nJ; i++) {
    const y = Math.min(g.wd - 0.75, Math.max(0.75, i * g.spacing));
    const st = (i === 0 && (g.cutOuter || []).includes('low')) || (i === g.nJ - 1 && (g.cutOuter || []).includes('high')) ? g.overlapTop : 0;
    parts.push(`<rect x="${n(X(st))}" y="${n(Y(y) - 0.75 * sc)}" width="${n((g.joistEnd - st) * sc)}" height="${n(Math.max(2, 1.5 * sc))}" class="f-joist"/>`);
    if (g.sFlat != null) parts.push(`<rect x="${n(X(g.sFlat))}" y="${n(Y(y) - 0.75 * sc)}" width="${n((g.runLen - g.sFlat) * sc)}" height="${n(Math.max(2, 1.5 * sc))}" class="f-toe"/>`);
  }
  // Support lines.
  for (const ln of g.lines) {
    if (ln.type === 'beam') parts.push(`<rect x="${n(X(ln.s) - 3.25 * sc)}" y="${n(Y(0) - post)}" width="${n(6.5 * sc)}" height="${n(wd + 2 * post)}" class="f-beam"/>`);
    else if (ln.type === 'block') for (let i = 0; i < g.nJ; i++) parts.push(`<rect x="${n(X(ln.s) - 1.75 * sc)}" y="${n(Y(Math.min(g.wd - 1.75, Math.max(1.75, i * g.spacing))) - 1.75 * sc)}" width="${n(3.5 * sc)}" height="${n(3.5 * sc)}" class="f-block"/>`);
    else if (ln.type === 'sleeper') parts.push(`<rect x="${n(X(ln.s) - 3.6 * sc)}" y="${n(Y(0))}" width="${n(7.25 * sc)}" height="${n(wd)}" class="f-block"/>`);
  }
  // Posts both sides.
  for (const p of g.posts) for (const y of [-g.post, g.wd]) {
    const onWall = g.wallLocal && ((g.wallLocal === 'low') === (y < 0));
    if (onWall && !p.wallH) continue;
    parts.push(`<rect x="${n(X(p.s) - post / 2)}" y="${n(Y(y))}" width="${n(post)}" height="${n(post)}" class="f-post${onWall ? ' mid' : ''}"/>`);
  }
  for (const r of g.returns || []) {
    const xs = X(r.s0);
    parts.push(`<rect x="${n(xs)}" y="${n(Y(r.local === 'low' ? -g.post : g.wd))}" width="${n(post)}" height="${n(post)}" class="f-post"/>`);
    parts.push(tag(xs + post / 2, r.local === 'low' ? Y(-g.post) - 10 : Y(g.wd + g.post) + 22, `return post ${r.label}`, r.end === 'top' ? 'start' : 'end'));
  }
  if (g.wallLocal) {
    const wy = g.wallLocal === 'low' ? Y(-g.post) - 8 : Y(g.wd + g.post) + 8;
    parts.push(`<rect x="${n(X(0) - 10)}" y="${n(wy - 3)}" width="${n(g.runLen * sc + 20)}" height="6" class="f-house"/>`);
    parts.push(tag(X(g.runLen * 0.5), g.wallLocal === 'low' ? Y(0) - post - 76 : wy + 22, `${(g.wallName || 'window wall').toUpperCase()} along this ${g.wallLocal === 'low' ? 'top' : 'bottom'} edge: grab rail on the wall; pale posts are cut short`, 'middle'));
  }
  const kindName = { beam: 'beam', block: 'blocks', sleeper: 'sleeper', none: '' };
  g.posts.forEach((p, i) => {
    const ln = g.lines.find((l) => Math.abs(l.s - p.s) < 0.01);
    parts.push(`<text x="${n(X(p.s))}" y="${n(Y(-g.post) - 6)}" text-anchor="middle" class="f-small">${esc(p.label)}${ln && kindName[ln.type] ? ' · ' + kindName[ln.type] : ''}</text>`);
  });
  // Name the parts right on the drawing.
  const gapY = (k) => Y(Math.min(g.wd - 0.75, k * g.spacing) + g.spacing / 2) + 6;
  parts.push(tag(X(Math.min(g.joistEnd, g.runLen) * 0.08) , gapY(1), 'joist'));
  if (g.posts[0]) parts.push(tag(X(g.posts[0].s) + post / 2 + 6, Y(g.wd) + post - 2, 'post (4x4)'));
  const bl = g.lines.find((l) => l.type === 'beam');
  if (bl) parts.push(tag(X(bl.s) + 3.25 * sc + 6, gapY(2), 'beam (under the joists)'));
  const kl = g.lines.find((l) => l.type === 'block');
  if (kl) parts.push(tag(X(kl.s) + 2 * sc + 6, gapY(2), 'support blocks'));
  const sl = g.lines.find((l) => l.type === 'sleeper');
  if (sl) parts.push(tag(X(sl.s) + 4 * sc + 6, gapY(1), 'sleeper'));
  if (g.sFlat != null) parts.push(tag(X((g.sFlat + g.runLen) / 2), gapY(2), 'tapered toe pieces', 'middle'));
  if (g.hangTop) parts.push(`<rect x="${n(X(0) - 12)}" y="${n(Y(0) - post)}" width="10" height="${n(wd + 2 * post)}" class="f-ghost"/>`);
  // Labels.
  parts.push(`<text x="${n(X(0))}" y="${n(Y(0) - post - 24)}" class="f-lbl">TOP</text>`);
  parts.push(`<text x="${n(X(g.runLen))}" y="${n(Y(0) - post - 24)}" text-anchor="end" class="f-lbl">BOTTOM</text>`);
  // Dimensions: support lines from the top end, deck width, joist spacing.
  const marks = [0, ...g.posts.map((p) => p.s)];
  for (let i = 1; i < marks.length; i++) parts.push(dimH(X(0), X(marks[i]), Y(g.wd) + post + 22 + (i - 1) * 0 , '', false));
  parts.push(...g.posts.map((p, i) => `<text x="${n(X(p.s))}" y="${n(Y(g.wd) + post + 22 + 18 + (i % 2) * 16)}" text-anchor="middle" class="f-dimtxt">${esc(L(p.s))}</text>`));
  parts.push(`<text x="${n(X(0))}" y="${n(Y(g.wd) + post + 80)}" class="f-small">Post centers, measured along the floor from the top end of this run</text>`);
  parts.push(dimV(X(0) - 20, Y(0), Y(g.wd), I(g.wd), true));
  parts.push(`<text x="${n(X(g.runLen / 2))}" y="${n(Y(0) - post - 52)}" text-anchor="middle" class="f-small">${g.nJ} joists, about ${esc(I(g.spacing))} apart, center to center${g.hangTop ? ' · joists hang from the landing at the TOP end' : ''}</text>`);
  return svg(W, H, parts.join(''), `${g.label} from above, with post positions`);
}

/** Side view of a run, heights drawn 2 times taller so they are easy to read. */
export function runSide(g, railH) {
  const W = 760, padL = 70, padR = 40, sc = (W - padL - padR) / g.along, vs = Math.min(sc * 2, 330 / (g.zTop + railH));
  const tall = vs / sc;
  const top = 40, floorY = top + (g.zTop + railH) * vs + 10;
  const X = (s) => padL + s * sc;
  const Y = (z) => floorY - z * vs;
  const h = (s) => g.zTop - s / g.slope;
  const parts = [];
  parts.push(`<line x1="0" y1="${n(floorY)}" x2="${W}" y2="${n(floorY)}" class="f-floor"/>`);
  // Deck surface and joist band.
  const jEnd = g.joistEnd;
  parts.push(`<polygon points="${[[0, h(0)], [jEnd, h(jEnd)], [jEnd, h(jEnd) - g.deckThick - g.J], [0, h(0) - g.deckThick - g.J]].map(([s, z]) => `${n(X(s))},${n(Y(z))}`).join(' ')}" class="f-joistside"/>`);
  if (g.sFlat != null) parts.push(`<polygon points="${[[g.sFlat, h(g.sFlat) - g.deckThick], [g.runLen, Math.max(0, h(g.runLen) - g.deckThick)], [g.runLen, 0], [g.sFlat, 0]].map(([s, z]) => `${n(X(s))},${n(Y(z))}`).join(' ')}" class="f-toeside"/>`);
  parts.push(`<line x1="${n(X(0))}" y1="${n(Y(h(0)))}" x2="${n(X(g.runLen))}" y2="${n(Y(h(g.runLen)))}" class="f-surface"/>`);
  // Rail line.
  parts.push(`<line x1="${n(X(0))}" y1="${n(Y(h(0) + railH))}" x2="${n(X(g.runLen))}" y2="${n(Y(h(g.runLen) + railH))}" class="f-rail"/>`);
  // Supports and posts.
  for (const ln of g.lines) {
    if (ln.type === 'beam') parts.push(`<rect x="${n(X(ln.s) - 3.25 * sc)}" y="${n(Y(ln.beamTop))}" width="${n(6.5 * sc)}" height="${n(5.5 * vs)}" class="f-beam"/>`);
    if (ln.type === 'block') parts.push(`<rect x="${n(X(ln.s) - 1.75 * sc)}" y="${n(Y(ln.joistBottom))}" width="${n(3.5 * sc)}" height="${n(ln.joistBottom * vs)}" class="f-block"/>`);
  }
  for (const p of g.posts) parts.push(`<rect x="${n(X(p.s) - 1.75 * sc)}" y="${n(Y(p.h))}" width="${n(Math.max(3, 3.5 * sc))}" height="${n(p.h * vs)}" class="f-postside"/>`);
  // Height labels at each post.
  g.posts.forEach((p, i) => {
    const ln = g.lines.find((l) => Math.abs(l.s - p.s) < 0.01);
    const tx = X(p.s) + 6, base = Y(p.h) - 4;
    parts.push(`<text x="${n(tx)}" y="${n(base - 2)}" class="f-small">${esc(p.label)}: ${esc(L(p.h))} tall</text>`);
    if (ln && ln.type === 'beam') parts.push(`<text x="${n(X(p.s) + 6)}" y="${n(Y(ln.beamBottom) + 14)}" class="f-small">beam top ${esc(I(ln.beamTop))}</text>`);
  });
  parts.push(`<text x="${n(X(0))}" y="${n(Y(h(0)) - 8)}" class="f-small">deck top ${esc(I(g.zTop))}</text>`);
  const sx = Math.min(g.joistEnd, g.runLen) * 0.12;
  parts.push(tag(X(sx), Y(h(sx) - g.deckThick - g.J) + 20, 'joists'));
  parts.push(tag(X(g.runLen * 0.55), Y(h(g.runLen * 0.55) + railH) - 10, 'top of handrail', 'middle'));
  parts.push(tag(X(0) + 4, floorY - 8, 'floor'));
  parts.push(`<text x="${n(W - padR)}" y="${n(floorY + 18)}" text-anchor="end" class="f-small">floor · heights are measured from the floor${tall > 1.05 ? ` · drawn ${tall.toFixed(1)}× taller than real` : tall < 0.95 ? ' · drawn shorter than real' : ''}</text>`);
  return svg(W, floorY + 26, parts.join(''), `${g.label} from the side, with heights`);
}

/** Plan view of a landing: joists run left to right, beams run up and down. */
export function landingPlan(g) {
  const W = 760, pad = 80, sc = Math.min((W - 2 * pad) / g.dx, 300 / g.dy);
  const x0 = pad, y0 = 60, post = g.post * sc;
  const X = (x) => x0 + x * sc, Y = (y) => y0 + y * sc;
  const parts = [];
  parts.push(`<rect x="${n(X(0))}" y="${n(Y(0))}" width="${n(g.dx * sc)}" height="${n(g.dy * sc)}" class="f-deck"/>`);
  for (let i = 0; i < g.nJ; i++) { const y = Math.min(g.dy - 0.75, Math.max(0.75, i * g.spacing)); parts.push(`<rect x="${n(X(1.5))}" y="${n(Y(y) - 0.75 * sc)}" width="${n((g.dx - 3) * sc)}" height="${n(1.5 * sc)}" class="f-joist"/>`); }
  for (const x of [0, g.dx]) parts.push(`<rect x="${n(X(x) - (x ? 1.5 : 0) * sc)}" y="${n(Y(0))}" width="${n(1.5 * sc)}" height="${n(g.dy * sc)}" class="f-rim"/>`);
  for (let k = 0; k < g.nLines; k++) {
    const x = g.lineX ? g.lineX[k] : k * g.lineGap;
    parts.push(`<rect x="${n(X(x) - 3.25 * sc)}" y="${n(Y(0) - post)}" width="${n(6.5 * sc)}" height="${n(g.dy * sc + 2 * post)}" class="f-beam"/>`);
    for (const y of [-g.post, g.dy]) parts.push(`<rect x="${n(X(x) - post / 2)}" y="${n(Y(y))}" width="${n(post)}" height="${n(post)}" class="f-post${(g.shortPosts || []).includes(`${k}${y > 0 ? 'hi' : 'lo'}`) ? ' mid' : ''}"/>`);
    if (k === g.nLines - 1 && (g.walls || []).some((w) => w.side === '+x')) parts.push(`<rect x="${n(X(x) + 3.25 * sc + 14)}" y="${n(Y(0) - post)}" width="6" height="${n(g.dy * sc + 2 * post)}" class="f-house"/>`, tag(X(x) + 3.25 * sc + 26, Y(g.dy) - 4, 'WINDOW WALL', 'start'));
    if ((g.midAll || (k > 0 && k < g.nLines - 1)) && g.middlePosts) parts.push(`<rect x="${n(X(x) - post / 2)}" y="${n(Y(g.dy / 2) - post / 2)}" width="${n(post)}" height="${n(post)}" class="f-post mid"/>`);
  }
  if ((g.walls || []).some((w) => w.side === '-y')) parts.push(`<rect x="${n(X(0) - post)}" y="${n(Y(-g.post) - 12)}" width="${n(g.dx * sc + 2 * post)}" height="6" class="f-house"/>`, tag(X(g.dx / 2), Y(-g.post) - 18, 'BACK WALL: grab rail on the wall', 'middle'));
  const paleHere = (g.shortPosts || []).includes(`${g.nLines - 1}hi`);
  if (paleHere) parts.push(tag(X(g.dx) + post / 2 + 8, Y(g.dy) + post + 14, 'pale post: cut short', 'start'));
  if (g.isTop) parts.push(`<rect x="${n(X(0) - post / 2 - 14)}" y="${n(Y(0) - post - 6)}" width="8" height="${n(g.dy * sc + 2 * post + 12)}" class="f-house"/><text x="${n(X(0) - post / 2 - 22)}" y="${n(Y(g.dy / 2))}" text-anchor="end" class="f-lbl">HOUSE</text><text x="${n(X(0) - post / 2 - 22)}" y="${n(Y(g.dy / 2) + 22)}" text-anchor="end" class="f-lbl">WALL</text>`);
  // Name the parts right on the drawing.
  const j2 = Math.min(g.dy - 0.75, Math.max(0.75, 1 * g.spacing));
  parts.push(tag(X(g.dx / 2), Y(j2 + g.spacing / 2), 'joist', 'middle'));
  parts.push(tag(X(g.dx) - 1.5 * sc - 6, Y(g.spacing * 2.5) + 6, 'rim joist', 'end'));
  parts.push(tag(X(0) + post / 2 + 4, Y(g.dy) + post + 18, 'post (4x4)', 'start'));
  if (g.hasBeams) parts.push(tag(X(g.dx) + 3.25 * sc + 6, Y(-g.post) + 4, 'beam (under the joists)', 'start'));
  parts.push(dimH(X(0), X(g.dx), Y(g.dy) + post + 28, `${I(g.dx)} (box, outside of rim to outside of rim)`, false));
  parts.push(dimV(X(g.dx) + post + (g.wallPost ? 190 : 30), Y(0), Y(g.dy), `${I(g.dy)} (rim length)`, false));
  const back = (g.walls || []).some((w) => w.side === '-y');
  const sumY = back ? Y(g.dy) + post + 64 : Y(0) - post - 22;
  if (g.nLines > 2) parts.push(`<text x="${n(X(g.dx / 2))}" y="${n(sumY)}" text-anchor="middle" class="f-small">${g.nLines} beam lines, ${esc(I(g.lineGap))} apart · ${g.nJ} joists about ${esc(I(g.spacing))} apart</text>`);
  else parts.push(`<text x="${n(X(g.dx / 2))}" y="${n(sumY)}" text-anchor="middle" class="f-small">Beams under both rims · ${g.nJ} joists about ${esc(I(g.spacing))} apart${g.wallPost && !paleHere ? ' · pale posts are cut short' : ''}</text>`);
  return svg(W, Y(g.dy) + post + (back ? 84 : 70), parts.join(''), `${g.label} from above`);
}

/** Side view of a landing, true scale. */
export function landingSide(g, railH) {
  const W = 760, pad = 90, sc = Math.min((W - 2 * pad) / g.dx, 4.2);
  const floorY = 30 + (g.z + railH) * sc + 10;
  const X = (x) => pad + x * sc, Y = (z) => floorY - z * sc;
  const parts = [`<line x1="0" y1="${n(floorY)}" x2="${W}" y2="${n(floorY)}" class="f-floor"/>`];
  parts.push(`<rect x="${n(X(0))}" y="${n(Y(g.z))}" width="${n(g.dx * sc)}" height="${n(g.deckThick * sc)}" class="f-surfacebox"/>`);
  parts.push(`<rect x="${n(X(0))}" y="${n(Y(g.joistTop))}" width="${n(g.dx * sc)}" height="${n(g.J * sc)}" class="f-joistside"/>`);
  for (let k = 0; k < g.nLines; k++) {
    const x = g.lineX ? g.lineX[k] : k * g.lineGap;
    if (g.hasBeams) parts.push(`<rect x="${n(X(x) - 3.25 * sc)}" y="${n(Y(g.beamTop))}" width="${n(6.5 * sc)}" height="${n(g.J * sc)}" class="f-beam"/>`);
    parts.push(`<rect x="${n(X(x) - 1.75 * sc)}" y="${n(Y(g.fullPost))}" width="${n(3.5 * sc)}" height="${n(g.fullPost * sc)}" class="f-postside"/>`);
  }
  parts.push(`<line x1="${n(X(0))}" y1="${n(Y(g.z + railH))}" x2="${n(X(g.dx))}" y2="${n(Y(g.z + railH))}" class="f-rail"/>`);
  parts.push(tag(X(g.dx * 0.5), Y(g.z) - 8, 'deck boards', 'middle'));
  parts.push(tag(X(g.dx * 0.5), Y(g.joistTop) + g.J * sc * 0.5 + 6, 'joists', 'middle'));
  if (g.hasBeams) parts.push(tag(X(0) + 3.25 * sc + 6, Y(g.beamTop) + g.J * sc * 0.5 + 24, 'beam', 'start'));
  parts.push(tag(X(0) + 2 * sc + 4, Y(g.z + railH * 0.6), 'post', 'start'));
  parts.push(tag(X(g.dx * 0.5), Y(g.z + railH) - 10, 'top of handrail', 'middle'));
  parts.push(dimV(X(0) - 30, Y(g.z), floorY, `deck top ${I(g.z)}`, true));
  parts.push(dimV(X(0) - 30, Y(g.z + railH), Y(g.z), `rail ${I(railH)}`, true));
  if (g.hasBeams) parts.push(`<text x="${n(X(g.dx) + 10)}" y="${n(Y(g.beamTop) + 12)}" class="f-small">beam top ${esc(I(g.beamTop))}</text>`);
  parts.push(`<text x="${n(X(g.dx) + 10)}" y="${n(Y(g.joistTop) + 12)}" class="f-small">joist top ${esc(I(g.joistTop))}</text>`);
  parts.push(`<text x="${n(X(g.dx) + 10)}" y="${n(Y(g.fullPost) + 12)}" class="f-small">posts ${esc(L(g.fullPost))} tall</text>`);
  return svg(W, floorY + 20, parts.join(''), `${g.label} from the side, true scale`);
}
