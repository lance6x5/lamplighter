# Lamplighter: Roadmap

**Current phase**: 5

Finish a phase before starting the next. Gates A-D are defined in the hub's
`CLAUDE.md`. Only the user ticks an **Approved** line, by saying so in chat.

## 1. Pre-Production

- [x] `docs/GDD.md` complete, with no `[...]` left (Gate A)
- [x] `docs/ART_DIRECTION.md` complete, with no `[...]` left (Gate B)
- [x] `docs/AUDIO_SPEC.md` complete, with no `[...]` left
- [x] **Approved** on 2026-12-24

## 2. Graybox Core Loop

- [x] Core loop playable from start to loss to retry, with plain shapes
- [x] Controls feel immediate; buffer and hitbox values tuned by play (Gate A)
- [x] Fixed timestep or clamped `dt`; simulation separate from rendering, audio and input (Gate D)
- [x] `tests/smoke.py` passes: start, play, pause, retry
- [x] It is fun without art. If not, change the design before going on
- [x] **Approved** on 2026-12-24

## 3. Vertical Slice

- [x] One complete level or mode with final art, juice and SFX
- [x] No graybox shapes left in it (Gate B)
- [x] Title, pause, settings and game over in the game's visual style (Gate C)
- [x] Every item in the juice checklist present; reduced motion works (Gate C)
- [x] Smoke test passes; desktop and narrow screenshots inspected (Gate D)
- [x] **Approved** on 2026-12-24

## 4. Full Content & Balancing

- [x] All levels, modes or stages in the GDD built
- [ ] Difficulty curve played through and matched to the GDD (Gate A): matched by scripted players; no play report from a person yet
- [ ] No dominant strategy found in play: none found by scripted players; no play report from a person yet
- [x] **Approved** on 2026-12-24

## 5. QA, Playwright Smoke Test, Unslop Pass & Release

- [x] Smoke test passes on the release build, with zero console errors (Gate D)
- [ ] Gates A, B and C re-checked on the release build: B and C checked from screenshots; not checked: difficulty with a person (A), the sound by ear (C)
- [x] `/unslop` on all text, `/ui-rules` on all screens, `/simplify` on code
- [ ] Holds 60 FPS on a mid-range phone: not checked on a phone; 61 FPS in a phone-size window with the processor slowed 4x
- [x] Works from a subpath; font and asset licenses recorded
- [x] **Approved for release** on 2026-12-24
- [x] Deployed; live URL tested and added to `CLAUDE.md`
