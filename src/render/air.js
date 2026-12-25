import * as THREE from 'three';
import { rnd } from './surfaces.js';

/** Soft round lights or puffs that always face the camera, all in one draw call. */
export class Glow {
  constructor(scene, max, { add = true } = {}) {
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
    g.index = quad.index;
    g.setAttribute('position', quad.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('at', this.at); g.setAttribute('tint', this.tint);
    this.max = max; this.geometry = g; this.n = 0;
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { fog: { value: 0.012 } },
      vertexShader: 'attribute vec4 at, tint; varying vec2 u; varying vec4 c; uniform float fog; void main(){ u = position.xy * 2.; vec4 p = modelViewMatrix * vec4(at.xyz, 1.); p.xy += position.xy * at.w; float d = -p.z * fog; c = tint; c.a *= exp(-d * d); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec2 u; varying vec4 c; void main(){ float r = clamp(1. - length(u), 0., 1.); gl_FragColor = vec4(c.rgb, c.a * ${add ? '(r * r * .7 + pow(r, 6.) * 1.6)' : 'r * r * (3. - 2. * r)'}); }`,
    });
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false; mesh.renderOrder = add ? 3 : 2;
    scene.add(mesh);
  }
  start() { this.n = 0; }
  put(x, y, z, size, r, g, b, a) { if (this.n >= this.max) return; this.at.setXYZW(this.n, x, y, z, size); this.tint.setXYZW(this.n++, r, g, b, a); }
  done() { this.geometry.instanceCount = this.n; this.at.needsUpdate = this.tint.needsUpdate = true; }
}

/** Rain that lives on the graphics card. Its clock stops on pause, so the drops hang in the air. */
export function createRain(scene, count) {
  const BOX = [44, 26, 64], g = new THREE.BufferGeometry(), seed = new Float32Array(count * 6), end = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) for (const e of [0, 1]) { seed.set([rnd(i) * BOX[0], rnd(i + 5e3) * BOX[1], rnd(i + 1e4) * BOX[2]], i * 6 + e * 3); end[i * 2 + e] = e; }
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, lean: { value: 0 }, gust: { value: 0 } },
    vertexShader: `attribute float end; uniform float t, lean, gust; uniform vec3 eye; varying float a; const vec3 B = vec3(${BOX.map(v => v.toFixed(1)).join()}); void main(){ vec3 c = eye + vec3(0., 0., -22.), p = position; p.y -= t * (24. + fract(position.x * 7.) * 9.); p.x -= t * 1.5; p = mod(p - c + B * .5, B) + c - B * .5; p += end * vec3(.03 - gust * .3, .42, -lean * .02); vec4 q = viewMatrix * vec4(p, 1.); a = smoothstep(1., 5., -q.z) * .11; gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.62, .72, .9, a); }',
  });
  const lines = new THREE.LineSegments(g, material);
  lines.frustumCulled = false; lines.renderOrder = 4;
  scene.add(lines);
  return { lines, update(t, eye, v, gust) { material.uniforms.gust.value = gust; material.uniforms.t.value = t % 500; material.uniforms.eye.value.copy(eye); material.uniforms.lean.value = v; } };
}

/** Moonlit clouds. Reads a noise texture, so it stays cheap on phones. */
export function createSky(scene, noise, moon) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: 0 }, dawn: { value: 0 }, N: { value: noise }, D: { value: moon.clone().normalize() } },
    vertexShader: 'varying vec3 p; void main(){ p = position; vec4 q = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = q.xyww; }',
    fragmentShader: `varying vec3 p; uniform float t, dawn; uniform vec3 D; uniform sampler2D N;
      void main(){ vec3 d = normalize(p); float y = max(d.y, 0.), m = max(dot(d, D), 0.); vec2 q = d.xz / (y + .2) * .16 + t * .0016;
        float w = texture2D(N, q * 1.7).r, c = texture2D(N, q + w * .1).r, c2 = texture2D(N, q + w * .1 + D.xz * .03).r;
        vec3 low = vec3(.034, .067, .15), top = vec3(.0035, .008, .025), L = vec3(.49, .61, .89), col = mix(low, top, pow(y, .55));
        col += L * (pow(m, 260.) * .5 + pow(m, 26.) * .2 + pow(m, 5.) * .05);
        vec3 u = normalize(cross(D, vec3(0., 1., 0.))), v = cross(u, D); float a = acos(clamp(m, 0., 1.)) / .042; vec2 g = vec2(dot(d, u), dot(d, v)) / .042;
        if (a < 1. && dot(d, D) > 0.) col = mix(col, vec3(1.5, 1.52, 1.45) * (1. - smoothstep(.45, .65, texture2D(N, g * .16).r) * .4), smoothstep(1., .94, a));
        float dens = smoothstep(.44, .72, c) * smoothstep(0., .14, d.y), edge = clamp((c - c2) * 7. + .3, 0., 1.);
        vec3 cloud = mix(vec3(.007, .013, .03), L * (.1 + pow(m, 7.) * .75), edge * (.35 + pow(m, 4.) * .65));
        vec3 warm = mix(vec3(1.1, .5, .16), vec3(.12, .2, .42), smoothstep(0., .42, y)); cloud = mix(cloud, warm * (.7 + edge * .7), dawn); gl_FragColor = vec4(mix(mix(col, warm, dawn), cloud, dens * .9), 1.); }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), material);
  mesh.frustumCulled = false; mesh.renderOrder = -1;
  scene.add(mesh);
  return { update(t, dawn) { material.uniforms.t.value = t; material.uniforms.dawn.value = dawn; } };
}

/** Short-lived sparks, drops and chips. */
export function createSparks() {
  let live = [];
  return {
    clear() { live = []; },
    /** `spread` is speed in m/s. `kind` is fire, water or chip. */
    burst(n, x, y, z, { spread = 3, up = 2, vz = 0, kind = 'fire', life = 0.7 } = {}) {
      for (let i = 0; i < n && live.length < 260; i++) live.push({ x, y, z, vx: (Math.random() - 0.5) * 2 * spread, vy: up + (Math.random() - 0.3) * spread, vz: vz + (Math.random() - 0.5) * 2 * spread, t: 0, life: life * (0.6 + Math.random() * 0.8), kind });
    },
    update(dt, glow) {
      live = live.filter(o => (o.t += dt) < o.life);
      for (const o of live) {
        o.vy -= (o.kind === 'fire' ? 3 : 14) * dt;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        const k = 1 - o.t / o.life;
        if (o.kind === 'fire') glow.put(o.x, o.y, o.z, 0.1 + k * 0.22, 1.6, 0.75, 0.22, k); else if (o.kind === 'dark') glow.put(o.x, o.y, o.z, 0.14 + k * 0.2, 0.7, 0.5, 1.5, k); else glow.put(o.x, o.y, o.z, o.kind === 'chip' ? 0.16 : 0.1, 0.55, 0.68, 0.9, k * 0.7);
      }
    },
  };
}
