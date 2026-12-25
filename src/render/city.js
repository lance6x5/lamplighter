import * as THREE from 'three';
import { Shapes, Pool, lathe, rod } from './shapes.js';
import { rnd, lerp, clamp } from './surfaces.js';
import { buildSkyline } from './skylines.js';

const STREET = -13, ROW = 12, ROWS = 17, SIDE = 17, DEEP = 11;
const HEAD = 0.75; // From the foot of a lamp's lantern to its flame.

/** Height of the flame of a lamp. Aiming, drawing and effects share it. */
export const flameHeight = l => l.y + (l.great ? 6 : l.tall ? 4.4 : 2.9);

function windowTexture(figure) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 64; c.height = 96;
  const glow = g.createRadialGradient(32, 62, 4, 32, 52, 60);
  glow.addColorStop(0, '#fff'); glow.addColorStop(1, '#777');
  g.fillStyle = glow; g.fillRect(0, 0, 64, 96);
  if (figure) { g.fillStyle = '#14100c'; g.beginPath(); g.arc(33, 46, 9, 0, 7); g.fill(); g.beginPath(); g.moveTo(14, 96); g.quadraticCurveTo(16, 60, 33, 57); g.quadraticCurveTo(50, 60, 52, 96); g.fill(); g.fillRect(48, 34, 5, 34); }
  g.fillStyle = 'rgb(0 0 0 / .45)'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(26, 30, 5, 96); g.lineTo(0, 96); g.moveTo(64, 0); g.quadraticCurveTo(38, 30, 59, 96); g.lineTo(64, 96); g.fill();
  g.fillStyle = '#0a0a0c'; for (const [x, y, w, h] of [[0, 0, 64, 4], [0, 92, 64, 4], [0, 0, 4, 96], [60, 0, 4, 96], [30, 0, 4, 96], [0, 45, 64, 6]]) g.fillRect(x, y, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The town: roofs you run on, houses beside them, lamps, planks and the far skyline. */
export function createCity(scene, S) {
  const built = new Map(), windows = [], lampFlames = new THREE.MeshBasicMaterial();
  const panes = new Pool(new THREE.PlaneGeometry(1.1, 1.75), new THREE.MeshBasicMaterial({ map: windowTexture() }), 560, { tinted: true });
  // Neighbors whose streets are lit wave from their windows.
  const waving = new Pool(new THREE.PlaneGeometry(1.1, 1.75), new THREE.MeshBasicMaterial({ map: windowTexture(true), color: new THREE.Color(1.9, 1.1, 0.42) }), 24);
  scene.add(panes, waving);
  const black = new THREE.MeshBasicMaterial({ color: '#05070d' });
  let stale = true, skylineOf = -1, firstRow = null;

  const mesh = (shapes, material) => { const m = new THREE.Mesh(shapes.build(), material); m.castShadow = m.receiveShadow = true; return m; };

  /** A mansard house: flat wet slate on top, steep slate at the sides, brick below. */
  function house(o) {
    const L = o.s1 - o.s0, h = o.w / 2, Y = l => lerp(o.y0, o.y1, l / L), y0 = o.y0, y1 = o.y1, top = h + 0.35, wide = h + 1.5, group = new THREE.Group(), id = o.i * 7.3 + o.s0;
    const roof = new Shapes(), slate = new Shapes(), brick = new Shapes(), stone = new Shapes(), cracks = new Shapes();
    const lean = (o.slide ?? 0) * 0.22;
    roof.quad([-h, y0 + lean, 0], [h, y0 - lean, 0], [h, y1 - lean, -L], [-h, y1 + lean, -L], [0, 1, 0]);
    if (o.cracked) for (let l = 1.5, x = -h * 0.8; l < L - 1; l += 0.5) { const to = clamp(x + (rnd(id + l) - 0.42) * 2.2, -h, h), dark = 0.05 + rnd(id - l) * 0.1; cracks.quad([x - dark, y0 + 0.02, -l], [x + dark, y0 + 0.02, -l], [to + dark, y0 + 0.02, -l - 0.5], [to - dark, y0 + 0.02, -l - 0.5], [0, 1, 0]); x = Math.abs(to) > h * 0.9 ? -to * 0.6 : to; }
    for (const k of [-1, 1]) {
      slate.quad([k * wide, y0 - 3, 0], [k * wide, y1 - 3, -L], [k * top, y1, -L], [k * top, y0, 0], [k, 0.3, 0]);
      brick.quad([k * wide, STREET, 0], [k * wide, STREET, -L], [k * wide, y1 - 3, -L], [k * wide, y0 - 3, 0], [k, 0, 0]);
      stone.beam(k * (h + 0.17), 0, y0 + 0.2 - k * lean, -L, y1 + 0.2 - k * lean, 0.34, 0.4).beam(k * wide, 0, y0 - 2.9, -L, y1 - 2.9, 0.5, 0.35);
    }
    for (const [z, y, out] of [[0, y0, 1], [-L, y1, -1]]) {
      brick.quad([-wide, y - 3, z], [wide, y - 3, z], [top, y, z], [-top, y, z], [0, 0, out]).quad([-wide, STREET, z], [wide, STREET, z], [wide, y - 3, z], [-wide, y - 3, z], [0, 0, out]);
      stone.box(0, y - 0.07, z - out * 0.14, top * 2, 0.24, 0.42).box(0, y - 3, z + out * 0.06, wide * 2 + 0.3, 0.26, 0.4);
    }
    // Raised lead seams. They pass underfoot at a steady beat, which shows speed.
    if (!lean) for (let l = 2.4; l < L - 1; l += 2.4) stone.box(0, Y(l) + 0.005, -l, h * 2, 0.05, 0.09);
    for (const k of [-1, 1]) for (let l = 2.5 + rnd(id + k) * 4; l < L - 2; l += 9 + rnd(id + l) * 6) {
      const x = k * (h + 1), y = Y(l), up = 1.2 + rnd(id + l + 2) * 0.9;
      brick.box(x, y + up / 2 - 0.9, -l, 0.8, up + 1.8, 1.9);
      stone.box(x, y + up + 0.08, -l, 1, 0.18, 2.1);
      for (const p of [-0.55, 0, 0.55]) brick.add(lathe([[0.12, 0], [0.18, 0.05], [0.14, 0.42], [0.18, 0.52], [0.1, 0.52]], 10), x, y + up + 0.15, -l + p);
      (o.smoke ??= []).push({ s: o.s0 + l, x: o.x + x, y: y + up + 0.8 });
    }
    for (const c of [-1, 0, 1]) for (const r of [2, 5.4, 8.8]) windows.push({ key: o, x: o.x + c * 2.5, y: y0 - r, z: -o.s0 + 0.05, turn: 0, on: 0, due: Infinity, r: rnd(id + c * 3 + r) });
    group.add(mesh(roof, S.roof), mesh(slate, S.slate), mesh(brick, S.bricks[rnd(id) > 0.4 ? 0 : 1]), mesh(stone, S.stone));
    if (o.cracked) group.add(new THREE.Mesh(cracks.build(), black));
    group.position.set(o.x, 0, -o.s0);
    return group;
  }

  function plank(o) {
    const L = o.s1 - o.s0 + 1.2, wood = new Shapes(), Y = l => lerp(o.y0, o.y1, clamp((l - 0.6) / (L - 1.2)));
    for (let l = 0.2; l < L; l += 0.42) wood.box((rnd(o.s0 + l) - 0.5) * 0.12, Y(l) - 0.01, -l, o.w, 0.08, 0.38);
    for (const k of [-1, 1]) wood.beam(k * (o.w / 2 - 0.2), 0, o.y0 - 0.05, -L, o.y1 - 0.05, 0.12, 0.2);
    const m = mesh(wood, S.wood);
    m.position.set(o.x, 0, -o.s0 + 0.6);
    return m;
  }

  // Houses across the street on both sides, all copies of one.
  const wall = new Shapes(), tiles = new Shapes(), trim = new Shapes(), RISE = 4.2, d = DEEP / 2;
  wall.box(0, -9, 0, DEEP, 18, ROW - 0.7);
  for (const k of [-1, 1]) {
    tiles.quad([k * (d + 0.4), -0.2, 5.9], [k * (d + 0.4), -0.2, -5.9], [0, RISE, -5.9], [0, RISE, 5.9], [k, 1, 0]);
    wall.quad([-d, 0, k * 5.6], [d, 0, k * 5.6], [0.01, RISE - 0.2, k * 5.6], [-0.01, RISE - 0.2, k * 5.6], [0, 0, k]);
    trim.box(k * (d + 0.4), -0.25, 0, 0.3, 0.3, 11.9);
    for (const c of [-3.6, 0, 3.6]) for (const y of [-2.2, -5.6, -9]) trim.box(k * (d + 0.05), y - 1, c, 0.3, 0.16, 1.5).box(k * (d + 0.03), y + 1, c, 0.2, 0.22, 1.4);
  }
  trim.box(0, RISE, 0, 0.35, 0.3, 11.9).box(1.6, RISE + 1.7, 2.6, 1.7, 0.2, 2.4);
  wall.box(1.6, RISE, 2.6, 1.4, 3.4, 2.1);
  const rows = [[wall, S.bricks[1]], [tiles, S.slate], [trim, S.stone]].map(([shape, material]) => new Pool(shape.build(), material, ROWS * 2, { shadow: true }));
  rows.forEach(r => { r.castShadow = false; });
  scene.add(...rows);

  function placeRows(base) {
    for (const r of rows) r.start();
    for (let i = windows.length - 1; i >= 0; i--) if (typeof windows[i].key === 'number' && (windows[i].key < base || windows[i].key >= base + ROWS)) windows.splice(i, 1);
    for (let i = base; i < base + ROWS; i++) for (const k of [-1, 1]) {
      const y = 0.5 + rnd(i * 2 + k) * 4.2, z = -i * ROW;
      for (const r of rows) r.put(k * SIDE, y, z, 1, 1, 1, k > 0 ? 0 : Math.PI);
      if (firstRow === null || i < firstRow || i >= firstRow + ROWS) for (const c of [-3.6, 0, 3.6]) for (const h of [2.2, 5.6, 9]) windows.push({ key: i, x: k * (SIDE - d - 0.06), y: y - h, z: z + c, turn: -k * Math.PI / 2, on: 0, due: Infinity, r: rnd(i * 31 + k * 7 + c + h) });
    }
    for (const r of rows) r.done();
    firstRow = base;
    stale = true;
  }

  // Lamp parts. Posts stretch, so a tall lamp in a gap stands in the street below.
  const headIron = new Shapes().add(lathe([[0.07, 0], [0.18, 0.04], [0.16, 0.1], [0.22, 0.14]], 12)).add(lathe([[0.4, 0.86], [0.42, 0.9], [0.12, 1.14], [0.05, 1.2], [0.09, 1.28], [0, 1.36]], 12));
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, x = Math.sin(a), z = Math.cos(a); headIron.add(rod([x * 0.21, 0.13, z * 0.21], [x * 0.35, 0.88, z * 0.35], 0.018, 0.018, 5)); }
  const flameShape = lathe([[0, 0], [0.09, 0.07], [0.08, 0.2], [0.03, 0.36], [0, 0.44]], 10, 12);
  const glassMaterial = new THREE.MeshStandardMaterial({ color: '#c9d6ea', transparent: true, opacity: 0.2, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false });
  const posts = new Pool(lathe([[0.07, 0], [0.06, 1]], 10), S.iron, 90, { shadow: true }), feet = new Pool(lathe([[0.24, 0], [0.24, 0.14], [0.13, 0.32], [0.08, 0.55], [0.12, 0.6], [0.07, 0.66]], 12), S.iron, 90, { shadow: true });
  const heads = new Pool(headIron.build(), S.iron, 90, { shadow: true }), glass = new Pool(new THREE.CylinderGeometry(0.34, 0.2, 0.74, 6, 1, true).translate(0, 0.5, 0), glassMaterial, 90);
  const flames = new Pool(flameShape, lampFlames, 90, { tinted: true });
  scene.add(posts, feet, heads, glass, flames);

  // The Great Lamp: a stone stand with an iron cage.
  const great = new THREE.Group(), stand = new Shapes().add(lathe([[1.5, 0], [1.5, 0.3], [1.15, 0.5], [0.8, 1.2], [0.7, 3.9], [1.1, 4.3], [1.1, 4.5], [0, 4.5]], 28)), cage = new Shapes().add(lathe([[1.5, 7.6], [1.55, 7.7], [0.5, 8.7], [0.18, 9], [0.28, 9.3], [0, 9.6]], 24));
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, x = Math.sin(a), z = Math.cos(a); cage.add(rod([x, 4.5, z], [x * 1.45, 7.65, z * 1.45], 0.05, 0.05, 6)); }
  const greatFlame = new THREE.Mesh(flameShape.clone().scale(5.5, 5.5, 5.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.7) }));
  greatFlame.position.y = 4.9;
  great.add(mesh(stand, S.stone), mesh(cage, S.iron), greatFlame);
  scene.add(great);

  const street = new THREE.Mesh(new Shapes().quad([-60, 0, 40], [60, 0, 40], [60, 0, -220], [-60, 0, -220], [0, 1, 0]).build(), S.street);
  scene.add(street);

  // The far city dissolves in fog.
  const skyline = new THREE.Mesh(new THREE.BufferGeometry(), S.far);
  skyline.frustumCulled = false;
  scene.add(skyline);

  return {
    /** Forgets everything built for the last run. */
    clear() {
      for (const o of built.values()) this.drop(o);
      built.clear();
      windows.length = 0;
      firstRow = null;
    },
    /** Changes the skyline and what lies below the roofs. */
    setDistrict(i, water) {
      if (i === skylineOf) return;
      skylineOf = i;
      skyline.geometry.dispose();
      skyline.geometry = buildSkyline(i);
      street.material = water ? S.water : S.street;
    },
    drop(object) { scene.remove(object); object.traverse(m => m.geometry?.dispose()); },

    /** Lets windows near a lamp light one by one. `reach` is in meters. */
    wake(s, now, reach = 24, spread = 1.6) {
      for (const w of windows) { const away = Math.abs(-w.z - s); if (w.due === Infinity && away < reach && w.r < 0.72) w.due = now + away / 26 + w.r * spread; }
    },

    /** Brings the scene in line with the state. `now` is the world clock, `flicker` the flame clock. */
    update(state, s, now, flicker, glow, eye) {
      const keep = new Set([...state.roofs, ...state.planks]);
      for (const [o, object] of built) if (!keep.has(o)) { this.drop(object); built.delete(o); for (let i = windows.length - 1; i >= 0; i--) if (windows[i].key === o) windows.splice(i, 1); stale = true; }
      for (const o of keep) if (!built.has(o)) { const object = 'gap' in o ? house(o) : plank(o); built.set(o, object); scene.add(object); stale = true; }
      for (const [o, object] of built) if (o.sunk) object.position.y = -o.sunk; else if (o.drop) { object.position.y = -o.drop; object.rotation.x = Math.asin(o.drop / (o.s1 - o.s0 + 1.2)); }
      const base = Math.floor((s - 24) / ROW);
      if (base !== firstRow) placeRows(base);
      if (stale) { panes.start(); for (const w of windows) w.slot = panes.put(w.x, w.y, w.z, 1, 1, 1, w.turn); stale = false; panes.instanceMatrix.needsUpdate = true; }
      for (const w of windows) { w.on += ((now > w.due) - w.on) * 0.12; const k = w.on * (0.8 + w.r); panes.tint(w.slot, 0.035 + k * 1.9, 0.055 + k * 0.95, 0.1 + k * 0.3); }
      panes.instanceColor.needsUpdate = true;

      waving.start();
      if (state.helpers.length) for (const o of state.roofs) if (o.i % 3 === 1 && o.i > 0) waving.put(o.x + (o.i % 2 ? 2.5 : -2.5), o.y0 - 2, -o.s0 + 0.09);
      waving.done();

      const pools = [posts, feet, heads, glass, flames];
      for (const p of pools) p.start();
      for (const l of state.lamps) {
        if (Math.hypot(l.x - eye.x, l.s + eye.z) < 3.4) continue; // Never blocks the camera.
        const top = flameHeight(l), foot = top - HEAD, gap = l.tall && !state.roofs.some(o => l.s >= o.s0 && l.s <= o.s1), from = gap ? STREET : l.y;
        posts.put(l.x, from, -l.s, 1, foot - from, 1);
        if (!gap) feet.put(l.x, l.y, -l.s);
        heads.put(l.x, foot, -l.s);
        glass.put(l.x, foot, -l.s);
        if (!l.lit) continue;
        const f = 1 + Math.sin(flicker * 13 + l.id) * 0.06 + Math.sin(flicker * 29 + l.id * 3) * 0.04;
        flames.tint(flames.put(l.x, foot + 0.28, -l.s, 1, f, 1), 5, 2.4, 0.7);
        glow.put(l.x, top - 0.1, -l.s, 3.4, 1, 0.5, 0.16, 0.42 * f);
      }
      for (const p of pools) p.done();

      great.visible = !!state.great;
      if (state.great) great.position.set(state.great.x, state.great.y - 0.1, -state.great.s);
      greatFlame.visible = state.won;
      greatFlame.scale.y = 1 + Math.sin(flicker * 11) * 0.05;
      if (state.won) glow.put(state.great.x, state.great.y + 6, -state.great.s, 16, 1, 0.55, 0.2, 0.45);
      street.position.set(0, STREET, -Math.floor(s / 5) * 5);
      skyline.position.set(-s * 0.02, 0, -s - 150);
    },
    /** Chimneys near a point, for smoke. */
    chimneys: (state, s) => state.roofs.flatMap(o => o.smoke ?? []).filter(c => c.s > s - 4 && c.s < s + 60),
    windowsLit: () => windows.filter(w => w.on > 0.5).length,
  };
}
