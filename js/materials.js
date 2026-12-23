// Turns a ramp layout into framing parts, a cut list, a shopping list and a cost.
// Everything is generated from the layout and the values table, so drawings, parts,
// cuts and costs always agree.
import { boundsOf } from './ramp.js';
import { fmtIn } from './geometry.js';

export const DECKING = {
  wood: { id: 'wood', label: 'Pressure-treated wood deck boards (5/4 x 6)', thick: 1.0, width: 5.5, gap: 0.125, stock: 'deck', screw: 'deckScrew', screwsPerCrossing: 2, maxJoistSpacing: 16 },
  trex: { id: 'trex', label: 'Trex Enhance Basics composite deck boards (1 x 6)', thick: 0.94, width: 5.5, gap: 0.1875, stock: 'trex', screw: 'trexScrew', screwsPerCrossing: 2, maxJoistSpacing: 16 },
  // Untreated 2x6 laid flat as deck boards: only for a dry, protected area. Thicker (1-1/2 in), so it needs 3 in screws.
  untreated: { id: 'untreated', label: 'Untreated 2x6 deck boards, laid flat (protected indoor area)', thick: 1.5, width: 5.5, gap: 0.125, stock: '2x6U', screw: 'deckScrew3', screwsPerCrossing: 2, maxJoistSpacing: 16 },
};

/** Stock lumber available, with the price key for each length. */
export const STOCK = {
  '2x6': { label: '2x6 treated (Above Ground)', t: 1.5, d: 5.5, lengths: { 96: '2x6x8', 144: '2x6x12', 192: '2x6x16' } },
  '2x6U': { label: '2x6 #2 Prime SYP kiln-dried, UNTREATED (indoor, dry, 6 in or more above the floor)', t: 1.5, d: 5.5, lengths: { 96: '2x6x8u', 144: '2x6x12u', 192: '2x6x16u' } },
  '2x8GC': { label: '2x8 treated GROUND CONTACT', t: 1.5, d: 7.25, lengths: { 96: '2x8x8', 144: '2x8x12' } },
  '4x4GC': { label: '4x4 treated GROUND CONTACT', t: 3.5, d: 3.5, lengths: { 96: '4x4x8', 120: '4x4x10' } },
  deck: { label: '5/4x6 treated deck board', t: 1.0, d: 5.5, lengths: { 96: 'deck8', 144: 'deck12' } },
  trex: { label: 'Trex Enhance Basics 1x6', t: 0.94, d: 5.5, lengths: { 144: 'trex12' } },
  '2x4': { label: '2x4 treated (Above Ground), for spindle railing', t: 1.5, d: 3.5, lengths: { 96: '2x4x8' } },
  spindle: { label: '2x2 x 36 in treated deck spindle (baluster)', t: 1.25, d: 1.25, lengths: { 36: 'baluster' } },
};

const K_POST = 3.5;
/** Room left at a hung joist end for the hanger's side and nails before a return post (LUS26 seat about 1-3/4 in: UNVERIFIED). */
const HANGER_CLEAR = 2; // 4x4 actual
const JOIST_SPACING = 12; // in on center: closer than the 16 in Trex and deck boards allow, for wheel loads
const MAX_SUPPORT = 48;   // in between support lines under the joists
const TRANSITION_RISE = 1.25; // rubber threshold ramp at the bottom

function r16(x) { return Math.round(x * 16) / 16; }

/**
 * Frame one built segment. Returns parts with labels.
 * seg: { kind:'run'|'landing', r, dir?, zTop, zBot, z, run }
 */
export function frameSegment(v, seg, deck, ctx) {
  const parts = [];
  const add = (p) => parts.push({ seg: seg.id, ...p, len: r16(p.len) });
  const b = boundsOf(seg.r);
  const K = ctx.K;
  const J = 5.5; // 2x6 joist depth
  if (seg.kind === 'run') {
    const along = seg.dir === '+x' || seg.dir === '-x' ? b.x1 - b.x0 : b.y1 - b.y0;
    const slope = ctx.slope;
    const wd = K.deck;
    const nJ = Math.ceil(wd / JOIST_SPACING) + 1;
    const isLast = ctx.isLast;
    // Height of the deck surface at distance s from the top of this run.
    const h = (s) => seg.zTop - s / slope;
    const runLen = isLast ? along - TRANSITION_RISE * slope : along; // last run stops where the rubber transition starts
    // Where 2x6 joists stop (their bottom 1-1/2 in off the floor, on a flat ground-contact sleeper).
    const sFlat = (seg.zTop - (deck.thick + J + 1.5)) * slope;
    const joistEnd = Math.min(runLen, sFlat);
    const factor = Math.sqrt(1 + 1 / (slope * slope)); // sloped length / horizontal length
    // Joists (2x6) from top to joistEnd.
    const jLen = joistEnd * factor;
    add({ label: `${seg.id}-J`, name: `Joist, ${seg.label.toLowerCase()}`, stock: '2x6', len: jLen, qty: nJ, note: `Ends cut at a 1:${slope} angle (${(Math.atan(1 / slope) * 180 / Math.PI).toFixed(1)}°)` });
    // Toe: tapered ground-contact pieces below the 2x6 joists.
    if (isLast && sFlat < runLen) {
      const toeLen = (runLen - sFlat) * factor;
      const hiH = h(sFlat) - deck.thick, loH = h(runLen) - deck.thick;
      add({ label: `${seg.id}-T`, name: 'Tapered toe joist (rip on a long angle)', stock: '2x8GC', len: toeLen, qty: nJ, width: hiH, taper: [r16(hiH), r16(Math.max(0, loH))], note: `Rip from ${r16(hiH)} in tall down to ${r16(Math.max(0.125, loH))} in` });
      add({ label: `${seg.id}-S`, name: 'Flat sleeper under joist ends', stock: '2x8GC', len: wd, qty: 1, note: 'Lies flat on the floor' });
      ctx.grk += nJ * 2; // toe joists screwed to the sleeper and to the 2x6 joist ends (with a splice block)
      add({ label: `${seg.id}-SP`, name: 'Splice block where each toe meets its 2x6 joist (inside face), ripped to 5-1/2 in tall', stock: '2x8GC', len: 18, qty: nJ, note: 'Rip to 5-1/2 in tall: top flush with the joist, bottom off the floor' });
      ctx.extraDeckScrews = (ctx.extraDeckScrews || 0) + nJ * 8; // splice block: 4 into the joist, 4 into the toe (3 in of wood)
      ctx.warnings.push({ code: 'toe', msg: `${seg.label}: the tapered toe at the bottom gets thin. Brush preservative on every ripped face, and use screws short enough that none reaches the floor where the toe is under 1-1/2 in. Have a pro look at this detail.` });
    }
    // Support lines every 48 in or less from the top to joistEnd.
    const nSpans = Math.max(1, Math.ceil(joistEnd / MAX_SUPPORT));
    const lines = [];
    for (let i = 1; i <= nSpans; i++) lines.push((joistEnd * i) / nSpans);
    // Top end hangs on the landing rim (hangers). Last line at joistEnd sits on the flat sleeper if this is the toe run.
    let beams = 0, blocks = [];
    const posts = [];
    const geoLines = [];
    for (const s of lines) {
      if (!isLast && seg.hangBottom && Math.abs(s - joistEnd) < 0.01) continue; // the landing carries this end
      const jb = h(s) - deck.thick - J; // joist bottom height
      const atSleeper = isLast && Math.abs(s - sFlat) < 0.01;
      if (!atSleeper) {
        if (jb - J >= 1.5) { beams++; ctx.bolts8 += 4; } // doubled beam: one ply on each post face, 2 bolts through ply, post and ply at each end
        else if (jb >= 1.5) blocks.push(h(s + K.post / 2) - deck.thick - J); // blocks under each joist, cut to their down-ramp (low) side so the sloped joist rests on that edge
        else if (jb > 0) { blocks.push(Math.max(jb, 0.75)); ctx.warnings.push({ code: 'thin-block', msg: `${seg.label}: a support block would be only ${r16(Math.max(jb, 0.75))} in tall. Use a ground-contact 2x sleeper or shims there instead, and have a pro check it.` }); }
        else ctx.warnings.push({ code: 'no-support', msg: `${seg.label}: no room for a support at ${Math.round(s)} in from its top. The joists rest on the sleeper there; check it.` });
      }
      if (atSleeper) {
        // The 2x6 joists end and the toe begins here, with an 18 in splice block on the joint. The post goes just past the
        // splice, beside the toe while it is still 5-1/2 in tall, or else just above it, beside the 2x6.
        const below = s + 11, above = s - 11;
        const prevS = posts.length ? posts[posts.length - 1].s : 0;
        const belowOk = h(below + K.post / 2) - deck.thick >= J;
        if (!(belowOk && below - prevS <= MAX_SUPPORT)) posts.push({ s: above, h: h(above) + v.handrailHeight, nearSleeper: true });
        if (belowOk && below - (posts.length ? posts[posts.length - 1].s : 0) <= MAX_SUPPORT + 0.01) posts.push({ s: below, h: h(below) + v.handrailHeight, nearSleeper: true });
      } else posts.push({ s, h: h(s) + v.handrailHeight });
      geoLines.push({ s, deckH: h(s), joistBottom: jb, type: atSleeper ? 'sleeper' : jb - J >= 1.5 ? 'beam' : jb >= 1.5 ? 'block' : 'none', beamTop: jb, beamBottom: jb - J, beamTopUp: h(s - 1.75) - deck.thick - J, beamTopDown: h(s + 3.25) - deck.thick - J, blockH: h(s + K.post / 2) - deck.thick - J });
    }
    // Posts also at the very top of the run (shared with landing posts) are provided by the landing.
    if (isLast) {
      // Extra posts along the toe so no handrail span is longer than 48 in.
      const from = lines.length ? lines[lines.length - 1] : 0;
      const n = Math.max(1, Math.ceil((runLen - from) / MAX_SUPPORT));
      // A post needs a frame at least as deep as a 2x6 beside it, for its 2 bolts and its blocking. Along the thin end of
      // the toe there is nothing solid to fasten to, so no post goes there and the post-mounted rail stops short.
      for (let k = 1; k <= n; k++) {
        const s = from + ((runLen - from) * k) / n;
        if (h(s) - deck.thick >= J) posts.push({ s, h: h(s) + v.handrailHeight });
        else ctx.toeSkipped = (ctx.toeSkipped || 0) + 1;
      }
    }
    const lastPostS = posts.length ? posts[posts.length - 1].s : 0;
    if (h(joistEnd) - deck.thick - J < 6) ctx.warnings.push({ code: 'gc-low', msg: `${seg.label}: its joists come within 6 in of the floor. Use GROUND CONTACT treated lumber for them (the shopping list prices Above Ground 2x6; ask the store for Ground Contact 2x6 and its price).` });
    if (beams) add({ label: `${seg.id}-B`, name: 'Beam ply under joists: one ply on each face of the posts, lapped onto both posts and bolted', stock: '2x6', len: K.outer, qty: beams * 2 });
    if (blocks.length) blocks.forEach((bh, i) => add({ label: `${seg.id}-K${i + 1}`, name: 'Support block under each joist (stand on end, toe-screw to the joist)', stock: '4x4GC', len: bh, qty: nJ }));
    ctx.grk += blocks.length * nJ * 2;
    // Wall grab rail: the wall-side posts no longer carry a handrail. Where a post also holds up the frame
    // (a beam, blocks or the sleeper) it stays, cut off flush with the joist tops. Posts that only carried the rail go.
    const wall = !!seg.onWall;
    const wn = seg.wallName || 'window wall';
    posts.forEach((pt, i) => {
      const ln = geoLines.find((l) => Math.abs(l.s - pt.s) < 0.01);
      pt.wallH = wall ? (ln ? Math.max(1.5, ln.deckH - deck.thick) : null) : undefined;
      if (!wall) return add({ label: `${seg.id}-P${i + 1}`, name: 'Post, one each side (floor to handrail top)', stock: '4x4GC', len: pt.h, qty: 2 });
      add({ label: `${seg.id}-P${i + 1}`, name: 'Post, car side only (floor to handrail top)', stock: '4x4GC', len: pt.h, qty: 1 });
      if (pt.wallH) add({ label: `${seg.id}-P${i + 1}W`, name: `Post, ${wn} side: holds up the frame only, cut flush with the joist tops`, stock: '4x4GC', len: pt.wallH, qty: 1 });
    });
    // Return at a landing that is wider than this run: the landing edge beside the run would be open, so a post stands at
    // the run's corner and a short curb and handrail piece close the gap to the landing's corner post.
    const returns = [];
    const crossOf = (r) => { const bb = boundsOf(r); return seg.dir === '+x' || seg.dir === '-x' ? [bb.y0, bb.y1] : [bb.x0, bb.x1]; };
    const [ra, rb] = crossOf(seg.r);
    const lowIsA = { '+x': true, '-x': false, '+y': false, '-y': true }[seg.dir];
    for (const [end, L] of [['top', seg.prevLand], ['bottom', seg.nextLand]]) if (L) {
      const [la, lb] = crossOf(L);
      for (const [glob, over] of [['a', ra - la], ['b', lb - rb]]) if (over > 1) {
        const local = (glob === 'a') === lowIsA ? 'low' : 'high';
        if (wall && local === seg.wallLocal) continue;
        const k = returns.length + 1;
        // 2 in clear of the joist end, so the joist hanger's side and nails fit between the post and the landing.
        const s0 = end === 'top' ? (seg.overlapTop || 0) + HANGER_CLEAR : joistEnd - K.post - HANGER_CLEAR;
        const ph = h(s0 + K.post / 2) + v.handrailHeight;
        const bbR = boundsOf(seg.r);
        const alongG = (q) => ({ '+x': bbR.x0 + q, '-x': bbR.x1 - q, '+y': bbR.y0 + q, '-y': bbR.y1 - q })[seg.dir];
        const crossG = (yl) => (lowIsA ? ra + K.post + yl : rb - K.post - yl);
        const [yl0, yl1] = local === 'low' ? [-K.post, 0] : [wd, wd + K.post];
        const [A0, A1] = [alongG(s0), alongG(s0 + K.post)].sort((p, q) => p - q), [C0, C1] = [crossG(yl0), crossG(yl1)].sort((p, q) => p - q);
        const xAx = seg.dir === '+x' || seg.dir === '-x';
        const box = xAx ? { x0: A0, x1: A1, y0: C0, y1: C1 } : { x0: C0, x1: C1, y0: A0, y1: A1 };
        returns.push({ end, local, over, s0, box, landId: end === 'top' ? seg.prevId : seg.nextId, h: ph, label: `${seg.id}-PR${k}`, curb: `${seg.id}-CR${k}` });
        add({ label: `${seg.id}-PR${k}`, name: `Return post at the ${end} corner, where the landing is wider than the run (floor to handrail top)`, stock: '4x4GC', len: ph, qty: 1 });
        add({ label: `${seg.id}-CR${k}`, name: `Short curb on the landing edge beside the run (${end} end), from the return post to the landing corner post`, stock: '2x6', len: Math.max(1, over - K.post), qty: 1 });
        ctx.railLen += over;
      }
    }
    ctx.returnsN = (ctx.returnsN || 0) + returns.length;
    // Where this run starts inside a landing's post strip, a landing post can stand right where an outer joist would hang.
    // That joist starts at the post instead: it is shorter, and its top end hangs on the post's face.
    const cutOuter = [];
    if (seg.overlapTop && seg.prevId && ctx.landPosts && ctx.landPosts[seg.prevId]) {
      const bb = boundsOf(seg.r);
      const along0 = { '+y': bb.y0, '-y': bb.y1, '+x': bb.x0, '-x': bb.x1 }[seg.dir];
      const sgn = seg.dir[0] === '+' ? 1 : -1;
      const strip = [along0, along0 + sgn * seg.overlapTop].sort((p, q) => p - q);
      const xAxis = seg.dir === '+y' || seg.dir === '-y';
      for (const [loc, c0, c1] of [['a', ra + K.post, ra + K.post + 1.5], ['b', rb - K.post - 1.5, rb - K.post]]) {
        const hit = ctx.landPosts[seg.prevId].some((pp) => {
          const [p0, p1] = xAxis ? [pp.x0, pp.x1] : [pp.y0, pp.y1];
          const [q0, q1] = xAxis ? [pp.y0, pp.y1] : [pp.x0, pp.x1];
          return p0 < c1 - 0.01 && p1 > c0 + 0.01 && q0 < strip[1] - 0.01 && q1 > strip[0] + 0.01;
        });
        if (hit) cutOuter.push((loc === 'a') === lowIsA ? 'low' : 'high');
      }
    }
    if (cutOuter.length) {
      const jp = parts.find((p) => p.label === `${seg.id}-J`);
      jp.qty -= cutOuter.length;
      add({ label: `${seg.id}-JP`, name: `Outer joist that starts at the landing corner post: its top end butts the post and sits on a support block`, stock: '2x6', len: (joistEnd - seg.overlapTop) * factor, qty: cutOuter.length, note: jp.note });
      const jbTop = h(seg.overlapTop + K.post) - deck.thick - J; // cut to its down-ramp (low) side
      add({ label: `${seg.id}-JK`, name: 'Support block under the top end of that outer joist, tight against the landing post (stand on end, toe-screw to the joist and the post)', stock: '4x4GC', len: Math.max(1.5, jbTop), qty: cutOuter.length });
      ctx.grk += cutOuter.length * 6; // 2 angled through the joist end into the post, 2 block to joist, 2 block to post
      ctx.hangers -= cutOuter.length; // this joist has no hanger
    }
    const railPosts = posts.length * (wall ? 1 : 2) + returns.length, allPosts = railPosts + (wall ? posts.filter((pt) => pt.wallH).length : 0);
    ctx.geom.push({ kind: 'run', id: seg.id, label: seg.label, dir: seg.dir, along, runLen, slope, zTop: seg.zTop, zBot: seg.zBot, wd, outer: K.outer, post: K.post, nJ, spacing: (wd - 1.5) / (nJ - 1), joistEnd, sFlat: isLast && sFlat < runLen ? sFlat : null, isLast, hangTop: !!seg.hangTop, hangBottom: !!seg.hangBottom, deckThick: deck.thick, J, lines: geoLines, posts: posts.map((pt, i) => ({ ...pt, label: `${seg.id}-P${i + 1}` })), wallLocal: wall ? seg.wallLocal : null, wallName: wall ? wn : null, returns, cutOuter, overlapTop: seg.overlapTop || 0, factor, toeLowH: isLast ? h(runLen) - deck.thick : null });
    if (railPosts) add({ label: `${seg.id}-BK`, name: 'Blocking between the outer joists at each handrail post (for the hold-down)', stock: '2x6', len: (wd - 1.5) / (nJ - 1) - 1.5, qty: railPosts });
    ctx.holdDowns += railPosts;
    ctx.grk += railPosts * 4;
    // Curbs on both sides (2x6 on edge on the deck).
    add({ label: `${seg.id}-C`, name: 'Curb, on edge along each side', stock: '2x6', len: runLen * factor, qty: 2, note: 'Keeps a cane tip or walker foot from slipping off the edge' });
    // Decking boards across the run.
    const nBoards = Math.ceil((runLen * factor) / (deck.width + deck.gap));
    add({ label: `${seg.id}-D`, name: 'Deck board, across the ramp', stock: deck.stock, len: wd, qty: nBoards });
    ctx.boardJoistCrossings += nBoards * nJ;
    ctx.hangers += nJ * (seg.hangTop ? 1 : 0) + nJ * (seg.hangBottom ? 1 : 0);
    ctx.bolts += allPosts * 2; // each post: 2 bolts through the outer joist
    ctx.grk8 += lines.length * nJ * 2 + 2 * Math.ceil((runLen * factor) / 16); // joists down into beams, curbs down into the outer joist every 16 in
    ctx.grk += allPosts * 2; // curbs to posts
    ctx.brackets += railPosts;
    // The wall rail runs the full length plus 12 in, then turns back to the wall. A post-mounted rail on a toe run ends
    // at its last post, so its end is not left loose in the air.
    const oneRail = runLen * factor + 12 * (isLast ? 1 : 0);
    const postRail = isLast ? Math.min(runLen, lastPostS) * factor : oneRail;
    if (isLast && lastPostS < runLen - 1) {
      const short = Math.round((runLen - lastPostS) / 12 * 10) / 10;
      ctx.railShort = { seg: seg.label, ft: short, wall };
      ctx.warnings.push({ code: 'rail-short', msg: `${seg.label}: the bottom ${Math.round(runLen - lastPostS)} in of the run is the thin tapered toe, with nothing solid to bolt a post to. The post-mounted handrail ends at the last post, about ${short} ft before the bottom of the ramp (owner decision pending). ${wall ? `The ${wn} rail runs all the way down, so there is a rail to hold on one side the whole way (a handrail on at least one side is the usual rule: IRC R311.8.3, UNVERIFIED).` : 'With posts on both sides, NO handrail reaches the bottom: have a pro check this before building.'}` });
    }
    ctx.railLen += wall ? postRail : 2 * postRail;
    if (wall) { ctx.wallRail += oneRail; ctx.wallSides[seg.id] = 1; ctx.wallNames.push(wn); ctx.postsSaved += posts.length - posts.filter((pt) => pt.wallH).length; }
    ctx.gripLen += nBoards > 0 ? Math.ceil(runLen / 12) * wd : 0; // one strip across every foot (inches of tape)
    ctx.cutEnds += parts.length * 2;
    ctx.runLines.push({ seg: seg.id, nJ, posts: posts.length, beams, blocks: blocks.length });
    return parts;
  }
  // Landing.
  const wx = b.x1 - b.x0, wy = b.y1 - b.y0;
  const isTop = seg.id === 'L0';
  // Deck size inside the posts.
  // The joist box fills the layout along x, so the runs' joists hang right on its rims. The posts stand along the two
  // y sides, outside the outer joists.
  const dx = wx;
  const dy = wy - 2 * K.post;
  const z = seg.z;
  const nJ = Math.ceil(dy / JOIST_SPACING) + 1;
  const jb = z - deck.thick - J;
  add({ label: `${seg.id}-J`, name: `Joist, ${seg.label.toLowerCase()} (fits between the two rim joists)`, stock: '2x6', len: dx - 3, qty: nJ });
  add({ label: `${seg.id}-R`, name: 'Rim joist across the joist ends', stock: '2x6', len: dy, qty: 2 });
  // Beam lines stand inside the box ends: 3-1/4 in in from the house wall (so the outer beam ply clears it), 1-3/4 in
  // elsewhere (so the post stays inside the landing and out of the next run's joists).
  // Both plies of every beam must sit under the joist box: the line center is 3-1/4 in (half a post plus a ply) inside
  // each box end, and 1 in more at the house wall so the bolt heads clear it.
  const xA = K.post / 2 + 1.5 + (isTop ? 1 : 0), xB = dx - K.post / 2 - 1.5;
  const nLines = Math.max(2, Math.ceil((xB - xA) / MAX_SUPPORT) + 1);
  const lineX = Array.from({ length: nLines }, (_, k) => xA + ((xB - xA) * k) / (nLines - 1));
  const hasBeams = jb - J >= 1.5;
  // A beam longer than 48 in between its end posts (the door landing when it runs back to the wall) gets a middle post too.
  const midAll = hasBeams && wy - K.post > MAX_SUPPORT;
  const nMid = hasBeams ? (midAll ? nLines : nLines - 2) : 0;
  if (hasBeams) {
    add({ label: `${seg.id}-B`, name: 'Beam ply under joists: one ply on each face of the posts, lapped onto both posts and bolted', stock: '2x6', len: wy, qty: nLines * 2 });
    ctx.bolts8 += nLines * 4; // 2 bolts through ply, post and ply at each end of each beam
    if (nMid) {
      add({ label: `${seg.id}-PM`, name: midAll ? 'Middle post between the two plies of each beam, up to the beam top, bolted through (keeps every beam span under 48 in)' : 'Middle post between the two plies of each inside beam, up to the beam top, bolted through', stock: '4x4GC', len: Math.max(jb, 1.5), qty: nMid });
      ctx.bolts8 += nMid * 2;
    }
  } else {
    add({ label: `${seg.id}-K`, name: 'Support block under each joist (stand on end, toe-screw to the joist)', stock: '4x4GC', len: Math.max(jb, 0.75), qty: nJ * nLines });
    ctx.grk += nJ * nLines * 2;
    if (jb < 1.5) ctx.warnings.push({ code: 'thin-block', msg: `${seg.label}: support blocks would be only ${r16(Math.max(jb, 0.75))} in tall. Use a ground-contact sleeper or shims instead, and have a pro check it.` });
  }
  if (jb < 6) ctx.warnings.push({ code: 'gc-low', msg: `${seg.label}: its joists come within 6 in of the floor. Use GROUND CONTACT treated lumber for them (the shopping list prices Above Ground 2x6; ask the store for Ground Contact 2x6 and its price).` });
  // Each side of the box is 'open' (a ramp run joins it), 'door' (the house wall), 'wall' (a garage wall that carries the
  // grab rail) or 'rail' (handrail on posts). A post carries a handrail when it touches a 'rail' side or no wall at all;
  // otherwise it only holds up the beam and is cut flush with the joist tops.
  const sides = seg.sides || { '-x': isTop ? 'door' : 'rail', '+x': 'rail', '-y': 'rail', '+y': 'rail' };
  const sideLen = (k) => (k === '-y' || k === '+y' ? dx : dy);
  const touch = (k, e) => [e === 'lo' ? '-y' : '+y', ...(k === 0 ? ['-x'] : []), ...(k === nLines - 1 ? ['+x'] : [])].map((t) => sides[t]);
  const shortPosts = [];
  for (let k = 0; k < nLines; k++) for (const e of ['lo', 'hi']) {
    const t = touch(k, e);
    if (!t.includes('rail') && t.some((x) => x === 'wall' || x === 'door')) shortPosts.push(`${k}${e}`);
  }
  const fullPost = z + v.handrailHeight;
  const nShort = shortPosts.length;
  ctx.landPosts = ctx.landPosts || {};
  ctx.landPosts[seg.id] = lineX.flatMap((cx, k) => ['lo', 'hi'].map((e) => ({ k, e, x0: b.x0 + cx - K.post / 2, x1: b.x0 + cx + K.post / 2, y0: e === 'lo' ? b.y0 : b.y1 - K.post, y1: e === 'lo' ? b.y0 + K.post : b.y1 })));
  const nFull = nLines * 2 - nShort;
  const railSides = Object.keys(sides).filter((k) => sides[k] === 'rail');
  const wallSides = Object.keys(sides).filter((k) => sides[k] === 'wall');
  const openSides = railSides.length + wallSides.length;
  const wallNames = { '+x': 'window wall', '-x': 'left wall', '-y': 'back wall', '+y': 'front wall' };
  add({ label: `${seg.id}-P`, name: 'Post (floor to handrail top)', stock: '4x4GC', len: fullPost, qty: nFull });
  if (nShort) add({ label: `${seg.id}-PW`, name: 'Post on the wall side: holds up the beam only, cut flush with the joist tops', stock: '4x4GC', len: z - deck.thick, qty: nShort });
  ctx.geom.push({ kind: 'landing', id: seg.id, label: seg.label, isTop, z, wx, wy, dx, dy, post: K.post, nJ, spacing: (dy - 1.5) / (nJ - 1), nLines, lineGap: (xB - xA) / (nLines - 1), lineX, joistTop: z - deck.thick, beamTop: jb, beamBottom: jb - J, hasBeams, fullPost, deckThick: deck.thick, J, middlePosts: nMid, midAll, sides, shortPosts, wallPost: nShort > 0, walls: wallSides.map((k) => ({ side: k, name: wallNames[k] })) });
  const nBoards = Math.ceil(dx / (deck.width + deck.gap));
  add({ label: `${seg.id}-D`, name: 'Deck board', stock: deck.stock, len: dy, qty: nBoards });
  if (openSides) add({ label: `${seg.id}-C`, name: 'Curb on open sides', stock: '2x6', len: Math.max(...[...railSides, ...wallSides].map(sideLen)), qty: openSides });
  if (nFull) add({ label: `${seg.id}-BK`, name: 'Blocking between the outer joists at each handrail post (for the hold-down)', stock: '2x6', len: (dy - 1.5) / (nJ - 1) - 1.5, qty: nFull });
  ctx.holdDowns += nFull;
  ctx.grk += nJ * 4; // 2 screws through each rim into each joist end
  ctx.grk += nFull * 4; // hold-down screws are in their package; these are curb-to-post screws
  ctx.grk8 += openSides * Math.ceil(Math.max(dx, dy) / 16); // curbs down through the deck into the outer joist or rim
  ctx.boardJoistCrossings += nBoards * nJ;
  ctx.bolts += nLines * 2 * 2; // each end post to the outer joist beside it
  ctx.grk8 += nLines * nJ * 2; // joists down into the beams
  ctx.grk += nFull * 2;
  ctx.gripLen += 2 * Math.max(dx, dy); // two strips on each landing
  ctx.brackets += nFull;
  ctx.railLen += railSides.reduce((t, k) => t + sideLen(k), 0);
  if (wallSides.length) { ctx.wallRail += wallSides.reduce((t, k) => t + sideLen(k), 0); ctx.wallSides[seg.id] = wallSides.length; ctx.wallNames.push(...wallSides.map((k) => wallNames[k])); }
  ctx.hangers += 0;
  ctx.cutEnds += parts.length * 2;
  return parts;
}

/** All parts for a ramp layout. */
/** Framing lumber choices. Untreated is only for a dry, protected indoor area; anything near the floor stays treated. */
export const FRAMING = {
  treated: { id: 'treated', label: 'Pressure-treated framing' },
  untreated: { id: 'untreated', label: 'Untreated framing (protected indoor area)' },
};

/** Railing choices. The round metal handrail is on every option: it is the part people grip. */
export const RAILING = {
  round: { id: 'round', label: 'Round metal handrail on brackets' },
  spindle: { id: 'spindle', label: 'Wood spindle railing (2x2 spindles between 2x4 rails), plus the round handrail' },
};
// Spindle railing layout, in inches above the deck. The gaps stay under 4 in (a 4 in ball must not pass: IRC R312.1.3, UNVERIFIED).
export const SPINDLE = { maxGap: 4, width: 1.25, bottom: 2, top: 32, railD: 3.5, maxBay: 48 };

/** Spindle railing parts for every open side, worked out from the curb on that side (same sides, same lengths). */
function spindleParts(parts, ctx) {
  const out = [];
  const sp = SPINDLE;
  // Every space between two railing posts, worked out from where the posts really stand. Spaces longer than 48 in are
  // not built: the planner never leaves a rail span that long.
  const spaces = []; // { seg, key: '' | 'R1', clear }
  for (const g of ctx.geom) {
    if (g.kind === 'run') {
      const sides = g.wallLocal ? 1 : 2;
      const top = (g.returns || []).find((r) => r.end === 'top');
      const bot = (g.returns || []).find((r) => r.end === 'bottom');
      const pts = [top ? top.s0 + g.post / 2 : g.post / 2, ...g.posts.map((p) => p.s), ...(bot ? [bot.s0 + g.post / 2] : g.hangBottom ? [g.joistEnd - g.post / 2] : [])].sort((a, b) => a - b);
      for (let i = 0; i < pts.length - 1; i++) {
        const clear = (pts[i + 1] - pts[i] - g.post) * g.factor;
        for (let k = 0; k < sides; k++) if (clear > sp.maxGap) spaces.push({ seg: g.id, key: '', clear });
      }
    } else if (g.kind === 'landing') {
      for (const [side, t] of Object.entries(g.sides || {})) {
        if (t !== 'rail') continue;
        if (side === '-y' || side === '+y') for (let k = 0; k < g.nLines - 1; k++) spaces.push({ seg: g.id, key: '', clear: g.lineX[k + 1] - g.lineX[k] - g.post });
        else spaces.push({ seg: g.id, key: '', clear: g.dy });
      }
    }
  }
  // Short returns: the space is the gap from the return post to the nearest landing post, face to face, which is often on
  // an angle (then the rails are cut to fit at that angle).
  for (const g of ctx.geom) for (const r of g.returns || []) if ((r.gap || 0) >= sp.maxGap) spaces.push({ seg: g.id, key: r.label.slice(r.label.indexOf('-P') + 2), clear: r.gap, angled: r.angled });
  // Group equal spaces (to 1/4 in) in each part; number the groups when a part has more than one size.
  const groups = {};
  for (const s of spaces) {
    const cl = Math.round(s.clear * 4) / 4;
    const id = `${s.seg}|${s.key}`;
    (groups[id] = groups[id] || {});
    groups[id][cl] = (groups[id][cl] || 0) + 1;
    if (s.angled) (groups[id].angled = true);
  }
  for (const [id, byLen] of Object.entries(groups)) {
    const [seg, key] = id.split('|');
    const angled = !!byLen.angled; delete byLen.angled;
    const lens = Object.keys(byLen).map(Number).sort((a, b) => b - a);
    lens.forEach((clear, gi) => {
      const pieces = byLen[clear];
      const suf = key || (lens.length > 1 ? String(gi + 1) : '');
      let n = Math.max(1, Math.floor((clear - sp.maxGap) / (sp.width + sp.maxGap)) + 1);
      while ((clear - n * sp.width) / (n + 1) >= sp.maxGap - 0.125) n++;
      const gap = (clear - n * sp.width) / (n + 1);
      out.push({ label: `${seg}-TR${suf}`, name: `Top rail, 2x4 on edge between posts (top ${sp.top} in above the deck). Cut to fit each space; this is the planned length${angled ? '. This short return runs on an angle between the two posts: dry-fit and cut both ends to that angle' : ''}`, stock: '2x4', len: clear, qty: pieces });
      out.push({ label: `${seg}-BR${suf}`, name: `Bottom rail, 2x4 on edge between posts (bottom ${sp.bottom} in above the deck). Cut to fit each space`, stock: '2x4', len: clear, qty: pieces });
      out.push({ label: `${seg}-SB${suf}`, name: `Spindle, ${n} per space between posts, about ${fmtGap(gap)} apart (gap under 4 in)`, stock: 'spindle', len: sp.top - sp.bottom, qty: pieces * n });
      ctx.grk += pieces * 2 * 4; // 2 angled screws at each end of each rail
      ctx.spindleScrews += pieces * n * 4; // 2 screws into each rail
      ctx.spindles = (ctx.spindles || 0) + pieces * n;
      ctx.cutEnds += pieces * (2 + n) * 2;
    });
  }
  return out;
}
function fmtGap(g) { return fmtIn(Math.round(g * 8) / 8); }

export function rampParts(v, layout, deckId = 'wood', framing = 'treated', railing = 'round', windowRail = 'posts', backRail = 'posts') {
  const deck = DECKING[deckId];
  const runs = layout.segs.filter((s) => s.kind === 'run');
  const ctx = { bolts8: 0, grk8: 0, elbows: 0, wallRail: 0, wallSides: {}, wallNames: [], postsSaved: 0, spindleScrews: 0, K: layout.K, slope: layout.slope, bolts: 0, grk: 0, hangers: 0, brackets: 0, railLen: 0, gripLen: 0, boardJoistCrossings: 0, cutEnds: 0, runLines: [], holdDowns: 0, warnings: [], geom: [] };
  const parts = [];
  const add = (segParts, warnBefore) => {
    // Untreated framing: swap the 2x6 parts of a segment, unless that segment comes within 6 in of the floor.
    const low = ctx.warnings.slice(warnBefore).some((w) => w.code === 'gc-low');
    if (framing === 'untreated' && !low) for (const p of segParts) if (p.stock === '2x6') p.stock = '2x6U';
    parts.push(...segParts);
  };
  // Garage walls that carry a grab rail: the window wall (x = garage width) when the outside edge of a part is 8 in or
  // less from it, and the back wall (y = 0) when a part is built flush against it.
  const W = v.garageWidth;
  const onWallSide = (bb) => [
    ...(windowRail === 'wall' && W - bb.x1 <= 8 ? ['+x'] : []),
    ...(backRail === 'wall' && bb.y0 <= 1 ? ['-y'] : []),
  ];
  const NAMES = { '+x': 'window wall', '-y': 'back wall' };
  const LEFT = { '+x': '-y', '-x': '+y', '+y': '+x', '-y': '-x' }; // the side on your left as you walk down the run, seen from above
  const OPP = { '+x': '-x', '-x': '+x', '+y': '-y', '-y': '+y' };
  // Which side of a landing a run joins. A run that joins a side with posts starts inside the post strip (up to 3-1/2 in).
  const near = (a, b) => a >= b - K_POST - 0.01 && a <= b + 0.01;
  const touches = (lb, rb) => (near(rb.x0, lb.x1) && rb.x1 > lb.x1 ? '+x' : near(lb.x0, rb.x1) && rb.x0 < lb.x0 ? '-x' : near(rb.y0, lb.y1) && rb.y1 > lb.y1 ? '+y' : near(lb.y0, rb.y1) && rb.y0 < lb.y0 ? '-y' : null);
  const wallSeg = (s, i) => {
    const bb = boundsOf(s.r);
    const ws = onWallSide(bb);
    if (s.kind === 'run') {
      const w = ws.find((k) => k === LEFT[s.dir] || k === OPP[LEFT[s.dir]]);
      return w ? { onWall: true, wallLocal: w === LEFT[s.dir] ? 'low' : 'high', wallName: NAMES[w] } : null;
    }
    const sides = { '-x': 'rail', '+x': 'rail', '-y': 'rail', '+y': 'rail' };
    if (s.wallSide) sides[s.wallSide] = 'door';
    for (const k of ws) if (sides[k] === 'rail') sides[k] = 'wall';
    for (const n of [layout.segs[i - 1], layout.segs[i + 1]]) if (n && n.kind === 'run') { const t = touches(bb, boundsOf(n.r)); if (t) sides[t] = 'open'; }
    return { sides };
  };
  layout.segs.forEach((s0, i) => {
    if (s0.kind === 'floor') return;
    const s = { ...s0, ...(wallSeg(s0, i) || {}) };
    const w0 = ctx.warnings.length;
    if (s.kind === 'run') {
      const isLast = s0 === runs[runs.length - 1];
      const prev = layout.segs[i - 1];
      const next = layout.segs[i + 1];
      ctx.isLast = isLast;
      add(frameSegment(v, { ...s, hangTop: !!(prev && prev.kind === 'landing'), hangBottom: !!(next && next.kind === 'landing'), prevLand: prev && prev.kind === 'landing' ? prev.r : null, prevId: prev && prev.kind === 'landing' ? prev.id : null, nextId: next && next.kind === 'landing' ? next.id : null, nextLand: next && next.kind === 'landing' ? next.r : null }, deck, ctx), w0);
    } else {
      ctx.isLast = false;
      add(frameSegment(v, s, deck, ctx), w0);
    }
  });
  // Each return closes the gap from its post to the nearest landing post, measured face to face (often on an angle).
  for (const g of ctx.geom) for (const r of g.returns || []) {
    const lp = (ctx.landPosts || {})[r.landId] || [];
    let best = null;
    for (const p of lp) {
      const gx = Math.max(0, p.x0 - r.box.x1, r.box.x0 - p.x1), gy = Math.max(0, p.y0 - r.box.y1, r.box.y0 - p.y1);
      const d = Math.hypot(gx, gy);
      if (!best || d < best.d) best = { d, gx, gy };
    }
    if (best) { r.gap = Math.round(best.d * 16) / 16; r.angled = best.gx > 0.05 && best.gy > 0.05; }
  }
  if (railing === 'spindle') parts.push(...spindleParts(parts, ctx));
  // Bends in the round rail: where it changes from level to sloped, turns a corner, or turns into a return.
  const built = layout.segs.filter((s) => s.kind !== 'floor').length;
  const wallPieces = Object.values(ctx.wallSides).reduce((t, n) => t + n, 0);
  ctx.elbows = (built - 1) * (windowRail === 'wall' && backRail === 'wall' ? 1 : 2) + 2 * (ctx.returnsN || 0) + Math.max(0, wallPieces - 1) + (wallPieces ? 2 : 0); // plus one at each end of the wall rail, to turn it back to the wall
  if (ctx.wallRail) {
    const names = [...new Set(ctx.wallNames)];
    const win = names.includes('window wall');
    const gap = win ? Math.round((W - Math.max(...layout.segs.filter((s) => s.kind === 'run' && (s.dir === '+y' || s.dir === '-y')).map((s) => boundsOf(s.r).x1)) + K_POST) * 8) / 8 : null;
    ctx.wallGap = gap;
    ctx.wallNamesUsed = names;
    ctx.wallBrackets = Math.ceil(ctx.wallRail / 48) + names.length;
    ctx.warnings.push({ code: 'wall-rail', msg: `${(names.join(' and ')).replace(/^./, (c) => c.toUpperCase())}: the handrail on that side is fixed to the wall (${Math.round(ctx.wallRail / 12)} ft in all, ${ctx.wallBrackets} brackets). Every bracket must screw into a stud, no more than 48 in apart. The stud layout${win ? ', the window position' : ''} and anything on the wall (outlets, switches, pipes, trim) are not measured yet (UNVERIFIED): check that the rail line is clear before you buy.${win ? ` On the window wall the rail sits about ${gap} in outside the deck edge, behind the curb.` : ''}` });
  }
  if (framing === 'untreated') ctx.warnings.push({ code: 'untreated', msg: 'Untreated framing is only for a dry, protected indoor area. Every part within 6 in of the concrete stays pressure-treated (posts, sleepers, the toe and the low end of the last run), because concrete wicks moisture (IRC R317.1, not read: UNVERIFIED). Wipe up water dripping off the car so it does not sit under the ramp. Keep galvanized or stainless fasteners: they also touch treated wood.' });
  return { parts, hardware: hardwareFrom(ctx, deck), deck, ctx };
}

function hardwareFrom(ctx, deck) {
  const screws = ctx.boardJoistCrossings * deck.screwsPerCrossing;
  const sp = ctx.spindleScrews || 0;
  const same = deck.screw === 'deckScrew';
  return [
    { key: deck.screw, qtyUnits: screws + (same ? sp + (ctx.extraDeckScrews || 0) : 0), why: `${screws} screws: 2 where each deck board crosses each joist${same && sp ? `, plus ${sp} for the spindles (2 at each end)` : ''}${same && ctx.extraDeckScrews ? `, plus ${ctx.extraDeckScrews} for the toe splice blocks` : ''}` },
    ...((sp || ctx.extraDeckScrews) && !same ? [{ key: 'deckScrew', qtyUnits: sp + (ctx.extraDeckScrews || 0), why: `${sp + (ctx.extraDeckScrews || 0)} deck screws: 2 at each end of each spindle, and 8 per toe splice block` }] : []),
    { key: 'hanger', qtyUnits: ctx.hangers, why: `${ctx.hangers} hangers: each run joist end that meets a landing` },
    { key: 'hangerNail', qtyUnits: ctx.hangers * 8, why: `${ctx.hangers * 8} hanger nails: 4 into the landing and 4 angled through the joist, per hanger (check the label on the hanger)` },
    { key: 'bolt', qtyUnits: ctx.bolts, why: `${ctx.bolts} bolts, 6 in long: 2 through each post and the outer joist beside it (5 in of wood)` },
    { key: 'bolt8', qtyUnits: ctx.bolts8, why: `${ctx.bolts8} bolts, 8 in long: 2 through ply, post and ply at each end of every beam, and through each middle post (6-1/2 in of wood plus washer and nut)` },
    { key: 'nut', qtyUnits: ctx.bolts + ctx.bolts8, why: '1 nut per bolt' },
    { key: 'washer', qtyUnits: ctx.bolts + ctx.bolts8, why: '1 washer per bolt (nut side)' },
    { key: 'grk', qtyUnits: ctx.grk, why: `${ctx.grk} structural screws, 4 in: rims into joist ends, curbs into posts, spindle rails, blocks` },
    { key: 'grk8', qtyUnits: ctx.grk8, why: `${ctx.grk8} structural screws, 8 in: down through each joist into each beam (5-1/2 in joist), and down through each curb and the deck into the joist below (6-1/2 in)` },
    { key: 'rail', qtyUnits: Math.ceil((ctx.railLen + ctx.wallRail) / 120), why: `${Math.round((ctx.railLen + ctx.wallRail) / 12)} ft of handrail${ctx.wallRail ? ` (${Math.round(ctx.wallRail / 12)} ft of it on the wall)` : ''}; each 10-1/2 ft piece gives about 10 ft after joining` },
    { key: 'holdDown', qtyUnits: ctx.holdDowns, why: `${ctx.holdDowns} hold-downs: one at every handrail post, so a 200 lb push on the rail cannot pry the post loose` },
    { key: 'railCap', qtyUnits: 4 * Math.max(1, ctx.runLines.length), why: 'End caps for every rail end (no sharp ends)' },
    { key: 'railElbow', qtyUnits: ctx.elbows, why: `About ${ctx.elbows} bends: where the rail changes from level to sloped, turns a corner, or turns into a short return. Count them again when you dry-fit the rail` },
    { key: 'railSleeve', qtyUnits: Math.max(0, Math.ceil((ctx.railLen + ctx.wallRail) / 120) - 2 * ctx.runLines.length), why: 'Splice sleeves where two rail pieces join' },
    { key: 'bracket', qtyUnits: ctx.brackets + (ctx.wallBrackets || 0), why: `${ctx.brackets} brackets: one at every handrail post${ctx.wallBrackets ? `, plus ${ctx.wallBrackets} on the wall (into studs, 48 in apart or less)` : ''}` },
    { key: 'grip', qtyUnits: Math.ceil(ctx.gripLen), why: `${Math.round(ctx.gripLen / 12)} ft of grip strip: one strip across the ramp every foot, two on each landing` },
    { key: 'copper', qtyUnits: 1, why: 'Brush on every cut end of treated wood' },
    { key: 'toeRamp', qtyUnits: 1, why: 'Smooth step-free join between ramp end and floor' },
    { key: 'light', qtyUnits: 1, why: 'Light over the ramp' },
  ];
}

/* ---------------- Cut list optimizer ---------------- */

/**
 * Pack pieces into stock boards. pieces: [{label, len, qty, stock, width?}]
 * Returns boards: [{stock, length, priceKey, cuts:[{label,len}], waste}]
 * Uses first-fit decreasing, then shrinks each board to the shortest stock that holds its cuts.
 * kerf is lost for every cut.
 */
export function packCuts(pieces, kerf = 0.125) {
  const out = [];
  const byStock = {};
  for (const p of pieces) {
    (byStock[p.stock] = byStock[p.stock] || []);
    for (let i = 0; i < p.qty; i++) byStock[p.stock].push({ label: p.label, len: p.len, name: p.name, taper: p.taper });
  }
  for (const [stock, list] of Object.entries(byStock)) {
    const lens = Object.keys(STOCK[stock].lengths).map(Number).sort((a, b) => a - b);
    const maxL = lens[lens.length - 1];
    list.sort((a, b) => b.len - a.len);
    const bins = [];
    for (const pc of list) {
      if (pc.len > maxL) {
        // Too long for one board: needs a splice. Split into equal pieces that fit.
        const n = Math.ceil(pc.len / (maxL - kerf));
        const each = r16(pc.len / n);
        for (let k = 0; k < n; k++) placePiece(bins, { ...pc, len: each, label: pc.label + '-' + (k + 1), spliced: true }, maxL, kerf);
        continue;
      }
      placePiece(bins, pc, maxL, kerf);
    }
    for (const bn of bins) {
      const used = bn.cuts.reduce((s, c) => s + c.len, 0) + kerf * Math.max(0, bn.cuts.length - 1);
      const L = lens.find((l) => l >= used - 1e-9);
      out.push({ stock, length: L, priceKey: STOCK[stock].lengths[L], cuts: bn.cuts, used, waste: r16(L - used) });
    }
  }
  return out;
}

function placePiece(bins, pc, maxL, kerf) {
  let best = null, bestLeft = Infinity;
  for (const bn of bins) {
    const left = maxL - bn.used - kerf;
    if (pc.len <= left + 1e-9 && left - pc.len < bestLeft) { best = bn; bestLeft = left - pc.len; }
  }
  if (best) { best.cuts.push(pc); best.used += kerf + pc.len; }
  else bins.push({ cuts: [pc], used: pc.len });
}

/* ---------------- Costs ---------------- */

/** Build the shopping list lines (lumber from packed boards, hardware from counts). */
export function shoppingLines(boards, hardware, prices) {
  const lines = [];
  const count = {};
  for (const b of boards) count[b.priceKey] = (count[b.priceKey] || 0) + 1;
  for (const [key, qty] of Object.entries(count)) lines.push(lineFor(key, qty, prices, 'Lumber from the cut list'));
  for (const h of hardware) {
    if (!h.qtyUnits) continue;
    const it = prices.items[h.key];
    const qty = it && it.per ? Math.ceil(h.qtyUnits / it.per) : h.qtyUnits;
    lines.push(lineFor(h.key, qty, prices, h.why));
  }
  return lines;
}

export function lineFor(key, qty, prices, why = '') {
  const it = prices.items[key];
  if (!it) return { key, name: key, qty, unitPrice: 0, total: 0, missing: true, why };
  return { key, name: it.name, item: it.item, qty, unitPrice: it.price, total: Math.round(qty * it.price * 100) / 100,
    url: it.url, date: it.date, estimate: !!it.estimate, unknown: !!it.unknown, source: it.source, warn: it.warn, store: it.store || 'Lowe\'s Murfreesboro', why };
}

/** Totals: subtotal, contingency, tax. Unit price overrides come from `overrides` (key -> price). */
export function totals(lines, { taxRate = 9.75, contingency = 10, overrides = {} } = {}) {
  let sub = 0;
  const priced = lines.map((l) => {
    const unit = overrides[l.key] != null && overrides[l.key] !== '' ? Number(overrides[l.key]) : l.unitPrice;
    const total = Math.round(l.qty * unit * 100) / 100;
    sub += total;
    const typed = overrides[l.key] != null && overrides[l.key] !== '';
    return { ...l, unitPrice: unit, total, unknown: !!l.unknown && !typed };
  });
  sub = Math.round(sub * 100) / 100;
  const cont = Math.round(sub * contingency) / 100;
  const tax = Math.round((sub + cont) * taxRate) / 100;
  const grand = Math.round((sub + cont + tax) * 100) / 100;
  return { lines: priced, subtotal: sub, contingency: cont, tax, total: grand, unknownCount: priced.filter((l) => l.unknown).length, estimateCount: priced.filter((l) => l.estimate).length };
}
