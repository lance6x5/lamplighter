import { maxGap } from '../src/sim/formulas.js';

/**
 * A simple scripted player. `style`: carry, throw, or mixed (throws only when it lights three).
 * `noGlide` forces planks. `slow` is reaction time in steps.
 */
export function createBot(style, { noGlide = false, slow = 0 } = {}) {
  const queue = [];
  const think = state => {
    const { p, T } = state, roof = state.roofs.find(o => p.s <= o.s1), away = state.flame.mode !== 'held';
    const next = state.roofs.find(o => o.s0 > p.s), plank = state.planks.find(o => o.s1 > p.s);
    const edge = roof && p.s >= roof.s0 ? roof.s1 : next?.s0 ?? Infinity;
    const wide = next && roof && p.s >= roof.s0 && plank && plank.s0 === roof.s1 && next.gap > maxGap(T, state.v, Math.max(0, next.climb), false);
    const usePlank = plank && p.s > plank.s0 - state.v * 1.6 && (noGlide || away) && (wide || (p.grounded && p.s >= plank.s0));
    let goal = null;
    if (usePlank) goal = plank.x;
    else if (away) { const e = state.embers.filter(o => o.s > p.s + 0.3 && o.s < state.flame.target.s - 6).sort((a, b) => a.s - b.s)[0]; goal = e?.x ?? state.flame.target.x; }
    else {
      const things = [...state.lamps.filter(l => !l.lit && !l.tall), ...state.embers].filter(o => o.s > p.s + 0.3 && o.s < p.s + 14);
      things.sort((a, b) => a.s - b.s);
      goal = things[0]?.x ?? next?.x ?? 0;
    }
    // Steers around crates, where they will be, and snuffers.
    const danger = [...state.crates.map(c => ({ s: c.s, x: c.mid + Math.sin((state.t + (c.s - p.s) / state.v) * T.cratePace + c.phase) * T.crateSwing })), ...state.snuffers].find(o => o.s > p.s - 0.5 && o.s < p.s + 7 && Math.abs(o.x - goal) < 1.5);
    if (danger && !usePlank) goal = danger.x + (danger.x > (roof?.x ?? 0) ? -1.7 : 1.7);
    const jump = p.grounded && !usePlank && roof && p.s >= roof.s0 && edge - p.s < state.v * 0.05;
    const lined = state.target && !state.target.tall && Math.abs(state.target.x - p.x) < 1.6 && Math.hypot(state.target.x - p.x, state.target.s - p.s) > 9;
    const several = lined && state.lamps.filter(l => !l.lit && l.s > p.s && l.s <= state.target.s && Math.abs(l.x - state.target.x) < 2).length > 1;
    return { steer: Math.abs(goal - p.x) < 0.08 ? 0 : Math.sign(goal - p.x), jumpPressed: !!jump, jumpHeld: !noGlide, throwPressed: !away && state.meter > 35 && (style === 'throw' ? !!lined : style === 'mixed' && several), aim: null };
  };
  return state => {
    const now = think(state);
    if (!slow) return now;
    // Steering and throwing lag. Jumps do not, because people time those ahead.
    queue.push(now);
    const old = queue.length > slow ? queue.shift() : queue[0];
    return { ...now, steer: old.steer, throwPressed: old.throwPressed && now.throwPressed };
  };
}
