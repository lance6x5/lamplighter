# Lamplighter

- **Genre**: one-button rooftop runner
- **Pitch**: Glide across a drowned-in-dark city lighting street lamps, spending your own flame to hold the night back.
- **Target**: 60 FPS; logical resolution 1280x720, scaled to fit with crisp `devicePixelRatio`
- **Platforms**: desktop and mobile browsers; input: keyboard, mouse, touch (one button)
- **Stack**: zero-build HTML5, Canvas 2D, vanilla JavaScript modules, CSS
- **Deploy target**: GitHub Pages or Cloudflare Pages (not chosen yet); live URL: none yet

## Run

From this folder:

```powershell
python -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` from disk does not work:
browsers block JavaScript modules on `file://`.

## Folder Map

| Path | Holds |
|---|---|
| `index.html` | Page shell; relative paths (`./`) only |
| `styles/` | CSS for menus and HUD |
| `src/main.js` | Boot and the fixed-timestep loop |
| `src/sim/` | Rules and state; no DOM, canvas or audio |
| `src/render/` | Drawing, camera, particles, screen shake |
| `src/audio/` | Web Audio synthesis and mixing |
| `src/input/` | Keyboard, mouse and touch, turned into actions; input buffer |
| `src/ui/` | Title, pause, settings, game over, HUD |
| `data/` | Tuning values; none hardcoded in `src/` |
| `assets/` | Fonts and art, with their licenses |
| `tests/smoke.py` | Playwright: start, play, pause, retry |
| `production/qa/evidence/` | Screenshots kept from QA runs |
| `docs/` | GDD, art direction, audio spec, roadmap |

Create each folder when it is first needed.

## Rules

- This folder is its own Git repo. Commit and push from here, never from the hub.
- The hub's `CLAUDE.md` holds quality gates A-D. `docs/ROADMAP.md` tracks them.
- No gameplay code before `docs/GDD.md` is approved; no rendering code before
  `docs/ART_DIRECTION.md` is approved.
- Durable facts go here. Task state goes in `.claude/handoff.md` (under 35 lines).
