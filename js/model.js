// Builds the garage scene (room, fixed obstacles, car) from the values in data/project.json.
// Everything here is derived. Nothing in this file holds a measurement of its own.
import { rect, rectInsidePolygon, rectsOverlap, outsideAmount } from './geometry.js';

/** Fixed sizes for the wood ramp build. Derived from the design rules, not from the garage. */
export function rampConstants(v) {
  const railProj = 3.25;        // handrail bracket + rail: 1-1/2 in clearance (ADA 505.5) + ~1-3/4 in rail
  const post = 3.5;             // 4x4 post actual size
  const clear = v.clearWidth;   // 36 in between handrails
  const deck = clear + 2 * railProj;          // deck width of a run
  const outer = deck + 2 * post;              // footprint incl. posts outside the rim joists
  const landClear = v.landingLength;          // 60 in clear
  const landDeck = landClear + 2 * railProj;  // landing deck size
  const landOuter = landDeck + 2 * post;
  return { railProj, post, clear, deck, outer, landClear, landDeck, landOuter, deckThick: 0.75, joistDepth: 5.5 };
}

/** Plain numbers from the values table. */
export function plainValues(project) {
  const out = {};
  for (const [k, o] of Object.entries(project.values)) out[k] = o.v;
  return out;
}

export function roomPolygon(v) {
  const W = v.garageWidth, D = v.garageDepth, nw = v.notchWidth, nd = v.notchDepth;
  return [[nw, 0], [W, 0], [W, D], [0, D], [0, nd], [nw, nd]];
}

/** The house door: where it is, and which way its wall faces. */
export function houseDoor(v) {
  return {
    x: v.notchWidth,                       // door is in the wall at x = notchWidth, facing +x
    y0: v.doorFromBackWall,
    y1: v.doorFromBackWall + v.doorClearWidth,
    width: v.doorClearWidth,
    hinge: v.doorHinge,                    // 'front' = hinge side nearer the garage door (larger y)
    latchY: v.doorHinge === 'front' ? v.doorFromBackWall : v.doorFromBackWall + v.doorClearWidth,
  };
}

/** Floor areas that must stay clear. kind:
 *  'solid'  — nothing may go here (walls, equipment)
 *  'keep'   — keep clear of ramp and car body (work spaces, paths); people may stand here
 */
export function fixedZones(v) {
  const z = [];
  z.push({ id: 'heater', label: 'Water heater + filter work space', kind: 'keep',
    r: rect(v.heaterLeft, v.notchDepth, v.heaterRight - v.heaterLeft, v.heaterClear), unverified: true });
  z.push({ id: 'panel', label: 'Electrical panel working space', kind: 'keep',
    r: rect(0, v.panelFromBack, v.panelClear, v.panelWidth), unverified: true });
  z.push({ id: 'sideDoor', label: 'Path inside the outside side door', kind: 'keep',
    r: rect(v.sideDoorLeft - 2, v.garageDepth - v.sideDoorPath, v.sideDoorWidth + 4, v.sideDoorPath) });
  z.push({ id: 'garageDoorStrip', label: 'Garage door, tracks and safety eyes', kind: 'keep',
    r: rect(v.garageDoorLeft - 6, v.garageDepth - v.garageDoorTrackDepth, v.garageDoorWidth + 12, v.garageDoorTrackDepth) });
  return z;
}

/**
 * The car and its clear zones.
 * parking: 'pullIn' (nose toward the house / back wall) or 'backIn'.
 * x: left edge of the car BODY (not mirrors). y: the end of the car nearest the back wall.
 */
export function carShapes(v, { parking = 'pullIn', x, y, doors = defaultDoors() }) {
  const L = v.carLength, W = v.carWidth, m = v.mirrorEach;
  const body = rect(x, y, W, L);
  const noseAtBack = parking === 'pullIn';
  // Distance along the car from the end nearest the back wall.
  const fromBack = (dNose, len) => (noseAtBack ? dNose : L - dNose - len);
  const fd0 = fromBack(v.frontDoorFromNose, v.frontDoorLen);
  const rd0 = noseAtBack ? v.frontDoorFromNose + v.frontDoorLen + 2 : L - (v.frontDoorFromNose + v.frontDoorLen + 2) - v.rearDoorLen;
  const mirrorY = noseAtBack ? y + v.frontDoorFromNose - 2 : y + L - v.frontDoorFromNose - 4;
  const mirrors = rect(x - m, mirrorY, W + 2 * m, 6);
  // Which body side is which: pull-in => driver on the left (-x); back-in => driver on the right (+x).
  const driverSide = noseAtBack ? 'left' : 'right';
  const passSide = driverSide === 'left' ? 'right' : 'left';
  const zones = [];
  const add = (key, side, start, len) => {
    const d = doors[key];
    if (!d || !d.used) return;
    const depth = Math.max(d.wheelchair ? v.clearWheelchairDoor : v.clearOtherDoor, v.doorSwingOut);
    const zx = side === 'left' ? x - depth : x + W;
    zones.push({ id: key, label: doorLabel(key), wheelchair: !!d.wheelchair, side,
      r: rect(zx, y + start, depth, len) });
  };
  add('driverFront', driverSide, fd0, v.frontDoorLen);
  add('passFront', passSide, fd0, v.frontDoorLen);
  add('driverRear', driverSide, rd0, v.rearDoorLen);
  add('passRear', passSide, rd0, v.rearDoorLen);
  return { body, mirrors, zones, parking, driverSide, passSide, x, y, L, W };
}

export function defaultDoors() {
  return {
    driverFront: { used: true, wheelchair: false },
    passFront: { used: true, wheelchair: false },
    driverRear: { used: true, wheelchair: false },
    passRear: { used: true, wheelchair: false },
  };
}

export function doorLabel(key) {
  return { driverFront: 'Driver door', passFront: 'Front passenger door', driverRear: 'Rear door, driver side', passRear: 'Rear door, passenger side' }[key];
}

/** Car checks against the room, fixed zones and garage door. Returns a list of problems in words. */
export function carProblems(v, car, extraSolids = [], extraKeeps = []) {
  const P = [];
  const poly = roomPolygon(v);
  const out = outsideAmount(car.body, poly);
  if (out > 0) P.push({ code: 'car-wall', msg: `The car hits a wall by about ${out.toFixed(1)} in.` });
  const mo = outsideAmount(car.mirrors, poly);
  if (mo > 0 && out === 0) P.push({ code: 'mirror-wall', msg: `A mirror hits a wall by about ${mo.toFixed(1)} in.` });
  // Must be able to drive straight out through the garage door.
  const gdL = v.garageDoorLeft, gdR = v.garageDoorLeft + v.garageDoorWidth;
  const mL = car.x - v.mirrorEach, mR = car.x + car.W + v.mirrorEach;
  if (mL < gdL + 2 || mR > gdR - 2) {
    P.push({ code: 'door-path', msg: `The car (with mirrors) does not line up with the garage door opening. It needs to sit between ${gdL + 2} in and ${gdR - 2} in from the left wall.` });
  }
  const sweep = rect(car.x - v.mirrorEach, car.y, car.W + 2 * v.mirrorEach, v.garageDepth - car.y);
  for (const s of extraSolids) {
    const d = rectsOverlap(sweep, s.r);
    if (d > 0) P.push({ code: 'drive-path', msg: `Driving in or out, the car would hit the ${s.label.toLowerCase()} (overlap ${d.toFixed(1)} in).` });
  }
  if (car.y + car.L > v.garageDepth - v.garageDoorTrackDepth - 0.01) P.push({ code: 'garage-door', msg: 'The garage door could not close: the car sticks out too far.' });
  for (const z of fixedZones(v)) {
    const d = Math.max(rectsOverlap(car.body, z.r), rectsOverlap(car.mirrors, z.r));
    if (d > 0 && z.id !== 'garageDoorStrip') P.push({ code: 'car-zone-' + z.id, msg: `The car sits in the ${z.label.toLowerCase()} by ${d.toFixed(1)} in.` });
  }
  for (const zone of car.zones) {
    const zo = outsideAmount(zone.r, poly);
    if (zo > 0) P.push({ code: 'doorzone-wall', msg: `${zone.label}: not enough room to open it with the ${zone.wheelchair ? v.clearWheelchairDoor : Math.max(v.clearOtherDoor, v.doorSwingOut)} in clear space (short by about ${zo.toFixed(1)} in).` });
    for (const s of extraSolids) {
      const d = rectsOverlap(zone.r, s.r);
      if (d > 0) P.push({ code: 'doorzone-solid', msg: `${zone.label}: the ${s.label.toLowerCase()} is in its clear space by ${d.toFixed(1)} in.` });
    }
    for (const z of fixedZones(v)) {
      if (z.id === 'heater' || z.id === 'panel') continue; // a door may open over a work space
      const d = rectsOverlap(zone.r, z.r);
      if (d > 0) P.push({ code: 'doorzone-' + z.id, msg: `${zone.label}: its clear space blocks the ${z.label.toLowerCase()}.` });
    }
  }
  for (const s of extraKeeps) {
    const d = Math.max(rectsOverlap(car.body, s.r), rectsOverlap(car.mirrors, s.r));
    if (d > 0) P.push({ code: 'car-keep', msg: `The car sits in the ${s.label.toLowerCase()} by ${d.toFixed(1)} in.` });
  }
  return P;
}

export function insideRoom(v, r) { return rectInsidePolygon(r, roomPolygon(v)); }
