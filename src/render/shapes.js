import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), e1 = V(0, 0, 0), e2 = V(0, 0, 0), n = V(0, 0, 0);

/** Collects many flat shapes into one mesh. Texture coordinates are in meters. */
export class Shapes {
  positions = []; normals = []; uvs = []; indices = [];

  /** Four corners in order around the edge. `out` is the side the surface faces. */
  quad(a, b, c, d, out, w = 0, h = 0) {
    e1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); e2.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    w ||= e1.length(); h ||= e2.length();
    n.crossVectors(e1, e2).normalize();
    const flip = n.x * out[0] + n.y * out[1] + n.z * out[2] < 0, i = this.positions.length / 3;
    if (flip) n.negate();
    for (const p of [a, b, c, d]) { this.positions.push(...p); this.normals.push(n.x, n.y, n.z); }
    this.uvs.push(0, 0, w, 0, w, h, 0, h);
    this.indices.push(...(flip ? [i, i + 2, i + 1, i, i + 3, i + 2] : [i, i + 1, i + 2, i, i + 2, i + 3]));
    return this;
  }

  /** A box between two points on the running line. `y` values are the top. */
  beam(x, z0, y0, z1, y1, w, h) {
    const l = x - w / 2, r = x + w / 2, A = [l, y0, z0], B = [r, y0, z0], C = [r, y1, z1], D = [l, y1, z1], low = p => [p[0], p[1] - h, p[2]], away = z0 > z1 ? 1 : -1;
    this.quad(A, B, C, D, [0, 1, 0]).quad(low(A), low(D), D, A, [-1, 0, 0]).quad(low(B), low(C), C, B, [1, 0, 0]);
    return this.quad(low(A), low(B), B, A, [0, 0, away]).quad(low(D), low(C), C, D, [0, 0, -away]);
  }

  /** A box by its center and size. */
  box(x, y, z, w, h, d) { return this.beam(x, z + d / 2, y + h / 2, z - d / 2, y + h / 2, w, h); }

  /** Adds an ordinary geometry, moved into place. */
  add(geometry, x = 0, y = 0, z = 0, turn) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, m = new THREE.Matrix4();
    if (turn) m.makeRotationFromEuler(new THREE.Euler(...turn));
    g.applyMatrix4(m.setPosition(x, y, z));
    const i = this.positions.length / 3, count = g.attributes.position.count;
    for (const [key, name] of [['positions', 'position'], ['normals', 'normal'], ['uvs', 'uv']]) for (const v of g.attributes[name].array) this[key].push(v);
    for (let k = 0; k < count; k++) this.indices.push(i + k);
    return this;
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.indices);
    return g;
  }
}

/** A turned shape from [radius, height] pairs. `curve` rounds it. */
export function lathe(pairs, segments = 20, curve = 0) {
  let pts = pairs.map(p => new THREE.Vector2(...p));
  if (curve) pts = new THREE.SplineCurve(pts).getPoints(curve).map(p => p.setX(Math.max(0, p.x)));
  const g = new THREE.LatheGeometry(pts, segments), uv = g.attributes.uv, around = Math.PI * 2 * Math.max(...pts.map(p => p.x)), along = pts.reduce((n, p, i) => n + (i ? p.distanceTo(pts[i - 1]) : 0), 0);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * along);
  return g;
}

/** A tapered rod between two points. */
export function rod(a, b, r1, r2 = r1, segments = 10) {
  const from = V(...a), dir = V(...b).sub(from), g = new THREE.CylinderGeometry(r2, r1, dir.length(), segments, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()));
  return g.translate(...from.addScaledVector(dir, 0.5).toArray());
}

/** A pool of copies of one shape, drawn in one call. Refill it with `start`, `put` and `done`. */
export class Pool extends THREE.InstancedMesh {
  #m = new THREE.Matrix4(); #q = new THREE.Quaternion(); #e = new THREE.Euler(); #p = V(0, 0, 0); #s = V(1, 1, 1); #c = new THREE.Color();
  constructor(geometry, material, max, { shadow = false, tinted = false } = {}) {
    super(geometry, material, max);
    this.frustumCulled = false; this.castShadow = shadow; this.receiveShadow = shadow; this.count = 0; this.max = max;
    if (tinted) this.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
  }
  start() { this.count = 0; }
  /** Adds one copy and returns its number, or -1 when the pool is full. */
  put(x, y, z, sx = 1, sy = sx, sz = sx, turn = 0, tilt = 0) {
    if (this.count >= this.max) return -1;
    this.setMatrixAt(this.count, this.#m.compose(this.#p.set(x, y, z), this.#q.setFromEuler(this.#e.set(0, turn, tilt)), this.#s.set(sx, sy, sz)));
    return this.count++;
  }
  tint(i, r, g, b) { if (i >= 0) this.setColorAt(i, this.#c.setRGB(r, g, b)); }
  done() { this.instanceMatrix.needsUpdate = true; if (this.instanceColor) this.instanceColor.needsUpdate = true; }
}
