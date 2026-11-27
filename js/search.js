// Fit search: tries ramp shapes and car spots and reports what fits, in words.
import { rect, rectsOverlap, corners, pointInPolygon } from './geometry.js';
import { roomPolygon, carShapes, carProblems, defaultDoors, fixedZones, rampConstants } from './model.js';
import { buildLayout, rampProblems, solids, keeps, totalRun, boundsOf, buildLift, liftProblems } from './ramp.js';

/** Is there a clear path of the given width from point a to point b? Grid search, 2 in cells. */
export function pathExists(v, blockers, a, b, width) {
  const cell = 2;
  const W = v.garageWidth, D = v.garageDepth;
  const nx = Math.ceil(W / cell), ny = Math.ceil(D / cell);
  const poly = roomPolygon(v);
  const half = width / 2;
  const free = new Uint8Array(nx * ny);
  const bx = blockers.map((r) => boundsOf(r));
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * cell, y = (j + 0.5) * cell;
    // Path center must be at least half the width from walls and blockers.
    let ok = pointInPolygon([x, y], poly);
    if (ok) {
      // Wall distance (room is an L made of axis-aligned walls).
      if (x < half || y < half || x > W - half || y > D - half) ok = false;
      else if (x < v.notchWidth + half && y < v.notchDepth + half) ok = false;
    }
    if (ok) for (const b of bx) {
      if (x > b.x0 - half && x < b.x1 + half && y > b.y0 - half && y < b.y1 + half) { ok = false; break; }
    }
    free[j * nx + i] = ok ? 1 : 0;
  }
  const idx = (p) => {
    const i = Math.min(nx - 1, Math.max(0, Math.floor(p[0] / cell)));
    const j = Math.min(ny - 1, Math.max(0, Math.floor(p[1] / cell)));
    return j * nx + i;
  };
  // Start/end: nearest free cell within 12 in of the point.
  const near = (p) => {
    let best = -1, bd = Infinity;
    for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) {
      const i = Math.floor(p[0] / cell) + di, j = Math.floor(p[1] / cell) + dj;
      if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
      if (free[j * nx + i] && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = j * nx + i; }
    }
    return best;
  };
  const s = near(a), t = near(b);
  if (s < 0 || t < 0) return false;
  const seen = new Uint8Array(nx * ny);
  const q = [s]; seen[s] = 1;
  while (q.length) {
    const c = q.pop();
    if (c === t) return true;
    const i = c % nx, j = (c - i) / nx;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
      const k = jj * nx + ii;
      if (free[k] && !seen[k]) { seen[k] = 1; q.push(k); }
    }
  }
  return false;
}

const center = (r) => [r.cx, r.cy];

/** Every problem for one complete arrangement (access + car). */
export function evaluate(v, access, car) {
  const P = [];
  if (access.type === 'ramp') P.push(...rampProblems(v, access).filter((p) => p.severity !== 'warn'));
  else P.push(...liftProblems(v, access));
  const sol = solids(access);
  const kp = keeps(access);
  if (car) {
    P.push(...carProblems(v, car, sol, kp));
    const bottom = kp[0];
    // Wheelchair path from the transfer door's clear space to the ramp bottom / lift entry.
    const blockers = [car.body, ...sol.map((s) => s.r)];
    for (const z of car.zones) {
      const w = z.wheelchair ? v.walkway : v.walkPath;
      // Door zones overlapping the bottom landing are directly connected.
      if (rectsOverlap(z.r, bottom.r) > 0 && z.wheelchair) continue;
      if (!pathExists(v, blockers, center(z.r), center(bottom.r), w)) {
        P.push({ code: 'path-' + z.id, msg: z.wheelchair
          ? `No ${v.walkway} in wheelchair path from the ${z.label.toLowerCase()} to the ${bottom.label.toLowerCase()}.`
          : `No walking path from the ${z.label.toLowerCase()} to the house.` });
      }
    }
  }
  return P;
}

/** Generate ramp shapes (1, 2 or 3 legs) for a slope. */
export function* rampSpecs(v, slope, step = 6) {
  const R = Math.round(totalRun(v.rise + (v.rampBottomFloorDrop || 0), slope) * 100) / 100;
  const K = rampConstants(v);
  const tops = [0, Math.max(0, v.doorFromBackWall - K.post - K.railProj)];
  const dirsFirst = ['+x', '+y'];
  const turns = { '+x': ['+y', '-y'], '-x': ['+y', '-y'], '+y': ['+x', '-x'], '-y': ['+x', '-x'] };
  const aligns = ['a', 'b'];
  for (const topY of [...new Set(tops)]) for (const d1 of dirsFirst) for (const a1 of aligns) {
    yield { slope, topY, legs: [{ dir: d1, run: R, align: a1 }] };
    for (let r1 = step; r1 < R; r1 += step) {
      for (const la1 of aligns) for (const d2 of [...turns[d1], d1]) for (const a2 of aligns) {
        const r2 = Math.round((R - r1) * 100) / 100;
        yield { slope, topY, legs: [{ dir: d1, run: r1, align: a1, landAlign: la1 }, { dir: d2, run: r2, align: a2 }] };
        if (r2 > step) for (let r2b = step; r2b < r2; r2b += step) {
          const r3 = Math.round((R - r1 - r2b) * 100) / 100;
          for (const la2 of aligns) for (const d3 of turns[d2]) for (const a3 of aligns) {
            yield { slope, topY, legs: [{ dir: d1, run: r1, align: a1, landAlign: la1 }, { dir: d2, run: r2b, align: a2, landAlign: la2 }, { dir: d3, run: r3, align: a3 }] };
          }
        }
      }
    }
  }
}

/** Car spots to try. */
export function* carSpots(v, step = 2) {
  for (const parking of ['pullIn', 'backIn']) {
    const yMax = v.garageDepth - v.garageDoorTrackDepth - v.carLength - 0.5;
    for (let x = v.garageDoorLeft + 2 + v.mirrorEach; x + v.carWidth + v.mirrorEach <= v.garageDoorLeft + v.garageDoorWidth - 2; x += step) {
      for (const y of [yMax, yMax - 12, yMax - 24, yMax - 36]) {
        if (y < v.carRearGap) continue;
        yield { parking, x, y };
      }
    }
  }
}

/** Search for arrangements. Returns the best few, with their problems. */
export function search(v, { slopes = [12, 10], doors = defaultDoors(), step = 6, carStep = 2, limit = 20000000, includeLift = true } = {}) {
  const results = [];
  let tried = 0;
  const cars = [...carSpots(v, carStep)];
  const tryAccess = (access) => {
    const base = access.type === 'ramp' ? rampProblems(v, access).filter((p) => p.severity !== 'warn') : liftProblems(v, access);
    if (base.length) return { access, car: null, problems: base, score: 1000 + base.length };
    let best = null;
    for (const c of cars) {
      const car = carShapes(v, { ...c, doors });
      // Fast reject: car body over built parts.
      const sol = solids(access);
      if (sol.some((s) => rectsOverlap(car.body, s.r) > 0)) continue;
      const P = evaluate(v, access, car);
      const score = P.length;
      if (!best || score < best.score) best = { access, car, problems: P, score };
      if (score === 0) break;
    }
    return best || { access, car: null, problems: [{ code: 'no-car-spot', msg: 'The car cannot park anywhere without hitting the ramp.' }], score: 999 };
  };
  for (const slope of slopes) {
    let bestForSlope = null, fitsForSlope = [];
    for (const spec of rampSpecs(v, slope, step)) {
      if (++tried > limit) break;
      const lay = buildLayout(v, spec);
      const base = rampProblems(v, lay).filter((p) => p.severity !== 'warn');
      if (base.length) {
        if (!bestForSlope || 1000 + base.length < bestForSlope.score) bestForSlope = { access: lay, car: null, problems: base, score: 1000 + base.length };
        continue;
      }
      const r = tryAccess(lay);
      if (r.score === 0) fitsForSlope.push(r);
      if (!bestForSlope || r.score < bestForSlope.score) bestForSlope = r;
    }
    results.push({ kind: 'ramp', slope, best: bestForSlope, fits: fitsForSlope });
  }
  if (includeLift) for (const variant of ['straight', 'side']) {
    const r = tryAccess(buildLift(v, variant));
    results.push({ kind: 'lift', variant, best: r, fits: r.score === 0 ? [r] : [] });
  }
  return { results, tried };
}
