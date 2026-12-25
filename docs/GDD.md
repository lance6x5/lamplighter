# Lamplighter: Game Design

**Status**: Approved 2026-12-24

**Changed in Phase 2, approved 2026-12-24:** tall lamps only a throw can light; the 3 s flame wait starts on landing; score is earned per lamp; lighting a lamp never ends a run; a Throw button replaces the upward swipe; ember supply is set; lamps passed during a rescue are not counted.

**Changed in Phase 4, waiting for the user's OK** (the design left these open):

- **Stars:** one for lighting the Great Lamp, two for keeping 55% of the lamps burning, three for 85%. A lamp a Snuffer puts out does not count. A star opens the next district
- **Cloaks:** Oxblood from the start, Slate at 6 stars, Moonlit wool at 12. Looks only
- **Neighbors, on every later run:** the baker lays planks twice as wide; the bell-ringer pushes the Hush back 1.2 s at each square; the chimney sweep opens skylights worth 12 flame; the net-mender cuts a fall to 15 flame. Marrow blinks at every eighth lamp in a row and opens the endless night
- **Hazard costs:** a crate or a Snuffer costs 12 flame, once each. A thrown flame destroys a Snuffer for 15 points; a Snuffer that reaches a waiting flame costs 20
- **The Hush speeds up by district:** x1, 1.05, 1.12, 1.2 and 1.32; x1.1 in the endless night
- **Cracked roofs sink** up to 0.6 m underfoot instead of vanishing behind you, so the danger is one you can see and answer
- **The endless night:** starts at 7.8 m/s, changes hazards every 300 m, and has every hazard from 1,500 m on. It scores points and has no stars

Gate A: no gameplay code until this is approved.

## Core Loop

Run, leap and glide across the rooftops, throw your flame to light a lamp far ahead, then reach it before the dark reaches you, while every lamp makes the city faster.

- **Every few seconds:** a flame thrown across a gap, and the leap after it
- **Every run or level:** one district: about 90 s of rooftops, ending at a Great Lamp that lights the whole quarter
- **Across sessions:** five districts to relight, neighbors who help once their street is lit, and an endless night

## World & Characters

Vesper is a rain-soaked port city of slate, brick and timber walkways. Nine nights ago the Hush rolled in from the harbor and put out every light. People are still inside, behind shutters.

- **Wren Hale**
  - Role: You. The guild's last apprentice, in an oxblood cloak too big for them
  - How you know them: Hood, wide cloak, lantern held out in the right hand
- **Marrow**
  - Role: The old guildmaster, now too lame to climb. Answers from the far lighthouse
  - How you know them: Seen only as a lamp that blinks approval
- **The Hush**
  - Role: The dark. It takes sound first, then color, then people
  - How you know them: A wall of black fog that swallows roofs
- **Snuffers**
  - Role: What is left of the other lamplighters
  - How you know them: Tall, hooded, hollow; they walk toward any lit lamp
- **The neighbors**
  - Role: Baker, bell-ringer, chimney sweep and more, one per street
  - How you know them: A silhouette in a window that lights up

## What Makes It Fun

**Signature mechanic: the thrown flame.** Your light can leave you. A thrown flame lights every lamp it touches and waits in the last one. Until you reach it you run in moonlight, with no glide and the Hush closing twice as fast.

- **First thrill:** the first lamp is thrown at within 8 s of starting.
- **A choice every few seconds:** carry the flame safely, or throw it for two or three lamps at once.
- **The city answers:** a finished street stays lit in the scenery, and each run lights its own lamps. Its neighbor lays a plank, rings a bell or opens a skylight on every later run.
- **A finish line:** each district ends in a Great Lamp climb, and the whole quarter lights in one sweep.

## Player Fantasy

- **The player feels like:** the last small warm thing in a very large cold city
- **The moment they tell a friend about:** throwing the flame across a street too wide to jump, sprinting blind over a plank, and catching it with the Hush at your heels
- **This game is not:** a combat game, a shop, or a runner where coins are the point

## Controls & Game Feel

- **Steer**
  - Keyboard / mouse: A and D, or arrows
  - Touch: Left half of the screen, drag
  - Response: Body leans at once; 5 m/s sideways
- **Jump, then glide**
  - Keyboard / mouse: Space, held in the air
  - Touch: Right half of the screen, tap, then hold
  - Response: Boots leave the roof on the next frame; the cloak fills within 60 ms
- **Throw flame**
  - Keyboard / mouse: Click, or E
  - Touch: Throw button, 88 px; it picks the ringed lamp
  - Response: The flame leaves the lantern on the next frame, along a faint arc
- **Pause**
  - Keyboard / mouse: Esc or P
  - Touch: Pause button, 48 px
  - Response: Rain hangs in the air; the lantern keeps burning

Tuning values live in `data/`. These are starting points, to be adjusted by play.

- **Input buffer**
  - Start: 100 ms
  - Notes: An early press still counts
- **Coyote time**
  - Start: 80 ms
  - Notes: Roof edges only
- **Player hurtbox**
  - Start: 70% of the model
  - Notes: Near misses favor the player
- **Pickup hitbox**
  - Start: 130% of the model
  - Notes: Near grabs favor the player
- **Jump**
  - Start: 6.2 m/s up
  - Notes: Rises 1.07 m
- **Gravity**
  - Start: 18 m/s²
  - Notes: The glide caps the fall at 1.1 m/s
- **Throw range**
  - Start: 22 m
  - Notes: Locks to a lamp within 6° of the aim
- **Flame wait**
  - Start: 3 s after landing
  - Notes: How long a thrown flame lasts before it returns, costing 20
- **Lamp reach**
  - Start: 1.5 m
  - Notes: A near touch lights it

## Risk/Reward & Progression

- **Central tension:** Throwing lights more lamps than carrying, but leaves you dark, unable to glide and twice as easy to catch.
- **Safe play:** Keep the flame and light only the lamps on your path. You finish early districts slowly and with one star, and fall short of the fourth.
- **Dominant strategy check:** Throwing at everything leaves you without a glide at the wide gaps. Never throwing lights too few lamps to hold back the Hush. The roofs ahead decide which is right.

- **Learn**
  - When: The Lanes
  - New element: Narrow gaps, lamps on the path; first throw
  - Difficulty change: 7.2-11 m/s
  - Player skill tested: Jump, hold, throw
- **Test**
  - When: Old Market
  - New element: Two routes; awnings that bounce you
  - Difficulty change: 7.8-11.6 m/s
  - Player skill tested: Choosing a route
- **Twist**
  - When: Cathedral Row
  - New element: Snuffers that put lamps out; steep wet slate that slides
  - Difficulty change: 8.4-12.2 m/s
  - Player skill tested: Throwing under pressure
- **Strain**
  - When: The Docks
  - New element: Swinging cranes and crosswinds
  - Difficulty change: 9-12.8 m/s
  - Player skill tested: Timing
- **Master**
  - When: Bell Hill
  - New element: Roofs that collapse behind you
  - Difficulty change: 10.2-14 m/s
  - Player skill tested: Everything at once

**Formulas**

- **Speed** `v = min(14, base + 0.2 × lamps^0.8)` m/s, with a base of 7.2, 7.8, 8.4, 9.0 and 10.2 for the five districts. At 40 lamps in the first: 7.2 + 0.2 × 19.1 = 11.0 m/s.
- **Largest gap** `0.8 × v × 1.3 s`, where 1.3 s is a full jump and glide back to roof height. At 7.2 m/s that is 7.5 m; at 14 m/s it is 14.6 m. Every generated gap is at or below it.
- **Gap without the flame** `0.8 × v × 0.69 s`: 4.0 m at 7.2 m/s. A wider gap always has a plank or awning beside it.
- **Flame** `-2 per s`, `-12 per lamp`, `+6 per ember`, clamped to 0-100. A thrown flame pays 12 for the first lamp and 6 for each one after. Lighting never takes the last point; drain, falls and a lost flame can.
- **Hush** lead starts at 8 s, shrinks by `0.25 + 0.003 × t` s per s (capped at 0.6, doubled while the flame is away), and grows 1.2 s per lamp, up to 8 s.
- **Score** each lamp pays `10 × streak`, where streak starts at 1, rises by 0.1 per lamp in a row and resets when one is missed. Points already earned stay.
- **Tall lamps** about two in every three-lamp line stand too high to touch and only a thrown flame lights them. The last lamp of a line is always on the path, so the flame can be caught.
- **Embers** one per 10 m in the first two districts, 11 m in the next two and 12 m on Bell Hill.

**Pacing:** Every 30 s a square gives a flat, ember-rich stretch. Each district ends with a 10 s climb to the Great Lamp, where the Hush holds back.

## Win/Loss & Retry Flow

- **Win:** Light the Great Lamp of a district. Lighting all five brings morning.
- **Loss:** Flame reaches 0, or the Hush touches you. The camera turns to show which.
- **Recovery:** A missed roof costs 25 flame and a clothes line throws you back up. Below 25 flame, the fall ends the run.
- **Game over shows:** the street you lit, lamps in a row, distance to the Great Lamp, and one line on what ended the run
- **Retry:** `R` or click/tap, instantly, with no reload
- **Kept after a loss:** lit districts, neighbors, stars, three cloaks, settings

## Edge Cases

- **Tab hidden or window loses focus:** Auto-pause; no time passes in the simulation
- **Win and loss on the same frame:** Lighting a lamp on the frame the Hush arrives counts, and the push saves you
- **Two inputs in conflict:** Left and right cancel; a throw during a jump keeps the jump
- **Window resized or phone rotated mid-run:** The view reframes; speed and position do not change
- **Restart pressed during an animation:** Skips the burn-out animation and restarts at once
- **Saved data missing, corrupt or blocked:** Starts with defaults and plays normally; settings says scores will not be kept
- **Score or difficulty at its maximum:** Speed holds at 14 m/s; the Hush holds at 0.6 s per s, or 1.2 with the flame away
- **The flame is thrown and no lamp is in range:** It lands on the roof ahead, burns 3 s and can still be picked up

## Acceptance Criteria

- [ ] A new player understands the goal within 10 seconds, without a text wall
- [ ] Retry returns control within 100 ms
- [ ] Ten runs that light no lamps, throw nothing and never fall all end between 25 and 40 s
- [ ] No gap exceeds its formula across 10,000 seeded roofs, with and without the flame
- [ ] The flame leaves the lantern within one frame of the input
- [ ] First-time players throw the flame within 30 s without being told twice
