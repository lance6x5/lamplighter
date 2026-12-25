import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { rnd } from './surfaces.js';

const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), tube = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);

function blocks(far, seed, tall, spires) {
  for (let i = 0; i < 44; i++) {
    const n = i + seed * 50, x = (rnd(n + 60) - 0.5) * 300, z = -rnd(n + 90) * 60, h = 14 + rnd(n) * tall;
    if (Math.abs(x) < 16) continue;
    far.box(x, h / 2 - 13, z, 9 + rnd(n + 7) * 10, h, 10);
    if (i % spires === 0) far.add(cone(2.6, 20), x, h - 4, z);
  }
}

/** The far city, one landmark per district. */
const LANDMARKS = [
  far => far.add(tube(11, 11, 22, 24), -22, 3, -10).add(new THREE.SphereGeometry(11.6, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), -22, 14, -10).add(tube(2, 2.4, 6, 12), -22, 27, -10).add(cone(2.2, 8, 12), -22, 33, -10),
  // A market hall: three glass barrels and a clock tower.
  far => { for (const x of [-34, -20, -6]) far.add(new THREE.CylinderGeometry(7, 7, 40, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), x, 6, -10).box(x, -3, -10, 14, 18, 40); far.box(16, 10, -8, 7, 46, 7).box(16, 34, -8, 9, 2, 9).add(cone(5.4, 12, 4), 16, 41, -8); },
  // The cathedral: twin towers, a long nave, buttresses.
  far => { for (const x of [-30, -12]) { far.box(x, 10, 0, 8, 46, 8).add(cone(5.2, 26, 8), x, 46, 0); for (const [a, b] of [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]]) far.add(cone(0.9, 9, 6), x + a, 37, b); } far.box(-21, 4, -4, 12, 36, 8).add(cone(9, 12, 4), -21, 28, -4); for (let i = 0; i < 5; i++) far.add(rod([8 + i * 6, -13, 4], [2 + i * 6, 14, -6], 1, 0.7, 5)); far.box(16, -1, -14, 34, 26, 12); },
  // Masts, spars and cranes over the harbor.
  far => { for (let i = 0; i < 9; i++) { const x = -70 + i * 17 + rnd(i) * 6, h = 34 + rnd(i + 2) * 16; far.add(tube(0.25, 0.5, h, 6), x, h / 2 - 13, 10); for (const k of [0.45, 0.65, 0.82]) far.box(x, h * k - 13, 10, 11 * (1.2 - k), 0.4, 0.4); far.add(rod([x, h - 13, 10], [x + 8, -8, 10], 0.09, 0.09, 4)).add(rod([x, h - 13, 10], [x - 8, -8, 10], 0.09, 0.09, 4)); } for (const x of [-44, 34]) far.box(x, 8, 0, 2.4, 42, 2.4).add(rod([x, 26, 0], [x + 26, 42, 0], 1, 0.5, 6)).add(rod([x, 30, 0], [x - 9, 24, 0], 1.2, 1.2, 6)); },
  // The hill climbs in steps to the bell tower.
  far => { for (let i = 0; i < 26; i++) { const a = rnd(i + 5) * 2 - 1, up = (1 - Math.abs(a)) * 30; far.box(a * 62 - 10, up / 2 - 8 + rnd(i) * 4, -20 + Math.abs(a) * 14, 11, up + 12, 9).add(cone(7.4, 5, 4).rotateY(Math.PI / 4), a * 62 - 10, up + rnd(i) * 4 + 0.4, -20 + Math.abs(a) * 14); } far.box(-10, 30, -14, 9, 50, 9); for (const [a, b] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) far.box(-10 + a, 59, -14 + b, 1.6, 9, 1.6); far.add(lathe([[2.6, 0], [2.2, 1], [1.4, 3.4], [0, 4]], 14), -10, 56, -14).add(cone(7.6, 12, 4).rotateY(Math.PI / 4), -10, 69, -14); },
];

/** Marrow's lamp: x and height in the far city. */
export const LIGHTHOUSE = [30, 34];

/** Builds the far city for a district. The endless night borrows the first. */
export function buildSkyline(district) {
  const i = district % LANDMARKS.length, far = new Shapes();
  blocks(far, i, [24, 14, 20, 8, 18][i], [3, 9, 2, 20, 6][i]);
  LANDMARKS[i](far);
  const [x, y] = LIGHTHOUSE;
  far.add(tube(1.3, 2.6, y + 11), x, (y - 15) / 2, 4).box(x, y - 2, 4, 4, 0.5, 4).add(cone(2, 2.6, 12), x, y + 3, 4);
  return far.build();
}

/** Fog, moonlight and wall tint per district. All stay inside the palette's cold blues. */
export const MOODS = [
  { fog: '#2c4064', thick: 0.0135, moon: 2.5, water: false, wall: '#ffffff' },
  { fog: '#34466a', thick: 0.0125, moon: 2.4, water: false, wall: '#ffdcae' },
  { fog: '#25375c', thick: 0.0165, moon: 2.2, water: false, wall: '#a9bbdc' },
  { fog: '#2b4a66', thick: 0.0115, moon: 3, water: true, wall: '#c9b4a2' },
  { fog: '#222f52', thick: 0.0105, moon: 2.8, water: false, wall: '#d9c4dd' },
  { fog: '#1c2846', thick: 0.0155, moon: 2.1, water: false, wall: '#b9c2d8' },
];
