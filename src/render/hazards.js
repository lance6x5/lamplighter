import * as THREE from 'three';
import { Shapes, Pool, lathe, rod } from './shapes.js';
import { rnd } from './surfaces.js';

const ARM = 9; // Height of a crane's arm above the roof.

function stripes() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 128; c.height = 32;
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ede4d3' : '#b4483a'; g.fillRect(i * 16, 0, 16, 32); }
  g.fillStyle = 'rgb(11 20 34 / .18)';
  for (let i = 0; i < 60; i++) g.fillRect(rnd(i) * 128, rnd(i + 9) * 32, 2 + rnd(i + 3) * 10, 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Everything that helps or hinders on the roofs: awnings, cranes, Snuffers, skylights and running water. */
export function createHazards(scene, S) {
  // One meter square, sagging in the middle. Each copy is stretched to its gap.
  const cloth = new THREE.PlaneGeometry(1, 1, 8, 10).rotateX(-Math.PI / 2), at = cloth.attributes.position;
  for (let i = 0; i < at.count; i++) at.setY(i, -0.35 * Math.cos(at.getX(i) * Math.PI) * Math.cos(at.getZ(i) * Math.PI));
  cloth.computeVertexNormals();
  const awnings = new Pool(cloth, new THREE.MeshStandardMaterial({ map: stripes(), roughness: 0.75, side: THREE.DoubleSide }), 12, { shadow: true });
  const rails = new Pool(new Shapes().box(-0.5, 0, 0, 0.03, 0.1, 1).box(0.5, 0, 0, 0.03, 0.1, 1).build(), S.iron, 12, { shadow: true });

  const crates = new Pool(new Shapes().box(0, 0.75, 0, 1.5, 1.4, 1.5).box(0, 0.12, 0, 1.62, 0.16, 1.62).box(0, 1.4, 0, 1.62, 0.16, 1.62).build(), S.wood, 12, { shadow: true });
  // Pale crossed boards show a crate from far off.
  const board = new Shapes(), bone = new THREE.MeshStandardMaterial({ color: '#8d8675', roughness: 0.8, emissive: '#ede4d3', emissiveIntensity: 0.1 });
  for (const [z, k] of [[0.79, 1], [0.79, -1], [-0.79, 1], [-0.79, -1]]) board.add(rod([-0.68 * k, 0.24, z], [0.68 * k, 1.28, z], 0.08, 0.08, 4));
  const boards = new Pool(board.build(), bone, 12);
  // Striped pennants on tall poles show an awning over the roof edge.
  const poles = new Pool(new Shapes().box(0, 1.6, 0, 0.09, 3.6, 0.09).build(), S.iron, 24, { shadow: true }), flags = new Pool(new THREE.PlaneGeometry(1, 0.62, 6, 1).translate(0.5, 0, 0), awnings.material, 24);
  const ropes = new Pool(new THREE.CylinderGeometry(0.03, 0.03, 1, 6).translate(0, 0.5, 0), S.iron, 12);
  const frame = new Shapes().box(-6.4, 0, 0, 0.5, 44, 0.5);
  for (let i = 0; i < 12; i++) frame.add(rod([-6.4 + i * 0.75, ARM + (i % 2 ? 0.7 : 0), 0], [-6.4 + (i + 1) * 0.75, ARM + (i % 2 ? 0 : 0.7), 0], 0.06, 0.06, 5));
  frame.box(-2, ARM + 0.7, 0, 9.4, 0.14, 0.3).box(-2, ARM, 0, 9.4, 0.14, 0.3);
  const cranes = new Pool(frame.build(), S.iron, 12, { shadow: true });

  const robe = new Shapes().add(lathe([[0.62, 0], [0.5, 0.5], [0.36, 1.2], [0.42, 1.7], [0.22, 1.95], [0.24, 2.15], [0.2, 2.35], [0, 2.5]], 14, 24)).add(rod([0.36, 1.6, 0.1], [0.62, 0.9, 0.35], 0.1, 0.05, 8)).add(rod([-0.36, 1.6, 0.1], [-0.62, 0.9, 0.35], 0.1, 0.05, 8));
  const snuffers = new Pool(robe.build(), new THREE.MeshStandardMaterial({ color: '#10131f', roughness: 0.95 }), 16, { shadow: true });

  const panes = new Pool(new THREE.BoxGeometry(1.5, 0.06, 1.5), new THREE.MeshBasicMaterial(), 10, { tinted: true });
  const bars = new Pool(new Shapes().box(0, 0.06, -0.78, 1.7, 0.16, 0.12).box(0, 0.06, 0.78, 1.7, 0.16, 0.12).box(-0.78, 0.06, 0, 0.12, 0.16, 1.7).box(0.78, 0.06, 0, 0.12, 0.16, 1.7).box(0, 0.05, 0, 0.06, 0.1, 1.5).box(0, 0.05, 0, 1.5, 0.1, 0.06).build(), S.iron, 10);
  const pools = [awnings, rails, poles, flags, crates, boards, ropes, cranes, snuffers, panes, bars];
  scene.add(...pools);

  return {
    update(state, s, now, glow, smoke) {
      for (const p of pools) p.start();
      for (const a of state.awnings) {
        const age = a.bounced ? state.t - a.bounced : 9, dip = 1 + 2.2 * Math.exp(-age * 5) * Math.cos(age * 22), L = a.s1 - a.s0, z = -(a.s0 + a.s1) / 2;
        awnings.put(a.x, a.y + 0.1, z, a.w, dip, L);
        rails.put(a.x, a.y + 0.12, z, a.w, 1, L);
        for (const k of [-1, 1]) { const px = a.x + k * a.w / 2; poles.put(px, a.y, -a.s1); flags.put(px, a.y + 3, -a.s1, k, 1, 1, Math.sin(now * 3 + k) * 0.35); }
      }
      for (const c of state.crates) {
        const px = c.mid, py = c.y + ARM, dx = c.x - px, y = c.y + 0.35 + dx * dx * 0.03, dy = y + 1.5 - py;
        crates.put(c.x, y, -c.s);
        ropes.put(px, py, -c.s, 1, Math.hypot(dx, dy), 1, 0, Math.atan2(-dx, dy));
        cranes.put(c.mid + 0.2, c.y, -c.s);
        boards.put(c.x, y, -c.s);
      }
      for (const n of state.snuffers) {
        if (n.gone) continue;
        const sway = Math.sin(now * 1.7 + n.id) * 0.04;
        snuffers.put(n.x, n.y, -n.s, 1, 1 + sway, 1);
        for (const k of [-0.1, 0.1]) glow.put(n.x + k, n.y + 2.2 + sway * 2, -n.s + 0.3, 0.17, 1.5, 1.1, 3.4, 1);
        glow.put(n.x, n.y + 1.4, -n.s - 0.4, 3.2, 0.22, 0.15, 0.55, 0.5);
        for (let j = 0; j < 3; j++) { const a = (now * 0.4 + j / 3 + rnd(n.id)) % 1; smoke.put(n.x + Math.sin(j * 2 + n.id) * 0.5, n.y + a * 0.9, -n.s + 0.2, 0.7 + a, 0.02, 0.02, 0.05, 0.6 * (1 - a)); }
      }
      for (const o of state.roofs) {
        const k = o.skylight;
        if (k) {
          const y = o.y0 + 0.03, on = k.used ? 0.12 : 1;
          panes.tint(panes.put(k.x, y, -k.s), 3.4 * on, 1.7 * on, 0.55 * on);
          bars.put(k.x, y, -k.s);
          if (!k.used) for (let j = 0; j < 4; j++) { const a = (now * 0.5 + j / 4) % 1; glow.put(k.x + Math.sin(j * 9) * 0.4, y + 0.2 + a * 1.6, -k.s, 1.5 + a, 1, 0.5, 0.16, 0.22 * (1 - a)); }
        }
        // Water runs the way the roof slides you.
        if (o.slide && o.s1 > s - 6) for (let j = 0; j < 26; j++) {
          const a = (now * (0.35 + rnd(j) * 0.2) + rnd(j + 40)) % 1, x = (a * 2 - 1) * o.slide;
          for (let q = 0; q < 3; q++) glow.put(o.x + (x - q * 0.05 * o.slide) * o.w / 2, o.y0 + 0.08 - x * o.slide * 0.22 * o.slide, -(o.s0 + rnd(j + 80) * (o.s1 - o.s0)), 0.2 - q * 0.04, 0.6, 0.75, 1, 0.55 * Math.sin(a * Math.PI));
        }
        if (o.sunk > 0 && o.sunk < 0.59) for (let j = 0; j < 8; j++) { const a = (now * 1.4 + j / 8) % 1; smoke.put(o.x + (j % 2 ? 1 : -1) * (o.w / 2 + 0.3), o.y0 - a * 1.5, -(o.s0 + rnd(j + Math.floor(now * 1.4)) * (o.s1 - o.s0)), 0.8 + a * 2, 0.2, 0.22, 0.27, 0.35 * (1 - a)); }
      }
      for (const p of pools) p.done();
    },
  };
}

/** How far a tilted roof lifts or lowers a point, for drawing only. */
export const tiltAt = (o, x) => (o?.slide ? -o.slide * (x - o.x) / (o.w / 2) * 0.22 : 0);
