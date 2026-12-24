import { supportAt } from './roofs.js';

const DEG = Math.PI / 180;
const angleTo = (p, o) => Math.atan2(o.x - p.x, o.s - p.s);
const distance = (p, o) => Math.hypot(o.x - p.x, o.s - p.s);

/** Distance from a point to the segment a-b on the ground plane. */
function offLine(o, a, b) {
  const dx = b.x - a.x, ds = b.s - a.s, len = dx * dx + ds * ds;
  const k = len ? Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.s - a.s) * ds) / len)) : 0;
  return Math.hypot(a.x + dx * k - o.x, a.s + ds * k - o.s);
}

/**
 * The lamp a throw would go to, or null.
 * With an aim angle: the farthest unlit lamp within 6 degrees. Without one: the lamp whose path lights the most.
 */
export function pickTarget(state, aim) {
  const { T, p } = state;
  const inRange = state.lamps.concat(state.great ? [{ ...state.great, id: -1, great: true, lit: false }] : [])
    .filter(l => !l.lit && l.s > p.s + 1 && distance(p, l) <= T.throwRange);
  if (aim != null) return inRange.filter(l => Math.abs(angleTo(p, l) - aim) <= T.throwAngle * DEG).sort((a, b) => distance(p, b) - distance(p, a))[0] ?? null;
  let best = null, score = -1;
  for (const l of inRange) {
    if (Math.abs(angleTo(p, l)) > T.autoAngle * DEG) continue;
    const n = inRange.filter(o => offLine(o, p, l) <= T.lampReach).length + (l.tall ? -0.5 : 0);
    if (n > score) { best = l; score = n; }
  }
  return best;
}

/** Sends the flame away. With no lamp in reach it lands on the roof ahead. */
export function throwFlame(state, aim) {
  const { T, p, flame } = state;
  if (flame.mode !== 'held') return false;
  let target = pickTarget(state, aim);
  if (!target) {
    let s = p.s + T.emptyThrow * Math.cos(aim ?? 0), x = p.x + T.emptyThrow * Math.sin(aim ?? 0);
    const roof = state.roofs.find(o => o.s1 - 1 > s) ?? state.roofs.at(-1);
    s = Math.min(state.district.length, Math.max(s, roof.s0 + 1.5));
    x = Math.max(roof.x - roof.w / 2 + 1, Math.min(roof.x + roof.w / 2 - 1, x));
    target = { id: null, s, x, y: supportAt(state, x, s)?.y ?? roof.y0 };
  }
  Object.assign(flame, { mode: 'flying', s: p.s, x: p.x, y: p.y + 1.2, target, wait: T.flameWait, hits: 0 });
  state.events.push({ type: 'throw' });
  return true;
}

/** Lights a lamp and pays for it. Lighting never kills: the flame stops at 1. */
export function lightLamp(state, lamp, cost) {
  const { T } = state;
  lamp.lit = true;
  state.lampsLit++;
  state.row++;
  const points = Math.round(T.lampScore * (1 + T.streakStep * (state.row - 1)));
  state.score += points;
  state.meter = Math.max(Math.min(1, state.meter), state.meter - cost);
  state.push++;
  state.events.push({ type: 'lamp', lamp, points });
}

/** Moves a thrown flame, lighting every lamp it touches on the way. */
export function flyFlame(state, dt) {
  const { T, flame } = state;
  if (flame.mode !== 'flying') return;
  const goal = flame.target, from = { s: flame.s, x: flame.x }, left = distance(from, goal), go = Math.min(left, T.flameSpeed * dt);
  const k = left ? go / left : 1;
  flame.s += (goal.s - flame.s) * k; flame.x += (goal.x - flame.x) * k; flame.y += (goal.y + (goal.id === null ? 0.4 : 2.9) - flame.y) * k;
  for (const l of state.lamps) if (!l.lit && (offLine(l, from, flame) <= T.lampReach || (k === 1 && l.id === goal.id))) lightLamp(state, l, flame.hits++ ? T.pierceCost : T.lampCost);
  if (k === 1) {
    if (goal.great) state.won = true;
    flame.mode = 'waiting';
  }
}

/** Catching comes before expiry, so a catch on the last frame counts. */
export function waitFlame(state, dt) {
  const { T, flame, p } = state;
  if (flame.mode !== 'waiting') return;
  flame.wait -= dt;
  if (distance(p, flame) <= T.catchReach) {
    flame.mode = 'held';
    state.events.push({ type: 'catch' });
  } else if (flame.wait <= 0 || p.s > flame.s + T.passed) {
    flame.mode = 'held';
    state.meter = Math.max(0, state.meter - T.expireCost);
    state.events.push({ type: 'expire' });
  }
}
