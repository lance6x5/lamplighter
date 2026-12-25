import { createRun, step } from './sim/sim.js';
import { createView } from './render/view.js';
import { flameHeight } from './render/city.js';
import { createInput } from './input/input.js';
import { createUI } from './ui/ui.js';
import { createAudio } from './audio/audio.js';
import { loadSave } from './save.js';
import { DISTRICTS } from '../data/districts.js';

// Pauses in play when something big happens, in seconds.
const HOLD = { lamp: 0.05, catch: 0.03, fall: 0.08, won: 0.12, lost: 0.15 }, ENDING = { won: 2.6, lost: 1.3 };
const canvas = document.getElementById('game'), root = document.getElementById('ui'), query = new URLSearchParams(location.search);
const pickSeed = () => Number(query.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
const save = loadSave(), audio = createAudio(), system = matchMedia('(prefers-reduced-motion: reduce)'), learned = { jump: false, throw: false };
let district = Math.max(0, Math.min(DISTRICTS.length - 1, Math.trunc(Number(query.get('district')) || 1) - 1));
let state = createRun({ seed: pickSeed(), district }), mode = 'title', view, last = 0, owed = 0, hold = 0, ending = 0, fresh = true, newBest = false;
let before = { ...state.p }, passed = new Map(), steer = 0;
const calm = () => save.settings.reduced ?? system.matches;

const ui = createUI(root, {
  start: play, resume, pause, retry: play, next: () => { district = (district + 1) % DISTRICTS.length; play(); },
  throwNow: () => input.throwNow(), click: () => audio.play('click'), change: () => { apply(); save.write(); },
}, save);
const input = createInput(canvas, key);

function apply() {
  audio.set(save.settings);
  view.setReduced(calm());
  ui.calm(calm());
}
function play() {
  // The first run carries on from the title picture. Later ones start over.
  if (!fresh) { state = createRun({ seed: pickSeed(), district }); view.reset(); }
  const fromTitle = mode === 'title';
  fresh = false; newBest = false;
  before = { ...state.p }; passed = new Map();
  owed = hold = ending = 0;
  view.pose('play', fromTitle ? 0.9 : 0);
  resume();
}
function resume() {
  mode = 'play';
  input.clear();
  ui.hide();
  ui.playing(true);
  document.activeElement?.blur();
}
function pause() {
  if (mode !== 'play') return;
  mode = 'paused';
  input.clear();
  audio.hush();
  ui.playing(false);
  ui.paused();
}
/** Keys that belong to the screens. Returns true when the key was used. */
function key(e) {
  if (ui.inSettings) { if (e.code !== 'Escape') return false; ui.closeSettings(); return true; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); else return false; return true; }
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && mode !== 'title') { play(); return true; }
  return false;
}

/** A short instruction, shown only until the player has done it once. */
function tip() {
  const { p } = state;
  if (!learned.throw && state.target && p.grounded) return ui.touch ? 'Tap the flame to throw it at the ringed lamp' : 'Click to throw your flame at the ringed lamp';
  if (state.flame.mode === 'waiting' && state.lampsLit < 4) return 'Go and catch your flame';
  const edge = state.roofs.find(o => p.s >= o.s0 && p.s < o.s1)?.s1;
  if (!learned.jump && edge - p.s < 9) return ui.touch ? 'Tap the right side to jump, hold to glide' : 'Space to jump, hold to glide';
  return '';
}

/** Turns one event into sound, light and numbers. */
function react(event) {
  const { p } = state, near = dy => view.project(p.x, p.y + dy, p.s);
  if (event.type in learned) learned[event.type] = true;
  view.react(event, state);
  audio.play(event.type, { row: state.row, far: state.flame.target ? Math.min(1, (state.flame.target.s - p.s) / state.T.throwRange) : 0 });
  if (event.type === 'lamp') ui.pop(`+${event.points}`, view.project(event.lamp.x, flameHeight(event.lamp) + 0.4, event.lamp.s), false, calm());
  if (event.type === 'fall') ui.pop(`-${state.T.fallCost}`, near(2), true, calm());
  if (event.type === 'expire') ui.pop(`-${state.T.expireCost}`, near(2), true, calm());
  if (!calm()) hold = Math.max(hold, HOLD[event.type] ?? 0);
}

function finish() {
  mode = 'ending';
  owed = 0;
  ui.playing(false);
  if (state.score > save.best[district]) { newBest = true; save.best[district] = state.score; save.write(); }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0), held = hold > 0;
  last = now;
  hold = Math.max(0, hold - (mode === 'paused' ? 0 : dt));
  if (mode === 'play' && !held) {
    owed += dt;
    if (owed >= state.T.dt) {
      const actions = input.sample();
      actions.aim = view.aimAt(input.pointer, state);
      steer = actions.steer;
      while (owed >= state.T.dt && state.status === 'running' && !hold) {
        before = { s: state.p.s, x: state.p.x, y: state.p.y };
        step(state, actions);
        for (const e of state.events) react(e);
        actions.jumpPressed = actions.throwPressed = false;
        owed -= state.T.dt;
      }
      for (const l of state.lamps) if (l.lit || l.s < state.p.s) passed.set(l.id, l);
    }
    ui.update(state, tip());
    if (state.status !== 'running') finish();
  } else if (mode === 'ending' && !held) {
    ending += dt;
    if (ending >= ENDING[state.status]) { mode = 'over'; view.pose('over', 1.1); ui.over(state, [...passed.values()], newBest); if (newBest) audio.play('best'); }
  } else if (mode === 'over') ending += dt;
  audio.follow(state, mode === 'play' || mode === 'title' || mode === 'over');
  view.draw(state, before, mode === 'play' ? Math.min(1, owed / state.T.dt) : 1, dt, { running: mode !== 'paused' && !held, steer, ending });
}

/** Browsers allow sound only after the first press. */
for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, audio.unlock, { capture: true });

try {
  await new Promise(r => setTimeout(r)); // Lets the loading line show before the heavy work.
  view = createView(canvas, { phone: ui.touch });
  const picture = query.get('level');
  if (picture !== null) view.setLevel(Number(picture));
  apply();
  addEventListener('resize', view.resize);
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); audio.hush(); } });
  system.addEventListener('change', apply);
  view.pose('title');
  ui.title();
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  root.textContent = 'Lamplighter needs WebGL, which this browser has turned off.';
}

try { sessionStorage.removeItem('loadTries'); } catch { /* Blocked storage: nothing to clear. */ }

/** Read-only view of the game for tests. */
window.lamplighter = { get state() { return state; }, get mode() { return mode; }, get sound() { return audio.state; }, get loudness() { return audio.loudness; }, setLevel: n => view.setLevel(n), info: () => view.info() };
