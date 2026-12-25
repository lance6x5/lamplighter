# Lamplighter

- **Genre**: third-person rooftop runner
- **Pitch**: Run the wet rooftops of a blacked-out city, throw your flame ahead to light its lamps, and catch it again before the dark catches you.
- **Target**: 60 FPS; logical resolution 1280x720, scaled to fit with crisp `devicePixelRatio`
- **Platforms**: desktop and mobile browsers; input: keyboard, mouse, touch
- **Stack**: zero-build HTML5, WebGL with Three.js from `vendor/three/`, vanilla JavaScript modules, CSS
- **Deploy target**: GitHub Pages, from `main`; every push goes live. Live URL: https://lance6x5.github.io/lamplighter/

## Run

From this folder:

```powershell
python -m http.server 8000 --protocol HTTP/1.1
```

Then open http://localhost:8000. Opening `index.html` from disk does not work:
browsers block JavaScript modules on `file://`. The protocol option stops dropped files on Windows.

## Folder Map

| Path | Holds |
|---|---|
| `index.html` | Page shell; relative paths (`./`) only |
| `styles/` | CSS for menus and HUD |
| `src/save.js` | Settings, scores, stars and cloak in `localStorage`, with safe defaults |
| `src/main.js` | Boot and the fixed-timestep loop |
| `src/sim/` | Rules and state; no DOM, canvas or audio |
| `src/render/` | 3D scene, materials, camera, particles, screen shake |
| `src/audio/` | Web Audio synthesis and mixing |
| `src/input/` | Keyboard, mouse and touch, turned into actions; input buffer |
| `src/ui/` | Title, pause, settings, game over, HUD |
| `data/` | Tuning values; none hardcoded in `src/` |
| `vendor/three/` | Three.js, pinned version, with its MIT license; never edited |
| `assets/` | Fonts and art, with their licenses |
| `tests/run_rules.py` | Rule tests, run in a browser because Node is not installed |
| `tests/edges.py` | Awkward cases, the whole city start to end, speed per district |
| `tests/balance.py` | Scripted players' win rates per district; prints numbers, judges nothing |
| `tests/smoke.py` | Playwright: start, play, pause, retry |
| `production/qa/evidence/` | Screenshots kept from QA runs |
| `README.md` | How to play, controls and licenses |
| `docs/` | GDD, art direction, audio spec, roadmap |

Create each folder when it is first needed.

## Rules

- This folder is its own Git repo. Commit and push from here, never from the hub.
- The hub's `CLAUDE.md` holds quality gates A-D. `docs/ROADMAP.md` tracks them.
- No gameplay code before `docs/GDD.md` is approved; no rendering code before
  `docs/ART_DIRECTION.md` is approved.
- Durable facts go here. Task state goes in `.claude/handoff.md` (under 35 lines).
