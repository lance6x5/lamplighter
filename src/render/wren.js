import * as THREE from 'three';
import { Shapes, lathe, rod } from './shapes.js';
import { lerp, clamp } from './surfaces.js';

const COLS = 24, ROWS = 18;

/** Wren Hale: hood, long coat, a cloak that hangs or fills with air, and the lantern. Faces away from the camera. */
export function createWren(scene, S) {
  const mesh = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = m.receiveShadow = true; return m; };
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  scene.add(root);
  body.add(mesh(lathe([[0, 1.5], [0.2, 1.47], [0.25, 1.3], [0.2, 1.02], [0.25, 0.8], [0.31, 0.62]], 24, 24), S.coat));
  const hood = new Shapes().add(new THREE.SphereGeometry(0.19, 24, 16).scale(1, 1.16, 1.14), 0, 1.67, 0.02).add(new THREE.SphereGeometry(0.15, 20, 14).scale(0.9, 0.95, 1.25), 0, 1.68, 0.09).add(new THREE.TorusGeometry(0.17, 0.075, 10, 24).rotateX(Math.PI / 2).scale(1.18, 1, 1), 0, 1.5, 0.02);
  body.add(mesh(hood.build(), S.cloak));

  const legs = [-0.11, 0.11].map(x => {
    const hip = new THREE.Group(), knee = new THREE.Group();
    hip.position.set(x, 0.84, 0); knee.position.y = -0.42;
    hip.add(mesh(rod([0, 0, 0], [0, -0.42, 0], 0.1, 0.08, 14), S.coat), knee);
    knee.add(mesh(new Shapes().add(rod([0, 0, 0], [0, -0.4, 0], 0.085, 0.075, 14)).add(new THREE.CapsuleGeometry(0.062, 0.16, 4, 10).rotateX(Math.PI / 2), 0, -0.38, -0.07).build(), S.boot));
    body.add(hip);
    return { hip, knee };
  });

  const arm = new THREE.Group(), lantern = new THREE.Group();
  arm.position.set(0.24, 1.4, 0);
  arm.add(mesh(new Shapes().add(rod([0, 0, 0], [0.24, -0.14, -0.16], 0.075, 0.062, 12)).add(rod([0.24, -0.14, -0.16], [0.42, 0.02, -0.42], 0.062, 0.05, 12)).add(new THREE.SphereGeometry(0.058, 12, 8), 0.43, 0.03, -0.44).build(), S.coat), lantern);
  const frame = new Shapes().add(new THREE.TorusGeometry(0.09, 0.01, 6, 20), 0, 0.02, 0).add(new THREE.CylinderGeometry(0.05, 0.13, 0.09, 14), 0, -0.12, 0).add(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 14), 0, -0.45, 0);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = Math.cos(a) * 0.115, z = Math.sin(a) * 0.115; frame.add(rod([x, -0.44, z], [x, -0.14, z], 0.01, 0.01, 5)); }
  const flame = new THREE.Mesh(lathe([[0, 0], [0.05, 0.04], [0.04, 0.12], [0, 0.23]], 10, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3, 0.9) }));
  flame.position.y = -0.41;
  lantern.position.set(0.43, 0, -0.44);
  lantern.add(mesh(frame.build(), S.iron), flame);
  body.add(arm);

  const cloth = new THREE.PlaneGeometry(1, 1, COLS, ROWS), uv = cloth.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.6, uv.getY(i) * 1.2);
  const cloak = mesh(cloth, S.cloak);
  cloak.frustumCulled = false;
  body.add(cloak);

  /** Shapes the cloak. `air` runs from hanging (0) to a full glide (1). */
  function drape(t, air, run) {
    const p = cloth.attributes.position;
    for (let j = 0; j <= ROWS; j++) for (let i = 0; i <= COLS; i++) {
      const v = j / ROWS, a = (i / COLS - 0.5) * 2, b = Math.abs(a), spread = lerp(0.24 + v * 0.34, 0.24 + v * 1.25, air);
      const fold = Math.sin(a * 13 + v * 2 + Math.sin(t * 3) * 0.4) * 0.05 * v * (1 - air * 0.55), flap = Math.sin(t * 9 - v * 5 + a * 2) * 0.06 * v * v * (0.25 + run * 0.75);
      p.setXYZ(j * (COLS + 1) + i, Math.sin(a * 1.35) * lerp(spread, 0.24 + v * 0.72, air), 1.47 - v * lerp(1, 0.66, air) + air * 0.2 * Math.sin(v * 2.6) * (1 - b * b) + flap, 0.12 + Math.cos(a * 1.45) * 0.12 + lerp((v * 0.42 + v * v * 0.22) * (0.25 + run * 0.75), 0.95 * v, air) + fold * lerp(1, 1.5, air));
    }
    p.needsUpdate = true;
    cloth.computeVertexNormals();
  }

  let air = 0, lean = 0, dip = 0, swing = 0, stand = 1, stride = 0;
  const tip = new THREE.Vector3();
  return {
    root,
    /** A quick arm swing: 1 throws forward, -1 swings back on a catch. */
    swing(k) { swing = k; },
    land() { dip = 1; },
    /** Poses the figure. `still` means standing on the title screen. */
    update({ x, y, s, p, steer, held, meter, v, t, flicker, dt, still }) {
      const ease = r => 1 - Math.exp(-r * dt);
      air += ((p.gliding ? 1 : p.grounded ? 0 : 0.35) - air) * ease(p.gliding ? 30 : 14);
      lean += (steer - lean) * ease(12);
      dip *= Math.exp(-11 * dt); swing *= Math.exp(-7 * dt);
      stand += ((still ? 1 : 0) - stand) * ease(9);
      const move = 1 - stand;
      stride = s * 1.45;
      root.position.set(x, y, -s);
      body.position.y = (p.grounded ? Math.abs(Math.sin(stride)) * 0.07 * move : 0) - dip * 0.14;
      body.rotation.x = -lerp(0.2, 0.55, air) * move;
      body.rotation.z = -lean * 0.2;
      body.rotation.y = -lean * 0.15;
      legs.forEach((l, i) => {
        const phase = stride + i * Math.PI, fly = clamp(p.grounded ? 0 : 1);
        l.hip.rotation.x = lerp(Math.sin(phase) * 0.9, i ? -0.45 : 0.75, fly) * move;
        l.knee.rotation.x = -lerp(Math.max(0, Math.cos(phase)) * 1.4, i ? 0.8 : 1.2, fly) * move - dip * 0.5;
      });
      arm.rotation.x = stand * 0.75 + swing * 0.9;
      lantern.rotation.x = -body.rotation.x - arm.rotation.x + Math.sin(t * 5) * 0.12 * move;
      lantern.rotation.z = Math.sin(t * 4.1) * 0.1 * move + lean * 0.3;
      flame.visible = held;
      const size = 0.45 + meter / 100 * 0.75;
      flame.scale.set(size, size * (1 + Math.sin(flicker * 15) * 0.08), size);
      drape(t, air, move * clamp(v / 8));
      root.updateMatrixWorld();
    },
    /** Where the lantern's flame is in the world. */
    flameAt: () => flame.getWorldPosition(tip),
  };
}
