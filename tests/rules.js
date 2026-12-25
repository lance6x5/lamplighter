import { loadSave } from '../src/save.js';
import { TUNING as T } from '../data/tuning.js';
import { DISTRICTS } from '../data/districts.js';
import { createRun, step, starsFor, IDLE } from '../src/sim/sim.js';
import { speed, airtime, maxGap, hushRate } from '../src/sim/formulas.js';
import { windAt } from '../src/sim/hazards.js';
import { extendRoofs } from '../src/sim/roofs.js';
import { pickTarget } from '../src/sim/flame.js';
import { createBot } from './bot.js';

const results = [], near = (a, b, e = 0.02) => Math.abs(a - b) <= e;
const test = (name, fn) => { try { const r = fn(); results.push({ name, ok: r === true || r?.ok === true, note: r?.note ?? '' }); } catch (e) { results.push({ name, ok: false, note: String(e.stack ?? e).slice(0, 300) }); } };
const play = (style, seed, district = 0, { dark = false, helpers = [], slow = 0 } = {}) => { const s = createRun({ seed, district, helpers }), bot = createBot(style, { slow }); while (s.status === 'running' && s.t < 240) { if (dark) s.lamps = []; step(s, bot(s)); } return s; };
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
  const same = s => s.settings.volume === 0.7 && !s.settings.muted && s.settings.reduced === null && s.best.join() === '0,0,0,0,0,0' && s.stars.join() === '0,0,0,0,0' && s.cloak === 0;
  const odd = loadSave(store('{"settings":{"volume":9,"muted":"yes"},"best":[-5,"x",120]}'));
  const full = loadSave({ getItem: () => '{"best":[500]}', setItem() { throw new Error('full'); } });
  return !full.kept && full.best[0] === 500 && same(loadSave(store(null))) && same(loadSave(store('{oops'))) && same(loadSave(store('7'))) && same(loadSave(blocked)) && !loadSave(blocked).kept && loadSave(store('{oops')).kept && odd.settings.volume === 1 && !odd.settings.muted && odd.best.join() === '0,0,120,0,0,0';
});

test('an awning carries a runner over any gap it covers, jumping or not', () => {
  for (const v of [7.8, 9, 11.6, 14]) for (const rise of [-0.8, 0, 0.6]) for (const jump of [false, true]) for (const hold of [false, true]) {
    const s = bare({ v, lampsLit: 400 }), gap = maxGap(T, v, rise, true), y = Math.min(0, rise) - T.awningDrop;
    s.T = { ...T, accel: 0 };
    s.roofs = [{ i: 0, s0: -20, s1: 20, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 20 + gap, s1: 700, x: 0, w: 7, y0: rise, y1: rise, gap, rise }];
    s.awnings = [{ s0: 20.3, s1: 19.7 + gap, x: 0, w: T.awningWidth, y, bounced: 0 }];
    let bounced = false;
    while (s.p.s < 24 + gap && !s.falls) { step(s, press({ jumpHeld: hold, jumpPressed: jump && s.p.grounded && s.p.s > 19.8 && s.p.s < 20.1 })); s.v = v; bounced ||= s.events.some(e => e.type === 'bounce'); }
    if (s.falls || (!jump && !hold && !bounced)) return { ok: false, note: `v ${v}, rise ${rise}, jump ${jump}, hold ${hold}, fell ${s.falls}, bounced ${bounced}` };
  }
  return true;
});

test('a late jump from a sunk roof still crosses the gap', () => {
  for (const v of [10.2, 14]) for (const rise of [-0.8, T.riseMax - T.sinkMax]) {
    const s = bare({ v }), gap = maxGap(T, v, rise + T.sinkMax, true);
    s.roofs = [{ i: 0, s0: -40, s1: 20, x: 0, w: 7, y0: 0, y1: 0, gap: 0, cracked: true, sunk: 0.59 }, { i: 1, s0: 20 + gap, s1: 700, x: 0, w: 7, y0: rise + 0.59, y1: rise + 0.59, gap, rise }];
    while (s.p.s < 24 + gap && !s.falls) { step(s, press({ jumpPressed: s.p.grounded && s.p.s > 19.8 && s.p.s < 20.1, jumpHeld: true })); s.v = v; }
    if (s.falls) return { ok: false, note: `v ${v}, rise ${rise}` };
  }
  return true;
});

test('a runner can steer against full wind and wet slate', () => {
  const drift = steer => { const s = bare(); s.district = { ...DISTRICTS[3] }; s.seed = 0; s.t = Math.PI / 2 / T.windPace - 0.25; s.roofs[0].slide = 1; for (let i = 0; i < 60; i++) step(s, press({ steer })); return s.p.x; };
  return { ok: drift(0) > 0.8 && drift(-1) < -0.8, note: `${drift(0).toFixed(2)} m pushed, ${drift(-1).toFixed(2)} m steering back` };
});

test('a Snuffer standing at a lamp puts it out once, and the runner pays once more at most', () => {
  const s = bare(); s.T = { ...T, drain: 0 }; s.lamps = [{ ...lamp(8, 0), lit: true }]; s.snuffers = [{ id: 77, s: 8, x: 1.2, y: 0, roof: s.roofs[0], gone: false, touched: true }]; let outs = 0; const m = s.meter;
  while (s.p.s < 14) { step(s); outs += s.events.filter(e => e.type === 'snuff').length; }
  return { ok: outs === 1 && m - s.meter <= T.lampCost + 0.01 && s.lampsLit <= 1, note: `${outs} out, ${(m - s.meter).toFixed(0)} flame` };
});

test('what stands on a cracked roof, and its plank, sink with it', () => {
  const s = bare({ lamps: [lamp(18, 3)], embers: [{ id: 1, s: 18, x: 3, y: 0.8 }], planks: [{ s0: 20, s1: 26, x: 0, w: 1.4, y0: 0, y1: 0 }] });
  s.roofs = [{ i: 0, s0: -20, s1: 20, x: 0, w: 7, y0: 0, y1: 0, gap: 0, cracked: true }, { i: 1, s0: 26, s1: 700, x: 0, w: 7, y0: 0, y1: 0, gap: 6, rise: 0 }];
  while (s.p.s < 10) step(s);
  const d = s.roofs[0].sunk; return d > 0.3 && near(s.lamps[0].y, -d, 1e-9) && near(s.embers[0].y, 0.8 - d, 1e-9) && near(s.planks[0].y0, -d, 1e-9) && near(s.planks[0].drop, d, 1e-9) && !s.falls;
});

test('nothing hurts at a rescue landing', () => {
  const s = bare({ meter: 90 }); s.roofs = [{ i: 0, s0: -20, s1: 3, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 12, s1: 700, x: 0, w: 7, y0: 0, y1: 0, gap: 9, rise: 0 }];
  while (!s.p.rescue) step(s); const to = s.p.rescue.to; s.snuffers = [{ id: 7, s: to.s + 1, x: to.x, y: 0, roof: s.roofs[1], gone: false, touched: false }];
  let hurt = 0; while (s.p.s < to.s + 6) { step(s); hurt += s.events.filter(e => e.type === 'hurt').length; } return hurt === 0;
});

test('wind comes in gusts from both sides, and only where it should', () => { const s = createRun({ district: 3 }); let low = 0, high = 0, calm = 0; for (s.t = 0; s.t < 30; s.t += 0.1) { const w = windAt(s); low = Math.min(low, w); high = Math.max(high, w); calm += w === 0; } return low === -1 && high === 1 && calm > 30 && windAt(createRun({ district: 0 })) === 0; });

const snuffer = (s, x, roof) => ({ id: 77, s, x, y: 0, roof, gone: false, touched: false });
test('a Snuffer puts a lamp out, takes a waiting flame, and burns up in a thrown one', () => {
  const a = bare(); a.lamps = [{ ...lamp(30, 0), lit: true }]; a.row = 4; a.snuffers = [snuffer(31, 0, a.roofs[0])]; let out = false; while (a.p.s < 25) { step(a); out ||= a.events.some(e => e.type === 'snuff'); }
  const b = bare({ lamps: [lamp(20, 0)] }); b.snuffers = [snuffer(20.8, 1, b.roofs[0])]; b.snuffers[0].roof = { ...b.roofs[0] }; step(b, press({ throwPressed: true })); let burned = false; while (b.flame.mode === 'flying') { step(b); burned ||= b.events.some(e => e.type === 'banish'); }
  const c = bare({ lamps: [lamp(21, 0)] }); step(c, press({ throwPressed: true })); while (c.flame.mode === 'flying') step(c); c.snuffers = [snuffer(22, 0, c.roofs[0])]; const m = c.meter; while (c.flame.mode === 'waiting') step(c);
  return { ok: out && a.row === 0 && a.snuffed === 1 && burned && c.p.s < 15 && m - c.meter > T.expireCost, note: `${out} ${burned} ${c.p.s.toFixed(0)}` };
});

test('a crate or a Snuffer costs flame once', () => {
  const hit = o => { const s = bare(); Object.assign(s, o(s)); let n = 0; while (s.p.s < 20) { step(s); n += s.events.filter(e => e.type === 'hurt').length; } return n; };
  return hit(s => ({ snuffers: [snuffer(8, 0, s.roofs[0])] })) === 1 && hit(() => ({ crates: [{ id: 5, s: 8, mid: 0, x: 0, y: 0, phase: -T.cratePace * 8 / 7.2, touched: false }] })) === 1 && hit(() => ({ crates: [{ id: 5, s: 8, mid: 0, x: 0, y: 0, phase: Math.PI / 2 - T.cratePace * 8 / 7.2, touched: false }] })) === 0;
});

test('neighbors help: wide planks, bells, skylights, cheaper falls', () => {
  const planks = h => { const s = createRun({ seed: 3, helpers: h }); s.p.s = 300; extendRoofs(s); return s.planks[0]?.w; };
  const bell = bare({ helpers: ['bells'], hush: 4 }); bell.roofs[0].kind = 'square'; step(bell); const once = bell.hush; step(bell);
  const sky = bare({ helpers: ['skylights'], meter: 50 }); sky.roofs[0].skylight = { s: 2, x: 0, used: false }; while (sky.p.s < 4) step(sky);
  const drop = bare({ meter: 60, helpers: ['lines'] }); drop.roofs = [{ i: 0, s0: -20, s1: 3, x: 0, w: 7, y0: 0, y1: 0, gap: 0 }, { i: 1, s0: 12, s1: 700, x: 0, w: 7, y0: 0, y1: 0, gap: 9, rise: 0 }]; drop.T = { ...T, drain: 0 }; while (!drop.falls) step(drop);
  return planks([]) === T.plankWidth && planks(['planks']) === T.plankWide && once > 5 && bell.hush < once && sky.meter > 60 && drop.meter === 45;
});

test('hazards never move a roof or lamp, and stars follow the lamps left burning', () => {
  const lay = f => { const s = createRun({ seed: 9, district: 1 }); s.district = { ...DISTRICTS[1], features: f }; s.roofs = s.roofs.slice(0, 1); s.lamps = []; s.lampsTotal = 0; extendRoofs(s); return JSON.stringify([s.roofs.map(o => [o.s0, o.x, o.y0]), s.lamps.map(l => [l.s, l.x])]); };
  const stars = (lit, out) => starsFor({ status: 'won', lampsLit: lit, snuffed: out, lampsTotal: 100 });
  return lay([]) === lay(['awnings', 'snuffers', 'slate', 'cranes', 'wind']) && stars(20, 0) === 1 && stars(60, 0) === 2 && stars(60, 10) === 1 && stars(90, 0) === 3 && starsFor({ status: 'lost', lampsLit: 9, snuffed: 0, lampsTotal: 9 }) === 0;
});

test('a throw keeps the jump', () => { const s = bare(); step(s, press({ jumpPressed: true })); const vy = s.p.vy; step(s, press({ throwPressed: true })); return near(s.p.vy, vy - T.gravity * T.dt, 1e-9); });

test('ten runs that light nothing end between 25 and 40 s', () => { const t = Array.from({ length: 10 }, (_, i) => play('carry', i + 1, 0, { dark: true })); return { ok: t.every(s => s.lampsLit === 0 && s.t >= 25 && s.t <= 40), note: t.map(s => `${s.t.toFixed(0)}${s.lampsLit ? '*' + s.lampsLit : ''}`).join(' ') }; });

test('same seed and inputs give the same run', () => { const a = play('throw', 7), b = play('throw', 7), k = s => JSON.stringify([s.t, s.p, s.meter, s.score, s.lampsLit, s.roofs]); return k(a) === k(b); });

const bots = {};
for (const style of ['carry', 'throw']) for (let d = 0; d < 5; d++) { const runs = Array.from({ length: 30 }, (_, i) => play(style, 100 + i, d)), avg = f => runs.reduce((n, s) => n + f(s), 0) / runs.length; bots[`${style} ${d + 1}`] = `won ${runs.filter(s => s.status === 'won').length}/30, ${avg(s => s.t).toFixed(0)} s, ${avg(s => s.lampsLit).toFixed(0)} lamps, ${avg(s => s.score).toFixed(0)} pts, ${avg(s => s.falls).toFixed(1)} falls, flame ${avg(s => s.meter).toFixed(0)}, ends ${['flame', 'hush', 'fall'].map(c => c + ' ' + runs.filter(s => s.cause === c).length).join(' ')}`; }
test('a slow scripted player with earned help wins every district at least 1 run in 5', () => { const wins = [0, 1, 2, 3, 4].map(d => Array.from({ length: 20 }, (_, i) => play('mixed', 300 + i, d, { slow: 18, helpers: DISTRICTS.slice(0, d).map(o => o.helper) })).filter(s => s.status === 'won').length); return { ok: wins.every(n => n >= 4), note: `${wins.join(', ')} of 20` }; });
for (const [k, v] of Object.entries(bots)) results.push({ name: 'balance: ' + k, ok: true, note: v });
window.results = results;
