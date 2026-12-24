import { maxGap } from '../src/sim/formulas.js';

/** A simple scripted player. `style`: carry or throw. `noGlide` forces planks. */
export function createBot(style, { noGlide = false } = {}) {
  return state => {
    const { p, T } = state, roof = state.roofs.find(o => p.s <= o.s1), away = state.flame.mode !== 'held';
    const next = state.roofs.find(o => o.s0 > p.s), plank = state.planks.find(o => o.s1 > p.s);
    const edge = roof && p.s >= roof.s0 ? roof.s1 : next?.s0 ?? Infinity;
    const wide = next && roof && p.s >= roof.s0 && plank && plank.s0 === roof.s1 && next.gap > maxGap(T, state.v, Math.max(0, next.rise), false);
    const usePlank = plank && p.s > plank.s0 - state.v * 1.6 && (noGlide || away) && (wide || (p.grounded && p.s >= plank.s0));
    let goal = null;
    if (usePlank) goal = plank.x;
    else if (away) { const e = state.embers.filter(o => o.s > p.s + 0.3 && o.s < state.flame.target.s - 6).sort((a, b) => a.s - b.s)[0]; goal = e?.x ?? state.flame.target.x; }
    else {
      const things = [...state.lamps.filter(l => !l.lit && !l.tall), ...state.embers].filter(o => o.s > p.s + 0.3 && o.s < p.s + 14);
      things.sort((a, b) => a.s - b.s);
      goal = things[0]?.x ?? next?.x ?? 0;
    }
    const jump = p.grounded && !usePlank && roof && p.s >= roof.s0 && edge - p.s < state.v * 0.05;
    const lined = state.target && !state.target.tall && Math.abs(state.target.x - p.x) < 1.6 && Math.hypot(state.target.x - p.x, state.target.s - p.s) > 9;
    return { steer: Math.abs(goal - p.x) < 0.08 ? 0 : Math.sign(goal - p.x), jumpPressed: !!jump, jumpHeld: !noGlide, throwPressed: style === 'throw' && !away && !!lined && state.meter > 35, aim: null };
  };
}
