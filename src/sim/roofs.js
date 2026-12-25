import { rngFor } from './rng.js';
import { speed, maxGap } from './formulas.js';
import { addHazards } from './hazards.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Height of a roof or plank at distance `s`. */
export const heightAt = (o, s) => lerp(o.y0, o.y1, clamp((s - o.s0) / (o.s1 - o.s0), 0, 1));

/** The roof or plank under a point, with forgiving edges, or null. */
export function supportAt(state, x, s) {
  const e = state.T.edgeForgive;
  let best = null;
  for (const list of [state.roofs, state.planks]) for (const o of list) {
    if (s < o.s0 - e || s > o.s1 + e || Math.abs(x - o.x) > o.w / 2 + e) continue;
    const y = heightAt(o, s);
    if (!best || y > best.y) best = { y, on: o };
  }
  return best;
}

const addLamp = (state, s, x, y, extra) => ++state.lampsTotal && state.lamps.push({ id: state.nextId++, s, x, y, lit: false, missed: false, ...extra });
const addEmber = (state, s, x, y) => state.embers.push({ id: state.nextId++, s, x, y });

/** Builds the first roof: long, flat, with a lamp in throwing range at once. */
export function firstRoof(state) {
  state.roofs.push({ i: 0, s0: -12, s1: 26, x: 0, w: 8, y0: 0, y1: 0, gap: 0, kind: 'start' });
  addLamp(state, 19, 1.5, 0);
  for (let k = 0; k < 3; k++) addEmber(state, 7 + k * 1.6, -1, 0.8);
}

/**
 * Commits roofs up to `lookAhead` meters in front of the player.
 * Gaps use the speed at this moment. Speed never falls during a run, so they stay passable.
 * Roof lengths use the highest speed the player could arrive with.
 */
export function extendRoofs(state) {
  const { T, district: D } = state;
  while (!state.great && state.roofs.at(-1).s1 < state.p.s + T.lookAhead) {
    const last = state.roofs.at(-1), i = last.i + 1, r = rngFor(state.seed, i), roll = Array.from({ length: 14 }, r);
    const v = state.v, progress = clamp(last.s1 / (D.ramp ?? D.length), 0, 1), final = last.s1 > D.length - T.climb;
    const pending = state.lamps.reduce((n, l) => n + !l.lit, 0), vHigh = speed(T, D, state.lampsLit + pending + 3);
    // A cracked roof can sink before the jump, so the gap after it allows for the full drop.
    const sink = last.cracked ? T.sinkMax : 0, rise = final ? 0 : clamp(lerp(-T.dropMax, T.riseMax, roll[0]) - last.y1 * 0.15, -T.dropMax, T.riseMax - sink), climb = rise + sink - (last.sunk ?? 0);
    const gap = Math.max(2, lerp(D.gap[0], D.gap[1], progress) * lerp(0.75, 1, roll[1]) * maxGap(T, v, climb, true));
    const square = !final && last.s1 > state.nextSquare;
    const length = vHigh * (square ? 3.2 : lerp(1.6, 2.5, roll[2]));
    const s0 = last.s1 + gap, y0 = last.y1 + rise, w = square ? 10 : T.roofWidth;
    const x = final ? last.x : clamp(last.x + lerp(-2.2, 2.2, roll[3]), -4, 4);
    const roof = { i, s0, s1: final ? D.length + 8 : s0 + length, x, w, y0, y1: y0 + (final ? T.climbRise : 0), gap, rise, climb, v, kind: final ? 'climb' : square ? 'square' : 'roof' };
    if (square) state.nextSquare += T.squareEvery;

    // A lane both roofs share, for planks and lined-up lamps.
    const lo = Math.max(last.x - last.w / 2, x - w / 2) + 1, hi = Math.min(last.x + last.w / 2, x + w / 2) - 1;
    const plank = gap > maxGap(T, v, climb, false) ? { s0: last.s1, s1: s0, x: lerp(lo, hi, roll[4]), w: state.helpers.includes('planks') ? T.plankWide : T.plankWidth, y0: last.y1, y1: y0 } : null;
    if (plank) state.planks.push(plank);

    if (final) {
      state.great = { s: D.length, x, y: heightAt(roof, D.length) };
    } else if (roll[5] < 0.42) {
      addLamp(state, lerp(s0 + 4, roof.s1 - 3, roll[6]), x + lerp(-0.4, 0.4, roll[7]) * w, y0);
    } else if (roll[5] < 0.78) {
      // Three in a line across the gap. Two are too tall to touch; the last is on the path, so the flame can be caught.
      const lx = lerp(lo, hi, roll[7]);
      addLamp(state, last.s1 - 3, lx, last.y1, { tall: true });
      addLamp(state, last.s1 + gap / 2, clamp(lx + lerp(-0.6, 0.6, roll[8]), lo, hi), (last.y1 + y0) / 2, { tall: true });
      addLamp(state, s0 + 5, lx, y0);
    }

    state.emberDebt += (gap + length) / (square ? D.emberEvery / 2 : D.emberEvery);
    const n = Math.floor(state.emberDebt), ex = lerp(lo, hi, roll[9]);
    state.emberDebt -= n;
    for (let k = 0; k < n; k++) {
      if (roll[10] < 0.4) { const q = (k + 1) / (n + 1); addEmber(state, last.s1 + gap * q, ex, lerp(last.y1, y0, q) + 0.7 + Math.sin(q * Math.PI) * 0.7); }
      else { const es = lerp(s0 + 2, final ? s0 + 40 : roof.s1 - 2, (k + roll[11]) / n); addEmber(state, es, ex, heightAt(roof, es) + 0.8); }
    }
    addHazards(state, last, roof, [lo, hi], plank);
    if (state.helpers.includes('skylights') && roof.kind === 'roof' && i % T.skylightEvery === 0) roof.skylight = { s: lerp(s0 + 4, roof.s1 - 3, roll[12]), x: x + (roll[13] < 0.5 ? -1 : 1) * w * 0.22, used: false };
    state.roofs.push(roof);
  }
}

/** Forgets everything well behind the player. */
export function pruneBehind(state) {
  const s = state.p.s - 25;
  if (state.roofs[1]?.s1 > s && state.lamps.length < 60) return;
  state.roofs = state.roofs.filter(o => o.s1 > s);
  state.planks = state.planks.filter(o => o.s1 > s);
  state.lamps = state.lamps.filter(o => o.s > s || o.id === state.flame.target?.id);
  state.embers = state.embers.filter(o => o.s > s);
  state.awnings = state.awnings.filter(o => o.s1 > s);
  state.crates = state.crates.filter(o => o.s > s);
  state.snuffers = state.snuffers.filter(o => o.s > s && !o.gone);
}
