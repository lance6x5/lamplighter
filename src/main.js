import { createRun, step } from './sim/sim.js';
import { createView } from './render/view.js';
import { createInput } from './input/input.js';
import { createUI } from './ui/ui.js';
import { DISTRICTS } from '../data/districts.js';

const canvas = document.getElementById('game'), root = document.getElementById('ui'), query = new URLSearchParams(location.search);
const pickSeed = () => Number(query.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
let district = Math.max(0, Math.min(DISTRICTS.length - 1, Math.trunc(Number(query.get('district')) || 1) - 1));
let state = createRun({ seed: pickSeed(), district }), mode = 'title', view, last = 0, owed = 0, cut = true;
let before = { ...state.p };
const learned = { jump: false, throw: false };

const ui = createUI(root, { start: play, resume, pause, retry: play, next: () => { district = (district + 1) % DISTRICTS.length; play(); }, throwNow: () => input.throwNow() });
const input = createInput(canvas, key);

function play() {
  state = createRun({ seed: pickSeed(), district });
  before = { ...state.p };
  owed = 0;
  cut = true;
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
  ui.paused();
}
/** Keys that belong to the screens. Returns true when the key was used. */
function key(e) {
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'paused') resume(); else return false; return true; }
  if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && mode !== 'title') { play(); return true; }
  return false;
}

/** A short instruction, shown only until the player has done it once. */
function tip() {
  const { p } = state;
  if (!learned.throw && state.target && p.grounded) return ui.touch ? 'Press Throw to light the ringed lamp' : 'Click to throw your flame at the ringed lamp';
  if (state.flame.mode === 'waiting' && state.lampsLit < 4) return 'Go and catch your flame';
  const edge = state.roofs.find(o => p.s >= o.s0 && p.s < o.s1)?.s1;
  if (!learned.jump && edge - p.s < 9) return ui.touch ? 'Tap the right side to jump, hold to glide' : 'Space to jump, hold to glide';
  return '';
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  if (mode === 'play') {
    owed += dt;
    if (owed >= state.T.dt) {
      const actions = input.sample();
      actions.aim = view.aimAt(input.pointer, state);
      while (owed >= state.T.dt && state.status === 'running') {
        before = { s: state.p.s, x: state.p.x, y: state.p.y };
        step(state, actions);
        for (const e of state.events) if (e.type in learned) learned[e.type] = true;
        actions.jumpPressed = actions.throwPressed = false;
        owed -= state.T.dt;
      }
    }
    ui.update(state, tip());
    if (state.status !== 'running') { mode = 'over'; owed = 0; ui.playing(false); ui.over(state); }
  }
  view.draw(state, before, Math.min(1, owed / state.T.dt), dt, cut);
  cut = false;
}

try {
  view = createView(canvas);
  view.resize();
  addEventListener('resize', view.resize);
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  ui.title();
  sessionStorage.removeItem('loadTries');
  requestAnimationFrame(frame);
} catch (error) {
  console.error(error);
  root.textContent = 'Lamplighter needs WebGL, which this browser has turned off.';
}

/** Read-only view of the game for tests. */
window.lamplighter = { get state() { return state; }, get mode() { return mode; }, info: () => view.info() };
