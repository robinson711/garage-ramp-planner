// Checks for the Compare screen logic and the browser-only scan reader.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compareAll, defaultState, computePlan } from '../js/plan.js';
import { parseScanText } from '../js/scan.js';
import { rampSteps } from '../js/steps.js';
import { DECKING } from '../js/materials.js';

const project = JSON.parse(fs.readFileSync(new URL('../data/project.json', import.meta.url)));
const prices = JSON.parse(fs.readFileSync(new URL('../data/prices.json', import.meta.url)));

test('compare: only the 90-degree lift fits with the car inside, and no ramp at 1:10 or gentler fits', () => {
  const rows = compareAll(project, prices, defaultState());
  const fits = rows.filter((r) => r.fits).map((r) => r.option + ':' + (r.liftVariant || r.slope));
  assert.deepEqual(fits, ['lift:side']);
  for (const r of rows.filter((x) => !x.fits)) assert.ok(r.problems.length > 0, r.name + ' must say why it does not fit');
});

test('compare: Trex costs more than wood for the same ramp, and labor is never a line', () => {
  const rows = compareAll(project, prices, defaultState());
  const wood = rows.find((r) => r.option === 'ramp' && r.slope === 12 && r.deck === 'wood');
  const trex = rows.find((r) => r.option === 'ramp' && r.slope === 12 && r.deck === 'trex');
  assert.ok(trex.money.total > wood.money.total);
  for (const r of rows) for (const l of r.money.lines) assert.ok(!/labor|install service/i.test(l.name), l.name);
});

test('1:10 ramp always carries the NOT ADA warning', () => {
  const p = computePlan(project, prices, { ...defaultState(), option: 'ramp', slope: 10 });
  assert.ok(p.warnings.some((w) => w.code === 'not-ada'));
});

test('scan reader: DXF lines in metres become inches, squared to the corner', () => {
  const dxf = ['0', 'SECTION', '2', 'ENTITIES', '0', 'LINE', '8', '0', '10', '1', '20', '1', '11', '8', '21', '1', '0', 'LINE', '8', '0', '10', '8', '20', '1', '11', '8', '21', '5', '0', 'ENDSEC', '0', 'EOF'].join('\n');
  const s = parseScanText('room.dxf', dxf);
  assert.ok(Math.abs(s.width - 7 * 39.3701) < 0.01);
  assert.ok(Math.abs(s.depth - 4 * 39.3701) < 0.01);
});

test('scan reader: a RoomPlan-style wall is read from its transform and width', () => {
  const wall = { transform: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 2, 0, 3, 1], dimensions: [4, 2.5, 0] };
  const s = parseScanText('scan.json', JSON.stringify({ rooms: [{ walls: [wall], doors: [] }] }));
  assert.equal(s.segs.length, 1);
  assert.ok(Math.abs(s.segs[0].len - 4 * 39.3701) < 0.01);
});

test('Trex build step uses the Trex gap and Trex screws', () => {
  const p = computePlan(project, prices, { ...defaultState(), option: 'ramp', deck: 'trex' });
  const st = rampSteps(p, DECKING.trex.label).find((s) => s.id === 'deck');
  assert.ok(st.words.some((w) => w.includes('3/16')));
  assert.equal(st.hardware[0].key, 'trexScrew');
});
