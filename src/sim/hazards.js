import { rngFor } from './rng.js';
import { heightAt } from './roofs.js';

const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Hazards active at distance `s`. The endless night changes them block by block. */
export function featuresAt(D, s) {
  if (!D.cycle) return D.features;
  return D.cycle[Math.min(D.cycle.length - 1, Math.max(0, Math.floor(s / D.block)))];
}

/**
 * Adds a new roof's hazards. They use their own random stream, so switching one on never moves a roof or lamp.
 * `lane` is the strip both roofs share, `plank` the plank in front, `wide` whether the gap needs one.
 */
export function addHazards(state, last, roof, lane, plank) {
  const { T } = state, has = featuresAt(state.district, roof.s0), r = rngFor(state.seed ^ 0x51ed27, roof.i), roll = Array.from({ length: 12 }, r), plain = roof.kind === 'roof' && roof.i > 1;
  // Two ways over: the safe plank at one side, a bouncing awning with embers at the other.
  if (has.includes('awnings') && plank && roof.gap > 5) {
    const side = roll[0] < 0.5 ? 0 : 1, y = Math.min(last.y1, roof.y0) - T.awningDrop;
    plank.x = lane[side];
    const x = lane[1 - side], a = { id: state.nextId++, s0: last.s1 + 0.3, s1: roof.s0 - 0.3, x, w: T.awningWidth, y, bounced: 0 };
    state.awnings.push(a);
    for (const q of [0.45, 0.65, 0.85]) state.embers.push({ id: state.nextId++, s: lerp(last.s1, roof.s0, q), x, y: y + 1.9 });
  }
  if (!plain) return;
  const L = roof.s1 - roof.s0, own = state.lamps.filter(l => l.s >= roof.s0 && l.s <= roof.s1);
  if (has.includes('slate') && roll[1] < 0.45) roof.slide = roll[2] < 0.5 ? -1 : 1;
  if (has.includes('cracks') && roll[3] < 0.5) roof.cracked = true;
  if (has.includes('snuffers') && own.length && roll[4] < T.snuffRate) {
    const s = clamp(own.at(-1).s + lerp(-2, 5, roll[5]), roof.s0 + 5, roof.s1 - 1), x = roof.x + (own.at(-1).x > roof.x ? -1 : 1) * roof.w * 0.36;
    state.snuffers.push({ id: state.nextId++, s, x, y: heightAt(roof, s), roof, gone: false, touched: false });
  } else if (has.includes('cranes') && L > 12 && roll[6] < 0.5) {
    const s = roof.s0 + L * lerp(0.5, 0.75, roll[7]);
    state.crates.push({ id: state.nextId++, s, mid: roof.x, x: roof.x, y: heightAt(roof, s), phase: roll[8] * 6.28, touched: false });
  }
}

/** Sideways wind from -1 to 1. It comes in gusts and swaps sides. */
export function windAt(state) {
  if (!featuresAt(state.district, state.p.s).includes('wind')) return 0;
  const a = state.t * state.T.windPace + state.seed % 7, k = Math.sin(a);
  return Math.sign(k) * clamp((Math.abs(k) - 0.35) / 0.3, 0, 1);
}

function hurt(state, what) {
  state.meter = Math.max(0, state.meter - state.T.hurtCost);
  state.events.push({ type: 'hurt', what });
}

/** Moves every hazard and applies it to the runner and the flame. */
export function stepHazards(state, dt) {
  const { T, p, flame } = state, on = p.grounded && !p.rescue ? state.roofs.find(o => p.s >= o.s0 && p.s <= o.s1) : null;
  state.wind = windAt(state);
  if (on?.cracked) {
    // It sinks underfoot, so a late jump starts lower.
    const d = Math.min(T.sinkMax - (on.sunk ?? 0), T.sinkRate * dt);
    if (!on.sunk) state.events.push({ type: 'crack', roof: on });
    on.sunk = (on.sunk ?? 0) + d; on.y0 -= d; on.y1 -= d; p.y -= d;
    const plank = state.planks.find(o => o.s0 === on.s1);
    if (plank) { plank.y0 -= d; plank.drop = (plank.drop ?? 0) + d; }
    for (const list of [state.lamps, state.embers, state.crates]) for (const o of list) if (o.s >= on.s0 && o.s <= on.s1) o.y -= d;
  }

  for (const c of state.crates) {
    c.x = c.mid + Math.sin(state.t * T.cratePace + c.phase) * T.crateSwing;
    if (!c.touched && !p.rescue && Math.abs(c.s - p.s) < T.crateReach && Math.abs(c.x - p.x) < T.crateReach && p.y - c.y < 1.5) { c.touched = true; hurt(state, 'crate'); }
  }

  for (const n of state.snuffers) {
    if (n.gone) continue;
    if (flame.mode === 'flying' && Math.hypot(n.s - flame.s, n.x - flame.x) < T.snuffBurn) {
      n.gone = true;
      state.score += T.snuffScore;
      state.events.push({ type: 'banish', at: n, points: T.snuffScore });
      continue;
    }
    // The waiting flame draws it first, then the nearest lit lamp still ahead.
    const near = o => Math.hypot(o.s - n.s, o.x - n.x), waiting = flame.mode === 'waiting' && near(flame) < T.snuffSee;
    const goal = waiting ? flame : state.lamps.filter(l => l.lit && !l.snuffed && l.s > p.s && near(l) < T.snuffSee).sort((a, b) => near(a) - near(b))[0];
    n.goal = goal ? { s: goal.s, x: goal.x } : null;
    if (goal) {
      const d = near(goal), go = Math.min(d, T.snuffSpeed * dt);
      if (d > 0) { n.s = clamp(n.s + (goal.s - n.s) / d * go, n.roof.s0 + 0.5, n.roof.s1 - 0.5); n.x += (goal.x - n.x) / d * go; }
      if (near(goal) < T.snuffReach) {
        if (waiting) { flame.mode = 'held'; state.meter = Math.max(0, state.meter - T.expireCost); state.events.push({ type: 'expire' }); }
        else { goal.lit = false; goal.missed = goal.snuffed = true; /* Once only, or it and the runner would trade the lamp every step. */ state.snuffed++; state.row = 0; state.hush -= T.hushPerLamp; state.events.push({ type: 'snuff', lamp: goal }); }
      }
    }
    n.y = heightAt(n.roof, n.s);
    if (!n.touched && !p.rescue && Math.hypot(n.s - p.s, n.x - p.x) < T.snuffTouch && p.y - n.y < 1.6) { n.touched = true; hurt(state, 'snuffer'); }
  }

  if (on?.kind === 'square' && state.helpers.includes('bells') && !on.rung) { on.rung = true; state.hush += T.bellPush; state.events.push({ type: 'bell' }); }
  const sky = on?.skylight;
  if (sky && !sky.used && Math.hypot(sky.s - p.s, sky.x - p.x) < T.skylightReach) { sky.used = true; state.meter = Math.min(T.flameMax, state.meter + T.skylight); state.events.push({ type: 'skylight', at: sky }); }
}
