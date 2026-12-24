# [Game Title]: Game Design

**Status**: Draft | Approved by [name] on [date]

Gate A: no gameplay code until this is approved. Replace every `[...]`.

## Core Loop

[1-2 sentences: Action -> Feedback -> Reward -> Escalation]

- **Every few seconds:** [the action, and why doing it again feels good]
- **Every run or level:** [what builds up, and what ends it]
- **Across sessions:** [why the player comes back, or "single-session by design"]

## Player Fantasy

- **The player feels like:** [...]
- **The moment they tell a friend about:** [...]
- **This game is not:** [what we refuse to add]

## Controls & Game Feel

| Action | Keyboard / mouse | Touch | Response |
|---|---|---|---|
| [move] | [...] | [...] | [what happens on the very next frame] |

Tuning values live in `data/`. The starting points below are to be adjusted by play.

| Value | Start | Notes |
|---|---|---|
| Input buffer | 100 ms | An early press still counts |
| Coyote time | 80 ms | Only if the game has ledges; otherwise delete |
| Player hurtbox | 70% of sprite | Near misses favor the player |
| Pickup hitbox | 130% of sprite | Near grabs favor the player |
| [speed, acceleration, ...] | [...] | [...] |

## Risk/Reward & Progression

- **Central tension:** [what the greedy choice gains, and what it risks]
- **Safe play:** [how it works, and why it scores less]
- **Dominant strategy check:** [the most boring way to win, and what stops it]

| Stage | When | New element | Difficulty change | Player skill tested |
|---|---|---|---|---|
| Learn | [0-30 s] | [...] | [...] | [...] |
| Test | [...] | [...] | [...] | [...] |
| Twist | [...] | [...] | [...] | [...] |
| Master | [...] | [...] | [...] | [...] |

**Formulas:** [difficulty and score, with each variable, its range and a worked example]

**Pacing:** [where tension rises, and where the player gets to breathe]

## Win/Loss & Retry Flow

- **Win:** [condition, or "endless: beat your best"]
- **Loss:** [condition; the player must see why it happened]
- **Recovery:** [how a mistake can be saved before it ends the run]
- **Game over shows:** [score, best, one cause of loss]
- **Retry:** `R` or click/tap, instantly, with no reload
- **Kept after a loss:** [best score, unlocks, settings]

## Edge Cases

| Situation | What happens |
|---|---|
| Tab hidden or window loses focus | Auto-pause; no time passes in the simulation |
| Win and loss on the same frame | [...] |
| Two inputs in conflict (left + right) | [...] |
| Window resized or phone rotated mid-run | [...] |
| Restart pressed during an animation | [...] |
| Saved data missing, corrupt or blocked | [...] |
| Score or difficulty at its maximum | [...] |
| [game-specific] | [...] |

## Acceptance Criteria

- [ ] A new player understands the goal within [10] seconds, without a text wall
- [ ] [a testable statement for each rule above]
