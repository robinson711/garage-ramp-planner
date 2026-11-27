// SVG drawings: garage top view, measurement pictures, step pictures, cut diagrams.
import { corners, fmtFtIn, fmtIn } from './geometry.js';
import { boundsOf } from './ramp.js';
import { runPlan, runSide, landingPlan, landingSide, frameLegend } from './framedraw.js';
import { runIso, landingIso } from './isodraw.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const poly = (pts, attrs) => `<polygon points="${pts.map((p) => p.map((n) => n.toFixed(2)).join(',')).join(' ')}" ${attrs}/>`;
const rectSvg = (r, attrs) => poly(corners(r), attrs);

/** Garage top view. opts: { highlight:Set(ids), bad:Set(ids), showZones, measureKey, interactive } */
export function topView(plan, opts = {}) {
  const v = plan.v;
  const W = v.garageWidth, D = v.garageDepth;
  const pad = 30;
  const parts = [];
  parts.push(`<svg class="topview" viewBox="${-pad} ${-pad - 10} ${W + 2 * pad} ${D + 2 * pad + 20}" role="img" aria-label="Top view of the garage, drawn to scale">`);
  parts.push(`<defs><pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="var(--zone)" stroke-width="3"/></pattern>
    <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--measure)"/></marker></defs>`);
  // House (outside the room) and room floor.
  parts.push(`<rect x="0" y="0" width="${v.notchWidth}" height="${v.notchDepth}" fill="var(--house)" />`);
  parts.push(`<text x="${v.notchWidth / 2}" y="${v.notchDepth * 0.3}" class="lbl big" text-anchor="middle">HOUSE</text>`);
  parts.push(poly(plan.room, 'fill="var(--floor)" stroke="var(--wall)" stroke-width="4"'));
  // Garage door and side door openings.
  parts.push(`<line x1="${v.garageDoorLeft}" y1="${D}" x2="${v.garageDoorLeft + v.garageDoorWidth}" y2="${D}" stroke="var(--floor)" stroke-width="6"/>`);
  parts.push(`<line x1="${v.garageDoorLeft}" y1="${D + 8}" x2="${v.garageDoorLeft + v.garageDoorWidth}" y2="${D + 8}" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 4"/>`);
  parts.push(`<text x="${v.garageDoorLeft + v.garageDoorWidth / 2}" y="${D + 24}" class="lbl" text-anchor="middle">GARAGE DOOR</text>`);
  parts.push(`<line x1="${v.sideDoorLeft}" y1="${D}" x2="${v.sideDoorLeft + v.sideDoorWidth}" y2="${D}" stroke="var(--floor)" stroke-width="6"/>`);
  parts.push(`<text x="${v.sideDoorLeft + v.sideDoorWidth / 2}" y="${D + 24}" class="lbl" text-anchor="middle">SIDE DOOR</text>`);
  // House door.
  const d = plan.door;
  parts.push(`<line x1="${d.x}" y1="${d.y0}" x2="${d.x}" y2="${d.y1}" stroke="var(--floor)" stroke-width="6"/>`);
  const hy = d.hinge === 'front' ? d.y1 : d.y0;
  parts.push(`<path d="M ${d.x} ${hy} L ${d.x - d.width} ${hy} A ${d.width} ${d.width} 0 0 ${d.hinge === 'front' ? 1 : 0} ${d.x} ${d.hinge === 'front' ? d.y0 : d.y1}" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 3"/>`);
  parts.push(`<text x="${d.x - 6}" y="${(d.y0 + d.y1) / 2 + 4}" class="lbl" text-anchor="end">DOOR</text>`);
  // Fixed zones.
  if (opts.showZones !== false) for (const z of plan.zones) {
    const bad = opts.bad && opts.bad.has(z.id);
    parts.push(rectSvg(z.r, `fill="url(#hatch)" stroke="${bad ? 'var(--bad)' : 'var(--zone)'}" stroke-width="${bad ? 3 : 1.5}" opacity="0.9"`));
    const b = boundsOf(z.r);
    if (z.id !== 'garageDoorStrip') parts.push(`<text x="${(b.x0 + b.x1) / 2}" y="${(b.y0 + b.y1) / 2 + 3}" class="lbl small" text-anchor="middle">${esc(shortZone(z.id))}</text>`);
  }
  // Access (ramp or lift).
  for (const s of plan.access.segs) {
    const fill = s.kind === 'floor' ? 'var(--floorland)' : s.kind === 'lift' ? 'var(--lift)' : s.kind === 'run' ? 'var(--run)' : 'var(--landing)';
    const bad = opts.bad && opts.bad.has(s.id);
    parts.push(rectSvg(s.r, `fill="${fill}" stroke="${bad ? 'var(--bad)' : 'var(--ink)'}" stroke-width="${bad ? 3 : 1.2}" ${s.kind === 'floor' ? 'stroke-dasharray="5 4"' : ''} data-seg="${s.id}"`));
    const b = boundsOf(s.r);
    // Two short lines so labels stay inside narrow 36 in landings.
    const lines = s.kind === 'run' ? [`${s.id} ↓`, `${fmtIn(s.zTop).replace(/ in$/, "")}→${fmtIn(s.zBot)}`] : s.kind === 'landing' ? [s.id, fmtIn(s.z)] : [s.kind === 'lift' ? 'LIFT' : 'BOTTOM'];
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2 + 4 - (lines.length - 1) * 6;
    parts.push(`<text x="${cx}" y="${cy}" class="lbl small" text-anchor="middle">${lines.map((t, i) => `<tspan x="${cx}" dy="${i ? 12 : 0}">${esc(t)}</tspan>`).join('')}</text>`);
    if (s.kind === 'run') parts.push(arrowFor(s));
  }
  // Car.
  if (plan.car && opts.showCar !== false) {
    const c = plan.car;
    for (const z of c.zones) {
      const bad = opts.bad && opts.bad.has('zone-' + z.id);
      parts.push(rectSvg(z.r, `fill="${z.wheelchair ? 'var(--wc)' : 'var(--doorzone)'}" stroke="${bad ? 'var(--bad)' : 'var(--doorline)'}" stroke-width="${bad ? 3 : 1}" stroke-dasharray="3 3" opacity="0.8"`));
    }
    parts.push(`<g class="car ${opts.interactive ? 'drag' : ''}" data-drag="car">`);
    parts.push(rectSvg(c.mirrors, `fill="var(--carbody)" stroke="var(--ink)" stroke-width="1"`));
    parts.push(rectSvg(c.body, `fill="var(--carbody)" stroke="${opts.bad && opts.bad.has('car') ? 'var(--bad)' : 'var(--ink)'}" stroke-width="${opts.bad && opts.bad.has('car') ? 3 : 1.5}" rx="8"`));
    const b = boundsOf(c.body);
    const noseY = c.parking === 'pullIn' ? b.y0 + 20 : b.y1 - 20;
    parts.push(`<text x="${(b.x0 + b.x1) / 2}" y="${(b.y0 + b.y1) / 2}" class="lbl" text-anchor="middle">PALISADE</text>`);
    parts.push(`<text x="${(b.x0 + b.x1) / 2}" y="${(b.y0 + b.y1) / 2 + 18}" class="lbl small" text-anchor="middle">${c.parking === 'pullIn' ? 'pulled in' : 'backed in'}</text>`);
    parts.push(`<text x="${(b.x0 + b.x1) / 2}" y="${noseY}" class="lbl small" text-anchor="middle">▲ FRONT</text>`.replace('▲', c.parking === 'pullIn' ? '▲' : '▼'));
    parts.push('</g>');
  }
  // Scan overlay.
  if (opts.scanLines) parts.push(`<g class="scan">${opts.scanLines.map((l) => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="var(--scan)" stroke-width="2"/>`).join('')}</g>`);
  // Measurement arrow.
  if (opts.measureKey) parts.push(measureArrow(opts.measureKey, v, plan));
  // Scale bar.
  parts.push(`<g transform="translate(${W - 120},${-pad + 2})"><line x1="0" y1="0" x2="120" y2="0" stroke="var(--ink)" stroke-width="3"/><line x1="0" y1="-5" x2="0" y2="5" stroke="var(--ink)" stroke-width="2"/><line x1="120" y1="-5" x2="120" y2="5" stroke="var(--ink)" stroke-width="2"/><text x="60" y="-6" class="lbl small" text-anchor="middle">10 ft</text></g>`);
  parts.push(`<text x="0" y="${-pad + 4}" class="lbl small">BACK WALL</text>`);
  parts.push('</svg>');
  return parts.join('');
}

function shortZone(id) {
  return { heater: 'HEATER + FILTER', panel: 'PANEL', sideDoor: 'PATH', garageDoorStrip: '' }[id] || id;
}

function arrowFor(s) {
  const b = boundsOf(s.r);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const L = 18;
  const [dx, dy] = { '+x': [1, 0], '-x': [-1, 0], '+y': [0, 1], '-y': [0, -1] }[s.dir];
  return `<line x1="${cx - dx * L - dx * 30}" y1="${cy - dy * L + 14}" x2="${cx + dx * L - dx * 30}" y2="${cy + dy * L + 14}" stroke="var(--ink)" stroke-width="2" marker-end="url(#arr)"/>`;
}

function dimLine(x1, y1, x2, y2, text) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return `<g class="dim"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--measure)" stroke-width="4" marker-start="url(#arr)" marker-end="url(#arr)"/>
    <rect x="${mx - 46}" y="${my - 13}" width="92" height="22" rx="4" fill="var(--bg)" stroke="var(--measure)"/><text x="${mx}" y="${my + 4}" class="lbl small" text-anchor="middle" fill="var(--measure)">${esc(text)}</text></g>`;
}

/** Arrow showing what a measurement is, on the top view. */
export function measureArrow(key, v, plan) {
  const W = v.garageWidth, D = v.garageDepth, nw = v.notchWidth, nd = v.notchDepth;
  const t = (x) => fmtFtIn(x);
  switch (key) {
    case 'garageWidth': return dimLine(0, D - 12, W, D - 12, t(W));
    case 'garageDepth': return dimLine(W - 12, 0, W - 12, D, t(D));
    case 'notchWidth': return dimLine(0, nd + 12, nw, nd + 12, t(nw));
    case 'notchDepth': return dimLine(nw + 12, 0, nw + 12, nd, t(nd));
    case 'doorFromBackWall': return dimLine(nw + 30, 0, nw + 30, v.doorFromBackWall, t(v.doorFromBackWall));
    case 'doorClearWidth': return dimLine(nw + 40, v.doorFromBackWall, nw + 40, v.doorFromBackWall + v.doorClearWidth, fmtIn(v.doorClearWidth));
    case 'garageDoorLeft': return dimLine(0, D - 30, v.garageDoorLeft, D - 30, t(v.garageDoorLeft));
    case 'garageDoorWidth': return dimLine(v.garageDoorLeft, D - 30, v.garageDoorLeft + v.garageDoorWidth, D - 30, t(v.garageDoorWidth));
    case 'heaterLeft': return dimLine(0, nd + 40, v.heaterLeft || 0.01, nd + 40, t(v.heaterLeft));
    case 'heaterRight': return dimLine(0, nd + 50, v.heaterRight, nd + 50, t(v.heaterRight));
    case 'panelFromBack': return dimLine(20, nd, 20, v.panelFromBack, t(v.panelFromBack - nd) + ' (wall)');
    case 'panelWidth': return dimLine(20, v.panelFromBack, 20, v.panelFromBack + v.panelWidth, t(v.panelWidth));
    default: return '';
  }
}

/** Measurement picture for keys that are not on the plan (rise, car, ceiling). */
export function measurePicture(key, v, plan) {
  const side = ['rise', 'rampBottomFloorDrop', 'ceilingHeight', 'thresholdLip'];
  if (side.includes(key)) {
    return `<svg viewBox="0 0 400 220" class="pic" role="img" aria-label="Side view: how to measure the rise">
      <rect x="0" y="40" width="120" height="180" fill="var(--house)"/><text x="60" y="130" class="lbl" text-anchor="middle">HOUSE</text>
      <rect x="110" y="120" width="12" height="10" fill="var(--ink)"/><text x="116" y="112" class="lbl small" text-anchor="middle">threshold</text>
      <line x1="116" y1="120" x2="330" y2="120" stroke="var(--ink)" stroke-width="5"/><text x="330" y="112" class="lbl small" text-anchor="end">level</text>
      <line x1="0" y1="${key === 'rampBottomFloorDrop' ? 200 : 196}" x2="400" y2="210" stroke="var(--wall)" stroke-width="4"/><text x="390" y="205" class="lbl small" text-anchor="end">garage floor (may slope)</text>
      <line x1="${key === 'rampBottomFloorDrop' ? 320 : 180}" y1="124" x2="${key === 'rampBottomFloorDrop' ? 320 : 180}" y2="${key === 'rampBottomFloorDrop' ? 205 : 198}" stroke="var(--measure)" stroke-width="5" marker-start="url(#a2)" marker-end="url(#a2)"/>
      <defs><marker id="a2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--measure)"/></marker></defs>
      <text x="${key === 'rampBottomFloorDrop' ? 312 : 190}" y="168" class="lbl" fill="var(--measure)" ${key === 'rampBottomFloorDrop' ? 'text-anchor="end"' : ''}>${esc(fmtIn(v.rise + (key === 'rampBottomFloorDrop' ? v.rampBottomFloorDrop : 0)))}</text></svg>`;
  }
  if (['carLength', 'carWidth', 'mirrorEach', 'frontDoorFromNose', 'frontDoorLen', 'rearDoorLen', 'doorSwingOut'].includes(key)) {
    const s = 1.6;
    const L = v.carLength / s, Wd = v.carWidth / s;
    const x0 = 40, y0 = 60;
    const fd = v.frontDoorFromNose / s, fl = v.frontDoorLen / s, rl = v.rearDoorLen / s;
    const dims = {
      carLength: [x0, y0 + Wd + 20, x0 + L, y0 + Wd + 20, fmtIn(v.carLength)],
      carWidth: [x0 + L + 16, y0, x0 + L + 16, y0 + Wd, fmtIn(v.carWidth)],
      mirrorEach: [x0 + fd, y0 - v.mirrorEach / s - 2, x0 + fd, y0, fmtIn(v.mirrorEach)],
      frontDoorFromNose: [x0, y0 - 30, x0 + fd, y0 - 30, fmtIn(v.frontDoorFromNose)],
      frontDoorLen: [x0 + fd, y0 - 30, x0 + fd + fl, y0 - 30, fmtIn(v.frontDoorLen)],
      rearDoorLen: [x0 + fd + fl + 1, y0 - 30, x0 + fd + fl + 1 + rl, y0 - 30, fmtIn(v.rearDoorLen)],
      doorSwingOut: [x0 + fd + fl, y0 + Wd, x0 + fd + fl, y0 + Wd + v.doorSwingOut / s, fmtIn(v.doorSwingOut)],
    }[key];
    return `<svg viewBox="0 0 220 ${y0 + Wd + 60}" class="pic" role="img" aria-label="Car seen from above">
      <defs><marker id="a3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--measure)"/></marker></defs>
      <rect x="${x0}" y="${y0}" width="${L}" height="${Wd}" rx="10" fill="var(--carbody)" stroke="var(--ink)"/>
      <text x="${x0 + 6}" y="${y0 + Wd / 2 + 4}" class="lbl small">FRONT</text>
      <rect x="${x0 + fd}" y="${y0 + Wd - 3}" width="${fl}" height="3" fill="var(--ink)"/><rect x="${x0 + fd + fl + 1}" y="${y0 + Wd - 3}" width="${rl}" height="3" fill="var(--ink)"/>
      <rect x="${x0 + fd - 3}" y="${y0 - v.mirrorEach / s}" width="6" height="${v.mirrorEach / s}" fill="var(--ink)"/>
      ${key === 'doorSwingOut' ? `<line x1="${x0 + fd}" y1="${y0 + Wd}" x2="${x0 + fd + fl * 0.7}" y2="${y0 + Wd + v.doorSwingOut / s}" stroke="var(--ink)" stroke-width="3"/>` : ''}
      <line x1="${dims[0]}" y1="${dims[1]}" x2="${dims[2]}" y2="${dims[3]}" stroke="var(--measure)" stroke-width="3" marker-start="url(#a3)" marker-end="url(#a3)"/>
      <text x="${(dims[0] + dims[2]) / 2 + 4}" y="${(dims[1] + dims[3]) / 2 - 4}" class="lbl small" fill="var(--measure)">${esc(dims[4])}</text></svg>`;
  }
  return null;
}

/** Side view of the ramp unrolled: shows slope and heights. */
export function profile(plan) {
  if (plan.access.type !== 'ramp') return '';
  const segs = plan.access.segs;
  let x = 0;
  const pts = [];
  for (const s of segs) {
    const b = boundsOf(s.r);
    const len = s.kind === 'run' ? s.run : s.kind === 'floor' ? plan.v.landingLength : Math.max(b.x1 - b.x0, b.y1 - b.y0);
    const z0 = s.kind === 'run' ? s.zTop : s.z, z1 = s.kind === 'run' ? s.zBot : s.z;
    pts.push({ x, z: z0, s }); x += len; pts.push({ x, z: z1, s });
  }
  const sx = 900 / x, sz = 4;
  const H = 30 * sz + 40;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x * sx} ${H - 20 - p.z * sz}`).join(' ');
  return `<svg viewBox="-10 0 920 ${H + 10}" class="profile" role="img" aria-label="Side view of the ramp, height exaggerated 4 times">
    <line x1="0" y1="${H - 20}" x2="900" y2="${H - 20}" stroke="var(--wall)" stroke-width="3"/>
    <path d="${path}" fill="none" stroke="var(--run)" stroke-width="6"/>
    ${pts.filter((p, i) => i % 2 === 0).map((p) => `<text x="${p.x * sx + 4}" y="${H - 26 - p.z * sz}" class="lbl small">${esc(p.s.id)} ${esc(fmtIn(p.z))}</text>`).join('')}
    <text x="900" y="${H}" class="lbl small" text-anchor="end">Height drawn 4× taller than real so the slope is easy to see.</text></svg>`;
}

/** One stock board with its cuts. */
export function boardSvg(b, idx) {
  const W = 900, h = 70, s = W / b.length;
  let x = 0;
  const cuts = b.cuts.map((c, i) => {
    const w = c.len * s;
    const out = `<g><rect x="${x}" y="10" width="${w}" height="${h - 20}" fill="${i % 2 ? 'var(--cutA)' : 'var(--cutB)'}" stroke="var(--ink)"/>
      ${c.taper ? `<line x1="${x}" y1="10" x2="${x + w}" y2="${10 + (h - 20) * (1 - c.taper[1] / 7.25)}" stroke="var(--bad)" stroke-width="2" stroke-dasharray="6 3"/>` : ''}
      <text x="${x + w / 2}" y="${h / 2 + 2}" class="lbl" text-anchor="middle">${esc(c.label)}</text>
      <text x="${x + w / 2}" y="${h / 2 + 22}" class="lbl small" text-anchor="middle">${esc(fmtIn(c.len))}</text></g>`;
    x += w + 0.125 * s;
    return out;
  }).join('');
  return `<svg viewBox="-2 0 ${W + 4} ${h}" class="board" role="img" aria-label="Board ${idx}: ${b.cuts.length} cuts">${cuts}
    <rect x="${x}" y="10" width="${Math.max(0, W - x)}" height="${h - 20}" fill="url(#none)" stroke="var(--muted)" stroke-dasharray="4 4"/>
    ${W - x > 60 ? `<text x="${x + (W - x) / 2}" y="${h / 2 + 6}" class="lbl small" text-anchor="middle">scrap ${esc(fmtIn(b.waste))}</text>` : ''}</svg>`;
}

/** Big simple pictures for build steps. */
/** Small garage map with this step's part outlined. */
export function stepKeymap(st, plan) {
  if (!st.picture || !st.picture.seg) return '';
  const hl = new Set([st.picture.seg]);
  return `<div class="keymap">${topView(plan, { highlight: hl, showCar: false, bad: new Set() }).replace(`data-seg="${st.picture.seg}"`, `data-seg="${st.picture.seg}" class="hl"`)}<p class="hint">Where ${esc(st.picture.seg)} is (outlined)</p></div>`;
}

export function stepPicture(st, plan, opts = {}) {
  const k = st.picture.kind;
  const icon = (body, label) => `<svg viewBox="0 0 400 260" class="steppic" role="img" aria-label="${esc(label)}">${body}</svg>`;
  switch (k) {
    case 'floorLayout': return `<div class="steppic-wrap">${topView(plan, { showCar: false, bad: new Set() })}</div>`;
    case 'landingFrame':
    case 'runFrame': {
      const g = (plan.geom || []).find((x) => x.id === st.picture.seg);
      const hl = new Set([st.picture.seg]);
      const key = `<div class="keymap">${topView(plan, { highlight: hl, showCar: false, bad: new Set() }).replace(`data-seg="${st.picture.seg}"`, `data-seg="${st.picture.seg}" class="hl"`)}<p class="hint">Where ${esc(st.picture.seg)} is (outlined)</p></div>`;
      if (g) {
        const isRun = g.kind === 'run';
        const kinds = ['post', ...(isRun ? (g.lines.some((l) => l.type === 'beam') ? ['beam'] : []) : g.hasBeams ? ['beam', 'rim'] : ['rim']), 'joist', ...(isRun && (g.sFlat != null || g.lines.some((l) => l.type !== 'beam')) ? ['gc'] : []), 'dim', 'rail'];
        return `<div class="framewrap">
          ${opts.noKey ? '' : `<div class="where">${key}</div>`}
          <section class="figblock"><h3 class="fighead"><span class="fignum">Picture 1</span> What you are building</h3>${isRun ? runIso(g, plan.v.handrailHeight) : landingIso(g, plan.v.handrailHeight)}</section>
          <section class="figblock"><h3 class="fighead"><span class="fignum">Picture 2</span> From above, with measurements</h3>
            <p class="howto">You are looking straight down at the frame before the deck boards go on. ${isRun ? 'The TOP (high) end is on the left, where it meets the landing above. ' : g.isTop ? 'The house wall is on the left. ' : ''}Red lines with end ticks are measurements. Posts are the dark squares.</p>
            ${frameLegend(kinds)}
            ${isRun ? runPlan(g) : landingPlan(g)}</section>
          <section class="figblock"><h3 class="fighead"><span class="fignum">Picture 3</span> From the side, with heights</h3>
            <p class="howto">You are standing beside it. Every height is measured straight up from the floor. The red dashed line is where the top of the handrail will be.${isRun ? ' The heights are drawn stretched taller than real so they are easy to read.' : ''}</p>
            ${isRun ? runSide(g, plan.v.handrailHeight) : landingSide(g, plan.v.handrailHeight)}</section>
        </div>`;
      }
      return `<div class="steppic-wrap">${topView(plan, { highlight: hl, showCar: false, bad: new Set() }).replace(`data-seg="${st.picture.seg}"`, `data-seg="${st.picture.seg}" class="hl"`)}${k === 'runFrame' ? sideDetail() : landingDetail()}</div>`;
    }
    case 'removeSteps': return icon(`<rect x="20" y="40" width="120" height="200" fill="var(--house)"/><rect x="150" y="190" width="60" height="50" fill="var(--landing)" stroke="var(--ink)"/><rect x="150" y="140" width="40" height="50" fill="var(--landing)" stroke="var(--ink)"/><rect x="150" y="100" width="20" height="40" fill="var(--landing)" stroke="var(--ink)"/><path d="M230 160 C 280 120, 300 120, 340 150" stroke="var(--measure)" stroke-width="8" fill="none" marker-end="url(#ah)"/><defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--measure)"/></marker></defs><text x="290" y="110" class="lbl big">LIFT OUT</text>`, 'Lift the old steps out');
    case 'floorCheck': return icon(`<line x1="20" y1="200" x2="380" y2="220" stroke="var(--wall)" stroke-width="6"/><rect x="60" y="150" width="240" height="14" fill="var(--measure)"/><text x="180" y="140" class="lbl" text-anchor="middle">LEVEL</text><line x1="290" y1="164" x2="290" y2="214" stroke="var(--measure)" stroke-width="4"/><text x="300" y="196" class="lbl">measure</text><circle cx="340" cy="60" r="40" fill="none" stroke="var(--bad)" stroke-width="8"/><line x1="312" y1="32" x2="368" y2="88" stroke="var(--bad)" stroke-width="8"/><text x="340" y="66" class="lbl small" text-anchor="middle">DRILL</text>`, 'Check floor slope, no drilling');
    case 'cutting': return icon(`<rect x="20" y="150" width="360" height="30" fill="var(--landing)" stroke="var(--ink)"/><line x1="240" y1="120" x2="240" y2="200" stroke="var(--bad)" stroke-width="4" stroke-dasharray="8 4"/><rect x="200" y="90" width="80" height="40" rx="6" fill="var(--muted)"/><text x="90" y="170" class="lbl">R2-J</text><rect x="40" y="210" width="40" height="30" fill="var(--wc)"/><text x="90" y="232" class="lbl small">preservative on ends</text>`, 'Cut, label, treat ends');
    case 'decking': return icon(Array.from({ length: 9 }, (_, i) => `<rect x="40" y="${30 + i * 24}" width="320" height="20" fill="var(--landing)" stroke="var(--ink)"/><circle cx="70" cy="${40 + i * 24}" r="3"/><circle cx="330" cy="${40 + i * 24}" r="3"/>`).join('') + '<text x="200" y="250" class="lbl" text-anchor="middle">boards across, 2 screws per joist</text>', 'Deck boards across');
    case 'spindle': {
      // One space between two posts, seen from the deck side, with the round handrail in front.
      const sx = 34, deckY = 300, top = deckY - 32 * 7, bot = deckY - 2 * 7, rd = 3.5 * 7;
      const xs = []; for (let i = 0; i < 7; i++) xs.push(80 + 24 + i * 40);
      return `<svg viewBox="0 0 480 380" class="steppic spindlepic" role="img" aria-label="One space of spindle railing, seen from the deck">
        <rect x="0" y="${deckY}" width="480" height="14" fill="#e9d3a6" stroke="#2b2f36"/>
        <text x="8" y="${deckY + 40}" class="lbl small">deck surface</text>
        <rect x="${80 - sx}" y="${deckY - 36 * 7 - 6}" width="${sx}" height="${36 * 7 + 6}" fill="#5f6b78" stroke="#2b2f36"/>
        <rect x="${80 + 330}" y="${deckY - 36 * 7 - 6}" width="${sx}" height="${36 * 7 + 6}" fill="#5f6b78" stroke="#2b2f36"/>
        <line x1="${80 - sx}" y1="${deckY - 36 * 7}" x2="${80 + 330 + sx}" y2="${deckY - 36 * 7}" stroke="#9aa6b2" stroke-width="10"/>
        <rect x="80" y="${top}" width="330" height="${rd}" fill="#d9a74e" stroke="#2b2f36"/>
        <rect x="80" y="${bot - rd}" width="330" height="${rd}" fill="#d9a74e" stroke="#2b2f36"/>
        ${xs.map((x) => `<rect x="${x}" y="${top}" width="10" height="${bot - top}" fill="#c9ab76" stroke="#2b2f36"/>`).join('')}
        <text x="${80 + 165}" y="${deckY - 36 * 7 - 14}" class="lbl small" text-anchor="middle">round handrail (next step), top 36 in</text>
        <text x="${80 + 165}" y="${top - 8 + 30}" class="lbl small" text-anchor="middle" style="paint-order:stroke;stroke:#fff;stroke-width:5px">top rail 2x4</text>
        <text x="${80 + 165}" y="${bot - 4}" class="lbl small" text-anchor="middle" style="paint-order:stroke;stroke:#fff;stroke-width:5px">bottom rail 2x4</text>
        <text x="${80 - sx / 2}" y="${deckY - 120}" class="lbl small" text-anchor="middle" fill="#fff" transform="rotate(-90 ${80 - sx / 2} ${deckY - 120})">post</text>
        <line x1="440" y1="${top}" x2="440" y2="${deckY}" stroke="#c2185b" stroke-width="2"/><line x1="432" y1="${top}" x2="448" y2="${top}" stroke="#c2185b" stroke-width="2"/>
        <text x="452" y="${top + 60}" class="lbl small" fill="#c2185b" transform="rotate(90 452 ${top + 60})">32 in to top of rail</text>
        <line x1="${xs[1] + 10}" y1="${top + 90}" x2="${xs[2]}" y2="${top + 90}" stroke="#c2185b" stroke-width="2"/>
        <text x="${xs[1] + 25}" y="${top + 84}" class="lbl small" fill="#c2185b" text-anchor="middle" style="paint-order:stroke;stroke:#fff;stroke-width:5px">gap under 4 in</text>
        <text x="${xs[4] + 5}" y="${(top + bot) / 2 + 30}" class="lbl small" text-anchor="middle" style="paint-order:stroke;stroke:#fff;stroke-width:5px">spindle</text>
        <text x="${80 + 165}" y="${deckY + 10}" class="lbl small" text-anchor="middle">2 in gap under the bottom rail</text>
      </svg>`;
    }
    case 'curb': return icon(`<rect x="40" y="160" width="320" height="20" fill="var(--landing)" stroke="var(--ink)"/><rect x="40" y="110" width="12" height="50" fill="var(--run)" stroke="var(--ink)"/><rect x="348" y="110" width="12" height="50" fill="var(--run)" stroke="var(--ink)"/><circle cx="200" cy="145" r="15" fill="none" stroke="var(--measure)" stroke-width="3"/><text x="200" y="100" class="lbl" text-anchor="middle">4 in ball cannot roll off</text>`, 'Curbs');
    case 'handrail': return icon(`<rect x="40" y="200" width="320" height="16" fill="var(--landing)" stroke="var(--ink)"/><rect x="60" y="60" width="18" height="140" fill="var(--landing)" stroke="var(--ink)"/><rect x="322" y="60" width="18" height="140" fill="var(--landing)" stroke="var(--ink)"/><line x1="40" y1="78" x2="360" y2="78" stroke="var(--ink)" stroke-width="10" stroke-linecap="round"/><line x1="200" y1="82" x2="200" y2="198" stroke="var(--measure)" stroke-width="3"/><text x="208" y="140" class="lbl" fill="var(--measure)">${esc(fmtIn(plan.v.handrailHeight))}</text><text x="200" y="40" class="lbl" text-anchor="middle">round rail, 1-1/2 in from post</text>`, 'Handrails');
    case 'grip': return icon(`<rect x="40" y="60" width="320" height="140" fill="var(--landing)" stroke="var(--ink)"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="50" y="${75 + i * 26}" width="300" height="10" fill="var(--ink)"/>`).join('')}<text x="200" y="240" class="lbl" text-anchor="middle">grip strip every foot</text>`, 'Grip strips');
    case 'inspect': return icon(`<rect x="110" y="20" width="180" height="220" rx="10" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/>${[0, 1, 2, 3, 4, 5].map((i) => `<path d="M130 ${60 + i * 30} l10 10 l20 -20" stroke="var(--good)" stroke-width="5" fill="none"/><line x1="170" y1="${62 + i * 30}" x2="270" y2="${62 + i * 30}" stroke="var(--muted)" stroke-width="4"/>`).join('')}`, 'Checklist');
    case 'ptCheck': return icon(`<rect x="20" y="150" width="360" height="70" fill="var(--floor)" stroke="var(--wall)" stroke-width="3"/><rect x="60" y="165" width="200" height="34" fill="none" stroke="var(--bad)" stroke-width="3"/><text x="160" y="188" class="lbl small" text-anchor="middle" fill="var(--bad)">POST-TENSIONED / DO NOT CUT</text><text x="200" y="110" class="lbl big" text-anchor="middle">LOOK FOR STAMPS</text><text x="200" y="250" class="lbl" text-anchor="middle">if in doubt — do not drill</text>`, 'Post-tension check');
    case 'power': return icon(`<rect x="160" y="60" width="80" height="120" rx="8" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><rect x="185" y="90" width="10" height="24" fill="var(--ink)"/><rect x="205" y="90" width="10" height="24" fill="var(--ink)"/><circle cx="200" cy="140" r="8" fill="var(--ink)"/><path d="M300 40 l-30 60 h30 l-30 60" stroke="var(--bad)" stroke-width="8" fill="none"/><text x="200" y="230" class="lbl" text-anchor="middle">electrician for new wiring</text>`, 'Power');
    case 'liftSet': return icon(`<rect x="20" y="40" width="100" height="200" fill="var(--house)"/><rect x="120" y="190" width="160" height="14" fill="var(--lift)" stroke="var(--ink)"/><rect x="270" y="60" width="16" height="144" fill="var(--lift)" stroke="var(--ink)"/><line x1="120" y1="120" x2="280" y2="120" stroke="var(--measure)" stroke-dasharray="6 4" stroke-width="3"/><text x="200" y="112" class="lbl" text-anchor="middle">platform top = threshold</text><line x1="0" y1="240" x2="400" y2="240" stroke="var(--wall)" stroke-width="4"/>`, 'Set the lift');
    case 'gate': return icon(`<rect x="20" y="40" width="100" height="200" fill="var(--house)"/><rect x="118" y="70" width="10" height="100" fill="var(--bad)"/><text x="140" y="120" class="lbl">gate / interlock</text><rect x="140" y="226" width="160" height="14" fill="var(--lift)" stroke="var(--ink)"/><text x="220" y="215" class="lbl small" text-anchor="middle">lift down = drop</text>`, 'Upper landing gate');
    case 'permit': return icon(`<rect x="120" y="20" width="160" height="220" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><text x="200" y="70" class="lbl big" text-anchor="middle">PERMIT</text><text x="200" y="110" class="lbl small" text-anchor="middle">Rutherford County</text><text x="200" y="135" class="lbl small" text-anchor="middle">615-898-7734</text>`, 'Permit');
    case 'upkeep': return icon(`<rect x="100" y="40" width="200" height="180" rx="10" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><rect x="100" y="40" width="200" height="40" fill="var(--run)"/><text x="200" y="68" class="lbl" text-anchor="middle" fill="#fff">EVERY MONTH</text>${[0, 1, 2, 3].map((i) => `<rect x="${120 + i * 45}" y="100" width="30" height="30" fill="none" stroke="var(--ink)"/>`).join('')}`, 'Upkeep');
    default: return icon(`<rect x="100" y="30" width="200" height="200" rx="12" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/>${[0, 1, 2, 3].map((i) => `<line x1="130" y1="${80 + i * 40}" x2="270" y2="${80 + i * 40}" stroke="var(--muted)" stroke-width="6"/>`).join('')}<text x="200" y="65" class="lbl" text-anchor="middle">READ FIRST</text>`, 'Read first');
  }
}

function sideDetail() {
  return `<svg viewBox="0 0 400 200" class="steppic" role="img" aria-label="Side view of one support line"><line x1="0" y1="190" x2="400" y2="190" stroke="var(--wall)" stroke-width="4"/>
    <polygon points="20,60 380,120 380,135 20,75" fill="var(--landing)" stroke="var(--ink)"/>
    <rect x="190" y="20" width="22" height="170" fill="var(--run)" stroke="var(--ink)" opacity="0.8"/>
    <rect x="150" y="105" width="100" height="22" fill="var(--landing)" stroke="var(--ink)"/>
    <text x="260" y="118" class="lbl small">beam under joists</text><text x="218" y="40" class="lbl small">post</text><text x="30" y="52" class="lbl small">joist (slopes 1:12)</text></svg>`;
}
function landingDetail() {
  return `<svg viewBox="0 0 400 200" class="steppic" role="img" aria-label="Landing frame"><line x1="0" y1="190" x2="400" y2="190" stroke="var(--wall)" stroke-width="4"/>
    <rect x="40" y="60" width="320" height="20" fill="var(--landing)" stroke="var(--ink)"/>
    ${[50, 190, 330].map((x) => `<rect x="${x}" y="80" width="20" height="110" fill="var(--run)" stroke="var(--ink)"/>`).join('')}
    <rect x="40" y="80" width="320" height="18" fill="var(--landing)" stroke="var(--ink)" opacity="0.7"/>
    <text x="200" y="50" class="lbl small" text-anchor="middle">level both ways</text></svg>`;
}
