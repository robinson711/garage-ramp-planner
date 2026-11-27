// 3D view of the garage plan using three.js (vendored in /vendor). Loaded only when the person opens the 3D view.
import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';

let current = null;

function css(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Draw the plan into the given element. Plan x -> three x, plan y -> three z, height -> three y. */
export function show3d(el, plan) {
  dispose();
  const w = el.clientWidth || 800, h = Math.max(320, Math.round(w * 0.65));
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h);
  el.innerHTML = '';
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D view of the garage. Drag to turn it, scroll or pinch to zoom.');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(css('--bg', '#ffffff'));
  const v = plan.v;
  const W = v.garageWidth, D = v.garageDepth;
  const camera = new THREE.PerspectiveCamera(45, w / h, 1, 5000);
  camera.position.set(W * 1.1, 260, D * 1.35);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(W / 2, 0, D / 2);
  controls.update();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(W, 400, D * 0.3);
  scene.add(sun);

  const mat = (color, opacity = 1) => new THREE.MeshLambertMaterial({ color: new THREE.Color(color), transparent: opacity < 1, opacity });

  // Floor.
  const shape = new THREE.Shape();
  plan.room.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(css('--floor3d', '#d9d4c7')));
  floor.rotation.x = Math.PI / 2; // shape y -> world z
  floor.material.side = THREE.DoubleSide;
  scene.add(floor);

  // Walls: low see-through walls so the inside stays visible.
  const wallH = Math.min(48, v.ceilingHeight || 48);
  const pts = plan.room;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, wallH, 4), mat(css('--wall3d', '#8a8f98'), 0.35));
    m.position.set((x1 + x2) / 2, wallH / 2, (y1 + y2) / 2);
    m.rotation.y = -Math.atan2(y2 - y1, x2 - x1);
    scene.add(m);
  }
  // House block (the notch) with the door opening drawn on it.
  const house = new THREE.Mesh(new THREE.BoxGeometry(v.notchWidth, 96, v.notchDepth), mat(css('--house3d', '#c9b79c'), 0.6));
  house.position.set(v.notchWidth / 2, 48, v.notchDepth / 2);
  scene.add(house);
  const doorM = new THREE.Mesh(new THREE.BoxGeometry(1, 80, plan.door.width), mat('#5b3a1e'));
  doorM.position.set(plan.door.x + 0.6, v.rise + 40, (plan.door.y0 + plan.door.y1) / 2);
  scene.add(doorM);

  // Fixed keep-clear zones (flat, see-through).
  for (const z of plan.zones) addFlat(scene, z.r, 0.3, mat(css('--zone3d', '#e0a100'), 0.35));

  // Access: landings, runs, lift.
  for (const s of plan.access.segs) {
    if (s.kind === 'floor') { addFlat(scene, s.r, 0.5, mat(css('--floorland3d', '#7fc8a9'), 0.6)); continue; }
    if (s.kind === 'lift') {
      const b = box(s.r, 0, 6, mat(css('--lift3d', '#2f6db3')));
      scene.add(b);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6, v.rise + 42, s.r.h), mat(css('--lift3d', '#2f6db3'), 0.8));
      tower.position.set(s.r.cx + s.r.w / 2 - 3, (v.rise + 42) / 2, s.r.cy);
      scene.add(tower);
      continue;
    }
    if (s.kind === 'landing') { scene.add(box(s.r, 0, s.z, mat(css('--landing3d', '#c8a165')))); addRails(scene, s.r, s.z, s.z, null, v, mat('#555555')); continue; }
    if (s.kind === 'run') { scene.add(slopedBox(s, mat(css('--run3d', '#a07a45')))); addRails(scene, s.r, s.zTop, s.zBot, s.dir, v, mat('#555555')); }
  }

  // Car (with mirrors) and door clear spaces.
  if (plan.car) {
    const c = plan.car;
    const hgt = v.carHeight || 68.9;
    const body = box(c.body, 6, hgt, mat(css('--car3d', '#4a4f57'), 0.5));
    scene.add(body);
    scene.add(box(c.mirrors, 38, 44, mat(css('--car3d', '#4a4f57'))));
    for (const z of c.zones) addFlat(scene, z.r, 0.8, mat(z.wheelchair ? css('--wc3d', '#2e8b57') : css('--doorzone3d', '#6aa7e0'), 0.45));
  }

  let raf = 0;
  const tick = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(tick); };
  tick();
  const onResize = () => {
    const nw = el.clientWidth || w, nh = Math.max(320, Math.round(nw * 0.65));
    renderer.setSize(nw, nh); camera.aspect = nw / nh; camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', onResize);
  current = { renderer, controls, stop: () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); } };
  return current;
}

export function dispose() {
  if (!current) return;
  current.stop();
  current.controls.dispose();
  current.renderer.dispose();
  current = null;
}

function box(r, z0, z1, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, Math.max(0.5, z1 - z0), r.h), material);
  m.position.set(r.cx, (z0 + z1) / 2, r.cy);
  if (r.angle) m.rotation.y = -(r.angle * Math.PI) / 180;
  return m;
}

function addFlat(scene, r, z, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.4, r.h), material);
  m.position.set(r.cx, z, r.cy);
  scene.add(m);
}

/** A box whose top slopes from zTop to zBot along the run direction. */
function slopedBox(s, material) {
  const r = s.r;
  const g = new THREE.BoxGeometry(r.w, 1, r.h);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), zz = pos.getZ(i);
    // t = 0 at the top end of the run, 1 at the bottom end.
    let t;
    if (s.dir === '+x') t = (x + r.w / 2) / r.w;
    else if (s.dir === '-x') t = (r.w / 2 - x) / r.w;
    else if (s.dir === '+y') t = (zz + r.h / 2) / r.h;
    else t = (r.h / 2 - zz) / r.h;
    const top = s.zTop + (s.zBot - s.zTop) * t;
    pos.setY(i, y > 0 ? Math.max(0.5, top) : 0);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.position.set(r.cx, 0, r.cy);
  return m;
}

function addRails(scene, r, zTop, zBot, dir, v, material) {
  const H = v.handrailHeight || 36;
  const along = !dir ? null : dir.endsWith('x') ? 'x' : 'y';
  const sides = along === 'x' ? [r.cy - r.h / 2 + 2, r.cy + r.h / 2 - 2] : along === 'y' ? [r.cx - r.w / 2 + 2, r.cx + r.w / 2 - 2] : null;
  if (!sides) return; // landings: rails drawn by the runs keep the view simple
  for (const side of sides) {
    const len = along === 'x' ? r.w : r.h;
    const g = new THREE.CylinderGeometry(0.8, 0.8, Math.hypot(len, zTop - zBot), 8);
    const m = new THREE.Mesh(g, material);
    const midZ = (zTop + zBot) / 2 + H;
    const ang = Math.atan2(zTop - zBot, len);
    if (along === 'x') {
      m.position.set(r.cx, midZ, side);
      m.rotation.z = Math.PI / 2 + (dir === '+x' ? ang : -ang);
    } else {
      m.position.set(side, midZ, r.cy);
      m.rotation.x = Math.PI / 2 - (dir === '+y' ? ang : -ang);
    }
    scene.add(m);
  }
}
