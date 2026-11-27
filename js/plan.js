// One function that turns the data file + the person's choices into everything the site shows.
import { plainValues, carShapes, defaultDoors, roomPolygon, fixedZones, houseDoor, rampConstants } from './model.js';
import { buildLayout, buildLift, rampProblems, liftProblems, totalRun } from './ramp.js';
import { evaluate, search } from './search.js';
import { rampParts, packCuts, shoppingLines, totals, lineFor, DECKING } from './materials.js';

/** The ramp shape used when a person has not picked one: the best room-fitting U found by the search. */
export const DEFAULT_RAMP = {
  12: { slope: 12, topY: 0, legs: [{ dir: '+x', run: 24, align: 'a', landAlign: 'a' }, { dir: '+y', run: 126, align: 'a', landAlign: 'a' }, { dir: '-x', run: 132, align: 'a' }] },
  10: { slope: 10, topY: 0, legs: [{ dir: '+x', run: 6, align: 'a', landAlign: 'a' }, { dir: '+y', run: 120, align: 'a', landAlign: 'a' }, { dir: '-x', run: 109, align: 'a' }] },
};

/** Ramp shapes a person can pick on the Garage screen. The last leg is stretched to make the runs add up. */
export const RAMP_SHAPES = {
  u: { name: 'U-shape (switchback)', spec: (slope) => DEFAULT_RAMP[slope] || DEFAULT_RAMP[12] },
  l: { name: 'L-shape', spec: (slope) => ({ slope, topY: 0, legs: [{ dir: '+x', run: 6, align: 'a', landAlign: 'b' }, { dir: '+y', run: 200, align: 'a' }] }) },
  straight: { name: 'Straight', spec: (slope) => ({ slope, topY: 0, legs: [{ dir: '+x', run: 200, align: 'a' }] }) },
};

/** Default car spot per access type (found by the search with the files' sizes). */
export const DEFAULT_CAR = {
  lift: { parking: 'backIn', x: 159, y: 54.8 },
  ramp: { parking: 'pullIn', x: 160, y: 79.3 },
};

export function defaultState() {
  return {
    option: 'lift',          // 'lift' | 'ramp' | 'alum'
    liftVariant: 'side',     // 'side' (90-degree) | 'straight'
    slope: 12,
    deck: 'wood',            // 'wood' | 'trex'
    rampShape: 'u',          // key of RAMP_SHAPES
    rampSpec: null,          // null = the chosen shape, scaled to the rise
    car: null,               // null = DEFAULT_CAR[...]
    carRotate: 0,
    doors: defaultDoors(),
    confirmed: {},           // value key -> true once taped
    edits: {},               // value key -> number typed by the person
    priceOverrides: {},
    shopChecks: {},
    buildChecks: {},
    stepIndex: {},
  };
}

/** Merge person's edits into the plain values. */
export function valuesFor(project, state) {
  const v = plainValues(project);
  for (const [k, x] of Object.entries(state.edits || {})) if (k in v && x !== '' && x != null && !Number.isNaN(Number(x))) v[k] = typeof v[k] === 'number' ? Number(x) : x;
  return v;
}

/** Ramp spec for the current rise and slope: keeps the shape, stretches the last leg so runs add up. */
export function rampSpecFor(v, state) {
  const shape = RAMP_SHAPES[state.rampShape || 'u'] || RAMP_SHAPES.u;
  const base = state.rampSpec || shape.spec(state.slope);
  const R = Math.round(totalRun(v.rise + (v.rampBottomFloorDrop || 0), state.slope) * 100) / 100;
  const legs = base.legs.map((l) => ({ ...l }));
  const others = legs.slice(0, -1).reduce((s, l) => s + l.run, 0);
  legs[legs.length - 1].run = Math.round((R - others) * 100) / 100;
  return { ...base, slope: state.slope, legs };
}

export function accessFor(v, state) {
  if (state.option === 'lift') return buildLift(v, state.liftVariant);
  return buildLayout(v, rampSpecFor(v, state));
}

/** Best car spot for the current access (fewest problems). */
export function bestCarSpot(v, state, step = 4) {
  const access = accessFor(v, state);
  const kind = state.option === 'lift' ? 'lift' : 'ramp';
  let best = null;
  for (const c of [DEFAULT_CAR[kind], ...searchHelpers.carSpots(v, step)]) {
    const car = carShapes(v, { ...c, doors: state.doors });
    if (access.segs.some((sg) => sg.kind !== 'floor' && rectsOverlap(car.body, sg.r) > 0)) continue;
    const P = evaluate(v, access, car);
    if (!best || P.length < best.P.length) best = { P, c };
    if (!P.length) break;
  }
  return best;
}

export function carFor(v, state) {
  const kind = state.option === 'lift' ? 'lift' : 'ramp';
  const spot = state.car || DEFAULT_CAR[kind];
  return carShapes(v, { ...spot, doors: state.doors });
}

/** Critical measurements not yet confirmed with a tape. */
export function unconfirmed(project, state) {
  return Object.entries(project.values)
    .filter(([k, o]) => o.critical && !(state.confirmed || {})[k] && o.status !== 'owner-confirmed')
    .map(([k, o]) => ({ key: k, label: o.label }));
}

export function computePlan(project, prices, state) {
  const v = valuesFor(project, state);
  const access = accessFor(v, state);
  const car = carFor(v, state);
  const problems = evaluate(v, access, car);
  const warnings = access.type === 'ramp' ? rampProblems(v, access).filter((p) => p.severity === 'warn') : [];
  let parts = [], boards = [], lines = [], hardware = [];
  if (access.type === 'ramp' && state.option === 'ramp') {
    const rp = rampParts(v, access, state.deck);
    parts = rp.parts; hardware = rp.hardware;
    boards = packCuts(parts, 0.125);
    lines = shoppingLines(boards, hardware, prices);
    lines.push(lineFor('permit', 1, prices, 'Ask the county whether the ramp needs a permit'));
    warnings.push(...rp.ctx.warnings);
  } else if (state.option === 'lift') {
    lines = liftLines(prices, state.liftVariant);
    warnings.push(...liftWarnings(v, access, car, state));
  } else if (state.option === 'alum') {
    lines = [lineFor('ezU', 1, prices, 'Kit sized for a 24 ft U-shaped ramp with top and turn-back landings')];
  }
  const t = totals(lines, { taxRate: v.taxRate, contingency: v.contingency, overrides: state.priceOverrides || {} });
  return { deckId: state.deck, deckThick: DECKING[state.deck].thick, option: state.option, v, access, car, problems, warnings, parts, boards, hardware, money: t, room: roomPolygon(v), zones: fixedZones(v), door: houseDoor(v), K: rampConstants(v), unconfirmed: unconfirmed(project, state) };
}

/** Honest notes for the lift layout: how tight the car is, and what the maker must confirm. */
export function liftWarnings(v, access, car, state) {
  const W = [];
  const lift = access.segs.find((s) => s.kind === 'lift');
  if (car && lift) {
    const lx0 = lift.r.cx - lift.r.w / 2, lx1 = lift.r.cx + lift.r.w / 2, ly1 = lift.r.cy + lift.r.h / 2;
    const mx0 = car.x - v.mirrorEach, mx1 = car.x + car.W + v.mirrorEach;
    if (ly1 > car.y) {
      const gap = mx0 >= lx1 ? mx0 - lx1 : lx0 >= mx1 ? lx0 - mx1 : 0;
      if (gap < 6) W.push({ code: 'tight', msg: `Tight: driving in or out, the mirror passes only ${gap.toFixed(1)} in from the lift. The mirror size (${v.mirrorEach} in) is an ESTIMATE and the lift size is from a different model. Tape both before buying. A slightly bigger mirror or lift means it does NOT fit.` });
    }
  }
  W.push({ code: 'lift-size', msg: `The lift footprint (${v.liftFootW} x ${v.liftFootL} in) comes from the Harmar RPL400 listing, not the Hercules 750 that is priced. Get the Hercules footprint and the tower position from the seller.` });
  if (state.liftVariant === 'side') W.push({ code: 'lift-door', msg: 'With a 90-degree exit the rider ends up beside the house door, not in front of it. Opening a door from the side needs more room than the platform gives. Plan on a power door opener, or a helper opening the door first, and confirm with the seller where the exit gate sits against the door opening.' });
  W.push({ code: 'lift-rise', msg: 'The lift\'s minimum rise and whether a homeowner may install it are not published. Get both in writing from the seller.' });
  return W;
}

export function liftLines(prices, variant = 'side') {
  return [
    lineFor('liftHercules', 1, prices, 'The lift itself'),
    ...(variant === 'side' ? [lineFor('lift90', 1, prices, '90-degree exit option')] : []),
    lineFor('liftAnchors', 1, prices, 'Anchors, only after the slab check'),
    lineFor('liftElectric', 1, prices, 'Power for the lift (flagged, labor not priced)'),
    lineFor('permit', 1, prices, 'Lift permit and inspection'),
    lineFor('liftFreight', 1, prices, 'Delivery'),
    lineFor('liftGate', 1, prices, 'Stops anyone stepping out of the house door when the lift is down'),
    lineFor('grip', 1, prices, 'Grip strip on the floor where the wheelchair turns onto the lift'),
    lineFor('light', 1, prices, 'Light over the lift'),
  ];
}

/** Cost and fit summary for every option, for the Compare screen. */
export function compareAll(project, prices, state) {
  const rows = [];
  const variants = [
    { option: 'lift', liftVariant: 'side', name: 'Platform lift, 90-degree exit (new)' },
    { option: 'lift', liftVariant: 'straight', name: 'Platform lift, straight-through (new)' },
    { option: 'ramp', slope: 12, deck: 'wood', name: 'Wood ramp 1:12, treated deck boards' },
    { option: 'ramp', slope: 12, deck: 'trex', name: 'Wood ramp 1:12, Trex deck boards' },
    { option: 'ramp', slope: 10, deck: 'wood', name: 'Wood ramp 1:10, treated deck boards (NOT ADA)' },
    { option: 'ramp', slope: 10, deck: 'trex', name: 'Wood ramp 1:10, Trex deck boards (NOT ADA)' },
    { option: 'alum', slope: 12, name: 'Aluminum modular ramp 1:12 (new kit)' },
  ];
  for (const vr of variants) {
    const st = { ...state, ...vr, car: null, rampSpec: null, rampShape: 'u' };
    // Best car spot for this access, found by the search.
    const v = valuesFor(project, st);
    const access = accessFor(v, st);
    let best = null;
    const { carSpots } = searchHelpers;
    // Try the known-good default spot first, then a 4 in grid.
    const kind = st.option === 'lift' ? 'lift' : 'ramp';
    for (const c of [DEFAULT_CAR[kind], ...carSpots(v, 4)]) {
      const car = carShapes(v, { ...c, doors: st.doors });
      if (access.segs.some((sg) => sg.kind !== 'floor' && rectsOverlap(car.body, sg.r) > 0)) continue;
      const P = evaluate(v, access, car);
      if (!best || P.length < best.P.length) best = { P, c };
      if (!P.length) break;
    }
    const plan = computePlan(project, prices, { ...st, car: best ? best.c : null });
    rows.push({ ...vr, fits: !!best && best.P.length === 0, problems: best ? best.P : plan.problems, warnings: plan.warnings, money: plan.money, car: best && best.c });
  }
  return rows;
}

import { carSpots } from './search.js';
import { rectsOverlap } from './geometry.js';
const searchHelpers = { carSpots };
export { search };
