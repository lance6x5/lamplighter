import * as THREE from 'three';

// Graybox only: plain shapes that show the rules. Final art replaces this file in Phase 3.
const C = { bg: '#0b1422', fog: '#1b2942', roof: '#5b6b88', plank: '#c3a27c', unlit: '#8d97aa', target: '#ffffff', lit: '#ffb452', hush: '#05060c', edge: '#a98bff', wren: '#b4483a' };
const MAX = { roofs: 24, planks: 24, lamps: 90, embers: 160 };

/** Draws the simulation state. It never changes it. */
export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
  scene.background = new THREE.Color(C.bg);
  scene.fog = new THREE.Fog(C.fog, 30, 130);
  const sky = new THREE.HemisphereLight('#9db4dc', '#2a2f3c', 2.2), moon = new THREE.DirectionalLight('#c4d5f5', 1.6);
  moon.position.set(-20, 40, -10);
  scene.add(sky, moon);

  const pool = (geometry, material, count) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };
  const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra }), box = new THREE.BoxGeometry(1, 1, 1);
  const roofs = pool(box, lambert(C.roof), MAX.roofs), planks = pool(box, lambert(C.plank), MAX.planks);
  const posts = pool(new THREE.CylinderGeometry(0.09, 0.14, 1, 8), lambert(C.unlit), MAX.lamps);
  const bulbs = pool(new THREE.SphereGeometry(0.34, 14, 10), new THREE.MeshBasicMaterial(), MAX.lamps);
  const halos = pool(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.lit, transparent: true, opacity: 0.35, depthWrite: false }), MAX.lamps);
  const embers = pool(new THREE.OctahedronGeometry(0.17), new THREE.MeshBasicMaterial({ color: C.lit }), MAX.embers);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 28), new THREE.MeshBasicMaterial({ color: C.target }));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd9a0' }));
  const glow = new THREE.PointLight('#ff9a42', 60, 22, 1.6);
  const hush = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.MeshBasicMaterial({ color: C.hush, transparent: true, opacity: 0.94, fog: false, side: THREE.DoubleSide }));
  const wren = new THREE.Group(), cloak = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.15, 14), lambert(C.wren)), head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lambert('#7d2f27'));
  const legs = [-0.12, 0.12].map(x => { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.6, 0.13).translate(0, -0.3, 0), lambert('#20242e')); leg.position.set(x, 0.6, 0); return leg; });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.8), lambert(C.wren));
  cloak.position.y = 1.0; head.position.y = 1.62; wing.position.set(0, 1.45, 0.3);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.45, depthWrite: false }));
  wren.add(cloak, head, wing, ...legs);
  scene.add(ring, flame, glow, hush, wren, shadow);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3(), euler = new THREE.Euler(), color = new THREE.Color();
  const put = (mesh, x, y, s, w, h, d, tilt = 0) => { if (mesh.count >= mesh.instanceMatrix.count) return; m.compose(at.set(x, y, -s), q.setFromEuler(euler.set(tilt, 0, 0)), size.set(w, h, d)); mesh.setMatrixAt(mesh.count++, m); };
  const slab = (mesh, o, thick) => { const len = o.s1 - o.s0, rise = o.y1 - o.y0, a = Math.atan2(rise, len); put(mesh, o.x, (o.y0 + o.y1) / 2 - thick / 2 * Math.cos(a), (o.s0 + o.s1) / 2, o.w, thick, Math.hypot(len, rise), a); };
  const topOf = l => l.y + (l.great ? 6 : l.tall ? 4.4 : 2.9);
  let camX = 0, camY = 0;

  return {
    /** Fits the canvas to the window. */
    resize() {
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.fov = camera.aspect < 1 ? 74 : 55;
      camera.updateProjectionMatrix();
    },

    /** The throw angle under a screen point. A lamp near the pointer wins over the exact spot. */
    aimAt(point, state) {
      if (!point) return null;
      const { p } = state;
      let best = null, near = 90;
      for (const l of [...state.lamps, ...(state.great ? [{ ...state.great, great: true }] : [])]) {
        if (l.lit || l.s < p.s + 1) continue;
        at.set(l.x, topOf(l), -l.s).project(camera);
        const d = Math.hypot((at.x + 1) / 2 * innerWidth - point.x, (1 - at.y) / 2 * innerHeight - point.y);
        if (d < near) { near = d; best = l; }
      }
      if (best) return Math.atan2(best.x - p.x, best.s - p.s);
      at.set(point.x / innerWidth * 2 - 1, 1 - point.y / innerHeight * 2, 0.5).unproject(camera).sub(camera.position);
      return Math.max(-0.6, Math.min(0.6, Math.atan2(at.x, -at.z)));
    },

    /** Draws one frame, blending the player between the last two steps. `cut` skips camera easing after a restart. */
    draw(state, before, k, dt, cut) {
      const p = state.p, s = before.s + (p.s - before.s) * k, x = before.x + (p.x - before.x) * k, y = before.y + (p.y - before.y) * k, away = state.flame.mode !== 'held';
      for (const mesh of [roofs, planks, posts, bulbs, halos, embers]) mesh.count = 0;
      for (const o of state.roofs) slab(roofs, o, 9);
      for (const o of state.planks) slab(planks, o, 0.14);
      const all = state.great ? [...state.lamps, { ...state.great, great: true, lit: state.won }] : state.lamps;
      for (const l of all) {
        const top = topOf(l), wide = l.great ? 3 : 1;
        put(posts, l.x, (l.y + top) / 2 - (l.tall ? 1 : 0), l.s, wide, top - l.y + (l.tall ? 2 : 0), wide);
        bulbs.setColorAt(bulbs.count, color.set(l.lit ? C.lit : C.unlit));
        put(bulbs, l.x, top, l.s, wide, wide, wide);
        if (l.lit) put(halos, l.x, l.y + 0.03, l.s, wide, 1, wide);
      }
      for (const e of state.embers) put(embers, e.x, e.y, e.s, 1, 1, 1);
      for (const mesh of [roofs, planks, posts, bulbs, halos, embers]) mesh.instanceMatrix.needsUpdate = true;
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;

      wren.position.set(x, y, -s);
      wren.rotation.x = p.gliding ? -0.5 : -0.12;
      wren.rotation.z = (before.x - p.x) * 5;
      wing.visible = p.gliding;
      const swing = p.grounded ? Math.sin(s * 2.4) * 0.8 : 0.5;
      legs[0].rotation.x = swing; legs[1].rotation.x = -swing;
      const roof = state.roofs.find(o => s >= o.s0 && s <= o.s1) ?? state.planks.find(o => s >= o.s0 && s <= o.s1 && Math.abs(x - o.x) < o.w / 2);
      shadow.visible = !!roof;
      if (roof) shadow.position.set(x, roof.y0 + (roof.y1 - roof.y0) * (s - roof.s0) / (roof.s1 - roof.s0) + 0.04, -s);

      if (away) flame.position.set(state.flame.x, state.flame.y, -state.flame.s); else flame.position.set(x + 0.45, y + 1.15, -s - 0.35);
      flame.scale.setScalar(away ? 1.6 : 0.5 + state.meter / 100 * 0.7);
      glow.position.copy(flame.position);
      glow.intensity = 20 + state.meter * 0.5;
      sky.intensity = away ? 1.1 : 2.2;
      ring.visible = !!state.target;
      if (state.target) { ring.position.set(state.target.x, topOf(state.target), -state.target.s); ring.scale.setScalar(state.target.great ? 3 : 1); }
      // Close in, the wall would sit between the camera and Wren, so it stays behind and the edge shade takes over.
      hush.position.set(x, 10, -s + Math.max(8.5, state.hush * state.v));

      const ease = cut ? 1 : 1 - Math.exp(-6 * dt);
      camX += (x * 0.75 - camX) * ease; camY += (y - camY) * ease;
      camera.position.set(camX, camY + 4.6, -s + 6.8);
      camera.lookAt(camX * 0.9, camY + 1.2, -s - 9);
      renderer.render(scene, camera);
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
  };
}
