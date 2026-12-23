// The website: an 8-screen guided flow. All numbers come from data/project.json and data/prices.json,
// through computePlan() in plan.js. Progress is saved in this browser only.
import { computePlan, compareAll, defaultState, valuesFor, unconfirmed, bestCarSpot, DEFAULT_CAR, RAMP_SHAPES, SLOPES, slopeLabel, accessFor } from './plan.js';
import { rampProblems, boundsOf } from './ramp.js';
import { topView, measurePicture, profile, boardSvg, stepPicture, stepKeymap } from './draw.js';
import { overviewIso, landingIso } from './isodraw.js';
import { frameLegend } from './framedraw.js';
import { hardwareCards } from './hardwaredraw.js';
import { rampSteps, liftSteps, alumSteps, TOOLS } from './steps.js';
import { DECKING, STOCK } from './materials.js';
import { fmtFtIn, fmtIn, parseLength } from './geometry.js';
import { doorLabel } from './model.js';
import { SOURCES, RULES, GENERAL_ASSUMPTIONS, PRO_CHECK, GLOSSARY, USED } from './content.js';
import { parseScanText, scanLines } from './scan.js';

const KEY = 'grp-state-v1';
const SCREENS = [
  { id: 'start', t: 'Start' },
  { id: 'measure', t: 'Measure' },
  { id: 'garage', t: 'Garage' },
  { id: 'compare', t: 'Compare' },
  { id: 'shop', t: 'Shop' },
  { id: 'cut', t: 'Cut' },
  { id: 'build', t: 'Build' },
  { id: 'info', t: 'Info' },
];
const OPTION_NAMES = {
  'lift:side': 'Platform lift, 90-degree exit',
  'lift:straight': 'Platform lift, straight-through',
  ramp: 'Wood ramp',
  alum: 'Aluminum modular ramp kit',
};
const SAFETY = { read: 'Read first', gloves: 'Wear gloves', fall: 'Fall risk', nodrill: 'Do NOT drill', eyes: 'Eye protection', ears: 'Ear protection', mask: 'Dust mask', pinch: 'Pinch points', slip: 'Slip risk', shock: 'Shock risk', heavy: 'Heavy: lift with care' };

let project, prices, state;
let scan = null;
let view = '2d';
let previewUnlocked = false;
let compareCache = { key: null, rows: null };
const app = () => document.getElementById('app');

/* ---------------- helpers ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
const optionKey = (s = state) => (s.option === 'lift' ? 'lift:' + s.liftVariant : s.option);
const tag = (text, cls) => `<span class="tag ${cls}">${esc(text)}</span>`;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: keep going */ }
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') return migrate(s);
  } catch (e) { /* ignore */ }
  return defaultState();
}
/** Saved progress from before the walking-user redesign: keep measurements and checks, reset the design choices. */
function migrate(s) {
  const d = defaultState();
  const old = s.rules !== d.rules;
  const keep = old ? (({ option, liftVariant, slope, rampShape, rampSpec, car, carRotate, ...rest }) => rest)(s) : s;
  const doors = {};
  for (const k of Object.keys(d.doors)) doors[k] = { ...d.doors[k], ...((s.doors || {})[k] || {}), wheelchair: false };
  return { ...d, ...keep, rules: d.rules, doors };
}
function set(patch, rerender = true) {
  state = { ...state, ...patch };
  save();
  if (rerender) render();
}

function plan() { return computePlan(project, prices, state); }

function statusTag(key) {
  const o = project.values[key];
  if (o.status === 'owner-confirmed') return tag('CONFIRMED', 'good');
  if ((state.confirmed || {})[key]) return tag('TAPED', 'good');
  if (/design-rule|design-choice|owner-rule|owner-default/.test(o.status)) return tag('SETTING', 'info');
  if (o.status === 'published') return tag('PUBLISHED — CHECK', 'warn');
  return tag('UNVERIFIED', 'warn');
}

function valueText(key, v) {
  const o = project.values[key];
  const x = v[key];
  if (typeof x !== 'number') return esc(x);
  if (/taxRate|contingency/.test(key)) return x + '%';
  if (/liveLoad/.test(key)) return x + ' psf';
  if (/pointLoad/.test(key)) return x + ' lb';
  if (/slopeRun/.test(key)) return '1:' + x;
  return esc(fmtFtIn(x)) + (x >= 12 ? ` <span class="muted">(${esc(fmtIn(x))})</span>` : '');
}
function isLength(key) { return !/taxRate|contingency|liveLoad|pointLoad|slopeRun/.test(key) && typeof project.values[key].v === 'number'; }

function lockInfo() {
  const list = unconfirmed(project, state);
  return { locked: list.length > 0, list };
}

/** Set to a date while a review's framing fixes are still open; '' once they are all in. */
const REVIEW_OPEN = 'December 23, 2026';

function lockBanner(what) {
  const { list } = lockInfo();
  return `<div class="banner lock" role="status"><h2>🔒 ${esc(what)} is locked</h2>
    <p>Confirm these ${list.length} measurements with a tape first, so you do not buy or cut the wrong sizes:</p>
    <ul class="cols">${list.map((x) => `<li>${esc(x.label)}</li>`).join('')}</ul>
    <p><a class="btn primary" href="#measure">Go to Measure</a></p></div>`;
}

function fitBanner(p) {
  const rv = REVIEW_OPEN && state.option === 'ramp' ? `<div class="banner bad" role="status"><h2>Not ready to buy or cut from yet</h2><p>A review on ${esc(REVIEW_OPEN)} found framing details to fix (part sizes, bolt and screw lengths, some post spots). They are being fixed now. The layout and the savings are shown so you can see them.</p></div>` : '';
  if (!p.problems.length) return rv;
  return rv + `<div class="banner bad" role="alert"><h2>✗ This choice does not fit right now</h2>
    <p>${esc(OPTION_NAMES[optionKey()] || '')}: ${p.problems.length} problem${p.problems.length > 1 ? 's' : ''}. See the Garage screen. Do not build it like this.</p></div>`;
}

function nextButton(id) {
  const i = SCREENS.findIndex((s) => s.id === id);
  const n = SCREENS[i + 1];
  const b = SCREENS[i - 1];
  return `<nav class="pager" aria-label="Next and back">${b ? `<a class="btn" href="#${b.id}">← ${esc(b.t)}</a>` : '<span></span>'}${n ? `<a class="btn primary" href="#${n.id}">Next: ${esc(n.t)} →</a>` : ''}</nav>`;
}

/* ---------------- screens ---------------- */

function screenStart() {
  return `<section class="start">
    <h1>Garage to house, without steps</h1>
    <p class="lead">This site plans a safe, step-free way from the garage into the house for two people who walk, maybe one day with a cane or a walker. If a wheelchair is ever needed, the plan is to add a platform lift then.</p>
    <p class="lead">It checks every choice against the room, the parked Palisade and the ramp rules, and it says in plain words when something does not fit.</p>
    <p class="lead">Go through the steps at the top in order: measure, check the garage, compare the choices, then shop, cut and build.</p>
    <p><a class="btn primary big" href="#measure">Start: confirm the measurements →</a></p>
  </section>`;
}

function measureCard(key, v, p) {
  const o = project.values[key];
  const pic = ['door', 'room', 'obstacles'].includes(o.group) && !measurePicture(key, v, p)
    ? topView(p, { measureKey: key, showCar: false })
    : measurePicture(key, v, p);
  const owner = o.status === 'owner-confirmed';
  const checked = owner || (state.confirmed || {})[key];
  const input = key === 'doorHinge'
    ? `<select id="in-${key}" data-edit="${key}"><option value="front" ${v[key] === 'front' ? 'selected' : ''}>Hinges on the side nearer the garage door</option><option value="back" ${v[key] === 'back' ? 'selected' : ''}>Hinges on the side nearer the back wall</option></select>`
    : `<input id="in-${key}" type="text" inputmode="decimal" data-edit="${key}" value="${esc(isLength(key) ? fmtIn(v[key]).replace(/ in$/, '') : v[key])}" aria-describedby="how-${key}">`;
  return `<article class="mcard ${checked ? 'ok' : ''}" id="m-${key}">
    <header><h3>${esc(o.label)}</h3>${statusTag(key)}</header>
    ${pic ? `<div class="mpic">${pic}</div>` : ''}
    ${o.how ? `<p id="how-${key}" class="how"><strong>How:</strong> ${esc(o.how)}</p>` : ''}
    <div class="mrow"><label for="in-${key}">${isLength(key) ? 'Inches' : 'Value'}</label>${input}<output class="now">${valueText(key, v)}</output></div>
    <p class="err" id="err-${key}" aria-live="polite"></p>
    <p class="src">From: ${esc(o.source || '—')}</p>
    ${o.critical ? `<label class="check big"><input type="checkbox" data-confirm="${key}" ${checked ? 'checked' : ''} ${owner ? 'disabled' : ''}> ${owner ? 'Already confirmed with a tape by the owner' : 'I checked this with a tape measure'}</label>` : ''}
  </article>`;
}

function screenMeasure() {
  const p = plan();
  const v = p.v;
  const keys = Object.keys(project.values);
  const crit = keys.filter((k) => project.values[k].critical);
  const order = ['door', 'room', 'obstacles', 'car', 'rules'];
  crit.sort((a, b) => order.indexOf(project.values[a].group) - order.indexOf(project.values[b].group));
  const done = crit.filter((k) => project.values[k].status === 'owner-confirmed' || (state.confirmed || {})[k]).length;
  const rest = keys.filter((k) => !project.values[k].critical);
  const scanHtml = scan ? scanCompare(v) : '';
  return `<h1>Measure</h1>
    <p class="lead">Each picture shows one tape measurement. The numbers are filled in from the sketch and the scan. Check each one with a tape and tick the box. The cut list and the shopping list unlock when every box is ticked.</p>
    <div class="progress" role="status"><div class="bar"><span style="width:${Math.round((done / crit.length) * 100)}%"></span></div><strong>${done} of ${crit.length} confirmed</strong></div>
    <p class="hint">Type sizes like <code>23 1/2</code>, <code>23-1/2</code>, <code>23.5</code> or <code>1 ft 11-1/2 in</code>. Everything on the site updates.</p>
    <div class="mgrid">${crit.map((k) => measureCard(k, v, p)).join('')}</div>
    <details class="settings"><summary>Rules and settings (change only if you know why)</summary>
      <p>These are design rules and money settings. If you change a rule, the checks on the Garage screen still use the code minimums and will show red if a rule is broken.</p>
      <div class="mgrid">${rest.map((k) => measureCard(k, v, p)).join('')}</div></details>
    <section class="scanbox"><h2>Optional: load your LiDAR scan</h2>
      <p>Pick the <code>scan.json</code> or <code>.dxf</code> file from your scan. It opens only in this browser. Nothing is uploaded or saved. Scan sizes are shown for comparison only and never count as confirmed.</p>
      <label class="btn" for="scanfile">Choose scan file</label><input id="scanfile" type="file" accept=".json,.dxf" class="visually-hidden">
      <p id="scanmsg" aria-live="polite"></p>${scanHtml}</section>
    ${nextButton('measure')}`;
}

function scanCompare(v) {
  const sv = state.scanView || {};
  const W = sv.turn ? scan.depth : scan.width, D = sv.turn ? scan.width : scan.depth;
  const walls = scan.segs.filter((s) => s.kind === 'wall').map((s) => s.len).sort((a, b) => b - a);
  const doors = scan.segs.filter((s) => s.kind === 'door').map((s) => s.len);
  return `<table class="tbl"><caption>Scan compared with the numbers in use</caption>
    <tr><th>What</th><th>Scan</th><th>In use</th></tr>
    <tr><td>Overall width</td><td>${esc(fmtFtIn(W))}</td><td>${esc(fmtFtIn(v.garageWidth))}</td></tr>
    <tr><td>Overall depth</td><td>${esc(fmtFtIn(D))}</td><td>${esc(fmtFtIn(v.garageDepth))}</td></tr>
    <tr><td>Wall lengths in the scan</td><td colspan="2">${walls.map((x) => esc(fmtFtIn(x))).join(', ')}</td></tr>
    ${doors.length ? `<tr><td>Doors in the scan</td><td colspan="2">${doors.map((x) => esc(fmtIn(x))).join(', ')}</td></tr>` : ''}
    </table>
    <p>The scan outline is drawn in purple on the Garage screen. If it looks mirrored or turned, fix it here:</p>
    <div class="btnrow"><button class="btn" data-scan="flipX">Flip left–right</button><button class="btn" data-scan="flipY">Flip front–back</button><button class="btn" data-scan="turn">Turn a quarter</button><button class="btn" data-scan="clear">Remove scan</button></div>`;
}

function badSet(p) {
  const bad = new Set();
  for (const pr of p.problems) {
    const c = pr.code || '';
    if (/^(car-|mirror-wall|door-path|drive-path|garage-door)/.test(c)) bad.add('car');
    if (c.startsWith('zone-')) bad.add(c.slice(5));
    if (c.startsWith('path-')) bad.add('zone-' + c.slice(5));
    if (c.startsWith('doorzone-')) for (const z of p.car.zones) bad.add('zone-' + z.id);
    if (/wall|self|run-rise|door-cover|door-approach/.test(c)) for (const s of p.access.segs) if (pr.msg.includes(s.label)) bad.add(s.id);
    if (c.startsWith('car-zone-')) bad.add(c.slice(9));
  }
  return bad;
}

function garageLive(p) {
  const lines = scan ? scanLines(scan, state.scanView || {}) : null;
  const ok = p.problems.length === 0;
  const svg = topView(p, { interactive: true, bad: badSet(p), scanLines: lines });
  const status = `<div class="status ${ok ? 'good' : 'bad'}" role="status" aria-live="polite">
    <h2>${ok ? '✓ Everything fits' : `✗ ${p.problems.length} problem${p.problems.length > 1 ? 's' : ''}`}</h2>
    ${ok ? '<p>The car parks, every door opens with its clear space, the garage door closes, there is a walking path to the ramp, and the water heater, panel and side door stay clear.</p>' : `<ul>${p.problems.map((x) => `<li>${esc(x.msg)}</li>`).join('')}</ul>`}
    ${p.warnings.map((w) => `<p class="warnline">⚠ ${esc(w.msg)}</p>`).join('')}
  </div>`;
  return { svg, status };
}

function screenGarage() {
  const p = plan();
  const { svg, status } = garageLive(p);
  const ok = optionKey();
  const c = state.car || DEFAULT_CAR[state.option === 'lift' ? 'lift' : 'ramp'];
  const radio = (val, label, note) => `<label class="choice ${ok === val ? 'on' : ''}"><input type="radio" name="opt" value="${val}" ${ok === val ? 'checked' : ''} data-opt="${val}"> <span><strong>${esc(label)}</strong><br><small>${esc(note)}</small></span></label>`;
  const doors = Object.keys(state.doors).map((k) => `<tr><td>${esc(doorLabel(k))}</td>
    <td><label class="check"><input type="checkbox" data-door-used="${k}" ${state.doors[k].used ? 'checked' : ''}> Opens</label></td></tr>`).join('');
  return `<h1>Garage</h1>
    <p class="lead">Drawn to scale from above. Drag the car, or use the arrow buttons. Red means something does not fit, and the box says what.</p>
    <fieldset class="choices"><legend>What gets them from the garage into the house?</legend>
      ${radio('ramp', OPTION_NAMES.ramp, 'Built from treated lumber, with wood or Trex deck boards. For people who walk, with a cane or walker.')}
      ${radio('alum', OPTION_NAMES.alum, 'Bolt-together aluminum kit, same footprint as the wood ramp.')}
      ${radio('lift:side', OPTION_NAMES['lift:side'], 'For later, if a wheelchair is ever needed. A small lift by the door: roll on from the garage-door end, roll off sideways into the house.')}
      ${radio('lift:straight', OPTION_NAMES['lift:straight'], 'For later, if a wheelchair is ever needed. Roll on from the garage side, roll off straight ahead.')}
    </fieldset>
    ${state.option !== 'lift' ? `<fieldset class="choices small"><legend>Ramp details</legend>
      <label>Shape <select data-set="rampShape">${Object.entries(RAMP_SHAPES).map(([k, s]) => `<option value="${k}" ${state.rampShape === k ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
      <label>Slope <select data-set="slope">${SLOPES.map((n) => `<option value="${n}" ${state.slope === n ? 'selected' : ''}>${esc(slopeLabel(n, valuesFor(project, state)))}</option>`).join('')}</select></label>
      ${state.option === 'ramp' ? `<label>Framing lumber <select data-set="framing"><option value="treated" ${(state.framing || 'treated') === 'treated' ? 'selected' : ''}>Pressure-treated</option><option value="untreated" ${state.framing === 'untreated' ? 'selected' : ''}>Untreated (protected indoor area)</option></select></label>
      <label>Railing <select data-set="railing"><option value="round" ${(state.railing || 'round') === 'round' ? 'selected' : ''}>Round metal handrail only</option><option value="spindle" ${state.railing === 'spindle' ? 'selected' : ''}>Wood spindles plus the round handrail</option></select></label>
      ${state.rampShape === 'l' || !state.rampShape ? `<label>Window-wall side <select data-set="windowRail"><option value="wall" ${(state.windowRail || 'wall') === 'wall' ? 'selected' : ''}>Grab rail screwed to the wall (saves posts)</option><option value="posts" ${state.windowRail === 'posts' ? 'selected' : ''}>Handrail on posts, like the car side</option></select></label>
      <label>Back wall <select data-set="backWall"><option value="flush" ${(state.backWall || 'flush') === 'flush' ? 'selected' : ''}>Ramp flush with the back wall, grab rail on the wall</option><option value="gap" ${state.backWall === 'gap' ? 'selected' : ''}>Ramp 7 in off the wall, handrail on posts</option></select></label>` : ''}` : ''}
      ${state.option === 'ramp' ? `<label>Deck boards <select data-set="deck"><option value="wood" ${state.deck === 'wood' ? 'selected' : ''}>Treated wood</option><option value="trex" ${state.deck === 'trex' ? 'selected' : ''}>Trex composite</option><option value="untreated" ${state.deck === 'untreated' ? 'selected' : ''}>Untreated 2x6, laid flat (indoor)</option></select></label>` : ''}
    </fieldset>` : ''}
    <div class="garage">
      <div class="planwrap">
        <div class="btnrow viewbtns" role="group" aria-label="View"><button class="btn ${view === '2d' ? 'on' : ''}" data-view="2d" aria-pressed="${view === '2d'}">2D from above</button><button class="btn ${view === '3d' ? 'on' : ''}" data-view="3d" aria-pressed="${view === '3d'}">3D</button></div>
        <div id="plan" class="plan" tabindex="0" aria-label="Garage plan. When this is selected, the arrow keys move the car 1 inch, Shift plus arrow moves 6 inches." ${view === '3d' ? 'hidden' : ''}>${svg}</div>
        <div id="plan3d" class="plan3d" ${view === '3d' ? '' : 'hidden'}><p>Loading the 3D view…</p></div>
        ${view === '3d' ? '<p class="hint">Drag to turn the 3D view. Pinch or scroll to zoom. Move the car in the 2D view.</p>' : ''}
        ${legend()}
      </div>
      <div class="side">
        <div id="status">${status}</div>
        <fieldset><legend>The car</legend>
          <div class="btnrow"><button class="btn ${c.parking === 'pullIn' ? 'on' : ''}" data-park="pullIn" aria-pressed="${c.parking === 'pullIn'}">Pulled in (nose first)</button><button class="btn ${c.parking === 'backIn' ? 'on' : ''}" data-park="backIn" aria-pressed="${c.parking === 'backIn'}">Backed in</button></div>
          <button class="btn" data-turn="1">↻ Turn the car around</button>
          <div class="arrows" role="group" aria-label="Move the car">
            <button class="btn" data-move="0,-6" aria-label="Move car toward the back wall 6 inches">↑</button>
            <button class="btn" data-move="-6,0" aria-label="Move car left 6 inches">←</button>
            <button class="btn" data-move="6,0" aria-label="Move car right 6 inches">→</button>
            <button class="btn" data-move="0,6" aria-label="Move car toward the garage door 6 inches">↓</button>
          </div>
          <p class="carpos">Car body: ${esc(fmtFtIn(c.x))} from the left wall, ${esc(fmtFtIn(c.y))} from the back wall.</p>
          <button class="btn primary" data-find="1">Find a spot that works</button>
          <p id="findmsg" aria-live="polite"></p>
        </fieldset>
        <fieldset><legend>Car doors</legend><table class="tbl doors">${doors}</table>
          <p class="hint">Each open door needs ${esc(fmtIn(valuesFor(project, state).clearOtherDoor))} clear beside it, and there must be a ${esc(fmtIn(valuesFor(project, state).walkPath))} walking path from the doors to the ramp. The liftgate does not need to open inside.</p></fieldset>
        <button class="btn danger" data-reset="garage">Reset the garage</button>
      </div>
    </div>
    ${p.access.type === 'ramp' ? `<h2>Side view of the ramp</h2>${profile(p)}` : ''}
    ${nextButton('garage')}`;
}

function legend() {
  const sw = (c, t, dash) => `<li><svg width="28" height="18" aria-hidden="true"><rect x="1" y="1" width="26" height="16" fill="var(${c})" stroke="var(--ink)" ${dash ? 'stroke-dasharray="4 3"' : ''}/></svg> ${esc(t)}</li>`;
  return `<ul class="legend">${sw('--landing', 'Landing (level)')}${sw('--run', 'Ramp run (slope)')}${sw('--lift', 'Platform lift')}${sw('--floorland', 'Clear floor at the bottom', true)}${sw('--doorzone', 'Car door space', true)}${sw('--zone', 'Keep clear (heater, panel, paths)')}${scan ? '<li><svg width="28" height="18" aria-hidden="true"><line x1="0" y1="9" x2="28" y2="9" stroke="var(--scan)" stroke-width="3"/></svg> LiDAR scan (not confirmed)</li>' : ''}</ul>`;
}

function updateGarageLive() {
  const p = plan();
  const { svg, status } = garageLive(p);
  const el = document.getElementById('plan');
  if (el) el.innerHTML = svg;
  const st = document.getElementById('status');
  if (st) st.innerHTML = status;
  const cp = document.querySelector('.carpos');
  const c = state.car || DEFAULT_CAR[state.option === 'lift' ? 'lift' : 'ramp'];
  if (cp) cp.textContent = `Car body: ${fmtFtIn(c.x)} from the left wall, ${fmtFtIn(c.y)} from the back wall.`;
}

function rowsKey() { return JSON.stringify([valuesFor(project, state), state.doors, state.priceOverrides]); }

function screenCompare() {
  const key = rowsKey();
  if (compareCache.key !== key) {
    setTimeout(() => {
      compareCache = { key, rows: compareAll(project, prices, state) };
      if (location.hash.slice(1) === 'compare') render();
    }, 30);
    return `<h1>Compare</h1><p class="lead" role="status">Checking every choice against the room and the car… this takes a few seconds.</p>`;
  }
  const v = valuesFor(project, state);
  const rows = [...compareCache.rows].sort((a, b) => a.money.total - b.money.total);
  // Gentlest slope that fits with the car inside, then the lowest cost. The lift is for later, if a wheelchair is needed.
  const fits = rows.filter((r) => r.fits && r.option !== 'lift').sort((a, b) => (b.slope - a.slope) || (a.money.unknownCount - b.money.unknownCount) || (a.money.total - b.money.total));
  const best = fits[0];
  const rampFits = rows.some((r) => r.option !== 'lift' && r.fits);
  const roomOnly = (r) => {
    if (r.option === 'lift') return null;
    const st = { ...state, option: r.option, slope: r.slope, rampShape: r.rampShape, rampSpec: null };
    return rampProblems(v, accessFor(v, st)).filter((x) => x.severity !== 'warn').length === 0;
  };
  const rec = best
    ? `<div class="banner good"><h2>Recommended: ${esc(best.name)}</h2>
        <p>It is the gentlest ramp that fits with the Palisade parked inside, and the lowest-cost way to build it, <strong>if the tape confirms the sizes below</strong>. The car has to park in one spot, within about 2 in, so mark it on the floor.${best.slope < 12 ? ` It is 1:${best.slope}, a little steeper than the 1:12 target.` : ''} Parts total <strong>${esc(money(best.money.total))}</strong> with ${v.contingency}% contingency and ${v.taxRate}% tax.${' Labor is not included.'}</p>
        ${(best.warnings || []).length ? `<ul>${best.warnings.map((w) => `<li class="warnline">⚠ ${esc(w.msg)}</li>`).join('')}</ul>` : ''}
        <p><button class="btn primary" data-choose='${esc(JSON.stringify({ option: best.option, liftVariant: best.liftVariant || state.liftVariant, slope: best.slope || 12, deck: best.deck || state.deck, framing: best.framing || 'treated', rampShape: best.rampShape || state.rampShape }))}'>Use this choice</button></p></div>`
    : `<div class="banner bad"><h2>No ramp fits yet</h2><p>No ramp is safe and fits with the car parked inside. Look at the problems below.</p></div>`;
  const u12 = rows.find((r) => r.option === 'ramp' && r.slope === 12);
  const plain = `<p class="banner warn"><strong>${!rampFits ? 'No ramp fits with the Palisade parked inside.' : u12 && !u12.fits ? 'A 1:12 ramp does not fit with the Palisade parked inside.' : ''}</strong> A ramp built for walking (30 in between the rails, 36 in landings) needs about ${esc(fmtFtIn(Math.round(v.rise * 12)))} of slope at 1:12. The garage is too short for that plus the car. The 1:12 U-shaped ramp fits only if the car parks outside. If a wheelchair is ever needed, the platform lift is the plan: it is listed below for later.</p>`;
  return `<h1>Compare</h1>
    <p class="lead">Every choice, cheapest first, each checked against the room and the parked car at its best spot. Prices are parts only. Labor is not included.</p>
    ${rec}${plain}
    <div class="tablewrap"><table class="tbl compare"><thead><tr><th>Choice</th><th>Fits with the car inside?</th><th>Parts total</th><th></th></tr></thead><tbody>
    ${rows.map((r) => {
      const ro = roomOnly(r);
      return `<tr class="${r.fits ? 'fit' : 'nofit'}"><td><strong>${esc(r.name)}</strong>${r.option !== 'lift' && r.slope < 12 ? ' ' + tag('Steeper than 1:12', 'warn') : ''}${r.option === 'lift' ? ' ' + tag('Later, if a wheelchair is needed', 'warn') : ''}${r.money.unknownCount ? ' ' + tag(r.money.unknownCount + ' price(s) unknown', 'warn') : ''}${r.money.estimateCount ? ' ' + tag(r.money.estimateCount + ' ESTIMATE', 'warn') : ''}</td>
        <td>${r.fits ? '<span class="ok">✓ Fits</span>' : `<span class="no">✗ No</span> <small>${esc(r.problems[0] ? r.problems[0].msg : '')}${r.problems.length > 1 ? ` (+${r.problems.length - 1} more)` : ''}</small>`}${ro === true && !r.fits ? '<br><small>Fits the room if the car parks outside.</small>' : ''}</td>
        <td class="num">${esc(money(r.money.total))}</td>
        <td><button class="btn small" data-choose='${esc(JSON.stringify({ option: r.option, liftVariant: r.liftVariant || state.liftVariant, slope: r.slope || state.slope, deck: r.deck || state.deck, framing: r.framing || 'treated', rampShape: r.rampShape || state.rampShape }))}'>Look at it</button></td></tr>`;
    }).join('')}</tbody></table></div>
    <h2>Used items</h2>
    <p>${esc(USED.noLift)}</p>
    <div class="tablewrap"><table class="tbl"><thead><tr><th>Listing</th><th>Price</th><th>Where</th><th>Date seen</th><th>Will it work here?</th></tr></thead><tbody>
    ${USED.listings.map((l) => `<tr><td>${link(l.u, l.t)}</td><td class="num">${esc(money(l.price))}</td><td>${esc(l.where)}</td><td>${esc(l.seen)} <small>(posted: ${esc(l.posted)})</small></td><td>${esc(l.note)}</td></tr>`).join('')}</tbody></table></div>
    <p>Saved searches: ${USED.searches.map((s) => link(s.u, s.t)).join(' · ')}</p>
    <div class="two"><div><h3>Check a used ramp</h3><ul class="checks">${USED.inspectRamp.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div><h3>Check a used lift</h3><ul class="checks">${USED.inspectLift.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    ${nextButton('compare')}`;
}

function toolKeysFor(p) {
  const steps = stepsFor(p);
  return [...new Set(steps.flatMap((s) => s.tools || []))];
}

function stepsFor(p) {
  if (state.option === 'lift') return liftSteps(p);
  if (state.option === 'alum') return alumSteps();
  return rampSteps(p, DECKING[state.deck].label);
}

function screenShop() {
  const p = plan();
  const { locked } = lockInfo();
  const t = p.money;
  const showLines = !locked || previewUnlocked;
  const lines = t.lines.map((l, i) => `<tr class="${(state.shopChecks || {})[optionKey() + ':' + l.key] ? 'got' : ''}">
    <td><label class="check"><input type="checkbox" data-shop="${esc(l.key)}" ${(state.shopChecks || {})[optionKey() + ':' + l.key] ? 'checked' : ''}><span class="visually-hidden">Got it</span></label></td>
    <td><strong>${esc(l.name)}</strong>${l.item ? `<br><small>Item # ${esc(l.item)}</small>` : ''}${l.estimate ? ' ' + tag('ESTIMATE', 'warn') : ''}${l.unknown ? ' ' + tag('PRICE NOT KNOWN', 'bad') : ''}${l.warn ? `<br><small class="warntext">⚠ ${esc(l.warn)}</small>` : ''}<br><small>${esc(l.why || '')}</small></td>
    <td class="num">${esc(l.qty)}</td>
    <td class="num"><label class="visually-hidden" for="pr-${i}">Unit price for ${esc(l.name)}</label>$<input id="pr-${i}" class="price" type="text" inputmode="decimal" data-price="${esc(l.key)}" value="${esc(l.unitPrice.toFixed(2))}"></td>
    <td class="num">${esc(money(l.total))}</td>
    <td>${l.url ? link(l.url, l.estimate ? 'Search' : 'Link') : ''}<br><small>${esc(l.date || '')}${l.store ? ' · ' + esc(l.store) : ''}</small></td></tr>`).join('');
  const tools = toolKeysFor(p).map((k) => TOOLS[k]).filter(Boolean);
  const notIncluded = state.option === 'lift'
    ? ['Freight delivery (price not known: ask the seller)', 'Upper landing gate or interlock (price not known: ask the seller)', 'Licensed electrician for any new circuit (labor not included)', 'Permit fees (ask Rutherford County: 615-898-7734)']
    : ['Permit fees, if any (ask Rutherford County: 615-898-7734)', 'Labor (not included anywhere on this site)', 'Tools you buy or rent (list below)'];
  return `<h1>Shop</h1>
    <p class="lead">${esc(OPTION_NAMES[optionKey()])}${state.option === 'ramp' ? ' with ' + esc(DECKING[state.deck].label.toLowerCase()) : ''}. Prices from Lowe's Murfreesboro unless the line says otherwise. Type a new price and the totals update.</p>
    ${fitBanner(p)}
    ${locked ? lockBanner('The shopping list') : ''}
    ${locked && !previewUnlocked ? '<p><button class="btn" data-preview="1">Show a preview anyway (do not buy from it)</button></p>' : ''}
    ${showLines ? `<div class="tablewrap ${locked ? 'preview' : ''}">${locked ? '<p class="watermark">PREVIEW — MEASUREMENTS NOT CONFIRMED — DO NOT BUY</p>' : ''}<table class="tbl shop"><thead><tr><th>Got</th><th>Product</th><th>Qty</th><th>Each</th><th>Total</th><th>Source</th></tr></thead><tbody>${lines}</tbody></table></div>` : ''}
    <table class="tbl totals"><tbody>
      <tr><td>Parts subtotal</td><td class="num">${esc(money(t.subtotal))}</td></tr>
      <tr><td>Waste and contingency (${p.v.contingency}%)</td><td class="num">${esc(money(t.contingency))}</td></tr>
      <tr><td>Sales tax (${p.v.taxRate}%) ${tag('ESTIMATE', 'warn')}</td><td class="num">${esc(money(t.tax))}</td></tr>
      <tr class="grand"><td>Total, parts only</td><td class="num">${esc(money(t.total))}</td></tr></tbody></table>
    ${Object.keys(state.priceOverrides || {}).length ? '<p><button class="btn" data-clear-prices="1">Put back the original prices</button></p>' : ''}
    ${showLines ? `<h2>What the hardware looks like</h2><p>Drawings, not photos and not to scale. The item on the shelf may look a little different: match the item number.</p>${hardwareCards(t.lines.map((l) => ({ key: l.key, item: l.item })))}` : ''}
    <h2>Not included</h2><ul>${notIncluded.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <h2>Tools</h2>
    <div class="tablewrap"><table class="tbl"><thead><tr><th>Tool</th><th>Why</th><th>Instead</th><th>Rent or borrow</th></tr></thead><tbody>
    ${tools.map((x) => `<tr><td><strong>${esc(x.name)}</strong></td><td>${esc(x.why)}</td><td>${esc(x.sub)}</td><td>${esc(x.get)}</td></tr>`).join('')}</tbody></table></div>
    <p class="noprint"><a class="btn" href="#print/materials">🖨 Print the material list</a> <a class="btn" href="#print">🖨 Print the whole build packet</a></p>
    ${nextButton('shop')}`;
}

function screenCut() {
  const p = plan();
  if (state.option !== 'ramp') {
    return `<h1>Cut</h1><p class="lead">${esc(OPTION_NAMES[optionKey()])} comes ready-made, so there is nothing to cut. Pick the wood ramp on the Garage screen to see its cut list.</p>${nextButton('cut')}`;
  }
  const { locked } = lockInfo();
  if (locked && !previewUnlocked) return `<h1>Cut</h1>${fitBanner(p)}${lockBanner('The cut list')}<p><button class="btn" data-preview="1">Show a preview anyway (do not cut from it)</button></p>${nextButton('cut')}`;
  const byStock = {};
  p.boards.forEach((b, i) => (byStock[b.stock] = byStock[b.stock] || []).push({ b, i }));
  const allFit = p.boards.every((b) => b.used <= b.length + 1e-9);
  const groups = Object.entries(byStock).map(([stock, list]) => {
    const lens = {};
    list.forEach(({ b }) => (lens[b.length] = (lens[b.length] || 0) + 1));
    return `<section class="stock"><h2>${esc(STOCK[stock].label)} <small>(actual ${STOCK[stock].t} x ${STOCK[stock].d} in)</small></h2>
      <p>${Object.entries(lens).map(([L, n]) => `${n} board${n > 1 ? 's' : ''} ${esc(fmtFtIn(Number(L)))} long`).join(', ')}</p>
      ${sameBoards(list).map(({ b, nums }) => `<figure class="boardfig"><figcaption><strong>${nums.length > 1 ? `${nums.length} boards the same (boards ${nums[nums.length - 1] - nums[0] === nums.length - 1 ? `${nums[0]}–${nums[nums.length - 1]}` : nums.join(', ')})` : `Board ${nums[0]}`}</strong>: ${esc(fmtFtIn(b.length))} ${esc(STOCK[stock].label)} — ${b.cuts.length} cut${b.cuts.length > 1 ? 's' : ''} each, scrap ${esc(fmtIn(b.waste))}</figcaption>${boardSvg(b, nums[0])}</figure>`).join('')}</section>`;
  }).join('');
  const parts = p.parts.map((x) => `<tr><td><strong>${esc(x.label)}</strong></td><td>${esc(x.name)}</td><td class="num">${esc(x.qty)}</td><td class="num">${esc(fmtFtIn(x.len))}</td><td>${esc(STOCK[x.stock] ? STOCK[x.stock].label : x.stock)}${x.taper ? ' — tapered: rip from ' + esc(fmtIn(x.taper[0])) + ' to ' + esc(fmtIn(x.taper[1])) + ' (red dashed line)' : ''}</td></tr>`).join('');
  return `<h1>Cut</h1>
    ${locked ? '<p class="watermark">PREVIEW — MEASUREMENTS NOT CONFIRMED — DO NOT CUT</p>' : ''}
    ${fitBanner(p)}
    <p class="lead">${p.boards.length} boards. Each picture is one board: cut the pieces left to right. Every cut allows 1/8 in for the saw blade. Write the label on each piece.</p>
    <p class="${allFit ? 'ok' : 'no'}">${allFit ? '✓ Every cut fits on its board.' : '✗ A cut does not fit its board. Do not use this list.'}</p>
    ${groups}
    <h2>All parts</h2><div class="tablewrap"><table class="tbl"><thead><tr><th>Label</th><th>Part</th><th>Qty</th><th>Length</th><th>From</th></tr></thead><tbody>${parts}</tbody></table></div>
    <p class="noprint"><a class="btn" href="#print/cuts">🖨 Print the cut list</a> <a class="btn" href="#print">🖨 Print the whole build packet</a></p>
    ${nextButton('cut')}`;
}

/** Group boards that are cut exactly the same way, so the list is short. Numbers stay in cut-list order. */
function sameBoards(list) {
  const groups = [];
  const byKey = {};
  for (const { b, i } of list) {
    const key = b.length + '|' + b.cuts.map((c) => c.label + ':' + c.len).join(',');
    if (!byKey[key]) { byKey[key] = { b, nums: [] }; groups.push(byKey[key]); }
    byKey[key].nums.push(i + 1);
  }
  return groups;
}

function stepTable(st) {
  if (!st.table) return '';
  return `<div class="tablewrap"><table class="tbl steptable"><thead><tr>${st.table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${st.table.rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<td><strong>${esc(c)}</strong></td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function screenBuild() {
  const p = plan();
  const steps = stepsFor(p);
  const ok = optionKey();
  const idx = Math.min(steps.length - 1, Math.max(0, (state.stepIndex || {})[ok] || 0));
  const st = steps[idx];
  const ck = (state.buildChecks || {})[ok + ':' + st.id];
  const hwName = (k) => (prices.items[k] ? prices.items[k].name : k);
  const icons = [
    st.twoPeople ? '<li class="icon two">👥 Two people</li>' : '',
    ...st.safety.map((s) => `<li class="icon safety${s === 'nodrill' ? ' bad' : ''}">⚠ ${esc(SAFETY[s] || s)}</li>`),
    st.permit ? '<li class="icon permit">📋 Permit: ask the county</li>' : '',
    st.electrician ? '<li class="icon elec">⚡ Licensed electrician</li>' : '',
  ].join('');
  return `<h1>Build: ${esc(OPTION_NAMES[optionKey()])}</h1>
    ${fitBanner(p)}
    <p class="noprint"><a class="btn" href="#print/steps">🖨 Print all the instructions</a> <a class="btn" href="#print">🖨 Print the whole build packet</a></p>
    <div class="stepnav" role="group" aria-label="Steps">${steps.map((s, i) => `<button class="dot ${i === idx ? 'on' : ''} ${(state.buildChecks || {})[ok + ':' + s.id] ? 'done' : ''}" data-step="${i}" aria-label="Step ${i + 1}: ${esc(s.title)}${(state.buildChecks || {})[ok + ':' + s.id] ? ' (done)' : ''}" ${i === idx ? 'aria-current="step"' : ''}>${i + 1}</button>`).join('')}</div>
    <article class="step">
      <header><p class="stepno">Step ${idx + 1} of ${steps.length}</p><h2>${esc(st.title)}</h2>${icons ? `<ul class="icons">${icons}</ul>` : ''}</header>
      <div class="steppic-big">${stepPicture(st, p)}</div>
      <ol class="words">${st.words.map((w) => `<li>${esc(w)}</li>`).join('')}</ol>
      ${st.list ? `<ul class="checks">${st.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${stepTable(st)}
      ${st.links ? `<ul>${st.links.map((l) => `<li>${link(l.u, l.t)}</li>`).join('')}</ul>` : ''}
      ${st.parts.length || st.hardware.length || st.tools.length ? `<div class="kit">
        ${st.parts.length ? `<div><h3>Parts</h3><ul class="qty">${st.parts.map((x) => `<li><span class="q">${esc(x.qty)}×</span> <strong>${esc(x.label)}</strong> ${esc(x.name)} — ${esc(fmtFtIn(x.len))}</li>`).join('')}</ul></div>` : ''}
        ${st.hardware.length ? `<div><h3>Hardware</h3><ul class="qty">${st.hardware.map((h) => `<li><span class="q">${esc(h.qty)}</span> ${esc(hwName(h.key))}</li>`).join('')}</ul>${hardwareCards(st.hardware.map((h) => ({ key: h.key, qty: `${h.qty}` })))}</div>` : ''}
        ${st.tools.length ? `<div><h3>Tools</h3><ul>${st.tools.map((k) => `<li>${esc(TOOLS[k] ? TOOLS[k].name : k)}</li>`).join('')}</ul></div>` : ''}
      </div>` : ''}
      <label class="check big gate"><input type="checkbox" data-buildcheck="${esc(st.id)}" ${ck ? 'checked' : ''}> ${esc(st.check)}</label>
      <nav class="pager">${idx > 0 ? `<button class="btn" data-step="${idx - 1}">← Back</button>` : '<span></span>'}${idx < steps.length - 1 ? `<button class="btn primary" data-step="${idx + 1}" ${ck ? '' : 'disabled aria-disabled="true"'}>Next step →</button>` : `<a class="btn primary ${ck ? '' : 'disabled'}" href="#info" ${ck ? '' : 'aria-disabled="true"'}>Done → Info</a>`}</nav>
      ${ck ? '' : '<p class="hint">Tick the check above before moving on.</p>'}
    </article>`;
}

/* ---------------- printable build packet ---------------- */

const PRINT_PARTS = { all: 'Everything', materials: 'Material list', cuts: 'Cut list', steps: 'Instructions' };

function screenPrint(sub) {
  const part = PRINT_PARTS[sub] ? sub : 'all';
  const p = plan();
  const { locked } = lockInfo();
  const hasCuts = state.option === 'ramp';
  const name = OPTION_NAMES[optionKey()];
  const detail = state.option === 'lift' ? '' : ` · slope 1:${state.slope} · ${RAMP_SHAPES[state.rampShape] ? RAMP_SHAPES[state.rampShape].name : ''}${state.option === 'ramp' ? ` · ${DECKING[state.deck].label} · ${(state.framing || 'treated') === 'untreated' ? 'untreated framing (near-floor parts treated)' : 'pressure-treated framing'}${state.railing === 'spindle' ? ' · wood spindle railing' : ''}${state.rampShape === 'l' ? `${(state.windowRail || 'wall') === 'wall' ? ' · grab rail on the window wall' : ''}${(state.backWall || 'flush') === 'flush' ? ' · flush with the back wall, grab rail on it' : ''}` : ''}` : ''}`;
  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const stamp = locked ? '<p class="watermark">PREVIEW — MEASUREMENTS NOT CONFIRMED — DO NOT BUY OR CUT FROM THIS</p>' : '';
  // While framing fixes from the December 2026 review are being made, every printed page says so.
  const review = REVIEW_OPEN ? `<p class="watermark">NOT READY: framing fixes from the ${esc(REVIEW_OPEN)} review are still being made. DO NOT BUY OR CUT FROM THIS.</p>` : '';
  const controls = `<div class="noprint printbar">
    <p><a href="#${part === 'materials' ? 'shop' : part === 'cuts' ? 'cut' : 'build'}">← Back</a></p>
    <p>Choose what to print, then press Print. Use letter paper, portrait. To get page numbers, turn on "Headers and footers" in the print box.</p>
    <div class="btnrow">${Object.entries(PRINT_PARTS).filter(([k]) => hasCuts || k !== 'cuts').map(([k, t]) => `<a class="btn ${k === part ? 'on' : ''}" href="#print/${k}" ${k === part ? 'aria-current="page"' : ''}>${esc(t)}</a>`).join('')}</div>
    <p><button class="btn primary big" data-print="1">🖨 Print ${esc(PRINT_PARTS[part].toLowerCase())}</button></p>
  </div>`;
  if (locked && !previewUnlocked) {
    return `<h1>Print</h1>${controls}${lockBanner('Printing')}<p><button class="btn" data-preview="1">Show a preview anyway (it will be stamped DO NOT BUY OR CUT)</button></p>`;
  }
  const isRamp = p.access.type === 'ramp';
  const steps = stepsFor(p);
  // Sections, numbered in the order they print.
  const SECS = [
    isRamp && { id: 'glance', title: 'The ramp at a glance' },
    isRamp && hasCuts && { id: 'parts', title: 'Names of the parts, and how to read the drawings' },
    { id: 'materials', title: 'Shopping list' },
    { id: 'tools', title: 'Tools' },
    hasCuts && { id: 'cuts', title: 'Cut list' },
    { id: 'steps', title: 'Build steps' },
    { id: 'pro', title: 'Have a pro check it' },
  ].filter(Boolean);
  const secNo = (id) => SECS.findIndex((s) => s.id === id) + 1;
  const head = (id, title) => `<header class="phead"><p class="pname">Garage Ramp Planner · ${esc(name)}${esc(detail)}</p>${id ? `<p class="secno">Section ${secNo(id)}</p>` : ''}<h1>${esc(title || SECS.find((s) => s.id === id).title)}</h1><p class="pdate">Printed ${esc(today)}</p>${stamp}${review}</header>`;
  const hwName = (k) => (prices.items[k] ? prices.items[k].name : k);
  const t = p.money;

  const cover = `<section class="psheet pcover">${head(null, 'Build packet')}
    <p class="lead">${esc(name)}${isRamp ? `: walks up ${esc(fmtIn(p.v.rise))} from the garage floor to the house door at a slope of 1 in every ${state.slope} in.` : '.'}</p>
    <p class="lead">Parts total <strong>${esc(money(t.total))}</strong> with ${p.v.contingency}% contingency and ${p.v.taxRate}% tax.${t.unknownCount ? ` ${t.unknownCount} price(s) not known yet.` : ''} Labor is not included.</p>
    <h2>What is in this packet</h2>
    <ol class="toc-print">${SECS.map((s) => `<li><strong>${esc(s.title)}</strong>${s.id === 'steps' ? `<ol class="toc-steps">${steps.map((st) => `<li>${esc(st.title)}</li>`).join('')}</ol>` : ''}</li>`).join('')}</ol>
    <h2>How to use it</h2>
    <ul class="howuse">
      <li>Read the whole packet once before you buy anything.</li>
      ${isRamp && hasCuts ? `<li>Learn the part names in Section ${secNo('parts')}. Every step uses them.</li>` : ''}
      <li>Take the shopping list (Section ${secNo('materials')}) to the store and tick each line as it goes in the cart.</li>
      ${hasCuts ? `<li>Cut everything from the cut list (Section ${secNo('cuts')}) and write the label on each piece.</li>` : ''}
      <li>Do the build steps (Section ${secNo('steps')}) in order. Each step starts on a new page, with what the step is for, what you need, pictures, then the numbered instructions. Tick the check at the bottom before you turn the page.</li>
    </ul>
    ${fitBanner(p)}</section>`;

  const warnings = p.warnings.length ? `<h2>Read before you start</h2><ul class="pwarn">${p.warnings.map((w) => `<li>⚠ ${esc(w.msg)}</li>`).join('')}</ul>` : '';
  const glance = isRamp ? `<section class="psheet">${head('glance')}
    <p>You walk out of the house door onto the top landing, then down each part in order. Each part has a short name (L0, R1 …) that is used everywhere in this packet: on the floor marks, in the cut list and in the steps.</p>
    ${overviewIso(p)}
    <table class="tbl ptable segtable"><thead><tr><th>Name</th><th>What it is</th><th>Size</th><th>Deck height</th></tr></thead><tbody>
    ${p.access.segs.map((sg) => { const b = boundsOf(sg.r); return `<tr><td><strong>${esc(sg.id)}</strong></td><td>${esc(sg.label)}</td><td>${esc(fmtFtIn(b.x1 - b.x0))} × ${esc(fmtFtIn(b.y1 - b.y0))}</td><td>${sg.kind === 'run' ? `${esc(fmtIn(sg.zTop))} down to ${esc(fmtIn(sg.zBot))}` : esc(fmtIn(sg.z || 0))}</td></tr>`; }).join('')}
    </tbody></table>
    <h2>From above, in the garage</h2>
    <div class="pplan">${topView(p, { interactive: false, bad: badSet(p) })}</div>
    <h2>From the side, unfolded</h2>
    <p>As if the ramp were pulled out straight: how high the walking surface is along the way.</p>
    ${profile(p)}
    ${warnings}</section>` : '';

  const firstLanding = (p.geom || []).find((g) => g.kind === 'landing');
  const CODES = [['J', 'Joist'], ['R', 'Rim joist'], ['B', 'Beam board (two make one beam)'], ['P', 'Post (P1, P2 … when each pair is a different length)'], ['PM', 'Middle post under a beam'], ['PW', 'Post on a wall side: holds up the frame only, cut flush with the joist tops (P1W, P2W … on a run)', /-P\d*W$/], ['PR', 'Return post, where a landing is wider than the run next to it', /-PR\d+$/], ['CR', 'Short curb beside a return post', /-CR\d+$/], ['BK', 'Blocking at a post'], ['K', 'Support block under a joist'], ['S', 'Sleeper (flat on the floor)'], ['T', 'Tapered toe piece'], ['SP', 'Splice block'], ['D', 'Deck board'], ['C', 'Curb'], ['TR', 'Top rail of the spindle railing'], ['BR', 'Bottom rail of the spindle railing'], ['SB', 'Spindle (baluster)'], ['TRR, BRR, SBR', 'Spindle railing parts for a short return', /-(TR|BR|SB)R\d+$/]];
  const usedCodes = CODES.filter(([c, , re]) => p.parts.some((x) => (re || new RegExp(`-${c}\\d*$`)).test(x.label)));
  const partsSec = isRamp && hasCuts ? `<section class="psheet">${head('parts')}
    <p>Every landing and ramp run is built the same basic way: <strong>posts</strong> stand on the floor, <strong>beams</strong> are bolted to the posts, <strong>joists</strong> sit on the beams, and the <strong>deck boards</strong> are screwed across the joists. Here is a landing frame with each part named.</p>
    ${firstLanding ? landingIso(firstLanding, p.v.handrailHeight) : ''}
    <h2>Part labels</h2>
    <p>Every piece you cut gets a label like <strong>R1-J</strong>. The first half says where it goes (R1 = ramp run 1). The second half says what it is (J = joist).</p>
    <table class="tbl ptable codetable"><thead><tr><th>Ends in</th><th>Means</th></tr></thead><tbody>${usedCodes.map(([c, m]) => `<tr><td><strong>-${esc(c)}</strong></td><td>${esc(m)}</td></tr>`).join('')}</tbody></table>
    <h2>How to read the drawings</h2>
    <ul class="howuse">
      <li><strong>Picture 1 (3D)</strong> in each build step shows what the finished frame looks like. Red circled letters point to the parts; the key under it says what each one is.</li>
      <li><strong>Picture 2 (from above)</strong> is the frame seen from straight overhead, before the deck goes on. Red lines with a tick at each end are measurements.</li>
      <li><strong>Picture 3 (from the side)</strong> shows heights. Every height is measured straight up from the floor. The red dashed line is the top of the handrail.</li>
      <li>Sizes read like a tape measure: <strong>3 ft 6-1/2 in</strong> means 42-1/2 inches.</li>
      <li>Lumber is smaller than its name: a 2x6 is really 1-1/2 × 5-1/2 in, and a 4x4 is really 3-1/2 × 3-1/2 in.</li>
    </ul>
    ${frameLegend(['post', 'beam', 'rim', 'joist', 'gc', 'dim', 'rail'])}
  </section>` : '';

  const tools = toolKeysFor(p).map((k) => TOOLS[k]).filter(Boolean);
  const materials = `<section class="psheet">${head('materials')}
    <p>Tick each line as it goes in the cart. "Item #" is the Lowe's item number. Blank prices are not known yet: type the store price on the Shop screen.</p>
    <table class="tbl ptable"><thead><tr><th>Got</th><th>Product</th><th>Item #</th><th>Qty</th><th>Each</th><th>Total</th></tr></thead><tbody>
    ${t.lines.map((l) => `<tr><td class="box">☐</td><td><strong>${esc(l.name)}</strong>${l.estimate ? ' (ESTIMATE)' : ''}${l.unknown ? ' (PRICE NOT KNOWN)' : ''}${l.why ? `<br><small>${esc(l.why)}</small>` : ''}${l.warn ? `<br><small>⚠ ${esc(l.warn)}</small>` : ''}</td><td>${esc(l.item || '—')}</td><td class="num">${esc(l.qty)}</td><td class="num">${l.unknown ? '____' : esc(money(l.unitPrice))}</td><td class="num">${l.unknown ? '____' : esc(money(l.total))}</td></tr>`).join('')}
    </tbody></table>
    <table class="tbl totals"><tbody>
      <tr><td>Parts subtotal</td><td class="num">${esc(money(t.subtotal))}</td></tr>
      <tr><td>Waste and contingency (${p.v.contingency}%)</td><td class="num">${esc(money(t.contingency))}</td></tr>
      <tr><td>Sales tax (${p.v.taxRate}%, ESTIMATE)</td><td class="num">${esc(money(t.tax))}</td></tr>
      <tr class="grand"><td>Total, parts only</td><td class="num">${esc(money(t.total))}</td></tr></tbody></table>
    <p>Prices from Lowe's Murfreesboro on the date each was checked, unless a line says otherwise. Prices change. Labor is not included.</p>
    <h2>What the hardware looks like</h2>
    <p>Drawings, not photos and not to scale. The item on the shelf may look a little different: match the item number.</p>
    ${hardwareCards(t.lines.map((l) => ({ key: l.key, item: l.item })))}
  </section>`;
  const toolsSec = tools.length ? `<section class="psheet">${head('tools')}
    <table class="tbl ptable"><thead><tr><th>Have</th><th>Tool</th><th>What it is for</th></tr></thead><tbody>${tools.map((x) => `<tr><td class="box">☐</td><td><strong>${esc(x.name)}</strong></td><td>${esc(x.why)}</td></tr>`).join('')}</tbody></table></section>` : '';

  let cuts = '';
  if (hasCuts) {
    const byStock = {};
    p.boards.forEach((b, i) => (byStock[b.stock] = byStock[b.stock] || []).push({ b, i }));
    const groups = Object.entries(byStock).map(([stock, list]) => `<h2>${esc(STOCK[stock].label)} <small>(actual ${STOCK[stock].t} x ${STOCK[stock].d} in)</small></h2>
      ${sameBoards(list).map(({ b, nums }) => `<figure class="boardfig"><figcaption>☐ <strong>${nums.length > 1 ? `${nums.length} boards cut the same (boards ${nums.join(', ')})` : `Board ${nums[0]}`}</strong>: ${esc(fmtFtIn(b.length))} long, ${b.cuts.length} cut${b.cuts.length > 1 ? 's' : ''} each: ${b.cuts.map((c) => `${esc(c.label)} ${esc(fmtFtIn(c.len))}`).join(', ')}. Scrap ${esc(fmtIn(b.waste))}.</figcaption>${boardSvg(b, nums[0])}</figure>`).join('')}`).join('');
    cuts = `<section class="psheet">${head('cuts')}
      <p>${p.boards.length} boards. Each picture is one board as you buy it: cut the pieces left to right. Every cut allows 1/8 in for the saw blade. Write the label on each piece as you cut it (see Section ${secNo('parts') || ''} for what the labels mean).</p>
      ${groups}
      <h2>Every piece, by label</h2><table class="tbl ptable"><thead><tr><th>Done</th><th>Label</th><th>Part</th><th>Qty</th><th>Length</th><th>Cut from</th></tr></thead><tbody>
      ${p.parts.map((x) => `<tr><td class="box">☐</td><td><strong>${esc(x.label)}</strong></td><td>${esc(x.name)}${x.note ? `<br><small>${esc(x.note)}</small>` : ''}</td><td class="num">${esc(x.qty)}</td><td class="num">${esc(fmtFtIn(x.len))}</td><td>${esc(STOCK[x.stock] ? STOCK[x.stock].label : x.stock)}${x.taper ? ' — tapered: rip from ' + esc(fmtIn(x.taper[0])) + ' to ' + esc(fmtIn(x.taper[1])) : ''}</td></tr>`).join('')}
      </tbody></table></section>`;
  }

  const instructions = `<section class="psheet">${head('steps')}
    <p>${steps.length} steps. Do them in order. Each one starts on a new page: what the step is for, what you need, pictures, then the numbered instructions. Tick the check at the bottom before you move on.</p>
    <ol class="toc-steps big">${steps.map((st) => `<li>${esc(st.title)}</li>`).join('')}</ol></section>
    ${steps.map((st, i) => {
      const icons = [st.twoPeople ? '👥 Two people' : '', ...st.safety.map((s) => '⚠ ' + (SAFETY[s] || s)), st.permit ? '📋 Permit: ask the county' : '', st.electrician ? '⚡ Licensed electrician' : ''].filter(Boolean);
      const need = st.parts.length || st.hardware.length || st.tools.length;
      return `<article class="pstep">
      <header class="stephead"><p class="stepno">Step ${i + 1} <span>of ${steps.length}</span></p><h2>${esc(st.title)}</h2></header>
      <div class="steptop"><div>${st.goal ? `<p class="goal"><strong>What this step does:</strong> ${esc(st.goal)}</p>` : ''}
      ${icons.length ? `<p class="picons">${icons.map(esc).join(' · ')}</p>` : ''}</div>${stepKeymap(st, p)}</div>
      ${need ? `<div class="youneed"><h3>You need</h3>
        ${st.id === 'cut' ? `<p><strong>Pieces:</strong> every piece in the cut list${secNo('cuts') ? ` (Section ${secNo('cuts')})` : ''}, ${p.parts.reduce((t, x) => t + x.qty, 0)} pieces in all.</p>` : st.parts.length ? `<table class="tbl ptable needtable"><thead><tr><th>Got</th><th>Label</th><th>Piece</th><th>Qty</th><th>Length</th></tr></thead><tbody>${st.parts.map((x) => `<tr><td class="box">☐</td><td><strong>${esc(x.label)}</strong></td><td>${esc(x.name)}</td><td class="num">${esc(x.qty)}</td><td class="num">${esc(fmtFtIn(x.len))}</td></tr>`).join('')}</tbody></table>` : ''}
        ${st.hardware.length ? `<p><strong>Hardware:</strong> ${st.hardware.map((h) => `${esc(h.qty)} ${esc(hwName(h.key))}`).join('; ')}</p>${hardwareCards(st.hardware.map((h) => ({ key: h.key, qty: `${h.qty}` })))}` : ''}
        ${st.tools.length ? `<p><strong>Tools:</strong> ${st.tools.map((k) => esc(TOOLS[k] ? TOOLS[k].name : k)).join(', ')}</p>` : ''}</div>` : ''}
      <div class="ppic ${/framewrap|steppic-wrap|spindlepic|joinfig/.test(stepPicture(st, p)) ? 'wide' : ''}">${stepPicture(st, p, { noKey: true })}</div>
      <h3 class="howhead">How to do it</h3>
      <ol class="words">${st.words.map((w) => `<li>${esc(w)}</li>`).join('')}</ol>
      ${stepTable(st)}
      ${st.list ? `<ul class="plist">${st.list.map((x) => `<li>☐ ${esc(x)}</li>`).join('')}</ul>` : ''}
      ${st.links ? `<p><small>${st.links.map((l) => `${esc(l.t)}: ${esc(l.u)}`).join('<br>')}</small></p>` : ''}
      <p class="pcheck">☐ <strong>Check before you move on:</strong> ${esc(st.check)}</p>
    </article>`; }).join('')}`;
  const pro = `<section class="psheet">${head('pro')}<p>Have a building official or a contractor look at these before anyone uses the ramp.</p><ul class="plist">${PRO_CHECK.map((x) => `<li>☐ ${esc(x)}</li>`).join('')}</ul></section>`;
  const body = part === 'materials' ? materials + toolsSec : part === 'cuts' ? cuts : part === 'steps' ? (partsSec + instructions) : cover + glance + partsSec + materials + toolsSec + cuts + instructions + pro;
  return `<div class="packet">${controls}${body}</div>`;
}

function screenInfo() {
  const v = valuesFor(project, state);
  const assumed = Object.entries(project.values).filter(([k, o]) => o.status !== 'owner-confirmed' && !(state.confirmed || {})[k]);
  const pricesUnv = Object.entries(prices.items).filter(([, it]) => it.estimate || it.unknown || it.warn);
  return `<h1>Info</h1>
    <nav class="toc" aria-label="On this page"><a href="#info/assumptions">Assumptions</a> · <a href="#info/unverified">Still UNVERIFIED</a> · <a href="#info/rules">Rules used</a> · <a href="#info/pro">Have a pro check this</a> · <a href="#info/sources">Sources</a> · <a href="#info/glossary">Glossary</a> · <a href="#info/file">Settings file</a></nav>
    <section id="sec-assumptions"><h2>Assumptions</h2><ul>${GENERAL_ASSUMPTIONS.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
      <h3>Numbers not yet confirmed with a tape</h3>
      <div class="tablewrap"><table class="tbl"><thead><tr><th>What</th><th>Value in use</th><th>Status</th><th>Where it came from</th></tr></thead><tbody>
      ${assumed.map(([k, o]) => `<tr><td>${esc(o.label)}</td><td>${valueText(k, v)}</td><td>${statusTag(k)}</td><td>${esc(o.source || '')}</td></tr>`).join('')}</tbody></table></div></section>
    <section id="sec-unverified"><h2>Still UNVERIFIED</h2>
      <ul>${RULES.filter((r) => !r.verified).map((r) => `<li>${tag('UNVERIFIED', 'warn')} ${esc(r.rule)} <small>(${esc(r.src)})</small></li>`).join('')}
      <li>${tag('UNVERIFIED', 'warn')} Whether the slab is post-tensioned. Do not drill until it is checked.</li>
      <li>${tag('UNVERIFIED', 'warn')} The lift's minimum rise and whether the maker allows a homeowner install on this model. Ask the seller in writing.</li>
      ${pricesUnv.map(([, it]) => `<li>${tag(it.unknown ? 'PRICE NOT KNOWN' : it.estimate ? 'ESTIMATE' : 'CHECK', 'warn')} ${esc(it.name)}${it.warn ? ' — ' + esc(it.warn) : ''}</li>`).join('')}</ul></section>
    <section id="sec-rules"><h2>Rules used</h2><div class="tablewrap"><table class="tbl"><thead><tr><th>Rule</th><th>Source</th><th></th></tr></thead><tbody>
      ${RULES.map((r) => `<tr><td>${esc(r.rule)}</td><td>${esc(r.src)}</td><td>${r.verified ? tag('READ FROM SOURCE', 'good') : tag('UNVERIFIED', 'warn')}</td></tr>`).join('')}</tbody></table></div></section>
    <section id="sec-pro"><h2>Have a pro check this</h2><ul class="checks">${PRO_CHECK.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
    <section id="sec-sources"><h2>Sources</h2>${SOURCES.map((g) => `<h3>${esc(g.group)}</h3><ul>${g.items.map((i) => `<li>${link(i.u, i.t)}</li>`).join('')}</ul>`).join('')}
      <p>Lowe's prices: each line on the Shop screen links to its product page and shows the date it was read (${esc(prices.checked || '')}).</p></section>
    <section id="sec-glossary"><h2>Glossary</h2><dl class="gloss">${GLOSSARY.map(([w, d]) => `<dt>${esc(w)}</dt><dd>${esc(d)}</dd>`).join('')}</dl></section>
    <section id="sec-file"><h2>Settings file</h2><p>Your progress is saved in this browser. To move it to another device, save a settings file and load it there.</p>
      <div class="btnrow"><button class="btn" data-export="1">Save settings file</button><label class="btn" for="importfile">Load settings file</label><input id="importfile" type="file" accept=".json,application/json" class="visually-hidden"><button class="btn danger" data-startover="1">Start over</button></div>
      <p id="filemsg" aria-live="polite"></p></section>
    ${nextButton('info')}`;
}

/* ---------------- render + events ---------------- */

async function show3dIfNeeded() {
  if (view !== '3d') return;
  const el = document.getElementById('plan3d');
  if (!el) return;
  try {
    const m = await import('./view3d.js');
    m.show3d(el, plan());
  } catch (e) {
    el.innerHTML = '<p>The 3D view could not start on this device. The 2D view has everything.</p>';
  }
}

async function dispose3d() {
  try { const m = await import('./view3d.js'); m.dispose(); } catch (e) { /* not loaded */ }
}

function render() {
  const [route, sub] = (location.hash.slice(1) || 'start').split('/');
  const screen = route === 'print' ? 'print' : SCREENS.find((s) => s.id === route) ? route : 'start';
  document.querySelectorAll('#steps a').forEach((a) => {
    if (a.dataset.screen === screen) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  dispose3d();
  const html = screen === 'print' ? screenPrint(sub) : { start: screenStart, measure: screenMeasure, garage: screenGarage, compare: screenCompare, shop: screenShop, cut: screenCut, build: screenBuild, info: screenInfo }[screen]();
  const scrollY = window.scrollY;
  const sameScreen = app().dataset.screen === screen;
  app().dataset.screen = screen;
  app().innerHTML = html;
  document.title = `${screen === 'print' ? 'Print' : SCREENS.find((s) => s.id === screen).t} — Garage Ramp Planner`;
  document.body.classList.toggle('printing', screen === 'print');
  if (sub && screen !== 'print') { const t = document.getElementById('sec-' + sub); if (t) t.scrollIntoView(); }
  else if (sameScreen) window.scrollTo(0, scrollY);
  else { window.scrollTo(0, 0); const h = app().querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
  if (screen === 'garage') show3dIfNeeded();
}

function currentCar() { return { ...(state.car || DEFAULT_CAR[state.option === 'lift' ? 'lift' : 'ramp']) }; }

function moveCar(dx, dy) {
  const c = currentCar();
  c.x = Math.round((c.x + dx) * 2) / 2;
  c.y = Math.round((c.y + dy) * 2) / 2;
  state.car = c;
  save();
  updateGarageLive();
}

function onClick(e) {
  const t = e.target.closest('button, [data-view]');
  if (!t) return;
  const d = t.dataset;
  if (d.view) { view = d.view; render(); return; }
  if (d.park) { const c = currentCar(); c.parking = d.park; set({ car: c }); return; }
  if (d.turn) { const c = currentCar(); c.parking = c.parking === 'pullIn' ? 'backIn' : 'pullIn'; set({ car: c }); return; }
  if (d.move) { const [dx, dy] = d.move.split(',').map(Number); moveCar(dx, dy); return; }
  if (d.find) {
    const msg = document.getElementById('findmsg');
    if (msg) msg.textContent = 'Looking…';
    setTimeout(() => {
      const best = bestCarSpot(valuesFor(project, state), state, 2);
      if (best) set({ car: best.c });
      const m2 = document.getElementById('findmsg');
      if (m2) m2.textContent = best && !best.P.length ? 'Found a spot where everything fits.' : 'No spot fits with this choice. The red list shows the best spot\'s problems.';
    }, 20);
    return;
  }
  if (d.reset) { const ds = defaultState(); set({ option: ds.option, liftVariant: ds.liftVariant, slope: ds.slope, rampShape: ds.rampShape, rampSpec: null, car: null, doors: ds.doors }); return; }
  if (d.choose) { const c = JSON.parse(d.choose); state = { ...state, rampShape: 'l', ...c, car: null, rampSpec: null }; save(); location.hash = 'garage'; return; }
  if (d.preview) { previewUnlocked = true; render(); return; }
  if (d.print) { window.print(); return; }
  if (d.clearPrices) { set({ priceOverrides: {} }); return; }
  if (d.step) { set({ stepIndex: { ...(state.stepIndex || {}), [optionKey()]: Number(d.step) } }); return; }
  if (d.scan) {
    if (d.scan === 'clear') { scan = null; render(); return; }
    const sv = { ...(state.scanView || {}) }; sv[d.scan] = !sv[d.scan]; set({ scanView: sv }); return;
  }
  if (d.export) {
    const blob = new Blob([JSON.stringify({ app: 'garage-ramp-planner', version: 1, state }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'garage-ramp-settings.json';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  if (d.startover) {
    if (window.confirm('Start over? This clears every tick, price and setting saved in this browser.')) { state = defaultState(); save(); location.hash = 'start'; render(); }
  }
}

function onChange(e) {
  const t = e.target;
  const d = t.dataset;
  if (d.opt) {
    const [option, variant] = d.opt.split(':');
    set({ option, liftVariant: variant || state.liftVariant, car: null, rampSpec: null }); return;
  }
  if (d.set) {
    const val = d.set === 'slope' ? Number(t.value) : t.value;
    set({ [d.set]: val, rampSpec: null, ...(d.set === 'deck' || d.set === 'framing' || d.set === 'railing' || d.set === 'windowRail' || d.set === 'backWall' ? {} : { car: null }) }); return;
  }
  if (d.doorUsed) { const doors = { ...state.doors, [d.doorUsed]: { ...state.doors[d.doorUsed], used: t.checked } }; set({ doors }); return; }
  if (d.confirm) { set({ confirmed: { ...(state.confirmed || {}), [d.confirm]: t.checked } }); return; }
  if (d.edit) {
    const key = d.edit;
    const o = project.values[key];
    let val = t.value;
    const err = document.getElementById('err-' + key);
    if (typeof o.v === 'number') {
      val = isLength(key) ? parseLength(t.value) : Number(String(t.value).replace(/[^0-9.\-]/g, ''));
      if (!isFinite(val) || val < 0) { if (err) err.textContent = 'Could not read that. Try 23 1/2, 23.5 or 1 ft 11-1/2 in.'; return; }
    }
    const edits = { ...(state.edits || {}) };
    if (val === o.v) delete edits[key]; else edits[key] = val;
    compareCache.key = null;
    set({ edits }); return;
  }
  if (d.price) {
    const n = Number(String(t.value).replace(/[^0-9.]/g, ''));
    const po = { ...(state.priceOverrides || {}) };
    if (!isFinite(n) || t.value.trim() === '') delete po[d.price]; else po[d.price] = n;
    set({ priceOverrides: po }); return;
  }
  if (d.shop) { set({ shopChecks: { ...(state.shopChecks || {}), [optionKey() + ':' + d.shop]: t.checked } }); return; }
  if (d.buildcheck) { set({ buildChecks: { ...(state.buildChecks || {}), [optionKey() + ':' + d.buildcheck]: t.checked } }); return; }
  if (t.id === 'scanfile' && t.files[0]) {
    const f = t.files[0];
    f.text().then((txt) => {
      try { scan = parseScanText(f.name, txt); render(); const m = document.getElementById('scanmsg'); if (m) m.textContent = 'Scan loaded on this device only. It is not saved.'; }
      catch (er) { const m = document.getElementById('scanmsg'); if (m) m.textContent = 'Could not read that file: ' + er.message; }
    });
    return;
  }
  if (t.id === 'importfile' && t.files[0]) {
    t.files[0].text().then((txt) => {
      const m = document.getElementById('filemsg');
      try {
        const j = JSON.parse(txt);
        if (!j || j.app !== 'garage-ramp-planner' || typeof j.state !== 'object') throw new Error('This is not a Garage Ramp Planner settings file.');
        state = migrate(j.state); save(); render();
        const m2 = document.getElementById('filemsg'); if (m2) m2.textContent = 'Settings loaded.';
      } catch (er) { if (m) m.textContent = 'Could not load it: ' + er.message; }
    });
  }
}

/* Dragging the car on the 2D plan. */
let drag = null;
function onPointerDown(e) {
  const g = e.target.closest && e.target.closest('[data-drag="car"]');
  if (!g) return;
  const svg = g.ownerSVGElement;
  const m = svg.getScreenCTM().inverse();
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
  const c = currentCar();
  drag = { m, x0: pt.x, y0: pt.y, cx: c.x, cy: c.y, raf: 0 };
  e.preventDefault();
}
function onPointerMove(e) {
  if (!drag) return;
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(drag.m);
  const nx = Math.round((drag.cx + pt.x - drag.x0) * 2) / 2, ny = Math.round((drag.cy + pt.y - drag.y0) * 2) / 2;
  if (drag.raf) return;
  drag.raf = requestAnimationFrame(() => {
    if (!drag) return;
    drag.raf = 0;
    state.car = { ...currentCar(), x: nx, y: ny };
    updateGarageLive();
  });
}
function onPointerUp() { if (drag) { drag = null; save(); } }

function onKey(e) {
  if (e.target.id !== 'plan') return;
  const step = e.shiftKey ? 6 : 1;
  const map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  if (map[e.key]) { e.preventDefault(); moveCar(...map[e.key]); }
}

async function main() {
  try {
    const [pj, pr] = await Promise.all([fetch('data/project.json').then((r) => r.json()), fetch('data/prices.json').then((r) => r.json())]);
    project = pj; prices = pr;
  } catch (e) {
    app().innerHTML = '<h1>Could not load the data files</h1><p>Open this site from its web address (not as a file), or run a small local web server in the folder.</p>';
    return;
  }
  state = load();
  document.getElementById('steps').innerHTML = SCREENS.map((s, i) => `<li><a href="#${s.id}" data-screen="${s.id}"><span class="n">${i + 1}</span> ${esc(s.t)}</a></li>`).join('');
  window.addEventListener('hashchange', () => { previewUnlocked = false; render(); });
  document.addEventListener('click', onClick);
  document.addEventListener('change', onChange);
  document.addEventListener('pointerdown', onPointerDown);
  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerUp);
  document.addEventListener('keydown', onKey);
  render();
}

main();
