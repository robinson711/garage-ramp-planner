// Step-by-step build guides, generated from the same parts list as the cut list and shopping list.

export const TOOLS = {
  tape:   { name: 'Tape measure (25 ft)', why: 'Every measurement and mark.', sub: 'None. Must have.', get: 'Buy (~$10–20) or borrow.' },
  level:  { name: '4 ft level', why: 'Landings must be level; checks slope.', sub: 'A long straight board plus a short level.', get: 'Borrow from a neighbor or friend.' },
  square: { name: 'Speed square', why: 'Square cuts and marking the 1:12 angle.', sub: 'Any framing square.', get: 'Buy (~$10).' },
  circ:   { name: 'Circular saw with a sharp framing blade', why: 'All lumber cuts.', sub: 'Miter saw for short cuts; hand saw (slow).', get: 'Borrow or rent from a tool-rental store.' },
  ripguide: { name: 'Clamp-on straightedge (rip guide)', why: 'Long tapered rips for the toe joists.', sub: 'A straight 2x4 clamped down as a fence.', get: 'Make one from a straight board.' },
  drill:  { name: 'Drill/driver and impact driver', why: 'Driving screws; drilling bolt holes.', sub: 'One drill/driver does both, slower.', get: 'Borrow; Lowe\'s and rental stores rent them.' },
  bit12:  { name: '1/2 in drill bit, 8 in long or more', why: 'Holes for carriage bolts through post and rim (5 in thick).', sub: 'A 1/2 in auger bit.', get: 'Buy (~$10–20).' },
  socket: { name: '3/4 in socket and ratchet (or wrench)', why: 'Tightening 1/2 in bolts.', sub: 'Adjustable wrench.', get: 'Borrow.' },
  hammer: { name: 'Hammer', why: 'Seating carriage bolts; persuading boards.', sub: 'Rubber mallet.', get: 'Borrow.' },
  clamps: { name: 'Two bar clamps (24 in or longer)', why: 'Holding parts while you drill and screw.', sub: 'A second person.', get: 'Borrow or buy (~$20 each).' },
  chalk:  { name: 'Chalk line and a pencil', why: 'Marking the ramp outline on the floor.', sub: 'Painter\'s tape.', get: 'Buy (~$10).' },
  pry:    { name: 'Pry bar', why: 'Taking apart the old steps.', sub: 'Claw hammer.', get: 'Borrow.' },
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

/** Wood (or Trex-decked) ramp guide. plan = computePlan(...) for the ramp option. */
export function rampSteps(plan, deckLabel) {
  const segs = plan.access.segs.filter((s) => s.kind !== 'floor');
  const byLabel = (prefix) => plan.parts.filter((p) => p.label.startsWith(prefix + '-'));
  const ref = (p) => ({ label: p.label, name: p.name, qty: p.qty, len: p.len });
  const S = [];
  S.push(step({ id: 'plan', title: 'Before you start', picture: { kind: 'checklist' },
    words: ['Read every step first.', 'Call the county about a permit.', 'Tape-confirm every red measurement on the Measure screen.'],
    tools: ['tape'], safety: ['read'], permit: true,
    check: 'I called Rutherford County Building Codes (615-898-7734) and know if a permit is needed.' }));
  S.push(step({ id: 'remove', title: 'Take out the old steps', picture: { kind: 'removeSteps' },
    words: ['The steps are not fastened. Lift them away.', 'Keep the house door shut while there is a drop.'],
    tools: ['pry', 'safety'], twoPeople: true, safety: ['gloves', 'fall'],
    check: 'Old steps are out. Nobody can use the door until the top landing is built.' }));
  S.push(step({ id: 'floor', title: 'Check the floor and mark the outline', picture: { kind: 'floorCheck' },
    words: ['Measure the rise again at the ramp bottom spot.', 'Snap chalk lines for every landing and run.', 'No drilling into the floor. This ramp stands on its own.'],
    tools: ['tape', 'level', 'chalk'], safety: ['nodrill'],
    check: 'The rise at the ramp bottom matches the Measure screen (within 1/8 in). The outline is on the floor.' }));
  S.push(step({ id: 'cut', title: 'Cut and label every part', picture: { kind: 'cutting' },
    words: ['Use the Cut screen. One board at a time.', 'Write the part label on each piece.', 'Brush preservative on every cut end of treated wood.'],
    parts: plan.parts.map(ref), hardware: [{ key: 'copper', qty: 1 }],
    tools: ['circ', 'ripguide', 'square', 'tape', 'sawhorses', 'brush', 'safety'], safety: ['eyes', 'ears', 'mask'],
    check: 'Every part on the Cut screen is cut, labeled and end-treated.' }));
  for (const s of segs) {
    const parts = [...byLabel(s.id)].filter((p) => !p.label.endsWith('-D') && !p.label.endsWith('-C'));
    if (s.kind === 'landing') {
      S.push(step({ id: 'frame-' + s.id, title: `Build the ${s.label.toLowerCase()} frame`, picture: { kind: 'landingFrame', seg: s.id },
        words: ['Stand the posts plumb and brace them. One beam ply on each face of the posts, 2 bolts per ply end.', `Set joists on the beams 12 in apart. Top of joists: ${fmt(s.z - (plan.deckThick || 1))} above the floor.`, 'Blocking and a hold-down at every handrail post. Check level both ways.'],
        parts: parts.map(ref), hardware: [{ key: 'bolt', qty: 'see list' }, { key: 'nut', qty: '1 per bolt' }, { key: 'washer', qty: '1 per bolt' }, { key: 'grk', qty: '2 per joist at each beam' }, { key: 'holdDown', qty: 'one per handrail post' }],
        tools: ['drill', 'bit12', 'socket', 'hammer', 'level', 'clamps', 'tape'], twoPeople: true, safety: ['eyes', 'pinch'],
        check: `The landing frame is level both ways and its joist tops are ${fmt(s.z - (plan.deckThick || 1))} above the floor.` }));
    } else {
      S.push(step({ id: 'frame-' + s.id, title: `Build ${s.label.toLowerCase()}`, picture: { kind: 'runFrame', seg: s.id },
        words: ['Posts plumb and braced at the marked lines. Beam plies on both post faces, bolted.', 'Joists hang from the landing in hangers. Blocking and a hold-down at every post.', `Slope: 1 in down for every ${s.slopeN || plan.access.slope} in along. Never steeper.`],
        parts: parts.map(ref), hardware: [{ key: 'hanger', qty: 'one per joist end at a landing' }, { key: 'sdScrew', qty: '10 per hanger' }, { key: 'bolt', qty: 'see list' }, { key: 'grk', qty: '2 per joist at each beam' }, { key: 'holdDown', qty: 'one per handrail post' }],
        tools: ['drill', 'bit12', 'socket', 'level', 'clamps', 'tape'], twoPeople: true, safety: ['eyes', 'pinch'],
        check: `Lay the level on the joists: it drops 1 in per ${plan.access.slope} in. Joists sit fully in hangers.` }));
    }
  }
  S.push(step({ id: 'deck', title: `Lay the deck boards (${deckLabel})`, picture: { kind: 'decking' },
    words: ['Boards across the ramp.', plan.deckId === 'trex' ? 'Gap 3/16 in between Trex boards (Trex rule).' : 'Gap 1/8 in between boards.', '2 screws at every joist. Screw heads flush.'],
    parts: plan.parts.filter((p) => p.label.endsWith('-D')).map(ref), hardware: [{ key: plan.deckId === 'trex' ? 'trexScrew' : 'deckScrew', qty: '2 per board per joist' }],
    tools: ['drill', 'tape', 'square'], safety: ['eyes'],
    check: 'No board rocks, no screw head sticks up, no gap wider than 1/2 in. The top landing meets the threshold with 1/2 in lip or less.' }));
  S.push(step({ id: 'curbs', title: 'Add the curbs', picture: { kind: 'curb' },
    words: ['2x6 on edge along both sides.', 'Screw into each post, and down into the rim joist every 16 in.', 'Leave the deck board gaps open so water drains.'],
    parts: plan.parts.filter((p) => p.label.endsWith('-C')).map(ref), hardware: [{ key: 'grk', qty: '2 per post + 1 every 16 in' }],
    tools: ['drill', 'clamps'], safety: ['eyes'],
    check: 'A 4 in ball cannot roll off any edge.' }));
  S.push(step({ id: 'rails', title: 'Put up the handrails', picture: { kind: 'handrail' },
    words: [`Rail top ${plan.v.handrailHeight} in above the ramp surface (34–38 in allowed).`, 'Bracket on every post.', 'Rails reach 12 in past the top and bottom of each run.', 'Both sides.'],
    hardware: [{ key: 'rail', qty: 'see list' }, { key: 'railSleeve', qty: 'one per joint' }, { key: 'railCap', qty: 'one per rail end' }, { key: 'bracket', qty: 'one per post' }],
    tools: ['drill', 'hacksaw', 'level', 'tape'], twoPeople: true, safety: ['eyes', 'gloves'],
    check: 'Lean hard on the rail at its weakest spot. It does not move. Ends are smooth and capped.' }));
  S.push(step({ id: 'grip', title: 'Grip, toe ramp and light', picture: { kind: 'grip' },
    words: ['Grip strip across the ramp every foot.', 'Rubber threshold ramp at the bottom.', 'Light over the ramp.'],
    hardware: [{ key: 'grip', qty: 'see list' }, { key: 'toeRamp', qty: 1 }, { key: 'light', qty: 1 }],
    tools: ['tape'], safety: ['slip'],
    check: 'Wet the surface with a damp mop: shoes, cane tips and walker feet do not slip. The bottom has no lip over 1/4 in.' }));
  S.push(step({ id: 'inspect', title: 'Final check', picture: { kind: 'inspect' },
    words: ['Go down the list on the right.', 'Have a pro look before anyone uses it.'],
    tools: ['tape', 'level'], safety: ['read'],
    check: 'Every line on the final-check list passes.',
    list: [
      `Slope: every run 1:${plan.access.slope} or gentler (measure 1 in drop per ${plan.access.slope} in).`,
      `Clear width between handrails at least ${plan.v.clearWidth} in everywhere.`,
      `Landings are level and at least ${plan.v.landingLength} x ${plan.v.landingLength} in clear; ${plan.v.doorLanding} in of level space in front of the door.`,
      'Lip at the house door threshold 1/2 in or less.',
      'Handrails 34–38 in high, both sides, continuous, 12 in extensions.',
      'Curbs on every open edge.',
      'No wobble when two people rock the ramp.',
      'Grip strips in place; surface not slippery when wet.',
      'Light works.',
      'Water heater, filter and electrical panel still have their clear space.',
      'Car parks and all doors open as the Garage screen shows.',
    ] }));
  S.push(step({ id: 'upkeep', title: 'Upkeep', picture: { kind: 'upkeep' },
    words: ['Monthly: tighten loose screws, check rails.', 'Yearly: re-tighten bolts; replace worn grip strip.', 'Keep the ramp clear of clutter.'],
    tools: ['drill', 'socket'], check: 'Upkeep dates are on the calendar.' }));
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
