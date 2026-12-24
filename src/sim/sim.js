import { TUNING } from '../../data/tuning.js';
import { DISTRICTS } from '../../data/districts.js';
import { speed, hushRate } from './formulas.js';
import { firstRoof, extendRoofs, pruneBehind, supportAt, heightAt } from './roofs.js';
import { pickTarget, throwFlame, flyFlame, waitFlame, lightLamp } from './flame.js';

/** No keys pressed. */
export const IDLE = Object.freeze({ steer: 0, jumpPressed: false, jumpHeld: false, throwPressed: false, aim: null });

/** A new run. The same seed, district and inputs always give the same run. */
export function createRun({ seed = 1, district = 0, tuning = TUNING } = {}) {
  const T = tuning, D = DISTRICTS[district];
  const state = {
    T, seed, district: D, districtIndex: district, t: 0, status: 'running', cause: null, won: false,
    p: { s: 0, x: 0, y: 0, vy: 0, grounded: true, gliding: false, coyote: 0, buffer: 0, rescue: null },
    v: D.base, meter: T.flameStart, flame: { mode: 'held', s: 0, x: 0, y: 0, target: null, wait: 0, hits: 0 }, target: null,
    hush: T.hushStart, push: 0, lampsLit: 0, row: 0, bestRow: 0, score: 0, falls: 0,
    roofs: [], planks: [], lamps: [], embers: [], great: null, nextId: 1, emberDebt: 0, nextSquare: T.squareEvery, events: [],
  };
  firstRoof(state);
  extendRoofs(state);
  return state;
}

function end(state, status, cause) {
  state.status = status;
  state.cause = cause;
  state.events.push({ type: status, cause });
}

/** Knocks the player back up onto the nearest roof ahead. */
function fall(state) {
  const { T, p } = state;
  state.falls++;
  if (state.meter < T.fallCost) return end(state, 'lost', 'fall');
  state.meter = Math.max(1, state.meter - T.fallCost);
  const reach = p.s + state.v * T.rescueTime, roof = state.roofs.find(o => o.s1 - 4 > reach) ?? state.roofs.at(-1);
  const s = Math.max(reach, roof.s0 + 1.5);
  p.rescue = { k: 0, from: { s: p.s, x: p.x, y: p.y }, to: { s, x: roof.x, y: heightAt(roof, s) } };
  p.grounded = p.gliding = false;
  state.events.push({ type: 'fall' });
}

function rescue(state, dt) {
  const { T, p } = state, r = p.rescue;
  p.buffer -= dt;
  r.k = Math.min(1, r.k + dt / T.rescueTime);
  for (const a of ['s', 'x', 'y']) p[a] = r.from[a] + (r.to[a] - r.from[a]) * r.k;
  p.y += Math.sin(r.k * Math.PI) * 1.5;
  if (r.k < 1) return;
  Object.assign(p, { rescue: null, y: r.to.y, vy: 0, grounded: true });
  for (const l of state.lamps) if (l.s < p.s) l.missed = true; // Lamps flown over cost nothing.
}

function move(state, input, dt) {
  const { T, p } = state;
  if (p.buffer > 0 && (p.grounded || p.coyote > 0)) {
    Object.assign(p, { vy: T.jump, grounded: false, coyote: 0, buffer: 0 });
    state.events.push({ type: 'jump' });
  }
  p.buffer -= dt;
  p.coyote -= dt;
  p.x += Math.max(-1, Math.min(1, input.steer)) * T.steer * dt;
  p.s = Math.min(state.district.length, p.s + state.v * dt);

  if (p.grounded) {
    // Gutters keep a runner on the roof sideways. Planks have none.
    const roof = state.roofs.find(o => p.s >= o.s0 && p.s <= o.s1);
    if (roof) p.x = Math.max(roof.x - roof.w / 2, Math.min(roof.x + roof.w / 2, p.x));
    const under = supportAt(state, p.x, p.s);
    if (under && under.y >= p.y - 0.5) { p.y = under.y; return; }
    Object.assign(p, { grounded: false, vy: 0, coyote: T.coyote });
  }
  const before = p.y;
  p.vy -= T.gravity * dt;
  p.gliding = input.jumpHeld && state.flame.mode === 'held' && p.vy < -T.glideFall;
  if (p.gliding) p.vy = -T.glideFall;
  p.y += p.vy * dt;
  const under = supportAt(state, p.x, p.s);
  if (under && p.vy <= 0 && p.y <= under.y && before >= under.y - T.mantle) {
    Object.assign(p, { y: under.y, vy: 0, grounded: true, gliding: false });
    state.events.push({ type: 'land' });
    return;
  }
  const floor = Math.min(...state.roofs.filter(o => o.s1 > p.s - 15 && o.s0 < p.s + 15).map(o => o.y0));
  if (p.y < floor - T.fallDepth) fall(state);
}

/** Advances the run by one fixed step. Events describe what happened in this step only. */
export function step(state, input = IDLE, dt = state.T.dt) {
  state.events = [];
  if (state.status !== 'running') return state;
  const { T, p, flame } = state;
  state.t += dt;
  state.push = 0;
  if (input.jumpPressed) p.buffer = T.buffer;
  state.target = flame.mode === 'held' ? pickTarget(state, input.aim) : null;
  if (input.throwPressed && !p.rescue) throwFlame(state, input.aim);

  if (p.rescue) rescue(state, dt); else move(state, input, dt);
  if (state.status !== 'running') return state;

  flyFlame(state, dt);
  if (flame.mode === 'held' && !p.rescue) for (const l of state.lamps) if (!l.lit && !l.tall && Math.hypot(l.x - p.x, l.s - p.s) <= T.lampReach) lightLamp(state, l, T.lampCost);
  waitFlame(state, dt);
  state.bestRow = Math.max(state.bestRow, state.row);
  for (const l of state.lamps) if (!p.rescue && !l.lit && !l.missed && p.s > l.s + 2) { l.missed = true; state.row = 0; }

  state.embers = state.embers.filter(e => {
    if (Math.hypot(e.x - p.x, e.s - p.s) > T.emberReach || Math.abs(e.y - p.y - 0.8) > 1.5) return true;
    state.meter = Math.min(T.flameMax, state.meter + T.ember);
    state.events.push({ type: 'ember' });
    return false;
  });
  state.meter = Math.max(0, state.meter - T.drain * dt);

  // The Hush holds back during the final climb.
  if (p.s < state.district.length - T.climb) state.hush -= hushRate(T, state.t, flame.mode !== 'held') * dt;
  state.hush = Math.min(T.hushMax, state.hush + state.push * T.hushPerLamp);

  if (state.great && flame.mode === 'held' && p.s >= state.great.s - T.lampReach) state.won = true;
  if (state.won) end(state, 'won', null);
  else if (state.meter <= 0) end(state, 'lost', 'flame');
  else if (state.hush <= 0) end(state, 'lost', 'hush');

  state.v = Math.min(speed(T, state.district, state.lampsLit), state.v + T.accel * dt);
  extendRoofs(state);
  pruneBehind(state);
  return state;
}
