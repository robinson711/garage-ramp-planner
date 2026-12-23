// Ramp layouts: turns a short description ("legs") into landings and sloped runs with heights.
import { rect, rectsOverlap, outsideAmount } from './geometry.js';
import { rampConstants, roomPolygon, houseDoor, fixedZones } from './model.js';

export const DIRS = { '+x': [1, 0], '-x': [-1, 0], '+y': [0, 1], '-y': [0, -1] };
const LEFT_OF = { '+x': '-y', '-y': '-x', '-x': '+y', '+y': '+x' };
const RIGHT_OF = { '+x': '+y', '+y': '-x', '-x': '-y', '-y': '+x' };

/** Total horizontal run (in) for a rise at 1:n. */
export function totalRun(rise, n) { return rise * n; }

/** Slope as a percent and ratio text. */
export function slopeText(n) { return `1:${n} (${(100 / n).toFixed(1)}%)`; }

/**
 * Describe a layout:
 *  { slope: 12, topOffset: 0, legs: [ { dir:'+y', run: 141, align:'a'|'b' }, { turn: 'left'|'right'|'uturn', ... } ] }
 * Simpler form used here: legs is a list of { dir, run, align } where dir is the travel direction going DOWN
 * the ramp, align says which end of the landing side the lane hugs ('a' = low coordinate end, 'b' = high end).
 * Between legs a built turn landing is added. The last leg ends on the floor with a 60 in bottom landing.
 */
/** Gap left between the ramp and the back wall when it is built 'flush', so bolt heads and an uneven wall fit. */
export const FLUSH_GAP = 0.5;

export function buildLayout(v, spec) {
  const K = rampConstants(v);
  const door = houseDoor(v);
  const slope = spec.slope;
  const rise = v.rise + (v.rampBottomFloorDrop || 0);
  const R = totalRun(rise, slope);
  const segs = [];
  // Top landing: against the house-door wall, covering the door opening.
  const topDepthX = K.landDeck + K.post; // from wall out to outer face of posts (no posts on the wall side)
  const ty = spec.topY ?? Math.max(0, door.y0 - K.post - K.railProj);
  // flushBack: the landing runs back to the back wall (same car-side edge), and the runs after it slide back to the wall.
  const top = { kind: 'landing', id: 'L0', label: 'Top landing', r: spec.flushBack ? rect(door.x, FLUSH_GAP, topDepthX, ty + K.landOuter - FLUSH_GAP) : rect(door.x, ty, topDepthX, K.landOuter), z: v.rise, wallSide: '-x' };
  segs.push(top);
  let cur = top;
  let z = v.rise;
  const legs = spec.legs;
  const sumRuns = legs.reduce((s, l) => s + l.run, 0);
  const problems = [];
  if (Math.abs(sumRuns - R) > 0.01) problems.push({ code: 'run-sum', msg: `Runs add to ${sumRuns.toFixed(1)} in but this rise needs ${R.toFixed(1)} in of slope.` });
  legs.forEach((leg, i) => {
    const b = boundsOf(cur.r);
    const [dx, dy] = DIRS[leg.dir];
    const W = K.outer;
    let rr;
    if (dx !== 0) {
      const y0 = leg.align === 'b' ? b.y1 - W : b.y0;
      rr = dx > 0 ? rect(b.x1, y0, leg.run, W) : rect(b.x0 - leg.run, y0, leg.run, W);
    } else {
      const x0 = leg.align === 'b' ? b.x1 - W : b.x0;
      // Leaving a landing through a side with posts: the run's joists hang on the landing's outer joist, inside the post strip.
      const pIn = cur.kind === 'landing' ? K.post : 0;
      rr = dy > 0 ? rect(x0, b.y1 - pIn, W, leg.run) : rect(x0, b.y0 + pIn - leg.run, W, leg.run);
    }
    const drop = leg.run / slope;
    const run = { kind: 'run', id: 'R' + (i + 1), label: `Ramp run ${i + 1}`, r: rr, dir: leg.dir, run: leg.run, zTop: z, zBot: Math.max(0, z - drop), overlapTop: dy !== 0 && cur.kind === 'landing' ? K.post : 0 };
    segs.push(run);
    z = Math.max(0, z - drop);
    const rb = boundsOf(rr);
    if (i < legs.length - 1) {
      // Turn landing at the end of this run.
      const S = K.landOuter;
      let lr;
      const la = leg.landAlign || 'a';
      if (dx !== 0) {
        const y0 = la === 'b' ? rb.y1 - S : rb.y0;
        lr = dx > 0 ? rect(rb.x1, y0, S, S) : rect(rb.x0 - S, y0, S, S);
      } else {
        const x0 = la === 'b' ? rb.x1 - S : rb.x0;
        lr = dy > 0 ? rect(x0, rb.y1 - K.post, S, S) : rect(x0, rb.y0 - S + K.post, S, S);
      }
      const land = { kind: 'landing', id: 'L' + (i + 1), label: `Turn landing ${i + 1}`, r: lr, z };
      segs.push(land);
      cur = land;
    } else {
      // Bottom landing on the floor (nothing built, but it must stay clear).
      const L = v.landingLength, Wc = K.deck;
      const off = (K.outer - Wc) / 2;
      let br;
      if (dx !== 0) br = dx > 0 ? rect(rb.x1, rb.y0 + off, L, Wc) : rect(rb.x0 - L, rb.y0 + off, L, Wc);
      else br = dy > 0 ? rect(rb.x0 + off, rb.y1, Wc, L) : rect(rb.x0 + off, rb.y0 - L, Wc, L);
      segs.push({ kind: 'floor', id: 'B', label: 'Bottom landing (floor)', r: br, z: 0 });
    }
  });
  return { type: 'ramp', spec, slope, segs, totalRun: R, problems, K };
}

export function boundsOf(r) {
  return { x0: r.cx - r.w / 2, y0: r.cy - r.h / 2, x1: r.cx + r.w / 2, y1: r.cy + r.h / 2 };
}

/** Built parts of a layout (things a car or person cannot pass through). */
export function solids(layout) {
  return layout.segs.filter((s) => s.kind !== 'floor').map((s) => ({ r: s.r, label: s.label }));
}
export function keeps(layout) {
  return layout.segs.filter((s) => s.kind === 'floor').map((s) => ({ r: s.r, label: s.label }));
}

/** Checks on the ramp alone (slope rules, landings, room, fixed zones). */
export function rampProblems(v, layout) {
  const P = [...layout.problems];
  const poly = roomPolygon(v);
  const K = layout.K;
  if (layout.slope < 8) P.push({ code: 'too-steep', severity: 'stop', msg: `Slope 1:${layout.slope} is steeper than 1:8. This planner never allows that.` });
  else if (layout.slope < 12) P.push({ code: 'steep', severity: 'warn', msg: `Slope 1:${layout.slope} is steeper than the 1:12 target, so it is harder to walk up with a walker or cane. County summaries of the home code allow up to 1:8 for some ramps (UNVERIFIED for this county: confirm before building).` });
  if (v.landingLength < 36) P.push({ code: 'landing-code', msg: `Landings of ${v.landingLength} in are below the 36 in code minimum (IRC R311.8.2, from a county summary: UNVERIFIED).` });
  if (K.clear < 30) P.push({ code: 'narrow', msg: `Clear width ${K.clear} in is less than the 30 in minimum.` });
  if (v.handrailHeight < 34 || v.handrailHeight > 38) P.push({ code: 'rail-height', msg: `Handrail height ${v.handrailHeight} in is outside 34–38 in (ADA 505.4).` });
  if (v.thresholdLip > 0.5) P.push({ code: 'lip', msg: `A ${v.thresholdLip} in lip at the door is more than the 1/2 in allowed (ADA 404.2.5).` });
  P.push({ code: 'clear-check', severity: 'warn', msg: `The ${K.clear} in clear width assumes each handrail and bracket sticks out ${K.railProj} in past the post line (UNVERIFIED: measure the bracket you buy; if it sticks out more, widen the ramp).` });
  for (const s of layout.segs) {
    if (s.kind === 'run' && s.zTop - s.zBot > 30.0001) P.push({ code: 'run-rise', msg: `${s.label} rises ${(s.zTop - s.zBot).toFixed(1)} in. ADA allows 30 in max per run.` });
    const o = outsideAmount(s.r, poly);
    if (o > 0) P.push({ code: 'wall', msg: `${s.label} runs into a wall by about ${o.toFixed(1)} in.` });
    for (const z of fixedZones(v)) {
      const d = rectsOverlap(s.r, z.r);
      if (d > 0) P.push({ code: 'zone-' + z.id, msg: `${s.label} is in the ${z.label.toLowerCase()} by ${d.toFixed(1)} in.` });
    }
  }
  // Pieces may not overlap each other (except neighbors that share an edge).
  for (let i = 0; i < layout.segs.length; i++) for (let j = i + 2; j < layout.segs.length; j++) {
    const d = rectsOverlap(layout.segs[i].r, layout.segs[j].r);
    if (d > 0) P.push({ code: 'self', msg: `${layout.segs[i].label} and ${layout.segs[j].label} overlap by ${d.toFixed(1)} in.` });
  }
  // Top landing must cover the door, with the clear landing in front of it.
  const top = layout.segs[0];
  const door = houseDoor(v);
  const tb = boundsOf(top.r);
  const clearY0 = tb.y0 + (tb.y0 <= 0.01 ? 0 : K.post + K.railProj);
  const clearY1 = tb.y1 - K.post - K.railProj;
  if (door.y0 < clearY0 - 0.01 || door.y1 > clearY1 + 0.01) P.push({ code: 'door-cover', msg: 'The top landing does not line up with the full door opening.' });
  const clearDepth = tb.x1 - tb.x0 - K.post - K.railProj;
  if (clearDepth < v.doorLanding - 0.01) P.push({ code: 'door-approach', msg: `Only ${clearDepth.toFixed(1)} in of level space in front of the door. It needs ${v.doorLanding} in so you can stand on the level while you open the door.` });
  return P;
}

/**
 * A vertical platform lift at the house door.
 * variant 'straight': enter from the garage side opposite the door (+x), leave straight into the door.
 * variant 'side':     enter from the end facing the garage door (+y), leave sideways into the door (90-degree style).
 * Footprint sizes come from the values table (liftFootW = width across the platform, liftFootL = length along it).
 */
export function buildLift(v, variant = 'straight') {
  const door = houseDoor(v);
  const fw = v.liftFootW, fl = v.liftFootL, ap = v.liftApproach;
  const cy = (door.y0 + door.y1) / 2;
  let lift, approach;
  if (variant === 'straight') {
    const y0 = Math.max(0, cy - fw / 2);
    lift = rect(door.x, y0, fl, fw);
    approach = rect(door.x + fl, y0 + (fw - Math.max(36, Math.min(fw, 60))) / 2, ap, Math.max(36, Math.min(fw, 60)));
  } else {
    const y0 = Math.max(0, cy - fl / 2);
    lift = rect(door.x, y0, fw, fl);
    approach = rect(door.x + (fw - 36) / 2, y0 + fl, 36, ap);
  }
  const segs = [
    { kind: 'lift', id: 'LIFT', label: 'Platform lift', r: lift, z: 0 },
    { kind: 'floor', id: 'B', label: 'Lift entry space (floor)', r: approach, z: 0 },
  ];
  return { type: 'lift', variant, segs, problems: [] };
}

export function liftProblems(v, layout) {
  const P = [];
  const poly = roomPolygon(v);
  for (const s of layout.segs) {
    const o = outsideAmount(s.r, poly);
    if (o > 0) P.push({ code: 'wall', msg: `${s.label} runs into a wall by about ${o.toFixed(1)} in.` });
    for (const z of fixedZones(v)) {
      const d = rectsOverlap(s.r, z.r);
      if (d > 0) P.push({ code: 'zone-' + z.id, msg: `${s.label} is in the ${z.label.toLowerCase()} by ${d.toFixed(1)} in.` });
    }
  }
  return P;
}

export { LEFT_OF, RIGHT_OF };
