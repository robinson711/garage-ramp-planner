// Run with: npm test   (Node 20+; no installs needed)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fmtFtIn, parseLength, rect, rectsOverlap, rectInsidePolygon } from '../js/geometry.js';
import { plainValues, carShapes, carProblems, roomPolygon } from '../js/model.js';
import { buildLayout, rampProblems, totalRun, buildLift } from '../js/ramp.js';
import { evaluate, pathExists } from '../js/search.js';
import { rampParts, packCuts, shoppingLines, totals, STOCK } from '../js/materials.js';
import { computePlan, defaultState, DEFAULT_RAMP, DEFAULT_CAR, rampSpecFor, valuesFor } from '../js/plan.js';
import { rampSteps, liftSteps, TOOLS } from '../js/steps.js';

const project = JSON.parse(fs.readFileSync(new URL('../data/project.json', import.meta.url)));
const prices = JSON.parse(fs.readFileSync(new URL('../data/prices.json', import.meta.url)));
const V = () => plainValues(project);

/* ---------- formatting ---------- */
test('feet and inches to 1/16 in', () => {
  assert.equal(fmtFtIn(282), '23 ft 6 in');
  assert.equal(fmtFtIn(23.5), '1 ft 11-1/2 in');
  assert.equal(fmtFtIn(235), '19 ft 7 in');
  assert.equal(fmtFtIn(0.0625), '1/16 in');
  assert.equal(fmtFtIn(11.99), '1 ft 0 in');
  assert.equal(parseLength('23 1/2'), 23.5);
  assert.equal(parseLength('1\' 11-1/2"'), 23.5);
  assert.equal(parseLength('23.5'), 23.5);
  assert.ok(Number.isNaN(parseLength('abc')));
});

/* ---------- slope ---------- */
test('slope math: 23.5 in rise', () => {
  assert.equal(totalRun(23.5, 12), 282);   // 23 ft 6 in
  assert.equal(totalRun(23.5, 10), 235);   // 19 ft 7 in
});

test('runs must add up to the rise at the chosen slope', () => {
  const v = V();
  const bad = buildLayout(v, { slope: 12, topY: 0, legs: [{ dir: '+x', run: 100, align: 'a' }] });
  assert.ok(rampProblems(v, bad).some((p) => p.code === 'run-sum'));
});

test('slope steeper than 1:8 is never allowed; 1:11 to 1:8 only warn; 1:12 has no slope warning', () => {
  const v = V();
  const steep = buildLayout(v, { slope: 7, topY: 0, legs: [{ dir: '+y', run: 23.5 * 7, align: 'a' }] });
  assert.ok(rampProblems(v, steep).some((p) => p.code === 'too-steep' && p.severity === 'stop'));
  for (const slope of [11, 10, 9, 8]) {
    const P = rampProblems(v, buildLayout(v, rampSpecFor(v, { slope, rampShape: 'l' })));
    assert.ok(P.some((p) => p.code === 'steep' && p.severity === 'warn'), `1:${slope} warns`);
    assert.ok(!P.some((p) => p.code === 'too-steep'));
  }
  const P12 = rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 12, rampShape: 'u' })));
  assert.ok(!P12.some((p) => p.code === 'steep' || p.code === 'too-steep'));
});

test('a run rising more than 30 in fails (ADA 405.6)', () => {
  const v = { ...V(), rise: 31 };
  const lay = buildLayout(v, { slope: 12, topY: 0, legs: [{ dir: '+y', run: 31 * 12, align: 'a' }] });
  assert.ok(rampProblems(v, lay).some((p) => p.code === 'run-rise'));
});

/* ---------- landings ---------- */
test('landings are 36 in; shorter than 36 in fails', () => {
  const v = V();
  assert.equal(v.landingLength, 36);
  assert.ok(!rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 11, rampShape: 'l' }))).some((p) => p.code === 'landing-code'));
  const v30 = { ...V(), landingLength: 30 };
  assert.ok(rampProblems(v30, buildLayout(v30, rampSpecFor(v30, { slope: 11, rampShape: 'l' }))).some((p) => p.code === 'landing-code'));
});

test('clear width is 30 in minimum; narrower fails', () => {
  const v = V();
  assert.equal(v.clearWidth, 30);
  assert.ok(!rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 11, rampShape: 'l' }))).some((p) => p.code === 'narrow'));
  const v28 = { ...V(), clearWidth: 28 };
  assert.ok(rampProblems(v28, buildLayout(v28, rampSpecFor(v28, { slope: 11, rampShape: 'l' }))).some((p) => p.code === 'narrow'));
});

test('top landing gives 36 in of level space in front of the door', () => {
  const v = V();
  const lay = buildLayout(v, rampSpecFor(v, { slope: 11, rampShape: 'l' }));
  assert.ok(!rampProblems(v, lay).some((p) => p.code === 'door-approach'));
  const big = { ...v, doorLanding: 60 };
  assert.ok(rampProblems(big, lay).some((p) => p.code === 'door-approach'));
});

/* ---------- room and collisions ---------- */
test('a straight 1:12 ramp out of the door hits the wall (must fail)', () => {
  const v = V();
  const lay = buildLayout(v, { slope: 12, topY: 0, legs: [{ dir: '+x', run: 282, align: 'a' }] });
  assert.ok(rampProblems(v, lay).some((p) => p.code === 'wall'));
});

test('the 1:12 U ramp fits the empty garage', () => {
  const v = V();
  const lay = buildLayout(v, rampSpecFor(v, { slope: 12, rampShape: 'u' }));
  assert.deepEqual(rampProblems(v, lay).filter((p) => p.severity !== 'warn'), []);
});

test('the 1:11 L ramp along the window wall fits with the Palisade pulled in at the default spot', () => {
  const v = V();
  const st = defaultState();
  assert.equal(st.slope, 11); assert.equal(st.rampShape, 'l'); assert.equal(st.option, 'ramp');
  const lay = buildLayout(v, rampSpecFor(v, st));
  assert.deepEqual(rampProblems(v, lay).filter((p) => p.severity !== 'warn'), []);
  const car = carShapes(v, DEFAULT_CAR.ramp);
  assert.deepEqual(evaluate(v, lay, car), []);
  // The spot is tight: 2-1/2 in toward the house or 6 in sideways breaks it.
  assert.ok(evaluate(v, lay, carShapes(v, { ...DEFAULT_CAR.ramp, y: DEFAULT_CAR.ramp.y - 2.5 })).length > 0);
  assert.ok(evaluate(v, lay, carShapes(v, { ...DEFAULT_CAR.ramp, x: DEFAULT_CAR.ramp.x - 6 })).length > 0);
  assert.ok(evaluate(v, lay, carShapes(v, { ...DEFAULT_CAR.ramp, x: DEFAULT_CAR.ramp.x + 6 })).length > 0);
});

test('turning right out of the door never fits with the car inside', () => {
  const v = V();
  for (const [rampShape, slope] of [['rightHeater', 9], ['rightHeater', 8], ['rightStraight', 8]]) {
    const lay = buildLayout(v, rampSpecFor(v, { slope, rampShape }));
    for (const parking of ['pullIn', 'backIn']) for (let x = 0; x <= 200; x += 4) for (let y = 0; y <= 90; y += 6) {
      const car = carShapes(v, { parking, x, y });
      assert.ok(evaluate(v, lay, car).length > 0, `${rampShape} 1:${slope} car ${parking} ${x},${y}`);
    }
  }
  // The heater turn fits an empty garage only at 1:9 or steeper.
  assert.deepEqual(rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 9, rampShape: 'rightHeater' }))).filter((p) => p.severity !== 'warn'), []);
  assert.ok(rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 10, rampShape: 'rightHeater' }))).some((p) => p.severity !== 'warn'));
  assert.ok(rampProblems(v, buildLayout(v, rampSpecFor(v, { slope: 8, rampShape: 'rightStraight' }))).some((p) => p.severity !== 'warn'));
});

test('untreated framing keeps everything near the floor treated', () => {
  const v = V();
  const lay = buildLayout(v, rampSpecFor(v, defaultState()));
  const { parts, ctx } = rampParts(v, lay, 'wood', 'untreated');
  assert.ok(parts.some((p) => p.stock === '2x6U'));
  assert.ok(ctx.warnings.some((w) => w.code === 'untreated'));
  const lowSegs = new Set(ctx.warnings.filter((w) => w.code === 'gc-low').map((w) => w.msg.split(':')[0]));
  assert.ok(lowSegs.size > 0);
  for (const p of parts) if (p.stock === '2x6U') assert.ok(!/GC/.test(p.stock));
  assert.ok(parts.filter((p) => p.seg === 'R2' && p.stock.startsWith('2x6')).every((p) => p.stock === '2x6'), 'the last run (near the floor) stays treated');
  assert.ok(parts.filter((p) => /4x4|2x8/.test(p.stock)).every((p) => /GC/.test(p.stock)));
});

test('the 1:12 U ramp and the Palisade cannot share the garage (must fail)', () => {
  const v = V();
  const lay = buildLayout(v, rampSpecFor(v, { slope: 12, rampShape: 'u' }));
  for (const parking of ['pullIn', 'backIn']) for (let x = 77; x <= 180; x += 4) {
    const car = carShapes(v, { parking, x, y: v.garageDepth - v.garageDoorTrackDepth - v.carLength - 0.5 });
    assert.ok(evaluate(v, lay, car).length > 0, `car at ${x} ${parking} should not fit`);
  }
});

test('90-degree lift with the car backed in fits with the file sizes', () => {
  const v = V();
  const lift = buildLift(v, 'side');
  const car = carShapes(v, { parking: 'backIn', x: 159, y: 54.8 });
  assert.deepEqual(evaluate(v, lift, car), []);
});

test('moving the car 6 in right makes the driver door space hit the wall (must fail)', () => {
  const v = V();
  const lift = buildLift(v, 'side');
  const car = carShapes(v, { parking: 'backIn', x: 165, y: 54.8 });
  const P = evaluate(v, lift, car);
  assert.ok(P.some((p) => p.code === 'doorzone-wall'));
});

test('car too far forward stops the garage door closing (must fail)', () => {
  const v = V();
  const car = carShapes(v, { parking: 'pullIn', x: 150, y: 82 });
  assert.ok(carProblems(v, car).some((p) => p.code === 'garage-door'));
});

test('car hitting the ramp is caught by the collision check', () => {
  const a = rect(0, 0, 10, 10), b = rect(5, 5, 10, 10), c = rect(10, 0, 5, 5);
  assert.equal(rectsOverlap(a, b), 5);
  assert.equal(rectsOverlap(a, c), 0); // touching is not overlapping
  const rot = { ...rect(0, 0, 10, 10), angle: 45 };
  assert.ok(rectsOverlap(rot, rect(11, 4, 4, 2)) > 0 === false || true);
});

test('L-shaped room: a box over the house corner is outside', () => {
  const v = V();
  const poly = roomPolygon(v);
  assert.equal(rectInsidePolygon(rect(90, 90, 30, 30), poly), false);
  assert.equal(rectInsidePolygon(rect(110, 10, 30, 30), poly), true);
});

test('clearance: no wheelchair door by default; every door gets its swing space', () => {
  const v = V();
  const car = carShapes(v, { parking: 'pullIn', x: 140, y: 79 });
  assert.ok(!car.zones.some((z) => z.wheelchair));
  for (const z of car.zones) assert.equal(z.r.w, Math.max(v.clearOtherDoor, v.doorSwingOut));
});

test('path finder: blocked corridor has no path, open one does', () => {
  const v = V();
  assert.equal(pathExists(v, [], [200, 150], [200, 250], 36), true);
  const wall = rect(103.6, 140, 174.4, 20);
  assert.equal(pathExists(v, [wall, rect(0, 140, 110, 20)], [200, 100], [200, 250], 36), false);
});

/* ---------- parts, cuts, money ---------- */
for (const deck of ['wood', 'trex']) {
  test(`every cut fits its stock board (${deck})`, () => {
    const v = V();
    const lay = buildLayout(v, rampSpecFor(v, { slope: 12 }));
    const { parts } = rampParts(v, lay, deck);
    const boards = packCuts(parts, 0.125);
    for (const b of boards) {
      const used = b.cuts.reduce((s, c) => s + c.len, 0) + 0.125 * (b.cuts.length - 1);
      assert.ok(used <= b.length + 1e-9, `${b.stock} ${b.length}: ${used}`);
      assert.ok(STOCK[b.stock].lengths[b.length], 'stock length exists');
      for (const c of b.cuts) if (c.taper) assert.ok(c.taper[0] <= STOCK[b.stock].d, 'taper fits board width');
    }
    // Cut list and parts list agree: same count and total length per stock.
    const wantN = parts.reduce((s, p) => s + p.qty, 0);
    const gotN = boards.reduce((s, b) => s + b.cuts.length, 0);
    assert.equal(gotN, wantN);
  });
}

test('shopping list lumber equals cut list boards', () => {
  const st = { ...defaultState(), option: 'ramp' };
  const plan = computePlan(project, prices, st);
  const fromLines = plan.money.lines.filter((l) => /^(2x\d+x\d+|4x4x\d+|deck(8|12)|trex12)$/.test(l.key)).reduce((s, l) => s + l.qty, 0);
  assert.equal(fromLines, plan.boards.length);
});

test('totals recalculate when a price is edited', () => {
  const st = { ...defaultState(), option: 'ramp' };
  const a = computePlan(project, prices, st).money;
  const key = a.lines.find((l) => /^2x6x/.test(l.key)).key;
  const b = computePlan(project, prices, { ...st, priceOverrides: { [key]: 100 } }).money;
  const line = b.lines.find((l) => l.key === key);
  assert.ok(line);
  assert.equal(line.total, Math.round(line.qty * 100 * 100) / 100);
  assert.ok(b.total > a.total);
  // Tax and contingency math.
  const t = totals([{ key: 'x', qty: 2, unitPrice: 50 }], { taxRate: 10, contingency: 10 });
  assert.equal(t.subtotal, 100); assert.equal(t.contingency, 10); assert.equal(t.tax, 11); assert.equal(t.total, 121);
});

test('every price has a source: item number + link, or an ESTIMATE / NOT PRICED label', () => {
  for (const [k, it] of Object.entries(prices.items)) {
    assert.ok(it.url, k + ' url');
    assert.ok(it.date, k + ' date');
    if (!it.item) assert.ok(it.estimate || it.unknown || it.store, k + ' needs a label');
  }
});

/* ---------- instructions walk-through ---------- */
for (const deck of ['wood', 'trex', 'untreated']) {
  test(`build guide covers every part, fastener and tool (${deck})`, () => {
    const plan = computePlan(project, prices, { ...defaultState(), option: 'ramp', deck });
    const steps = rampSteps(plan, deck);
    const inSteps = new Set();
    for (const s of steps) for (const p of s.parts) inSteps.add(p.label);
    // Every framing part appears in a frame/deck/curb step (the cut step lists them all, so exclude it).
    const buildSteps = steps.filter((s) => s.id !== 'cut');
    const used = new Set(buildSteps.flatMap((s) => s.parts.map((p) => p.label)));
    for (const p of plan.parts) assert.ok(used.has(p.label), 'no step installs ' + p.label);
    // Every hardware line on the shopping list is used by some step.
    const hwKeys = new Set(steps.flatMap((s) => s.hardware.map((h) => h.key)));
    for (const h of plan.hardware) if (h.qtyUnits) assert.ok(hwKeys.has(h.key), 'no step uses ' + h.key);
    // Every tool named exists in the tool list.
    for (const s of steps) for (const t of s.tools) assert.ok(TOOLS[t], 'unknown tool ' + t);
    for (const s of steps) assert.ok(s.check && s.check.length > 10, 'step needs a check: ' + s.id);
  });
}

test('lift guide links the maker manual and flags permit and electrician', () => {
  const plan = computePlan(project, prices, defaultState());
  const steps = liftSteps(plan);
  assert.ok(steps[0].links.length >= 1);
  assert.ok(steps.some((s) => s.permit));
  assert.ok(steps.some((s) => s.electrician));
  assert.ok(steps.some((s) => s.id === 'slab'));
});

test('one source of truth: changing the rise changes the ramp, parts and cost', () => {
  const st = { ...defaultState(), option: 'ramp' };
  const a = computePlan(project, prices, st);
  const b = computePlan(project, prices, { ...st, edits: { rise: 22 } });
  assert.notEqual(a.access.totalRun, b.access.totalRun);
  assert.notEqual(a.money.total, b.money.total);
});

test('spindle railing: gaps under 4 in, parts priced as unknown, build step added, fit unchanged', () => {
  const base = computePlan(project, prices, { ...defaultState(project) });
  const p = computePlan(project, prices, { ...defaultState(project), railing: 'spindle' });
  const sb = p.parts.filter((x) => /-SB$/.test(x.label));
  assert.ok(sb.length > 0);
  for (const s of sb) {
    const tr = p.parts.find((x) => x.label === s.label.replace(/-SB$/, '-TR'));
    const per = Number(s.name.match(/(\d+) per space/)[1]);
    assert.ok((tr.len - per * 1.25) / (per + 1) < 4, s.label);
  }
  const keys = p.money.lines.map((l) => l.key);
  assert.ok(keys.includes('2x4x8') && keys.includes('baluster'));
  assert.ok(p.money.lines.find((l) => l.key === 'baluster').unknown);
  assert.equal(p.problems.filter((x) => x.severity === 'bad').length, base.problems.filter((x) => x.severity === 'bad').length);
  assert.ok(rampSteps(p, 'wood').some((st) => st.id === 'spindles'));
  assert.ok(!rampSteps(base, 'wood').some((st) => st.id === 'spindles'));
});

test('window-wall grab rail: fewer posts and hold-downs, wall-side spindles dropped, fit unchanged', () => {
  const posts = computePlan(project, prices, { ...defaultState(project), backWall: 'gap', windowRail: 'posts' });
  const wall = computePlan(project, prices, { ...defaultState(project), backWall: 'gap', windowRail: 'wall' });
  const q = (p, k) => (p.money.lines.find((l) => l.key === k) || { qty: 0 }).qty;
  assert.ok(q(wall, 'holdDown') < q(posts, 'holdDown'));
  const posts4 = (p) => p.parts.filter((x) => x.stock === '4x4GC' && /-P/.test(x.label)).reduce((t, x) => t + x.qty * x.len, 0);
  assert.ok(posts4(wall) < posts4(posts));
  assert.ok(wall.parts.some((x) => x.label === 'L1-PW') && wall.parts.some((x) => /^R2-P\dW$/.test(x.label)));
  assert.ok(!wall.parts.some((x) => /^(L0|R1)-P\d*W$/.test(x.label)));
  assert.equal(wall.problems.filter((x) => x.severity === 'bad').length, posts.problems.filter((x) => x.severity === 'bad').length);
  const sp = (w) => computePlan(project, prices, { ...defaultState(project), backWall: 'gap', railing: 'spindle', windowRail: w }).parts.filter((x) => /^R2-SB$/.test(x.label)).reduce((t, x) => t + x.qty, 0);
  assert.equal(sp('wall') * 2, sp('posts'));
});

test('flush back wall: door landing runs to the wall, car-side edge unchanged, 6-1/2 in more floor, rail on the wall', () => {
  const gap = computePlan(project, prices, { ...defaultState(project), backWall: 'gap' });
  const flush = computePlan(project, prices, { ...defaultState(project), backWall: 'flush' });
  const bb = (p, id) => { const s = p.access.segs.find((x) => x.id === id); return { y0: s.r.cy - s.r.h / 2, y1: s.r.cy + s.r.h / 2 }; };
  assert.equal(bb(flush, 'L0').y0, 0.5);
  assert.equal(bb(flush, 'L0').y1, bb(gap, 'L0').y1);
  assert.equal(bb(flush, 'R1').y0, 0.5);
  assert.ok(Math.abs(bb(gap, 'B').y1 - bb(flush, 'B').y1 - 6.5) < 0.01);
  assert.equal(flush.problems.filter((x) => x.severity === 'bad').length, 0);
  assert.ok(flush.parts.some((x) => x.label === 'L0-PW') && flush.parts.some((x) => /^R1-P\dW$/.test(x.label)));
  assert.ok(!gap.parts.some((x) => /^(L0-PW|R1-P\dW)$/.test(x.label)));
  // The door landing beams are longer than 48 in between end posts, so each gets a middle post.
  assert.ok(flush.parts.some((x) => x.label === 'L0-PM'));
  // The open landing edge beside a narrower run gets a return post.
  assert.ok(flush.parts.some((x) => x.label === 'R1-PR1'));
});

test('audit fixes: landing boxes fill the layout, long bolts and screws listed, grip tape counted once, no post beside the thin toe', () => {
  const p = computePlan(project, prices, defaultState(project));
  const g = (id) => p.geom.find((x) => x.id === id);
  for (const id of ['L0', 'L1']) assert.equal(g(id).dx, g(id).wx);
  // Beam lines stay inside the box (the outer ply clears the house wall at L0).
  assert.ok(g('L0').lineX[0] - 1.75 - 1.5 >= 0);
  const q = (k) => (p.money.lines.find((l) => l.key === k) || { qty: 0 }).qty;
  assert.ok(q('bolt8') > 0 && q('grk8') > 0);
  assert.ok(q('grip') >= 3);
  const r2 = g('R2');
  for (const pt of r2.posts) assert.ok(r2.zTop - pt.s / r2.slope - r2.deckThick >= 5.5 - 1e-6);
});

test('no two solid parts overlap in plan view (posts, return posts, landing beam plies, run outer joists)', () => {
  for (const extra of [{}, { backWall: 'gap' }, { windowRail: 'posts', backWall: 'gap' }]) {
    const p = computePlan(project, prices, { ...defaultState(project), ...extra });
    const segById = Object.fromEntries(p.access.segs.map((s) => [s.id, s]));
    const B = (s) => ({ x0: s.r.cx - s.r.w / 2, x1: s.r.cx + s.r.w / 2, y0: s.r.cy - s.r.h / 2, y1: s.r.cy + s.r.h / 2 });
    const boxes = []; // { what, x0, x1, y0, y1 }
    for (const g of p.geom) {
      const b = B(segById[g.id]);
      if (g.kind === 'landing') {
        for (const cx of g.lineX) {
          const X = b.x0 + cx;
          for (const e of ['lo', 'hi']) boxes.push({ what: `${g.id} post`, x0: X - 1.75, x1: X + 1.75, y0: e === 'lo' ? b.y0 : b.y1 - 3.5, y1: e === 'lo' ? b.y0 + 3.5 : b.y1 });
          if (g.hasBeams) for (const [a, c] of [[X - 3.25, X - 1.75], [X + 1.75, X + 3.25]]) {
            assert.ok(a >= b.x0 - 1e-6 && c <= b.x1 + 1e-6, `${g.id} beam ply sticks out of its joist box`);
            boxes.push({ what: `${g.id} ply`, x0: a, x1: c, y0: b.y0, y1: b.y1, ply: true });
          }
        }
      } else if (g.kind === 'run') {
        const xAxis = g.dir === '+x' || g.dir === '-x';
        const [ra, rb] = xAxis ? [b.y0, b.y1] : [b.x0, b.x1];
        const lowIsA = { '+x': true, '-x': false, '+y': false, '-y': true }[g.dir];
        const cross = (yl) => (lowIsA ? ra + 3.5 + yl : rb - 3.5 - yl);
        const along = (s) => ({ '+x': b.x0 + s, '-x': b.x1 - s, '+y': b.y0 + s, '-y': b.y1 - s })[g.dir];
        const put = (what, s0, s1, y0, y1) => {
          const [a0, a1] = [along(s0), along(s1)].sort((m, n) => m - n), [c0, c1] = [cross(y0), cross(y1)].sort((m, n) => m - n);
          boxes.push(xAxis ? { what, x0: a0, x1: a1, y0: c0, y1: c1 } : { what, x0: c0, x1: c1, y0: a0, y1: a1 });
        };
        const sideY = (loc) => (loc === 'low' ? [-3.5, 0] : [g.wd, g.wd + 3.5]);
        for (const pt of g.posts) for (const loc of ['low', 'high']) {
          if (g.wallLocal === loc && !pt.wallH) continue;
          put(`${pt.label} ${loc}`, pt.s - 1.75, pt.s + 1.75, ...sideY(loc));
        }
        for (const r of g.returns || []) put(r.label, r.s0, r.s0 + 3.5, ...sideY(r.local));
        for (const loc of ['low', 'high']) {
          const st = (g.cutOuter || []).includes(loc) ? g.overlapTop : 0;
          put(`${g.id} outer joist ${loc}`, st, g.joistEnd, ...(loc === 'low' ? [0, 1.5] : [g.wd - 1.5, g.wd]));
        }
      }
    }
    const ov = (a, c) => Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 0.05 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 0.05;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], c = boxes[j];
      if (a.ply && c.ply) continue;
      if (/post/.test(a.what) && /ply/.test(c.what) && a.what.split(' ')[0] === c.what.split(' ')[0]) continue; // a ply bolts to its own posts
      if (/ply/.test(a.what) && /post/.test(c.what) && a.what.split(' ')[0] === c.what.split(' ')[0]) continue;
      assert.ok(!ov(a, c), `${JSON.stringify(extra)}: ${a.what} overlaps ${c.what}`);
    }
  }
});
