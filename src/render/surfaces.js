import * as THREE from 'three';

const TAU = Math.PI * 2, mod = (a, b) => ((a % b) + b) % b;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Repeatable random number from 0 to 1 for scenery. */
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

const grids = new Map();
/** Random values for one noise scale, kept so each is worked out once. */
function gridFor(per) {
  let g = grids.get(per);
  if (!g) { g = new Float32Array(per * per); for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) g[j * per + i] = hash(i, j + per * 57); grids.set(per, g); }
  return g;
}
/** Noise that tiles: u and v run from 0 to 1 and wrap at `per` cells. */
function noise(u, v, per) {
  per = Math.round(per);
  const G = gridFor(per);
  const x = u * per, y = v * per, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  const i0 = mod(i, per), i1 = mod(i + 1, per), j0 = mod(j, per) * per, j1 = mod(j + 1, per) * per;
  return lerp(lerp(G[j0 + i0], G[j0 + i1], a), lerp(G[j1 + i0], G[j1 + i1], a), b);
}
function fbm(u, v, per = 4, octaves = 4) {
  let sum = 0, amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) { sum += amp * noise(u, v, per); total += amp; amp *= 0.5; per *= 2; }
  return sum / total;
}

const tint = (c, k) => [clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255)], blend = (a, b, k) => { k = clamp(k); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };

/** One height function gives color, bump and wetness maps, so light and surface always agree. `metres` is the size of one repeat. */
function surface(fn, { size = 256, metres = 1, bump = 2, side } = {}) {
  const N = size, H = new Float32Array(N * N), layers = [0, 1, 2].map(() => new Uint8Array(N * N * 4));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = fn(x / N, y / N), i = y * N + x;
    H[i] = o.h;
    const [color, , wet] = layers, k = i * 4;
    color[k] = o.c[0]; color[k + 1] = o.c[1]; color[k + 2] = o.c[2]; color[k + 3] = 255;
    wet[k + 1] = clamp(o.r) * 255; wet[k + 2] = (o.m ?? 0) * 255; wet[k + 3] = 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const nx = (H[y * N + mod(x - 1, N)] - H[y * N + mod(x + 1, N)]) * bump * N / 128, ny = (H[mod(y - 1, N) * N + x] - H[mod(y + 1, N) * N + x]) * bump * N / 128, m = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = (y * N + x) * 4, normal = layers[1];
    normal[k] = (nx * m * 0.5 + 0.5) * 255; normal[k + 1] = (ny * m * 0.5 + 0.5) * 255; normal[k + 2] = (m * 0.5 + 0.5) * 255; normal[k + 3] = 255;
  }
  const [map, normalMap, rough] = layers.map((data, i) => {
    const t = new THREE.DataTexture(data, N, N);
    Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.setScalar(1 / metres);
    return t;
  });
  return new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: side ?? THREE.FrontSide });
}

const brick = (a, b, mortar, size) => surface((u, v) => {
  const R = 16, C = 8, row = Math.floor(v * R), x = u * C + (row % 2) * 0.5, col = Math.floor(x), fx = x - col, fy = v * R - row;
  const edge = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy), k = smooth(0.05, 0.17, edge + (fbm(u, v, 32, 2) - 0.5) * 0.12), id = hash(mod(col, C), row), n = fbm(u, v, 16, 4), soot = fbm(u, v, 3, 3);
  return { h: k * (0.55 + id * 0.16) + n * 0.22, c: tint(blend(mortar, tint(blend(a, b, id), 0.62 + n * 0.6), k), 0.55 + soot * 0.8), r: 0.62 + n * 0.25 };
}, { size, metres: 2.4, bump: 2.2 });

/** Every material in the city. All of them come from the same noise. `size` is for slate and brick, in pixels. */
export function createSurfaces(size = 512) {
  const slate = (a, b, metres, wet) => surface((u, v) => {
    const R = 12, C = 10, row = Math.floor(v * R), x = u * C + (row % 2) * 0.5, col = Math.floor(x), fx = x - col, fy = v * R - row;
    const id = hash(mod(col, C) + 7, row), n = fbm(u, v, 12, 4), gap = smooth(0, 0.05, Math.min(fx, 1 - fx)), moss = smooth(0.58, 0.74, fbm(u, v, 5, 4)), pool = smooth(0.5, 0.62, fbm(u + 0.3, v, 3, 3)) * wet;
    return { h: (gap * (fy * 0.55 + id * 0.12) + n * 0.1) * (1 - pool * 0.8), c: tint(blend(blend(a, b, id), [52, 60, 38], moss * 0.5), (0.45 + n * 0.8) * (0.4 + gap * 0.6) * (1 - pool * 0.45)), r: lerp(0.32 + n * 0.34 + moss * 0.3, 0.2, pool) };
  }, { size, metres, bump: 2.4 });
  const rough = (a, b, per, r0, r1, metres, bump) => surface((u, v) => { const n = fbm(u, v, per, 5), g = noise(u, v, 128); return { h: n * 0.8 + g * 0.2, c: blend(a, b, n * 1.5 - 0.25 + (g - 0.5) * 0.3), r: lerp(r0, r1, n) }; }, { metres, bump });
  const cloth = (a, metres) => surface((u, v) => { const w = Math.sin(u * TAU * 64) * Math.sin(v * TAU * 64), n = fbm(u, v, 6, 4); return { h: w * 0.16 + n * 0.3, c: tint(a, 0.6 + n * 0.65 + w * 0.09), r: 0.8 + n * 0.2 }; }, { metres, bump: 1.4, side: THREE.DoubleSide });
  return {
    roof: slate([72, 84, 104], [50, 60, 78], 3.4, 1),
    slate: slate([58, 68, 84], [40, 48, 62], 2.4, 0),
    bricks: [brick([122, 66, 50], [84, 46, 38], [66, 62, 58], size), brick([98, 88, 76], [70, 64, 58], [50, 48, 46], size)],
    stone: rough([128, 126, 120], [66, 66, 68], 8, 0.35, 0.8, 1.6, 1.6),
    street: rough([46, 48, 54], [22, 24, 30], 10, 0.15, 0.6, 5, 2.4),
    wood: surface((u, v) => { const g = fbm(u * 1, v, 4, 3), line = noise(u, v, 96) * 0.5 + noise(u, v * 0.125, 64) * 0.5, n = fbm(u, v, 8, 3); return { h: line * 0.7 + n * 0.3, c: blend([104, 78, 54], [48, 36, 27], line * 0.8 + g * 0.5 - 0.15), r: lerp(0.32, 0.8, n) }; }, { metres: 1.1, bump: 1.8 }),
    iron: surface((u, v) => { const n = fbm(u, v, 8, 4), rust = smooth(0.6, 0.8, fbm(u + 0.37, v, 4, 4)); return { h: n * 0.2 + rust * 0.3, c: tint(blend([50, 54, 60], [76, 46, 30], rust), 0.72 + n * 0.5), r: lerp(0.34 + n * 0.2, 0.9, rust), m: 1 - rust * 0.9 }; }, { size: 128, metres: 0.8 }),
    coat: cloth([52, 48, 50], 0.4),
    cloak: cloth([215, 212, 208], 0.5),
    water: surface((u, v) => { const n = fbm(u, v, 6, 5); return { h: n, c: [16 + n * 12, 26 + n * 16, 40 + n * 20], r: 0.16 + n * 0.12 }; }, { metres: 9, bump: 2.6 }),
    boot: new THREE.MeshStandardMaterial({ color: '#17110d', roughness: 0.42 }),
    far: new THREE.MeshStandardMaterial({ color: '#22314b', roughness: 1 }),
  };
}

/** Tileable noise for the sky and the dark, so shaders read a texture instead of computing it per pixel. */
export function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = (y * N + x) * 4; data[k] = fbm(x / N, y / N, 4, 6) * 255; data[k + 1] = fbm(x / N + 0.31, y / N, 9, 4) * 255; data[k + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N);
  return Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
}
