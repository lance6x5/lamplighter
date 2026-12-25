const KEY = 'lamplighter', number = (v, low, high, or) => (Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or);

/** Settings and best scores. Missing, broken or blocked storage falls back to defaults. */
export function loadSave(storage) {
  let raw = {}, kept = true;
  try { storage ??= localStorage; raw = JSON.parse(storage.getItem(KEY)) ?? {}; } catch (e) { kept = e instanceof SyntaxError; }
  // A full or read-only store still gives back what it holds.
  try { storage.setItem(`${KEY}-test`, '1'); storage.removeItem(`${KEY}-test`); } catch { kept = false; }
  const s = raw.settings ?? {}, reduce = typeof s.reduced === 'boolean' ? s.reduced : null;
  const save = {
    settings: { volume: number(s.volume, 0, 1, 0.7), muted: s.muted === true, reduced: reduce },
    best: Array.from({ length: 5 }, (_, i) => number(raw.best?.[i], 0, 1e9, 0)),
    /** False when this browser will not keep anything. */
    kept,
    write() { try { storage.setItem(KEY, JSON.stringify({ settings: save.settings, best: save.best })); } catch { save.kept = false; } },
  };
  return save;
}
