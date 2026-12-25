import * as THREE from 'three';
import { createSurfaces, noiseTexture, lerp, clamp, rnd } from './surfaces.js';
import { createCity, flameHeight } from './city.js';
import { createWren } from './wren.js';
import { Glow, createRain, createSky, createSparks } from './air.js';
import { createFinish } from './finish.js';
import { createHazards, tiltAt } from './hazards.js';
import { MOODS, LIGHTHOUSE } from './skylines.js';

const CLOAKS = ['#96352c', '#41588a', '#c9c0ad'], NIGHT = new THREE.Color('#9dbbf0'), DAY = new THREE.Color('#ffc78a');
const MOON = new THREE.Vector3(-0.24, 0.3, -1);
// Best first. When frames drop, the view steps down this list. The rules never change.
const LEVELS = [
  { ratio: 1.5, samples: 4, shadow: 2048, spot: true, rain: 2600, lamps: 3 },
  { ratio: 1.5, samples: 4, shadow: 1024, spot: false, rain: 2600, lamps: 3 },
  { ratio: 1.5, samples: 2, shadow: 1024, spot: false, rain: 1100, lamps: 2 },
  { ratio: 1.5, samples: 2, shadow: 0, spot: false, rain: 700, lamps: 2 },
  { ratio: 1, samples: 0, shadow: 0, spot: false, rain: 300, lamps: 1 },
];

/** Draws the simulation state. It never changes it. */
export function createView(canvas, { phone = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  scene.fog = new THREE.FogExp2('#2c4064', 0.0135);

  // Wet slate and iron mirror a small painted sky.
  const mirror = new THREE.Scene();
  mirror.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ vec3 mid = vec3(.03, .055, .11); gl_FragColor = vec4(p.y > 0. ? mix(mid, vec3(.01, .02, .05), pow(p.y, .5)) : mix(mid, vec3(.003), pow(-p.y, .4)), 1.); }' })));
  const disc = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 4.4, 6.6) }));
  disc.position.copy(MOON).setLength(40);
  mirror.add(disc);
  let sheen;
  function reflect() {
    const pmrem = new THREE.PMREMGenerator(renderer);
    sheen?.dispose();
    sheen = pmrem.fromScene(mirror, 0.03);
    scene.environment = sheen.texture;
    pmrem.dispose();
  }
  scene.environmentIntensity = 1.3;
  reflect();
  // Phones can take the graphics memory back. Everything but the mirror sky returns by itself.
  canvas.addEventListener('webglcontextrestored', reflect);

  const noise = noiseTexture(), S = createSurfaces(phone ? 256 : 512), sky = createSky(scene, noise, MOON), city = createCity(scene, S), wren = createWren(scene, S), hazards = createHazards(scene, S), finish = createFinish(renderer, noise);
  const glow = new Glow(scene, 900), smoke = new Glow(scene, 140, { add: false }), sparks = createSparks();
  const moonlight = new THREE.DirectionalLight('#9dbbf0', 2.5), fill = new THREE.HemisphereLight('#5473a8', '#1a1512', 1.5);
  Object.assign(moonlight.shadow.camera, { left: -24, right: 24, top: 30, bottom: -30, near: 1, far: 130 });
  moonlight.shadow.bias = -0.0006; moonlight.shadow.normalBias = 0.05;
  scene.add(moonlight, moonlight.target, fill);
  const lantern = new THREE.PointLight('#ff9a42', 0, 20, 1.7), lampLights = [0, 1, 2].map(() => ({ light: new THREE.PointLight('#ff9a42', 0, 30, 1.6), lamp: null }));
  const spot = new THREE.SpotLight('#ff9a42', 0, 24, 1.25, 0.6, 1.5);
  spot.shadow.mapSize.set(1024, 1024); spot.shadow.bias = -0.002; spot.shadow.normalBias = 0.04;
  scene.add(lantern, spot, spot.target, ...lampLights.map(l => l.light));

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 40), new THREE.MeshBasicMaterial({ color: '#ede4d3' }));
  const rope = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ede4d3' }));
  rope.frustumCulled = false; rope.visible = false;
  scene.add(ring, rope);

  let level = phone ? 2 : 0, rain, slow = 0, tested = 0, reduced = false, world = 0, flicker = 0, ropeAge = 9, ropeAt = [0, 0, 0], camX = 0, camY = 0, turn = 0, pose = 'title', cool = 0, back = 1, dark = 0, black = 0, flash = 0, shake = { px: 0, left: 0, time: 1 };
  const from = { eye: new THREE.Vector3(), look: new THREE.Vector3() }, eye = new THREE.Vector3(), look = new THREE.Vector3(), v3 = new THREE.Vector3();
  let blend = 1, blendTime = 1, mood = MOODS[0], dawn = 0, gust = 0, lit = [], nod = 9;
  const night = new THREE.Color(), morning = new THREE.Color('#b98a6a');

  function setLevel(n) {
    level = clamp(n, 0, LEVELS.length - 1);
    const L = LEVELS[level];
    moonlight.castShadow = L.shadow > 0;
    if (L.shadow && moonlight.shadow.mapSize.x !== L.shadow) { moonlight.shadow.mapSize.set(L.shadow, L.shadow); moonlight.shadow.map?.dispose(); moonlight.shadow.map = null; }
    spot.castShadow = spot.visible = L.spot;
    if (!L.spot && spot.shadow.map) { spot.shadow.map.dispose(); spot.shadow.map = null; }
    lampLights.forEach((l, i) => { l.light.visible = i < L.lamps; });
    if (rain) { scene.remove(rain.lines); rain.lines.geometry.dispose(); rain.lines.material.dispose(); }
    rain = createRain(scene, L.rain);
    resize();
  }
  function resize() {
    const L = LEVELS[level], ratio = Math.min(devicePixelRatio || 1, L.ratio, phone ? 1.25 : 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    finish.resize(Math.round(innerWidth * ratio), Math.round(innerHeight * ratio), L.samples);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = clamp(lerp(72, 50, (camera.aspect - 0.5) / 1.1), 50, 74);
    camera.updateProjectionMatrix();
  }
  const kick = (px, ms) => { if (!reduced) shake = { px, left: ms / 1000, time: ms / 1000 }; };

  /** Camera places: the title, the run, and the street from above at the end. */
  function frame(name, x, y, s, state) {
    if (name === 'title') { eye.set(x + 0.9, y + 1.5, -s + 5.4); look.set(x + 0.1, y + (camera.aspect < 1 ? 4 : 3.5), -s - 14); return; }
    if (name === 'over') { eye.set(camX, y + 15, -s + 13); look.set(camX, y - 2, -s - (camera.aspect < 1 ? 1 : 7)); return; }
    const fast = clamp((state.v - 7) / 7);
    eye.set(camX + 0.5, camY + 4.4 - fast * 0.7, -s + 6.5);
    look.set(camX * 0.9 + turn * 3, camY + 1.5, -s - 9);
  }

  setLevel(level);
  S.cloak.color.set(CLOAKS[0]);
  night.set(mood.fog); city.setDistrict(0, false);
  return {
    resize,
    /** Turns shake, flashes and camera moves off. */
    setReduced(on) { reduced = on; },
    /** The throw angle under a screen point. A lamp near the pointer wins over the exact spot. */
    aimAt(point, state) {
      if (!point) return null;
      const { p } = state;
      let best = null, near = 90;
      for (const l of state.great ? [...state.lamps, { ...state.great, great: true }] : state.lamps) {
        if (l.lit || l.s < p.s + 1) continue;
        const [x, y] = this.project(l.x, flameHeight(l), l.s), d = Math.hypot(x - point.x, y - point.y);
        if (d < near) { near = d; best = l; }
      }
      if (best) return Math.atan2(best.x - p.x, best.s - p.s);
      v3.set(point.x / innerWidth * 2 - 1, 1 - point.y / innerHeight * 2, 0.5).unproject(camera).sub(camera.position);
      return clamp(Math.atan2(v3.x, -v3.z), -0.6, 0.6);
    },
    /** Where a place in the town is on the screen, in CSS pixels. */
    project(x, y, s) { v3.set(x, y, -s).project(camera); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; },

    /** Moves the camera to another place: title, play or over. */
    pose(name, seconds = 0) {
      from.eye.copy(camera.position); from.look.copy(look);
      pose = name; blend = 0; blendTime = reduced ? 0 : seconds;
    },
    /** Wren's cloak, by its place in the list. */
    setCloak(i) { S.cloak.color.set(CLOAKS[i] ?? CLOAKS[0]); },
    /** Sets the skyline, fog and moon for a district. */
    setDistrict(i) { mood = MOODS[i]; night.set(mood.fog); scene.fog.density = mood.thick; city.setDistrict(i, mood.water); for (const b of S.bricks) b.color.set(mood.wall); },
    /** Districts with a star keep their lights on in the far city. */
    setLit(stars) { lit = stars; },
    /** Clears the last run. */
    reset() {
      city.clear(); sparks.clear();
      for (const l of lampLights) { l.lamp = null; l.light.intensity = 0; }
      cool = dark = black = flash = turn = dawn = gust = 0; nod = 9; back = 1; ropeAge = 9; shake.left = 0; camX = camY = 0;
    },
    /** Reacts to what happened in one step, on the frame it happened. */
    react(event, state) {
      const { p } = state;
      // Marrow blinks the lighthouse at good work.
      if ((event.type === 'lamp' && state.row % 8 === 0) || event.type === 'won' || event.type === 'banish') nod = 0;
      if (event.type === 'jump') sparks.burst(6, p.x, p.y + 0.1, -p.s, { kind: 'water', spread: 1.4, up: 1.6, vz: -state.v * 0.5, life: 0.45 });
      if (event.type === 'land') { wren.land(); sparks.burst(4, p.x, p.y + 0.05, -p.s, { kind: 'water', spread: 1.6, up: 1, vz: -state.v * 0.6, life: 0.35 }); }
      if (event.type === 'throw') { wren.swing(1); sparks.burst(12, p.x + 0.4, p.y + 1.4, -p.s - 0.5, { spread: 1.2, up: 1, vz: -14, life: 0.5 }); }
      if (event.type === 'catch') { wren.swing(-1); sparks.burst(8, p.x + 0.4, p.y + 1.4, -p.s - 0.4, { spread: 2, up: 1.5, vz: -state.v, life: 0.45 }); }
      if (event.type === 'ember') sparks.burst(3, p.x, p.y + 0.9, -p.s - 0.3, { spread: 1, up: 1.4, vz: -state.v, life: 0.35 });
      if (event.type === 'lamp') { const l = event.lamp; sparks.burst(14, l.x, flameHeight(l), -l.s, { spread: 2.4, up: 1.8 }); city.wake(l.s, world); kick(2, 80); flash = reduced ? 0 : 1; }
      if (event.type === 'fall') {
        kick(6, 180); ropeAge = 0; ropeAt = [p.x, p.y + 0.2, -p.s];
        sparks.burst(12, p.x, p.y + 0.4, -p.s, { kind: 'water', spread: 3, up: 3, vz: -state.v * 0.6 });
        sparks.burst(7, p.x, p.y + 0.4, -p.s, { kind: 'chip', spread: 2.5, up: 3, vz: -state.v * 0.6 });
      }
      if (event.type === 'bounce') { wren.land(); sparks.burst(10, p.x, p.y + 0.1, -p.s, { kind: 'water', spread: 2.4, up: 3, vz: -state.v * 0.5 }); }
      if (event.type === 'hurt') { kick(4, 140); sparks.burst(10, p.x, p.y + 1, -p.s, { kind: event.what === 'crate' ? 'chip' : 'dark', spread: 2.6, up: 2, vz: -state.v * 0.6 }); }
      if (event.type === 'banish') { const n = event.at; sparks.burst(22, n.x, n.y + 1.4, -n.s, { spread: 3, up: 2.5 }); sparks.burst(14, n.x, n.y + 1.4, -n.s, { kind: 'dark', spread: 2, up: 2 }); }
      if (event.type === 'snuff') sparks.burst(12, event.lamp.x, flameHeight(event.lamp), -event.lamp.s, { kind: 'dark', spread: 1.4, up: 1.6 });
      if (event.type === 'skylight') sparks.burst(16, event.at.x, p.y + 0.3, -event.at.s, { spread: 1.4, up: 4, vz: -state.v * 0.5 });
      if (event.type === 'crack') { kick(2, 200); sparks.burst(8, p.x, p.y + 0.1, -p.s, { kind: 'chip', spread: 2, up: 2, vz: -state.v * 0.6 }); }
      if (event.type === 'won') {
        kick(3, 300); city.wake(state.great.s, world + (reduced ? 0 : 0.6), 400, 0.8);
        for (let i = 0; i < 9; i++) sparks.burst(7, state.great.x + (rnd(i) - 0.5) * 16, state.great.y + 5 + rnd(i + 4) * 4, -state.great.s + rnd(i + 8) * 26, { spread: 4, up: 3, life: 1.8 });
      }
    },

    /**
     * Draws one frame, blending the player between the last two steps.
     * `running` moves the world; the lantern keeps burning without it.
     */
    draw(state, before, k, dt, { running = true, steer = 0, ending = 0 } = {}) {
      const p = state.p, s = before.s + (p.s - before.s) * k, x = before.x + (p.x - before.x) * k, y = before.y + (p.y - before.y) * k, held = state.flame.mode === 'held', ease = r => 1 - Math.exp(-r * dt), moving = running ? dt : 0;
      flicker += dt; world += moving;
      glow.start(); smoke.start();
      city.update(state, s, world, flicker, glow, camera.position);
      hazards.update(state, s, world, glow, smoke);
      const slope = p.grounded ? tiltAt(state.roofs.find(o => s >= o.s0 && s <= o.s1), x) : 0;
      gust += (state.wind - gust) * ease(4);
      const dying = state.cause === 'flame' ? 1 - clamp(ending * 2.4) : 1;
      wren.update({ x, y: y + slope, s, p, steer: running ? steer + gust * 0.5 : 0, held: held && dying > 0.02, meter: state.meter * dying, v: state.v, t: world, flicker, dt: moving, still: pose === 'title' || (state.status !== 'running' && !p.rescue) });

      // The lantern's light is the flame meter: it shrinks as the flame does.
      const at = held ? wren.flameAt() : v3.set(state.flame.x, state.flame.y, -state.flame.s), power = 0.35 + state.meter / 100 * 0.65, beat = 1 + Math.sin(flicker * 17) * 0.04 + Math.sin(flicker * 7.3) * 0.04;
      back = held ? Math.min(1, back + dt / 0.12) : 0;
      lantern.position.copy(at);
      lantern.intensity = (held ? 26 * power * back * dying : 34) * beat;
      if (dying > 0.02) { glow.put(at.x, at.y, at.z, held ? 1.1 + power * 1.3 : 3.2, 1, 0.52, 0.18, 0.42 * beat); if (!held) glow.put(at.x, at.y, at.z, 0.9, 3, 1.7, 0.7, 1); }
      if (state.flame.mode === 'flying' && running) sparks.burst(1, at.x, at.y, at.z, { spread: 0.7, up: 0.4, vz: -4, life: 0.4 });
      for (const e of state.embers) { const f = 1 + Math.sin(flicker * 9 + e.id) * 0.12; glow.put(e.x, e.y, -e.s, 0.95 * f, 1, 0.5, 0.15, 0.42); glow.put(e.x, e.y, -e.s, 0.26 * f, 3.2, 1.8, 0.6, 1); }

      // The nearest lit lamps light the street. A light fades in when it moves, so none pops.
      flash *= Math.exp(-9 * dt);
      const near = state.lamps.filter(l => l.lit && l.s > s - 14).sort((a, b) => Math.abs(a.s - s - 5) - Math.abs(b.s - s - 5)).slice(0, LEVELS[level].lamps);
      for (const slot of lampLights) if (!near.includes(slot.lamp)) { slot.lamp = null; slot.light.intensity *= Math.exp(-14 * dt); }
      for (const l of near) if (!lampLights.some(o => o.lamp === l)) { const free = lampLights.find(o => !o.lamp && o.light.visible); if (free) { free.lamp = l; free.light.intensity = 0; free.light.position.set(l.x, flameHeight(l) - 0.1, -l.s); } }
      for (const slot of lampLights) if (slot.lamp) slot.light.intensity += (38 * (1 + flash * 0.6) - slot.light.intensity) * ease(16);
      const first = lampLights.find(o => o.lamp === near[0] && o.lamp);
      if (spot.visible) { if (first) { spot.position.copy(first.light.position); spot.target.position.set(spot.position.x, spot.position.y - 5, spot.position.z + 0.6); spot.intensity = first.light.intensity * 1.6; } else spot.intensity *= Math.exp(-14 * dt); }

      ring.visible = !!state.target && pose === 'play' && state.status === 'running';
      if (ring.visible) {
        const top = flameHeight(state.target) - 0.05, far = Math.hypot(state.target.x - x, state.target.s - s);
        ring.position.set(state.target.x, top, -state.target.s);
        ring.scale.setScalar((state.target.great ? 3 : 1) * (1 + far / 40));
        for (let i = 1; i < 12; i++) { const q = i / 12; glow.put(lerp(at.x, state.target.x, q), lerp(at.y, top, q) + Math.sin(q * Math.PI) * far * 0.03, lerp(at.z, -state.target.s, q), 0.16, 0.93, 0.88, 0.8, 0.5); }
      }

      ropeAge += moving;
      rope.visible = ropeAge < 0.7;
      if (rope.visible) { const pos = rope.geometry.attributes.position, bend = Math.exp(-ropeAge * 5) * Math.cos(ropeAge * 26) * -1.4; for (let i = 0; i < 25; i++) { const q = i / 24; pos.setXYZ(i, ropeAt[0] + (q - 0.5) * 12, ropeAt[1] + Math.sin(q * Math.PI) * bend + (q - 0.5) ** 2 * 4, ropeAt[2]); } pos.needsUpdate = true; }

      for (const [i, c] of city.chimneys(state, s).slice(0, 9).entries()) for (let j = 0; j < 4; j++) { const a = (world * 0.16 + j / 4 + rnd(i)) % 1; smoke.put(c.x + a * 1.8, c.y + a * 3.4, -c.s + a * 0.8, 0.7 + a * 3, 0.1, 0.14, 0.22, 0.26 * Math.sin(a * Math.PI)); }
      if (state.cause === 'flame' && dying <= 0.02) for (let j = 0; j < 8; j++) { const a = j / 8; smoke.put(at.x + Math.sin(a * 6 + world * 2) * 0.06, at.y + a * 1.3 * clamp(ending - 0.4), at.z, 0.1 + a * 0.2, 0.5, 0.55, 0.65, 0.4 * (1 - a)); }
      nod += moving;
      const beam = nod < 2.4 ? 0.15 + 1.7 * (Math.sin(nod * 7.85) > 0 ? 1 : 0) : 0.35 + 0.15 * Math.sin(world), hx = LIGHTHOUSE[0] - s * 0.02, hz = -s - 142;
      glow.put(hx, LIGHTHOUSE[1], hz, 15, 1, 0.62, 0.28, beam * 9); glow.put(hx, LIGHTHOUSE[1], hz, 4, 2.4, 1.6, 0.8, beam * 16);
      lit.forEach((n, i) => { if (n) for (let j = 0; j < 13; j++) { const q = i * 20 + j; glow.put((i - 2) * 24 + (rnd(q) - 0.5) * 30 - s * 0.02, -7 + rnd(q + 7) * 11, -s - 143, 1.5 + rnd(q + 3), 1.6, 0.85, 0.3, 11); } });
      sparks.update(moving, glow);
      glow.done(); smoke.done();

      // Camera.
      const snap = blend === 0 && blendTime === 0;
      camX += (x * 0.75 - camX) * (snap ? 1 : ease(6)); camY += (y - camY) * (snap ? 1 : ease(p.grounded ? 6 : 3));
      const goal = held || reduced ? 0 : clamp(Math.atan2(state.flame.x - x, Math.max(4, state.flame.s - s)), -0.5, 0.5);
      turn += (goal - turn) * ease(5);
      frame(pose, x, y, s, state);
      if (blend < 1) { blend = blendTime ? Math.min(1, blend + dt / blendTime) : 1; const e = 1 - (1 - blend) ** 3; eye.lerpVectors(from.eye, eye, e); look.lerpVectors(from.look, look, e); }
      camera.position.copy(eye); camera.lookAt(look);
      shake.left = Math.max(0, shake.left - dt);
      const push = shake.left / shake.time * shake.px;
      if (push > 0.05) camera.setViewOffset(innerWidth, innerHeight, Math.sin(flicker * 91) * push, Math.cos(flicker * 113) * push, innerWidth, innerHeight); else if (camera.view?.enabled) camera.clearViewOffset();
      camera.updateMatrixWorld();

      moonlight.target.position.set(Math.round(x), 0, -Math.round(s + 12)); moonlight.position.copy(moonlight.target.position).addScaledVector(MOON, 60).add(v3.set(-18, 26, 0));
      rain.update(world, camera.position, running ? state.v : 0, gust);
      // Lighting Bell Hill brings the morning.
      const sunrise = state.won && state.districtIndex === 4;
      dawn = sunrise ? Math.min(1, dawn + dt / (reduced ? 1 : 2.4)) : 0;
      sky.update(world, dawn);
      scene.fog.color.copy(night).lerp(morning, dawn);
      moonlight.color.copy(NIGHT).lerp(DAY, dawn); moonlight.intensity = mood.moon * (1 + dawn * 0.5); fill.intensity = 1.5 + dawn * 2;
      rain.lines.visible = dawn < 0.5;

      // The world cools while the flame is away, and the dark closes in from the near edge.
      cool += ((held ? 0 : 1) - cool) * ease(held ? 18 : 7);
      const caught = state.cause === 'hush' ? clamp(ending * 1.6) : 0, over = pose === 'over';
      dark += (Math.max(over ? 0.25 : clamp((3.6 - state.hush) / 3.6) * 0.75, over ? 0 : caught * 1.9) - dark) * ease(caught ? 12 : 5);
      black += ((state.cause === 'flame' && !over ? clamp((ending - 0.45) * 2.5) : 0) - black) * ease(14);
      Object.assign(finish.look.vig, { value: 0.45 + (1 - state.meter / 100) * 0.4 });
      finish.look.cool.value = cool * (over ? 0.4 : 1); finish.look.dark.value = pose === 'title' ? 0 : dark; finish.look.t.value = world % 100;
      finish.look.exposure.value = 1.45 * (1 - black * 0.92) * (1 + flash * 0.05);
      renderer.info.reset();
      finish.render(scene, camera);

      // Two slow seconds in a row step the picture down one level.
      if (dt > 0 && dt < 0.1 && !document.hidden) { tested += dt; slow += dt > 1 / 50 ? dt : -dt; slow = Math.max(0, slow); if (tested > 4 && slow > 2 && level < LEVELS.length - 1) { slow = 0; setLevel(level + 1); } }
    },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, shake: shake.left > 0, level, windows: city.windowsLit() }),
    /** For tests: use a fixed picture level. */
    setLevel,
  };
}
