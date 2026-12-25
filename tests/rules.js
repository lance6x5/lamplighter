import { loadSave } from '../src/save.js';
import { TUNING as T } from '../data/tuning.js';
import { DISTRICTS } from '../data/districts.js';
import { createRun, step, IDLE } from '../src/sim/sim.js';
import { speed, airtime, maxGap, hushRate } from '../src/sim/formulas.js';
import { extendRoofs } from '../src/sim/roofs.js';
import { pickTarget } from '../src/sim/flame.js';
import { createBot } from './bot.js';

const results = [], near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const test = (name, fn) => { try { const r = fn(); results.push({ name, ok: r === true || r?.ok === true, note: r?.note ?? '' }); } catch (e) { results.push({ name, ok: false, note: String(e.stack ?? e).slice(0, 300) }); } };
const play = (style, seed, district = 0, { dark = false } = {}) => { const s = createRun({ seed, district }), bot = createBot(style); while (s.status === 'running' && s.t < 240) { if (dark) s.lamps = []; step(s, bot(s)); } return s; };
/** A run on one endless flat roof with nothing on it. */
const bare = (over = {}) => { const s = createRun(); Object.assign(s, { lamps: [], embers: [], planks: [], roofs: [{ i: 0, s0: -20, s1: 700, x: 0, w: 60, y0: 0, y1: 0, gap: 0 }] }, over); return s; };
const lamp = (s, x, id = 900) => ({ id, s, x, y: 0, lit: false, missed: false });
const press = o => ({ ...IDLE, ...o });

test('formulas match the GDD', () => near(speed(T, DISTRICTS[0], 40), 11.0, 0.05) && near(maxGap(T, 7.2, 0, true), 7.5, 0.05) && near(maxGap(T, 14, 0, true), 14.6, 0.05) && near(maxGap(T, 7.2, 0, false), 4.0, 0.05) && near(hushRate(T, 0, true), 0.5));

test('flight times in play match the formula', () => {
  const fly = held => { const s = bare(); step(s, press({ jumpPressed: true, jumpHeld: held })); let n = 1; while (!s.p.grounded) { step(s, press({ jumpHeld: held })); n++; } return n * T.dt; };
  const a = fly(true), b = fly(false);
  return { ok: near(a, airtime(T, 0, true), 0.03) && near(b, airtime(T, 0, false), 0.03), note: `glide ${a.toFixed(2)} s, plain ${b.toFixed(2)} s` };
});

test('10,000 roofs per district: gaps, planks and lanes are fair', () => {
  let n = 0, bad = '', planks = 0;
  DISTRICTS.forEach((D, district) => { for (let seed = 1, count = 0; count < 10000; seed++) {
    const s = createRun({ seed, district });
    for (let guard = 0; !s.great && guard < 400; guard++) {
      s.p.s += 12;
      for (const l of s.lamps) if (!l.lit && l.s < s.p.s && (l.id * 7 + seed) % 3) { l.lit = true; s.lampsLit++; }
      s.v = speed(T, D, s.lampsLit); extendRoofs(s);
    }
    for (const r of s.roofs.slice(1)) {
      count++; n++;
      const plank = s.planks.find(o => o.s1 === r.s0), prev = s.roofs[r.i - 1], top = speed(T, D, 999);
      if (r.gap > Math.max(2, maxGap(T, r.v, r.rise, true)) + 1e-9) bad ||= `gap ${district}/${seed}/${r.i}`;
      if (r.gap > maxGap(T, r.v, r.rise, false) && !plank) bad ||= `no plank ${district}/${seed}/${r.i}`;
      if (r.rise > T.riseMax + 1e-9) bad ||= 'rise';
      if (plank) { planks++; for (const o of [prev, r]) if (Math.abs(plank.x - o.x) > o.w / 2 - 0.5) bad ||= `plank off roof ${district}/${seed}/${r.i}`; }
      if (r.kind === 'roof' && r.s1 - r.s0 < 1.6 * r.v) bad ||= 'short roof';
    }
  } });
  return { ok: !bad, note: bad || `${n} roofs, ${planks} planks` };
});

test('widest legal gap is crossed with the glide, and by plank without it', () => {
  const run = (rise, plank, fast) => { const s = bare(fast ? { v: 14, lampsLit: 200 } : {}), gap = maxGap(T, s.v, rise, true); s.roofs = [{ i: 0, s0: -20, s1: 20, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 20 + gap, s1: 700, x: 0, w: 7, y0: rise, y1: rise, gap, rise }];
    if (plank) s.planks = [{ s0: 20, s1: 20 + gap, x: 0, w: 1.4, y0: 0, y1: rise }];
    while (s.p.s < 24 + gap && !s.falls) step(s, press({ jumpPressed: !plank && s.p.grounded && s.p.s > 19.8 && s.p.s < 20.1, jumpHeld: !plank })); return s.falls === 0; };
  return [false, true].every(fast => run(0, false, fast) && run(0.6, false, fast) && run(-0.8, false, fast) && run(0.6, true, fast) && run(-0.8, true, fast));
});

test('throw locks inside 6 degrees and 22 m, and not outside', () => {
  const at = (deg, d) => { const s = bare(), a = deg * Math.PI / 180; s.lamps = [lamp(d * Math.cos(a), d * Math.sin(a))]; return !!pickTarget(s, 0); };
  return at(5.9, 15) && !at(6.1, 15) && at(0, 21.9) && !at(0, 22.1);
});

test('one throw through three lamps costs 12 + 6 + 6', () => {
  const s = bare({ lamps: [lamp(8, 0, 1), lamp(13, 0.5, 2), lamp(18, 0, 3)] }); let paid = 0;
  step(s, press({ throwPressed: true }));
  while (s.flame.mode === 'flying') { const m = s.meter; step(s); paid += m - s.meter - T.drain * T.dt; }
  return { ok: s.lampsLit === 3 && near(paid, 24, 0.05), note: `${s.lampsLit} lamps, ${paid.toFixed(1)} flame` };
});

test('a flame thrown to full range can still be caught', () => { const s = bare({ lamps: [lamp(21.9, 0)] }); step(s, press({ throwPressed: true })); let caught = false; while (s.flame.mode !== 'held') { step(s); caught ||= s.events.some(e => e.type === 'catch'); } return caught; });

test('flame away: no glide, and the Hush is twice as fast', () => {
  const s = bare({ lamps: [lamp(20, 0)] }), h = bare(); step(s, press({ throwPressed: true })); const a = s.hush; step(s, press({ jumpPressed: true, jumpHeld: true })); const away = a - s.hush; step(h); const b = h.hush; step(h);
  let glided = false; while (!s.p.grounded) { step(s, press({ jumpHeld: true })); glided ||= s.p.gliding && s.flame.mode !== 'held'; }
  return !glided && near(away / (b - h.hush), 2, 0.05);
});

test('a flame left behind returns and costs 20', () => { const s = bare({ lamps: [lamp(15, 6)] }); step(s, press({ throwPressed: true })); let m = 0, cost = 0; while (s.flame.mode !== 'held') { m = s.meter; step(s, press({ steer: -1 })); cost = m - s.meter; } return near(cost, 20, 0.1); });

test('early and late jumps count inside their windows only', () => {
  const buffered = wait => { const s = bare(); s.p.y = 3; s.p.grounded = false; while (s.p.y + s.p.vy * wait - 9 * wait * wait > 0) step(s); step(s, press({ jumpPressed: true })); while (!s.p.grounded) step(s); step(s); return s.p.vy > 0; };
  const late = wait => { const s = bare(); s.roofs = [{ i: 0, s0: -20, s1: 5, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 40, s1: 700, x: 0, w: 7, y0: 0, y1: 0, gap: 35, rise: 0 }]; while (s.p.grounded) step(s); for (let i = 0; i < Math.round(wait / T.dt); i++) step(s); step(s, press({ jumpPressed: true })); return s.p.vy > 0; };
  return buffered(0.07) && !buffered(0.16) && late(0.05) && !late(0.1);
});

test('a fall costs 25, and ends the run below 25', () => {
  const drop = meter => { const s = bare({ meter }); s.roofs = [{ i: 0, s0: -20, s1: 3, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 12, s1: 700, x: 0, w: 7, y0: 0, y1: 0, gap: 9, rise: 0 }]; s.T = { ...T, drain: 0 }; while (!s.falls) step(s); return s; };
  return drop(24).cause === 'fall' && drop(25).meter === 1 && drop(26).meter === 1 && drop(60).meter === 35;
});

test('same frame: a lamp saves you from the Hush; lighting never kills; the Great Lamp wins', () => {
  const a = bare({ hush: 0.001, lamps: [lamp(1, 0)] }); step(a);
  const b = bare({ meter: 5, lamps: [lamp(1, 0)] }); step(b);
  const c = bare({ hush: 0.0001, great: { s: 0.5, x: 0, y: 0 } }); step(c);
  return a.status === 'running' && a.hush > 1 && b.status === 'running' && b.meter > 0.9 && c.status === 'won';
});

test('a rescue lands on a roof, forgets early jumps, and ignores lamps on the way', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = createRun({ seed }); let row = 5;
    while (!s.p.rescue) { s.lamps = s.lamps.filter(l => l.s > s.p.s + 3); s.row = row; step(s); if (s.t > 60) return { ok: false, note: 'never fell' }; }
    const lit = s.lampsLit, to = s.p.rescue.to; s.lamps = [lamp(s.p.s + 2, s.p.x, 1), lamp(to.s - 1.8, to.x, 2)];
    step(s, press({ jumpPressed: true }));
    while (s.p.rescue) step(s);
    if (s.lampsLit !== lit || s.row !== row) return { ok: false, note: `lamp counted, seed ${seed}` };
    step(s);
    const on = s.roofs.find(o => s.p.s >= o.s0 && s.p.s <= o.s1 - 2);
    if (!on || !s.p.grounded || s.p.vy > 0) return { ok: false, note: `bad landing, seed ${seed}` };
  }
  return true;
});

test('a throw at nothing lands on a roof that can be reached, even at the very end', () => {
  const end = bare(); end.p.s = end.district.length - 5; end.roofs[0].s1 = 900; step(end, press({ throwPressed: true, aim: 0.5 }));
  for (let seed = 1; seed <= 200; seed++) { const s = createRun({ seed }); s.lamps = []; s.p.s = 18; step(s, press({ throwPressed: true })); const g = s.flame.target; if (!s.roofs.some(o => g.s >= o.s0 && g.s <= o.s1 && Math.abs(g.x - o.x) <= o.w / 2)) return { ok: false, note: `seed ${seed}` }; }
  return end.flame.target.s <= end.district.length;
});

test('long runs do not pile up old roofs or lamps', () => { let most = 0; for (let seed = 1; seed < 6; seed++) { const s = createRun({ seed }), bot = createBot('carry'); while (s.status === 'running') { step(s, bot(s)); most = Math.max(most, s.roofs.length + s.planks.length + s.lamps.length + s.embers.length); } } return { ok: most < 120, note: `at most ${most} objects` }; });

test('saved data that is missing, broken or blocked falls back to defaults', () => {
  const store = v => ({ getItem: () => v, setItem() {}, removeItem() {} }), blocked = { getItem() { throw new Error('blocked'); } };
  const same = s => s.settings.volume === 0.7 && !s.settings.muted && s.settings.reduced === null && s.best.join() === '0,0,0,0,0';
  const odd = loadSave(store('{"settings":{"volume":9,"muted":"yes"},"best":[-5,"x",120]}'));
  const full = loadSave({ getItem: () => '{"best":[500]}', setItem() { throw new Error('full'); } });
  return !full.kept && full.best[0] === 500 && same(loadSave(store(null))) && same(loadSave(store('{oops'))) && same(loadSave(store('7'))) && same(loadSave(blocked)) && !loadSave(blocked).kept && loadSave(store('{oops')).kept && odd.settings.volume === 1 && !odd.settings.muted && odd.best.join() === '0,0,120,0,0';
});

test('a throw keeps the jump', () => { const s = bare(); step(s, press({ jumpPressed: true })); const vy = s.p.vy; step(s, press({ throwPressed: true })); return near(s.p.vy, vy - T.gravity * T.dt, 1e-9); });

test('ten runs that light nothing end between 25 and 40 s', () => { const t = Array.from({ length: 10 }, (_, i) => play('carry', i + 1, 0, { dark: true })); return { ok: t.every(s => s.lampsLit === 0 && s.t >= 25 && s.t <= 40), note: t.map(s => `${s.t.toFixed(0)}${s.lampsLit ? '*' + s.lampsLit : ''}`).join(' ') }; });

test('same seed and inputs give the same run', () => { const a = play('throw', 7), b = play('throw', 7), k = s => JSON.stringify([s.t, s.p, s.meter, s.score, s.lampsLit, s.roofs]); return k(a) === k(b); });

const bots = {};
for (const style of ['carry', 'throw']) for (let d = 0; d < 5; d++) { const runs = Array.from({ length: 30 }, (_, i) => play(style, 100 + i, d)), avg = f => runs.reduce((n, s) => n + f(s), 0) / runs.length; bots[`${style} ${d + 1}`] = `won ${runs.filter(s => s.status === 'won').length}/30, ${avg(s => s.t).toFixed(0)} s, ${avg(s => s.lampsLit).toFixed(0)} lamps, ${avg(s => s.score).toFixed(0)} pts, ${avg(s => s.falls).toFixed(1)} falls, flame ${avg(s => s.meter).toFixed(0)}, ends ${['flame', 'hush', 'fall'].map(c => c + ' ' + runs.filter(s => s.cause === c).length).join(' ')}`; }
test('a scripted player can finish district 1', () => ({ ok: +bots['carry 1'].match(/won (\d+)/)[1] > 0 || +bots['throw 1'].match(/won (\d+)/)[1] > 0, note: '' }));
for (const [k, v] of Object.entries(bots)) results.push({ name: 'balance: ' + k, ok: true, note: v });
window.results = results;
