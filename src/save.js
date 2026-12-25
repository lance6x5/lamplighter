const KEY = 'lamplighter', number = (v, low, high, or) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or);

/** Settings, best scores, stars and the chosen cloak. Missing, broken or blocked storage falls back to defaults. */
export function loadSave(storage) {
  let raw = {}, kept = true;
  try { storage ??= localStorage; raw = JSON.parse(storage.getItem(KEY)) ?? {}; } catch (e) { kept = e instanceof SyntaxError; }
  // A full or read-only store still gives back what it holds.
  try { storage.setItem(`${KEY}-test`, '1'); storage.removeItem(`${KEY}-test`); } catch { kept = false; }
  const s = raw.settings ?? {}, list = (from, size, high) => Array.from({ length: size }, (_, i) => Math.floor(number(from?.[i], 0, high, 0)));
  const save = {
    settings: { volume: number(s.volume, 0, 1, 0.7), muted: s.muted === true, reduced: typeof s.reduced === 'boolean' ? s.reduced : null },
    /** Best score per district; the last is the endless night. */
    best: list(raw.best, 6, 1e9),
    /** Stars per district, 0 to 3. A district with a star is lit. */
    stars: list(raw.stars, 5, 3),
    cloak: Math.floor(number(raw.cloak, 0, 2, 0)),
    /** False when this browser will not keep anything. */
    kept,
    /** Whether a district can be played: the one before it must be lit. */
    open: i => i === 0 || save.stars[i - 1] > 0,
    get total() { return save.stars.reduce((a, b) => a + b, 0); },
    write() { try { storage.setItem(KEY, JSON.stringify({ settings: save.settings, best: save.best, stars: save.stars, cloak: save.cloak })); } catch { save.kept = false; } },
  };
  return save;
}
