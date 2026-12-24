/** Turns keyboard, mouse and touch into one frame of actions for the simulation. */
export function createInput(canvas, onKey) {
  const keys = new Set(), touches = new Map(), DRAG = 36;
  let jump = false, thrown = false, pointer = null;
  const is = (...codes) => codes.some(c => keys.has(c));

  addEventListener('keydown', e => {
    if (e.repeat) {
      // A key held through a restart keeps steering or gliding, but never jumps by itself.
      if (e.code === 'Space') e.preventDefault();
      if (!e.target.closest?.('button')) keys.add(e.code);
      return;
    }
    if (onKey(e)) return e.preventDefault();
    if (e.target.closest?.('button')) return;
    keys.add(e.code);
    if (e.code === 'Space') { jump = true; e.preventDefault(); }
    if (e.code === 'KeyE') thrown = true;
  });
  addEventListener('keyup', e => keys.delete(e.code));

  canvas.addEventListener('pointermove', e => {
    const t = touches.get(e.pointerId);
    if (t) t.dx = e.clientX - t.x;
    else if (e.pointerType === 'mouse') pointer = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') { if (e.button === 0) { pointer = { x: e.clientX, y: e.clientY }; thrown = true; } return; }
    canvas.setPointerCapture(e.pointerId);
    pointer = null;
    // Left half steers, right half jumps and glides.
    const steer = e.clientX < innerWidth / 2;
    touches.set(e.pointerId, { steer, x: e.clientX, dx: 0 });
    if (!steer) jump = true;
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, e => touches.delete(e.pointerId));

  return {
    /** The mouse position used for aiming, or null when aim is automatic. */
    get pointer() { return pointer; },
    /** Asks for a throw, for the on-screen button. */
    throwNow() { thrown = true; },
    /** Held state plus presses since the last call. */
    sample() {
      let steer = is('KeyD', 'ArrowRight') - is('KeyA', 'ArrowLeft'), held = is('Space');
      for (const t of touches.values()) if (t.steer) steer += Math.max(-1, Math.min(1, t.dx / DRAG)); else held = true;
      const out = { steer: Math.max(-1, Math.min(1, steer)), jumpPressed: jump, jumpHeld: held, throwPressed: thrown };
      jump = thrown = false;
      return out;
    },
    /** Forgets everything held, after a pause or a restart. */
    clear() { keys.clear(); touches.clear(); jump = thrown = false; pointer = null; },
  };
}
