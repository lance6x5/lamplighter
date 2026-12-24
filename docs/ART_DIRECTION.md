# Lamplighter: Art Direction

**Status**: Draft, waiting for approval

Gate B: no rendering code until this is approved. See [style-frame.html](style-frame.html)
for the look in motion. It is a mockup for approval; none of it moves into `src/`.

## Visual Theme

- **In one sentence:** A tall crooked city at midnight in deep fog, lit only where you have been.
- **Mood:** Hushed, brave, warm
- **References:** Aquatint etchings for grainy fog; Lotte Reiniger's cut-paper films for black silhouettes with one light behind them; gas-lamp glass for the bloom
- **Avoid:** Generic purple dusk skyline, neon signs, a cute mascot with a lantern
- **Shape language:** The lamplighter is a slim dark figure under a pale domed cloak, always holding a bright lantern. Threats are ragged, wide and carry no light.

## Color Palette

Six colors, and no others. Tints come from opacity or lighting on these.

| Role | Hex | Used for | Contrast against background |
|---|---|---|---|
| Background | `#0B1230` | The darkest areas | n/a |
| Midground | `#2A3A6B` | Far rooftops, fog bands | 1.7:1, low on purpose |
| Foreground | `#E9E2CF` | Text, roof edges in light, the cloak's lining | 14.2:1 |
| Interactive / danger | `#9B7BE8` | Snuffers and the leading edge of the dark | 5.6:1 |
| Accent / reward | `#FFB13D` | Flame, lit lamps, score | 10.2:1 |
| Ember | `#E2622B` | Low flame, sparks, lamp falloff | 5.3:1 |

- Danger and reward also differ in shape or motion, never in color alone.
- Squint test: in a blurred grayscale screenshot, the player and threats still stand out.

## Layering & Atmosphere

| Layer, back to front | Content | Parallax | Treatment |
|---|---|---|---|
| Sky / far | Fog gradient, faint moon smear | 0.08 | Grain at 5% |
| Midground | Two rows of leaning rooftops and chimneys | 0.25 and 0.5 | Lighter with distance |
| Play field | Roofs, lamps, embers | 1.0 | Near-black shapes rimmed by lamp light |
| Foreground | Passing chimneys and wires | 1.4 | Blurred, below the player's line |
| Overlay | Vignette that tightens as flame drops, grain | fixed | The flame meter is the light itself |

- **Light:** Only fire gives light. Each lit lamp throws a warm cone downward and rims nearby roof edges; the player's glow radius equals remaining flame.
- **Ambient motion:** Fog bands drift against the run; 20 embers rise from lit lamps
- **Texture:** Aquatint noise on sky and fog; vertical scratches on roofs

## Sprite/Procedural Rendering Style

- **Method:** Procedural Canvas silhouettes
- **Line and edge:** No outlines; a 2 px warm rim on edges facing light
- **Shading:** Two tones plus rim
- **Scale:** Player 64 px tall at 1280x720
- **Performance:** noise and textures are drawn once to an offscreen canvas, then reused

## Typography

| Use | Font | Weight and size | Source and license |
|---|---|---|---|
| Display | Almendra | 700, 176 px title | Google Fonts, SIL Open Font License; self-host in `assets/fonts/` |
| HUD | Alegreya Sans | 700, 28 px, tabular numbers | Google Fonts, SIL Open Font License; self-host in `assets/fonts/` |

## Animation/Juice Spec

- **Direction of the world:** Right. Everything new arrives from the right; only the dark comes from the left, so its direction alone means danger.
- **Cause first:** every reaction starts on the frame that causes it, never shortly after.
- **Weight:** heavy things recoil slowly and small ones snap.
- **Stillness:** a short pause sits between the biggest action and its result.
- **No idle wobble:** nothing bobs or pulses unless it tells the player something.
- **Trails:** blur and echoes follow real speed, and are gone when motion stops.
- **Glow:** at most 45% opacity, darker and richer than the thing it surrounds.

| Moment | Motion | Shake | Hit-stop | Particles | Popup |
|---|---|---|---|---|---|
| Jump | Stretch 1.15 tall, 90 ms | none | none | 6 dust | none |
| Light a lamp | Flare to 1.4, settles in 260 ms | 2 px, 80 ms | 50 ms | 14 sparks | +score, rises and fades |
| Missed roof | Cloak inverts in the updraft | 6 px, 180 ms | 80 ms | 20 ash | -25 beside the flame |
| Streak of 10 | Every lit lamp behind flares in a chain, 40 ms apart | none | none | sparks along the street | street length |
| Loss | Flame shrinks to a point, 0.4 s of stillness, then dark | none | 150 ms | one thread of smoke | none |

- **Between screens:** The flame. On the title it lights the logo; pressing start drops it into the lamplighter's lantern, and on game over it is the retry button. No crossfades.
- **UI transitions:** 150-250 ms, fast start and soft stop; they never delay a retry
- **Reduced motion:** no shake, flashes, slow motion or parallax; fades replace movement

These motion rules adapt HeyGen's Apache-2.0 `hyperframes-animation` and
`motion-doctrine` skills from scripted video to interactive play.

## Screens

| Screen | How it belongs to the game world |
|---|---|
| Title | The flame lights the title from below; the city is dark behind it |
| Pause | Fog closes in; the flame stays lit beside the menu |
| Settings | A lamp post: volume is the height of its flame |
| Game over | Your whole lit street, zoomed out, with its length |
