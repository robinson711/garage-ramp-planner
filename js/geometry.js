// Basic 2D geometry for the planner. All units are inches.
// Coordinate system (top view): x runs from the left wall toward the right wall,
// y runs from the back wall (house side) toward the garage door.

export const EPS = 1e-6;

/** Oriented rectangle: center, size and angle (degrees, counter-clockwise). */
export function rect(x, y, w, h, extra = {}) {
  // Axis-aligned rectangle from its top-left corner.
  return { cx: x + w / 2, cy: y + h / 2, w, h, angle: 0, ...extra };
}

export function corners(r) {
  const a = ((r.angle || 0) * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const hw = r.w / 2, hh = r.h / 2;
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => [
    r.cx + dx * c - dy * s,
    r.cy + dx * s + dy * c,
  ]);
}

export function bounds(r) {
  const pts = corners(r);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

function axesOf(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const ex = q[0] - p[0], ey = q[1] - p[1];
    const len = Math.hypot(ex, ey) || 1;
    out.push([-ey / len, ex / len]);
  }
  return out;
}

function project(pts, ax) {
  let mn = Infinity, mx = -Infinity;
  for (const p of pts) {
    const d = p[0] * ax[0] + p[1] * ax[1];
    if (d < mn) mn = d;
    if (d > mx) mx = d;
  }
  return [mn, mx];
}

/**
 * Overlap depth of two convex polygons (separating axis test).
 * Returns 0 when they only touch or are apart, otherwise the smallest
 * penetration in inches.
 */
export function overlapDepth(polyA, polyB) {
  let best = Infinity;
  for (const ax of [...axesOf(polyA), ...axesOf(polyB)]) {
    const [a0, a1] = project(polyA, ax);
    const [b0, b1] = project(polyB, ax);
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= EPS) return 0;
    if (o < best) best = o;
  }
  return best;
}

export function rectsOverlap(a, b) {
  return overlapDepth(corners(a), corners(b));
}

/** Point in simple polygon (ray casting). Points on the edge count as inside. */
export function pointInPolygon(pt, poly) {
  const [x, y] = pt;
  // Edge check first.
  for (let i = 0; i < poly.length; i++) {
    const [x1, y1] = poly[i];
    const [x2, y2] = poly[(i + 1) % poly.length];
    const cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1);
    if (Math.abs(cross) < 1e-6 && x >= Math.min(x1, x2) - EPS && x <= Math.max(x1, x2) + EPS &&
        y >= Math.min(y1, y2) - EPS && y <= Math.max(y1, y2) + EPS) return true;
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** True when the rectangle lies fully inside the room polygon. */
export function rectInsidePolygon(r, poly) {
  const pts = corners(r);
  if (!pts.every((p) => pointInPolygon(p, poly))) return false;
  // No room corner may sit strictly inside the rectangle (catches the L-shaped notch).
  const inner = { ...r, w: Math.max(r.w - 0.02, 0), h: Math.max(r.h - 0.02, 0) };
  const ip = corners(inner);
  for (const v of poly) {
    if (pointInConvex(v, ip)) return false;
  }
  return true;
}

function pointInConvex(pt, pts) {
  let sign = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const c = (q[0] - p[0]) * (pt[1] - p[1]) - (q[1] - p[1]) * (pt[0] - p[0]);
    if (Math.abs(c) < EPS) return false;
    const s = Math.sign(c);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** How far (inches) a rectangle pokes outside the room. 0 when inside. */
export function outsideAmount(r, poly) {
  if (rectInsidePolygon(r, poly)) return 0;
  // Rough measure: the largest distance of any corner from the polygon.
  let worst = 0.5;
  for (const p of corners(r)) {
    if (!pointInPolygon(p, poly)) worst = Math.max(worst, distToPolygon(p, poly));
  }
  return worst;
}

export function distToPolygon(pt, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    best = Math.min(best, distToSegment(pt, a, b));
  }
  return best;
}

export function distToSegment(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy || 1;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Rotate a point about a center by deg. */
export function rotatePoint([x, y], [cx, cy], deg) {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
}

/** Move/rotate a rectangle about a pivot. */
export function transformRect(r, dx, dy, deg = 0, pivot = null) {
  const p = pivot || [r.cx, r.cy];
  const [nx, ny] = rotatePoint([r.cx + dx, r.cy + dy], [p[0] + dx, p[1] + dy], deg);
  return { ...r, cx: nx, cy: ny, angle: (r.angle || 0) + deg };
}

/* ---------- Feet and inches formatting (to 1/16 inch) ---------- */

export function roundTo16(inches) {
  return Math.round(inches * 16) / 16;
}

function gcd(a, b) { return b ? gcd(b, a % b) : a; }

/** 282.5 -> 23 ft 6-1/2 in */
export function fmtFtIn(inches, { feet = true } = {}) {
  if (!isFinite(inches)) return '—';
  const neg = inches < 0;
  let v = roundTo16(Math.abs(inches));
  let ft = feet ? Math.floor(v / 12 + EPS) : 0;
  let rem = v - ft * 12;
  let whole = Math.floor(rem + EPS);
  let six = Math.round((rem - whole) * 16);
  if (six === 16) { whole += 1; six = 0; }
  if (feet && whole === 12) { ft += 1; whole = 0; }
  let frac = '';
  if (six) { const g = gcd(six, 16); frac = `${six / g}/${16 / g}`; }
  const inPart = whole && frac ? `${whole}-${frac}` : frac ? frac : `${whole}`;
  const s = feet && ft ? `${ft} ft ${inPart} in` : `${inPart} in`;
  return (neg ? '−' : '') + s;
}

export function fmtIn(inches) { return fmtFtIn(inches, { feet: false }); }

/**
 * Parse what a person types: "23 1/2", "23-1/2", "23.5", "1' 11 1/2\"", "1 ft 11.5 in".
 * Returns inches or NaN.
 */
export function parseLength(text) {
  if (typeof text === 'number') return text;
  let s = String(text || '').trim().toLowerCase();
  if (!s) return NaN;
  s = s.replace(/[″"]/g, ' in ').replace(/[′']/g, ' ft ').replace(/feet|foot/g, 'ft').replace(/inches|inch/g, 'in');
  let ft = 0, inch = 0, matched = false;
  const ftM = s.match(/(-?\d+(?:\.\d+)?)\s*ft/);
  if (ftM) { ft = parseFloat(ftM[1]); s = s.replace(ftM[0], ' '); matched = true; }
  s = s.replace(/in/g, ' ').trim();
  if (s) {
    const m = s.match(/^(\d+(?:\.\d+)?)?(?:[\s-]+)?(?:(\d+)\/(\d+))?$/);
    if (!m) return NaN;
    if (m[1]) inch += parseFloat(m[1]);
    if (m[2] && m[3]) {
      if (+m[3] === 0) return NaN;
      inch += parseInt(m[2], 10) / parseInt(m[3], 10);
    }
    if (!m[1] && !m[2]) return NaN;
    matched = true;
  }
  return matched ? ft * 12 + inch : NaN;
}
