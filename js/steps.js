import { fmtFtIn, fmtIn } from './geometry.js';
import { boundsOf } from './ramp.js';
import { SPINDLE } from './materials.js';
// Step-by-step build guides, generated from the same parts list as the cut list and shopping list.

export const TOOLS = {
  tape:   { name: 'Tape measure (25 ft)', why: 'Every measurement and mark.', sub: 'None. Must have.', get: 'Buy (~$10–20) or borrow.' },
  level:  { name: '4 ft level', why: 'Landings must be level; checks slope.', sub: 'A long straight board plus a short level.', get: 'Borrow from a neighbor or friend.' },
  square: { name: 'Speed square', why: 'Square cuts and marking the ramp angle.', sub: 'Any framing square.', get: 'Buy (~$10).' },
  circ:   { name: 'Circular saw with a sharp framing blade', why: 'All lumber cuts.', sub: 'Miter saw for short cuts; hand saw (slow).', get: 'Borrow or rent from a tool-rental store.' },
  ripguide: { name: 'Clamp-on straightedge (rip guide)', why: 'Long tapered rips for the toe joists.', sub: 'A straight 2x4 clamped down as a fence.', get: 'Make one from a straight board.' },
  drill:  { name: 'Drill/driver and impact driver', why: 'Driving screws; drilling bolt holes.', sub: 'One drill/driver does both, slower.', get: 'Borrow; Lowe\'s and rental stores rent them.' },
  bit12:  { name: '1/2 in drill bit, 8 in long or more', why: 'Holes for carriage bolts through post and rim (5 in thick).', sub: 'A 1/2 in auger bit.', get: 'Buy (~$10–20).' },
  socket: { name: '3/4 in socket and ratchet (or wrench)', why: 'Tightening 1/2 in bolts.', sub: 'Adjustable wrench.', get: 'Borrow.' },
  hammer: { name: 'Hammer', why: 'Seating carriage bolts; persuading boards.', sub: 'Rubber mallet.', get: 'Borrow.' },
  clamps: { name: 'Two bar clamps (24 in or longer)', why: 'Holding parts while you drill and screw.', sub: 'A second person.', get: 'Borrow or buy (~$20 each).' },
  chalk:  { name: 'Chalk line and a pencil', why: 'Marking the ramp outline on the floor.', sub: 'Painter\'s tape.', get: 'Buy (~$10).' },
  pry:    { name: 'Pry bar', why: 'Taking apart the old steps.', sub: 'Claw hammer.', get: 'Borrow.' },
  studfinder: { name: 'Stud finder', why: 'Finding the wall studs for the wall grab rail brackets.', sub: 'A small finish nail tapped in where the bracket will cover the hole.', get: 'Borrow or buy.' },
  hacksaw: { name: 'Hacksaw or metal-cutting blade, and a file', why: 'Cutting the steel handrail to length; smoothing ends.', sub: 'Pipe cutter.', get: 'Buy (~$15).' },
  brush:  { name: 'Cheap paint brush', why: 'Wood preservative on every cut end.', sub: 'Rag.', get: 'Buy.' },
  sawhorses: { name: 'Two sawhorses', why: 'Safe cutting height.', sub: 'Two buckets and a sheet of plywood.', get: 'Borrow.' },
  safety: { name: 'Safety glasses, ear protection, dust mask, gloves', why: 'Treated wood dust and saw noise.', sub: 'None. Must have.', get: 'Buy (~$25 total).' },
  stud:   { name: 'Stud finder', why: 'Only if a pro says to tie the landing to the wall.', sub: 'Knock-and-nail test.', get: 'Borrow.' },
  hammerDrill: { name: 'Hammer drill and the masonry bit the lift manual names (lift only)', why: 'Anchor holes, only after the slab check.', sub: 'None.', get: 'Rent from a tool-rental store.' },
  dolly:  { name: 'Appliance dolly (lift only)', why: 'Moving heavy lift parts.', sub: 'More helpers.', get: 'Rent.' },
};

/** Picture specs are drawn by draw.js: { kind, ...params }. */
function step(o) { return { parts: [], hardware: [], tools: [], twoPeople: false, safety: [], permit: false, electrician: false, ...o }; }

/** Wood ramp guide, with every number taken from the plan. plan = computePlan(...) for the ramp option. */
export function rampSteps(plan, deckLabel) {
  const v = plan.v;
  const segs = plan.access.segs.filter((s) => s.kind !== 'floor');
  const geom = plan.geom || [];
  const G = (id) => geom.find((g) => g.id === id);
  const byLabel = (prefix) => plan.parts.filter((p) => p.label.startsWith(prefix + '-'));
  const ref = (p) => ({ label: p.label, name: p.name, qty: p.qty, len: p.len });
  const L = fmtFtIn;
  const slope = plan.access.slope;
  const angle = (Math.atan(1 / slope) * 180) / Math.PI;
  const deckId = plan.deckId;
  const untreatedFraming = plan.parts.some((p) => p.stock === '2x6U');
  const S = [];

  S.push(step({ id: 'plan', title: 'Before you start', picture: { kind: 'checklist' },
    words: [
      'Read all the steps once, start to finish, before you buy anything.',
      'Call Rutherford County Building Codes (615-898-7734). Ask whether a ramp inside an attached garage needs a permit, and whether they will inspect the frame.',
      'Go to the Measure screen and tape every measurement that is not confirmed yet. The cut list stays locked until you do.',
      'Print this packet. Keep the material list and the cut list with you at the store and at the saw.',
      'Line up a helper for every step marked "Two people".',
      'Plan for the house door being blocked: from the time the old steps come out until the top landing is built and decked, nobody uses this door.',
      `Work in this order: mark the floor, cut everything, build the top landing, then each part going down the ramp (${segs.map((s) => s.id).join(', ')}), then deck boards, curbs, handrails, grip strips.`,
    ],
    tools: ['tape'], safety: ['read'], permit: true,
    check: 'I called Rutherford County Building Codes (615-898-7734), I know if a permit is needed, and every measurement is confirmed.' }));

  S.push(step({ id: 'remove', title: 'Take out the old steps', picture: { kind: 'removeSteps' },
    words: [
      'Lock the house door from the inside, or put a sign on it, so nobody steps out onto a drop.',
      'The old steps are not fastened down. With a helper, lift them straight up and carry them away.',
      'Sweep the floor where they stood. Look for anything stuck to the floor and pry it off gently. Do not chip the epoxy.',
      `Measure from the floor to the top of the door threshold right at the door. Write it down. It must be ${fmtIn(v.rise)}. If it is off by more than 1/8 in, stop and change the rise on the Measure screen first: every height in this packet comes from it.`,
    ],
    tools: ['pry', 'tape', 'safety'], twoPeople: true, safety: ['gloves', 'fall'],
    check: `The old steps are out and the rise at the door measures ${fmtIn(v.rise)}.` }));

  const W = v.garageWidth, nw = v.notchWidth;
  const rows = plan.access.segs.map((s) => {
    const b = boundsOf(s.r);
    return [s.id, s.label, `${L(b.y0)} to ${L(b.y1)}`, `${L(Math.max(0, b.x0 - nw))} to ${L(b.x1 - nw)}`, `${L(W - b.x1)} to ${L(W - b.x0)}`];
  });
  S.push(step({ id: 'floor', title: 'Mark the ramp on the floor', picture: { kind: 'floorLayout' },
    words: [
      'Every number in the table is to the OUTSIDE of the posts, the full space each part takes up.',
      'For each part, measure out from the back wall and from the house-door wall (the wall the door is in) at two places, and make a pencil mark at each corner.',
      'Snap a chalk line between the marks. Mark the part name (L0, R1 …) inside each box.',
      'Check that each box is square: measure both diagonals. They should match within 1/4 in.',
      'Check the window-wall column as a second check. If a number is off by more than 1/2 in, re-measure the room before you go on.',
      'Lay a 4 ft level on the floor along each box. Where the ramp ends (the BOTTOM box), note any slope in the floor. If the floor drops more than 1/4 in there, enter the drop on the Measure screen.',
      'Do not drill or nail into the floor. This ramp stands on its own and is held together by its frame.',
    ],
    table: { head: ['Part', 'What', 'From the back wall', 'From the house-door wall', 'From the window wall'], rows },
    tools: ['tape', 'level', 'chalk', 'square'], safety: ['nodrill'],
    check: 'Every box is on the floor, square (diagonals within 1/4 in), and matches the table.' }));

  const toe = geom.find((g) => g.sFlat != null);
  S.push(step({ id: 'cut', title: 'Cut and label every part', picture: { kind: 'cutting' },
    words: [
      'Use the printed cut list. Cut one board at a time, pieces left to right, as drawn. Each cut allows 1/8 in for the blade.',
      'Write the part label (for example R1-J) on each piece in pencil, on the face that will be hidden.',
      `Ramp joists (the parts labeled R…-J): cut both ends at ${angle.toFixed(1)}° from square, so the end is plumb (straight up and down) when the joist slopes 1 in every ${slope} in. Lay the joist flat and mark a line across its wide face ${angle.toFixed(1)}° off square with a speed square (a drop of ${fmtIn(Math.round(5.5 / slope * 16) / 16)} across the 5-1/2 in face). Keep the saw blade straight up (0° bevel) and cut on the line, or use a miter saw set to ${angle.toFixed(1)}°. Cut one, hold it in place, check, then use it as a pattern for the rest.`,
      ...(toe ? [`Tapered toe pieces (${toe.id}-T): mark the tall end ${fmtIn(toe.zTop - toe.sFlat / toe.slope - toe.deckThick)} and the thin end ${fmtIn(Math.max(0.125, toe.toeLowH))} on the board, snap a line between them, clamp a straight board as a fence and rip along the line. Rip one, check it on the floor, then copy it.`] : []),
      'Posts: cut each post square to its listed length. The posts are cut long enough to carry the handrail. Do not trim them shorter.',
      plan.parts.some((p) => /GC|^2x6$/.test(p.stock) || p.stock === 'deck') ? 'Brush wood preservative on every cut end and ripped face of TREATED wood (posts, beams, sleepers, toe pieces and any treated 2x6). Let it dry before you assemble.' : 'No preservative is needed on untreated wood.',
      ...(untreatedFraming ? ['Keep untreated and treated pieces apart and labeled. Untreated wood only goes where the cut list says "UNTREATED".'] : []),
    ],
    parts: plan.parts.map(ref), hardware: [{ key: 'copper', qty: 1 }],
    tools: ['circ', 'ripguide', 'square', 'tape', 'sawhorses', 'brush', 'clamps', 'safety'], safety: ['eyes', 'ears', 'mask'],
    check: 'Every part on the cut list is cut, labeled, and its treated ends are brushed with preservative.' }));

  for (const s of segs) {
    const g = G(s.id);
    const parts = [...byLabel(s.id)].filter((p) => !p.label.endsWith('-D') && !/-C(R\d+)?$/.test(p.label));
    if (s.kind === 'landing' && g) {
      const linePos = Array.from({ length: g.nLines }, (_, k) => L(g.lineX ? g.lineX[k] : k * g.lineGap));
      const joistPos = Array.from({ length: g.nJ }, (_, k) => L((k * (g.dy - 1.5)) / (g.nJ - 1)));
      S.push(step({ id: 'frame-' + s.id, title: `Build the ${s.label.toLowerCase()} (${s.id})`, picture: { kind: 'landingFrame', seg: s.id },
        words: [
          `Build the joist box on the floor first. Stand the two rim joists (${s.id}-R, ${L(g.dy)} long) on edge, ${L(g.dx)} apart outside to outside.`,
          `Put the ${g.nJ} joists (${s.id}-J, ${L(g.dx - 3)} long) between the rims, so the box measures ${L(g.dx)} outside to outside. Measured from one end of the rim, the near edge of each joist sits at ${joistPos.join(', ')} (the first and last joists are flush with the rim ends). Mark these on both rims first.`,
          'Drive 2 structural screws through the rim into the end of every joist. Measure both diagonals of the box: when they match, the box is square.',
          `Mark each post ${L(g.beamTop)} up from its bottom end. That mark is the TOP of the beam. Every post is ${L(g.fullPost)} long${g.wallPost ? `, except ${g.shortPosts.length === 1 ? 'the one' : `the ${g.shortPosts.length}`} against the ${[...(g.isTop ? ['house wall'] : []), ...(g.walls || []).map((w) => w.name)].join(' and ')} (${s.id}-PW, pale in Picture 2). The handrail on ${g.walls && g.walls.length ? 'the wall side screws to the wall' : 'that side is not needed'}, so ${g.shortPosts.length === 1 ? 'that post only holds' : 'those posts only hold'} up the beam: ${L(g.joistTop)} long, flush with the joist tops, with no hold-down or blocking` : ''}.`,
          `There ${g.nLines === 1 ? 'is 1 beam line' : `are ${g.nLines} beam lines`}, at ${linePos.join(', ')} from the ${g.isTop ? 'house wall' : 'outside face of the left rim in Picture 2'} to the center of each line. Each line has one post at each side of the box, just outside the outer joists.`,
          `For each beam line: stand its two posts on their floor marks, clamp one beam ply (${s.id}-B) to each face of the two posts with its top on the marks, check it is level, then drill two 1/2 in holes through ply, post and ply at each post and bolt them (washer under each nut).`,
          ...(g.middlePosts ? [`Stand a middle post (${s.id}-PM, as tall as the beam top) at the middle of each ${g.midAll ? '' : 'inside '}beam, between its two plies, so both plies sit against it. Bolt through ply, post and ply with 2 of the 8 in bolts.`] : []),
          `With your helper, lift the joist box onto the beams so the outer joists sit tight against the posts. The top of the joists must be ${fmtIn(g.joistTop)} above the floor${g.isTop ? `, so the finished deck is ${fmtIn(g.z)}: level with the threshold` : ''}.`,
          'Check level in both directions. Shim nothing: if it is not level, loosen the beam bolts, move the plies and re-tighten.',
          ...((g.walls || []).some((w) => w.side === '-y') ? ['BACK WALL: the box stands 1/2 in off the back wall, not touching it. Drill and bolt the wall-side posts to the outer joist BEFORE you push the frame back, with the bolt heads on the wall side, then slide it back until the posts are 1/2 in from the wall. The bolt heads stick out about 1/4 in, so they end up just short of the wall: they must not press on it.'] : []),
          'Bolt every post to the outer joist next to it with 2 of the 6 in bolts. Then drive 2 of the 8 in structural screws straight down through each joist into each beam it crosses.',
          `At every ${g.wallPost ? 'full-height (handrail) ' : ''}post, fit a blocking piece (${s.id}-BK) between the outer joist and the next joist. The hold-down (Simpson DTT2Z) ties the post to that blocking. STOP before installing it: its exact position is not settled for this ramp (see the pro check list). Have the building official or an engineer tell you where it goes, and follow the instructions printed in its package.`,
        ],
        table: { head: ['What', 'Size or height'], rows: [
          ['Deck top (finished)', fmtIn(g.z)], ['Joist top', fmtIn(g.joistTop)], ['Beam top', fmtIn(g.beamTop)], ['Post length (floor to rail top)', L(g.fullPost)],
          ['Joist box (outside)', `${L(g.dx)} × ${L(g.dy)}`], ['Joists', `${g.nJ}, about ${fmtIn(g.spacing)} apart`], ['Beam lines', `${g.nLines}, ${L(g.lineGap)} apart`]] },
        parts: parts.map(ref), hardware: [{ key: 'bolt', qty: '2 per post (post to outer joist)' }, { key: 'bolt8', qty: '2 at each beam end, 2 per middle post' }, { key: 'nut', qty: '1 per bolt' }, { key: 'washer', qty: '1 per bolt' }, { key: 'grk', qty: '2 per joist end (rim)' }, { key: 'grk8', qty: '2 per joist at each beam' }, ...(g.sFlat != null ? [{ key: 'deckScrew', qty: '8 per toe splice block' }] : []), { key: 'holdDown', qty: 'one per post' }],
        tools: ['drill', 'bit12', 'socket', 'hammer', 'level', 'clamps', 'tape', 'square'], twoPeople: true, safety: ['eyes', 'pinch'],
        check: `The landing is level both ways, the joist tops are ${fmtIn(g.joistTop)} above the floor, and every post is bolted and has its hold-down.` }));
    } else if (g) {
      const postRows = g.posts.map((p) => {
        const ln = g.lines.find((l) => Math.abs(l.s - p.s) < 0.01);
        const under = !ln ? 'handrail post only' : ln.type === 'beam' ? `beam: upper ply top at ${fmtIn(ln.beamTopUp ?? ln.beamTop)}, lower ply top at ${fmtIn(ln.beamTopDown ?? ln.beamTop)}` : ln.type === 'block' ? `block under each joist, ${fmtIn(ln.blockH ?? ln.joistBottom)} tall` : ln.type === 'sleeper' ? 'joists rest on the floor sleeper' : 'none';
        return [p.label, L(p.s), g.wallLocal ? `car side ${L(p.h)}; ${g.wallName} side ${p.wallH ? `${L(p.wallH)} (${p.label}W, flush with the joist tops)` : 'none'}` : L(p.h), fmtIn(g.zTop - p.s / slope), under];
      });
      for (const r of g.returns || []) postRows.push([r.label, `${L(r.s0 + g.post / 2)} (${r.end} corner)`, `car side only ${L(r.h)}`, fmtIn(r.end === 'top' ? g.zTop : g.zBot), 'return post: closes the landing edge beside the run']);
      const check24 = (48 / slope);
      S.push(step({ id: 'frame-' + s.id, title: `Build ${s.label.toLowerCase()} (${s.id})`, picture: { kind: 'runFrame', seg: s.id },
        words: [
          `This run goes down 1 in for every ${slope} in along the floor. Its deck starts at ${fmtIn(g.zTop)} at the top and ends at ${fmtIn(g.zBot)}.`,
          `On the floor, mark the post centers along both long sides of the ${s.id} box, measured from the top end (the landing side). The table lists them.`,
          ...(g.lines.some((l) => l.type === 'beam') ? [] : ['This run has no beams: its joists sit on blocks and the floor sleeper, and the posts carry the handrail.']),
          ...(g.lines.some((l) => l.type === 'beam') ? [`Stand each pair of posts. Each beam has two plies at slightly different heights, because the joists slope: the up-ramp ply sits a little higher. Mark both ply tops on the posts (the table gives each), clamp each ply to its face of the pair with its top on its marks, check each is level side to side, then drill and bolt them like the landing beams. The joists rest on the down-ramp edge of each ply.`] : ['Stand the posts on their marks and brace them plumb.']),
          ...(g.hangTop ? [`Fasten a joist hanger to the face of the landing above for each of the ${g.nJ - (g.cutOuter || []).length} joists that hang on it, ${fmtIn(g.spacing)} apart center to center, nailing it with 4 hanger nails into the landing (see the label on the hanger). Each joist top must be flush with the landing joist tops.`] : []),
          ...((g.cutOuter || []).length ? [`One outer joist (${s.id}-JP) does NOT get a hanger: a landing post stands where it would hang. Cut it ${L(g.overlapTop)} shorter (the cut list has it), butt its top end against that post, and stand its support block (${s.id}-JK) under the end, tight against the post. Drive 2 structural screws at an angle through the joist end into the post, and toe-screw the block to the joist and the post.`] : []),
          `Joist positions across the run, measured from the deck edge on the ${g.wallLocal === 'low' ? 'wall' : 'left (as you face down the ramp)'} side to the near edge of each joist: ${Array.from({ length: g.nJ }, (_, k) => L(k * g.spacing)).join(', ')}. The two outer joists sit flush with the deck edges, ${L(g.wd)} apart outside to outside, tight against the posts.`,
          `Set the ${g.nJ - (g.cutOuter || []).length} other joists (${s.id}-J) in the hangers and across the supports. Then drive the 4 joist nails at an angle through the joist into the landing, as the hanger label shows.`,
          ...(g.hangBottom ? ['At the bottom end, the joists hang from the next landing in the same way: build that landing before you fix these ends, or hold them on a temporary support.'] : []),
          ...(g.lines.some((l) => l.type === 'block') ? [`Where the table says "block", stand a ground-contact block under every joist and toe-screw it to the joist. The block height in the table is its down-ramp side: the joist rests on that edge.`] : []),
          ...(g.sFlat != null ? [`Near the bottom, the joists get too low for 2x6. Lay the flat sleeper (${s.id}-S) on the floor so its down-ramp edge is ${L(g.sFlat)} from the top end: the 2x6 joist ends rest on it. Stand the tapered toe pieces (${s.id}-T) on the FLOOR, not on the sleeper, each tight against the end of its joist, and join each toe to its joist with a splice block (${s.id}-SP). Rip each splice block to 5-1/2 in tall first, so its top is flush with the joist top and its bottom stays off the floor, and fasten it with 8 deck screws (2-1/2 in): 4 into the joist and 4 into the toe. A 4 in screw is too long here: it would come out the far side.`] : []),
          ...(g.wallName === 'back wall' ? ['BACK WALL: this run stands 1/2 in off the back wall. Bolt the wall-side posts to the outer joist before you push the frame back, bolt heads toward the wall.'] : []),
          'Bolt each post to the outer joist beside it with 2 of the 6 in bolts. Where there is a beam, drive 2 of the 8 in structural screws straight down through each joist into it.',
          ...((g.returns || []).length ? [`Return post${g.returns.length > 1 ? 's' : ''} (${g.returns.map((r) => r.label).join(', ')}): the landing at the ${[...new Set(g.returns.map((r) => r.end))].join(' and ')} end is wider than this run, so its edge beside the run would be open. Stand a full-height post against the outside face of this run's car-side outer joist, 2 in clear of the landing${(g.overlapTop || 0) > 0 ? "'s post strip" : ''} (the table gives its mark), so the joist hanger fits between them. Bolt it to that joist with 2 bolts. A short curb and a short piece of handrail later close the gap to the landing's corner post; that piece often runs on a slight angle, so dry-fit it.`] : []),
          `Fit blocking (${s.id}-BK) at every post, like the landing. Hold the hold-downs until their position is settled (see the landing step).`,
          `Check the slope: set the 4 ft level on the joists, along the run, with its low end on a ${fmtIn(check24)} block. The bubble should be centered. Steeper than that is not allowed.`,
        ],
        table: { head: ['Post', 'From the top end', g.wallLocal ? 'Post length (each side)' : 'Post length', 'Deck height there', 'Under the joists'], rows: postRows },
        parts: parts.map(ref), hardware: [{ key: 'hanger', qty: 'one per joist end at a landing' }, { key: 'hangerNail', qty: '8 per hanger' }, { key: 'bolt', qty: '2 per post (post to outer joist)' }, { key: 'bolt8', qty: '2 at each beam end' }, { key: 'nut', qty: '1 per bolt' }, { key: 'washer', qty: '1 per bolt' }, { key: 'grk8', qty: '2 per joist at each beam' }, ...(g.sFlat != null ? [{ key: 'deckScrew', qty: '8 per toe splice block' }] : []), { key: 'holdDown', qty: 'one per post' }],
        tools: ['drill', 'bit12', 'socket', 'level', 'clamps', 'tape', 'square'], twoPeople: true, safety: ['eyes', 'pinch'],
        check: `The 4 ft level with a ${fmtIn(check24)} block under its low end reads level on the joists, and every joist sits fully in its hanger.` }));
    }
  }

  const isTrex = deckId === 'trex', isUntreated = deckId === 'untreated';
  S.push(step({ id: 'deck', title: `Lay the deck boards (${deckLabel})`, picture: { kind: 'decking' },
    words: [
      'Start at the top landing, against the house wall, and work down the ramp.',
      `First board: hold it against the threshold. Its top must be no more than 1/2 in below the top of the threshold, and never above it.`,
      'Boards go ACROSS the ramp (at right angles to the joists). On the landings they run the same way as the rim joists.',
      isTrex ? 'Leave a 3/16 in gap between Trex boards (a 3/16 in drill bit makes a good spacer). Trex boards are not strong enough to span more than 16 in; here the joists are 12 in apart.' : 'Leave a 1/8 in gap between boards (a 16d nail makes a good spacer).',
      isUntreated ? 'Lay each untreated 2x6 bark side up (look at the end grain: the rings should curve like a frown). Use 3 in screws.' : 'Screw heads go flush with the surface, never sticking up.',
      'Two screws where every board crosses every joist, 3/4 in in from each edge of the board. Drill a small pilot hole for any screw within 2 in of a board end.',
      'Boards end flush with the outside of the outer joists. Trim the last board on each part to fit.',
    ],
    parts: plan.parts.filter((p) => p.label.endsWith('-D')).map(ref), hardware: [{ key: isTrex ? 'trexScrew' : isUntreated ? 'deckScrew3' : 'deckScrew', qty: '2 per board per joist' }],
    tools: ['drill', 'tape', 'square'], safety: ['eyes'],
    check: 'No board rocks, no screw head sticks up, the gaps are even, and the top landing meets the threshold with a 1/2 in lip or less.' }));

  S.push(step({ id: 'curbs', title: 'Add the curbs', picture: { kind: 'curb' },
    words: [
      'A curb is a 2x6 standing on edge on top of the deck boards, along each open side. It stops a cane tip or walker foot from sliding off the edge.',
      'Set each curb flush with the outside edge of the deck, tight against the posts.',
      'Drive 2 of the 4 in structural screws through the curb into each post. Then drive one 8 in structural screw straight down through the top edge of the curb and the deck into the outer joist every 16 in (the curb and deck are 6-1/2 in thick, so a 4 in screw is too short).',
      ...(() => { const t = geom.find((g) => g.kind === 'run' && g.sFlat != null); if (!t) return []; const len = Math.max(0, (2 - (t.toeLowH || 0)) * slope); return len > 0 ? [`At the bottom of ${t.id}, where the toe is less than 2 in tall (the last ${L(len)} of the run), an 8 in screw would go through to the floor. There, skip the long screws: drive 2-1/2 in deck screws at a steep angle through the inside face of the curb into the deck boards, every 8 in.`] : []; })(),
      'Where two curbs meet at a landing corner, butt them tight and screw them together.',
      `Curbs on a ramp run slope with the ramp. Where a run curb butts against a landing curb or a post, cut its end ${angle.toFixed(1)}° off square (the same cut as the ramp joists) so it closes tight.`,
    ],
    parts: plan.parts.filter((p) => /-C(R\d+)?$/.test(p.label)).map(ref), hardware: [{ key: 'grk', qty: '2 per post' }, { key: 'grk8', qty: '1 every 16 in' }],
    tools: ['drill', 'clamps', 'tape'], safety: ['eyes'],
    check: 'Every open edge has a curb, and none of them moves when you kick it.' }));

  const spindleParts = plan.parts.filter((p) => /-SB(R\d+)?$/.test(p.label));
  if (spindleParts.length) {
    const spRows = spindleParts.map((sb) => {
      const seg = sb.label.replace(/-SB(R(\d+))?$/, (m, r, k) => (r ? ` return ${k}` : ''));
      const tr = plan.parts.find((p) => p.label === sb.label.replace('-SB', '-TR'));
      const per = Number((sb.name.match(/(\d+) per space/) || [])[1]) || 0;
      const gap = per ? (tr.len - per * SPINDLE.width) / (per + 1) : 0;
      return [seg, String(tr.qty), L(tr.len), String(per), `about ${fmtIn(Math.round(gap * 8) / 8)}`];
    });
    S.push(step({ id: 'spindles', title: 'Build the spindle railing', picture: { kind: 'spindle' },
      goal: `Fill every open side between the posts with a wood railing: a 2x4 rail near the deck, a 2x4 rail ${SPINDLE.top} in up, and 2x2 spindles less than 4 in apart. It keeps a foot, cane or walker leg from going over the edge. The round handrail still goes on in the next step: it is the part people hold.`,
      words: [
        `On each post, on the side facing the space you are filling, make two marks measured straight up from the deck surface right beside the post: ${SPINDLE.bottom} in (the BOTTOM of the bottom rail) and ${SPINDLE.top} in (the TOP of the top rail).`,
        'Measure each space between two posts at the lower mark and at the upper mark. Cut a bottom rail (…-BR) and a top rail (…-TR) to fit each space snugly. The table gives the planned length; your tape wins.',
        `On a ramp run the rails slope with the ramp. Cut both rail ends at ${angle.toFixed(1)}° from square so they sit tight against the posts.`,
        'Stand each rail on edge between the posts, its outside face flush with the outside face of the posts. Clamp it on the marks. Drill pilot holes, then drive 2 structural screws at an angle through each rail end into the post.',
        `Cut the spindles (…-SB) ${L(SPINDLE.top - SPINDLE.bottom)} long. On a ramp run cut both ends at ${angle.toFixed(1)}° so each spindle stands straight up (plumb) when its ends are in line with the sloped rails.`,
        'Cut a spacer block as wide as the gap in the table. Start at one post: hold the spacer against the post, set the first spindle against it on the INSIDE face of both rails (the deck side), its top flush with the top of the top rail. With the rails flush to the outside of the posts, the rails and spindles together are thinner than a post, so the railing stays inside the line of the posts: it takes no room from the walkway or the car.',
        'Check the spindle is plumb with a level, then drill 2 pilot holes at each end (about 3/4 in from the ends) and drive 2 deck screws into each rail. Move the spacer and repeat across the space.',
        'At the end of each space the last gap should match the spacer within about 1/4 in. If not, loosen the last few and spread the difference.',
        'Treated wood: brush preservative on every cut end before you screw it on.',
      ],
      table: { head: ['Part', 'Spaces between posts', 'Rail length (planned)', 'Spindles per space', 'Gap between spindles'], rows: spRows },
      parts: plan.parts.filter((p) => /-(TR|BR|SB)(R\d+)?$/.test(p.label)).map(ref),
      hardware: [{ key: 'grk', qty: '2 at each end of each rail' }, { key: 'deckScrew', qty: '2 at each end of each spindle' }],
      tools: ['circ', 'square', 'drill', 'level', 'clamps', 'tape', 'brush'], safety: ['eyes', 'ears'],
      check: 'A 4 in block will not pass through any gap: between spindles, between a spindle and a post, or under the bottom rail. Every spindle is plumb and every rail is tight.' }));
  }

  const wallRail = plan.parts.some((p) => /-P\d*W$|-PW$/.test(p.label));
  const wallNames = [...new Set(geom.flatMap((g) => [g.wallName, ...(g.walls || []).map((w) => w.name)]).filter(Boolean))];
  const hasReturns = geom.some((g) => (g.returns || []).length);
  S.push(step({ id: 'rails', title: 'Put up the handrails', picture: { kind: 'handrail' },
    words: [
      `On every post, measure ${fmtIn(v.handrailHeight)} straight up from the deck surface right beside the post. Mark it. That mark is the TOP of the rail.`,
      'Hold a bracket so the rail will sit on the mark, and screw the bracket to the post.',
      'Lay the round rail in the brackets. Where two pieces meet in a straight line, slide a splice sleeve in and push both ends together. Where the rail bends (level to sloped, around a corner, or into a short return), join the two pieces with an adjustable elbow fitting set to the angle, and screw it tight.',
      'At the bottom, end the rail on posts AT the last post: cut it with a hacksaw just past that post\'s bracket, file the cut smooth and push on an end cap. A rail end should finish at a post or turn back to a wall so a sleeve or bag strap cannot catch on it (IRC R311.7.8.4 for stairs; for ramps UNVERIFIED).',
      wallRail ? `Screw each bracket strap closed around the rail. Rails on posts go on the car side of every run and landing${wallNames.includes('back wall') ? '' : ', and on the back-wall side of the landings and ramp run 1'}.` : 'Screw each bracket strap closed around the rail. Rails go on both sides of every run and landing.',
      ...(hasReturns ? ['Where a landing is wider than the run next to it, the car-side rail turns the corner: run a short piece of rail from the return post to the landing corner post, with a bracket on each, so the landing edge has a rail all the way.'] : []),
      ...(wallRail ? [
        `WALL GRAB RAIL: along the ${wallNames.join(' and the ')} the rail screws to the wall, not to posts${wallNames.length > 1 ? '. It is one rail that turns the back corner of the garage' : ''}.`,
        'Find every stud along that wall with a stud finder and mark each one. Confirm each with a small finish nail where the bracket will hide the hole. Every bracket screw must go into a stud.',
        `Snap or mark the rail line on the wall ${fmtIn(v.handrailHeight)} above the deck: level beside each landing, and sloping with the ramp beside each run, 1 in for every ${slope} in. Measure up from the edge of the deck nearest the wall at both ends of each part, then join the marks.`,
        `STOP if the line crosses ${wallNames.includes('window wall') ? 'the window or its trim, ' : ''}an outlet, switch, pipe or anything else on the wall, or if a stretch has no stud for more than 48 in. Do not hang a bracket on drywall alone. Re-measure and ask before going on.`,
        'Put a bracket on a stud at each end and at studs in between, no more than 48 in apart, using the screws in the bracket package. Lay the rail in and run it 12 in past the bottom of the ramp. At both ends of the wall rail, fit an elbow and a short piece so the end turns back and stops against the wall.',
      ] : []),
    ],
    hardware: [{ key: 'rail', qty: 'see list' }, { key: 'railSleeve', qty: 'one per joint' }, { key: 'railElbow', qty: 'one per bend' }, { key: 'railCap', qty: 'one per rail end' }, { key: 'bracket', qty: wallRail ? 'one per handrail post, plus the wall brackets' : 'one per post' }],
    tools: ['drill', 'hacksaw', 'level', 'tape', ...(wallRail ? ['studfinder'] : [])], twoPeople: true, safety: ['eyes', 'gloves'],
    check: `The rail top is ${fmtIn(v.handrailHeight)} above the deck at every post. Lean hard on it at its weakest spot: it does not move. Every end is smooth and capped.` }));

  S.push(step({ id: 'grip', title: 'Grip strips, bottom transition and light', picture: { kind: 'grip' },
    words: [
      'Clean the deck. Cut grip strip pieces as long as the ramp is wide.',
      'Stick one across the ramp every 12 in on the runs, and two on each landing. Press them down hard.',
      'At the bottom, put the rubber threshold ramp where the deck meets the floor, so there is no lip to catch a toe or walker foot.',
      'Put the motion light where it shines on the whole ramp.',
    ],
    hardware: [{ key: 'grip', qty: 'see list' }, { key: 'toeRamp', qty: 1 }, { key: 'light', qty: 1 }],
    tools: ['tape'], safety: ['slip'],
    check: 'Wet the surface with a damp mop: shoes, cane tips and walker feet do not slip. The bottom has no lip over 1/4 in.' }));

  S.push(step({ id: 'inspect', title: 'Final check', picture: { kind: 'inspect' },
    words: ['Go down the list. Fix anything that fails before anyone uses the ramp.', 'Have a building official or contractor look at it before anyone uses it.'],
    tools: ['tape', 'level'], safety: ['read'],
    check: 'Every line on the final-check list passes.',
    list: [
      `Slope: every run 1:${slope} or gentler (measure 1 in drop per ${slope} in).`,
      `Clear width between handrails at least ${v.clearWidth} in everywhere.`,
      `Landings are level and at least ${v.landingLength} x ${v.landingLength} in clear; ${v.doorLanding} in of level space in front of the door.`,
      'Lip at the house door threshold 1/2 in or less.',
      ...(wallNames.length ? [`Handrails ${fmtIn(v.handrailHeight)} high above the deck. The wall rail runs from the top landing to 12 in past the bottom, and both its ends turn back to the wall. The rail on posts runs from the top to its last post and ends there.`] : [`Handrails ${fmtIn(v.handrailHeight)} high above the deck, both sides, from the top to the last post, ending at a post.`]),
      'Curbs on every open edge.',
      'No wobble when two people rock the ramp.',
      'Grip strips in place; surface not slippery when wet.',
      'Light works.',
      'Water heater, filter and electrical panel still have their clear space.',
      'Car parks on its marks and all doors open as the Garage screen shows.',
    ] }));
  S.push(step({ id: 'upkeep', title: 'Upkeep', picture: { kind: 'upkeep' },
    words: ['Every month: look for loose screws and wobbly rails, and tighten them.', 'Every year: re-tighten every bolt, and replace worn grip strip.', 'Keep the ramp clear of clutter, and wipe up water the car drips near it.'],
    tools: ['drill', 'socket'], check: 'Upkeep dates are on the calendar.' }));
  // One plain sentence per step: what this step is for, shown at the top of each step.
  const GOALS = {
    plan: 'Get the go-ahead and the numbers right before you spend money or cut wood.',
    remove: 'Clear the space at the house door and check the one height every other number depends on.',
    floor: 'Draw the outline of every ramp part on the garage floor, full size, so you can see exactly where everything goes before you build.',
    cut: 'Cut every piece of wood for the frame at once, and write its label on it, so each later step is just "find the pieces and put them together".',
    deck: 'Screw the deck boards (the walking surface) across the top of the whole frame.',
    curbs: 'Put a low edge along every open side so a cane tip or walker foot cannot slide off.',
    rails: 'Add the handrails people hold onto: on the walls where the ramp runs beside them, and on posts on the car side.',
    grip: 'Make the surface non-slip, smooth out the bottom edge, and light the ramp.',
    inspect: 'Check the finished ramp against the safety rules before anyone uses it.',
    upkeep: 'Keep the ramp safe over the years.',
  };
  for (const st of S) {
    if (GOALS[st.id]) st.goal = GOALS[st.id];
    else if (st.id.startsWith('frame-')) {
      const g = G(st.id.slice(6));
      if (g && g.kind === 'landing') st.goal = `Build ${g.label.toLowerCase()} (${g.id}): a flat, level box of joists sitting on two beams, held up by four posts. ${g.isTop ? `It sits against the house wall and its deck ends level with the door threshold, ${fmtIn(g.z)} above the floor.` : `This is a flat resting spot where the ramp turns. Its deck is ${fmtIn(g.z)} above the floor.`}`;
      else if (g) st.goal = `Build ${g.label.toLowerCase()} (${g.id}): joists that slope down from ${fmtIn(g.zTop)} to ${fmtIn(g.zBot)} above the floor, held up by posts${g.lines.some((l) => l.type === 'beam') ? ' and a beam' : ''}${g.sFlat != null ? ', ending in thin tapered pieces that meet the floor' : ''}.`;
    }
  }
  return S;
}

export function liftSteps(plan) {
  const S = [];
  S.push(step({ id: 'manual', title: 'Get the maker\'s manual first', picture: { kind: 'checklist' },
    words: ['This lift has its own installation guide. Follow it over this page.', 'Confirm with the maker: 23-1/2 in rise is OK, 90-degree exit, homeowner install allowed.'],
    links: [
      { t: 'Hercules 750 Residential installation guide (PDF)', u: 'https://media.ameriglide.com/blobs/c0/c06787ea804615f3dcb3538e7d5f12f9.pdf' },
      { t: 'Hercules 750 Residential job site preparation (PDF)', u: 'https://media.ameriglide.com/blobs/e2/e2b985348751895001db09130396be7b.pdf' },
      { t: 'Hercules 750 Residential owner\'s guide (PDF)', u: 'https://media.ameriglide.com/blobs/32/32f6981c546cdfc168030aa08480789f.pdf' },
    ],
    safety: ['read'], permit: true,
    check: 'I have the installation guide and the maker confirmed the 3 points in writing.' }));
  S.push(step({ id: 'permit', title: 'Permit and inspection', picture: { kind: 'permit' },
    words: ['Call Rutherford County Building Codes: 615-898-7734.', 'Ask: permit for a platform lift? state lift inspection?', 'Ask the county or builder whether the slab is post-tensioned.'],
    permit: true, check: 'I know what permit and inspection the lift needs.' }));
  S.push(step({ id: 'remove', title: 'Take out the old steps', picture: { kind: 'removeSteps' },
    words: ['The steps are not fastened. Lift them away.', 'Keep the house door shut while there is a drop.'],
    tools: ['pry', 'safety'], twoPeople: true, safety: ['gloves', 'fall'], check: 'Old steps are out.' }));
  S.push(step({ id: 'slab', title: 'Floor and slab check (before ANY drilling)', picture: { kind: 'ptCheck' },
    words: ['Look for stamps like "POST-TENSIONED" or "DO NOT CUT" on the slab, garage walls and door frame.', 'Confirm with the builder or the county.', 'Check the slab meets the manual (one lift manual asks for 4 in or thicker, 3500 psi, reinforced, level; confirm the Hercules numbers).', 'If in doubt, DO NOT DRILL. Ask the maker whether a no-drill option exists (UNVERIFIED).'],
    tools: ['tape', 'level'], safety: ['nodrill'],
    check: 'I found no post-tension stamps AND the builder or county confirmed it — or I am not drilling.' }));
  S.push(step({ id: 'power', title: 'Power', picture: { kind: 'power' },
    words: ['Battery lifts charge from an outlet; some lifts need their own circuit with a lockable fused disconnect (read the manual).', 'Any new wiring: licensed electrician and electrical permit.'],
    hardware: [{ key: 'liftElectric', qty: 1 }],
    electrician: true, safety: ['shock'],
    check: 'The lift has the power its manual requires, installed by an electrician if new wiring was needed.' }));
  S.push(step({ id: 'set', title: 'Set the lift in place', picture: { kind: 'liftSet' },
    words: ['Exit side faces the house door.', 'Top stop level with the threshold, lip 1/2 in or less.', 'Anchor only as the manual says, only after the slab check.'],
    hardware: [{ key: 'liftAnchors', qty: 'per the manual' }],
    tools: ['level', 'tape', 'drill', 'hammerDrill', 'dolly'], twoPeople: true, safety: ['heavy', 'pinch'],
    check: 'The platform stops level with the threshold and the lift is plumb.' }));
  S.push(step({ id: 'gate', title: 'Upper landing protection', picture: { kind: 'gate' },
    words: ['Nobody may step out of the house onto a drop when the lift is down.', 'Install the maker\'s gate or interlock.'],
    twoPeople: true, safety: ['fall'], check: 'With the lift down, the house-side opening is blocked or locked.' }));
  S.push(step({ id: 'test', title: 'Test', picture: { kind: 'inspect' },
    words: ['Run every test in the manual: load test, emergency lowering, gates, obstruction stop.'],
    safety: ['read'], check: 'Every test in the manual passed.',
    list: ['Rides up and down smoothly with the heaviest user.', 'Emergency stop works.', 'Manual/battery lowering works.', 'Gates and interlocks work.', 'Lip at the threshold 1/2 in or less.', 'Car parks and all doors open as the Garage screen shows.', 'Water heater, filter and panel still have their clear space.'] }));
  S.push(step({ id: 'upkeep', title: 'Upkeep', picture: { kind: 'upkeep' },
    words: ['Follow the owner\'s guide schedule.', 'Monthly: test the emergency stop and lowering.', 'Replace batteries on the maker\'s schedule.'],
    check: 'Service dates are on the calendar.' }));
  return S;
}

export function alumSteps() {
  return [
    step({ id: 'manual', title: 'Use the maker\'s manual', picture: { kind: 'checklist' },
      words: ['Modular aluminum ramps come with their own instructions.', 'This ramp cannot fit with the car parked inside (see Compare).'],
      links: [{ t: 'EZ-ACCESS PATHWAY 3G product page (manuals linked there)', u: 'https://ezaccess.com/products/pathway-3g-modular-access-system-kit' }],
      check: 'I read the maker\'s manual.' }),
  ];
}

function fmt(x) {
  const v = Math.round(x * 16) / 16;
  const w = Math.floor(v), f = Math.round((v - w) * 16);
  if (!f) return `${w} in`;
  let n = f, d = 16; while (n % 2 === 0) { n /= 2; d /= 2; }
  return `${w}-${n}/${d} in`;
}
