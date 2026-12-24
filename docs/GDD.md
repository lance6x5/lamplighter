# Lamplighter: Game Design

**Status**: Draft, waiting for approval

Gate A: no gameplay code until this is approved.

## Core Loop

Leap and glide between rooftops, touch a lamp to light it, and push the dark back, while every lamp spends your own flame and makes the city faster.

- **Every few seconds:** a jump held into a glide; the cloak snaps open and embers stream past
- **Every run or level:** lit lamps push the dark back and raise speed; the run ends when the flame dies or the dark arrives
- **Across sessions:** a longer lit street to beat, and three cloaks that change the glide

## Player Fantasy

- **The player feels like:** the last small warm thing in a very large cold city
- **The moment they tell a friend about:** landing with one flicker left, touching a lamp, and watching the whole street bloom amber behind you
- **This game is not:** a combat game, a shop, or a runner where coins are the point

## Controls & Game Feel

| Action | Keyboard / mouse | Touch | Response |
|---|---|---|---|
| Jump | Space, Up or click | Tap | Boots leave the roof on the next frame; dust kicks backward |
| Glide | Hold while in the air | Hold | Cloak opens within 60 ms; fall speed drops to 110 px/s |
| Drop | Release | Release | Cloak folds; full gravity returns at once |
| Pause | Esc or P | Pause button, 48 px | World freezes; the flame keeps burning on the pause screen |

Tuning values live in `data/`. These are starting points, to be adjusted by play.

| Value | Start | Notes |
|---|---|---|
| Input buffer | 100 ms | An early press still counts |
| Coyote time | 80 ms | Roof edges only |
| Player hurtbox | 70% of sprite | Near misses favor the player |
| Pickup hitbox | 130% of sprite | Near grabs favor the player |
| Jump velocity | 620 px/s | Rises 107 px |
| Gravity | 1800 px/s² | Full fall; glide caps fall at 110 px/s |
| Lamp reach | 150% of lamp glass | Near touches light it |

## Risk/Reward & Progression

- **Central tension:** A lamp costs 12 flame but pushes the dark back 1.2 s. Lighting too many burns you out; lighting too few lets the dark catch you.
- **Safe play:** Stay low, skip the high lamps and collect embers. The dark closes faster each minute, so this always ends in capture.
- **Dominant strategy check:** Lighting every lamp drains more flame than embers return, and skipping every lamp ends the run in under 30 s. The best line keeps changing with the flame you have.

| Stage | When | New element | Difficulty change | Player skill tested |
|---|---|---|---|---|
| Learn | 0-20 s | Single gaps, lamps on the natural path | Speed 260 px/s | Jump and hold |
| Test | 20-60 s | High and low routes; embers in wide gaps | Speed about 330 px/s | Choosing lamps |
| Twist | 60-120 s | Snuffers: moth-like shades that put lamps out | Dark closes at 0.45 s per s | Spending flame under pressure |
| Master | 120 s on | Broken roofs, crosswinds, snuffer pairs | Speed toward 520 px/s | Long glides on low flame |

**Formulas**

- **Speed** `v = min(520, 260 + 8 × lamps^0.8)` px/s. At 40 lamps: 260 + 8 × 19.1 = 413 px/s.
- **Largest gap** `0.8 × v × 1.3 s`, where 1.3 s is a full jump and glide back to roof height. At 260 px/s that is 270 px; at 520 px/s it is 541 px. Every generated gap must be at or below it.
- **Flame** `-2 per s`, `-12 per lamp`, `+6 per ember`, clamped to 0-100. Lighting a lamp every 2.2 s with 1.1 embers per s nets -0.85 per s, so a perfect greedy line lasts about two minutes.
- **Dark** lead starts at 8 s, shrinks by `0.25 + 0.003 × t` s per s (capped at 0.6), and grows 1.2 s per lamp, up to 8 s.
- **Score** `10 × lamps × streak`, where streak rises by 0.1 per lamp in a row and resets when one is missed.

**Pacing:** Every 30 s a clock-tower plaza gives a flat, ember-rich stretch with one lamp worth three.

## Win/Loss & Retry Flow

- **Win:** Endless: beat your longest lit street.
- **Loss:** Flame reaches 0, or the dark's edge touches you. The camera shows which one it was.
- **Recovery:** A missed roof costs 25 flame and an updraft throws you back to roof height. Below 25 flame, the fall ends the run.
- **Game over shows:** street length, best street, and one line: burned out, or caught by the dark
- **Retry:** `R` or click/tap, instantly, with no reload
- **Kept after a loss:** best street, unlocked cloaks, settings

## Edge Cases

| Situation | What happens |
|---|---|
| Tab hidden or window loses focus | Auto-pause; no time passes in the simulation |
| Win and loss on the same frame | Lighting a lamp on the same frame the dark arrives counts as lit, and the push saves you |
| Two inputs in conflict | Only one input exists; a second finger is ignored |
| Window resized or phone rotated mid-run | View rescales; world position and speed do not change |
| Restart pressed during an animation | Skips the burn-out animation and restarts at once |
| Saved data missing, corrupt or blocked | Starts with defaults and plays normally; settings says scores will not be kept |
| Score or difficulty at its maximum | Speed holds at 520 px/s; the dark holds at 0.6 s per s |
| Flame would drop below 0 by lighting a lamp | The lamp lights, flame stops at 1, and the flame turns blue as a last-chance warning |

## Acceptance Criteria

- [ ] A new player understands the goal within 10 seconds, without a text wall
- [ ] Retry returns control within 100 ms
- [ ] Ten runs that skip every lamp all end between 25 and 40 s
- [ ] No generated gap exceeds the largest-gap formula across 10,000 seeded roofs
- [ ] A lamp lights within one frame of contact
