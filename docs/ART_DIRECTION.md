# [Game Title]: Art Direction

**Status**: Draft | Approved by [name] on [date]

Gate B: no rendering code until this is approved. Replace every `[...]`.

## Visual Theme

- **In one sentence:** [a place, a time of day, a material]
- **Mood:** [three words]
- **References:** [what to borrow from each, not just names]
- **Avoid:** [the generic version of this game]
- **Shape language:** [player shapes vs. threat shapes, readable in silhouette]

## Color Palette

Use 4-6 colors, and no others. Tints come from opacity or lighting on these.

| Role | Hex | Used for | Contrast against background |
|---|---|---|---|
| Background | `#______` | [...] | n/a |
| Midground | `#______` | [...] | [low on purpose] |
| Foreground | `#______` | [player, platforms, text] | [at least 4.5:1] |
| Interactive / danger | `#______` | [...] | [at least 3:1] |
| Accent / reward | `#______` | [...] | [at least 3:1] |
| [optional sixth] | `#______` | [...] | [...] |

- Danger and reward also differ in shape or motion, never in color alone.
- Squint test: in a blurred grayscale screenshot, the player and threats still stand out.

## Layering & Atmosphere

| Layer, back to front | Content | Parallax | Treatment |
|---|---|---|---|
| Sky / far | [...] | [0.1] | [gradient plus noise] |
| Midground | [...] | [0.4] | [...] |
| Play field | [...] | 1.0 | [brightest contrast] |
| Foreground | [...] | [1.3] | [dark, blurred, never hides play] |
| Overlay | [vignette, grain] | fixed | [...] |

- **Light:** [direction, color, what glows, how shadows fall]
- **Ambient motion:** [dust, rain, embers: how many, how fast]
- **Texture:** [which procedural noise goes on which surface]

## Sprite/Procedural Rendering Style

- **Method:** [SVG | procedural Canvas | pixel art; choose one]
- **Line and edge:** [weight, color, corner radius]
- **Shading:** [number of tones, light direction]
- **Scale:** [player height in logical pixels; pixel-art grid if used]
- **Performance:** [textures drawn once to an offscreen canvas, then reused]

## Typography

| Use | Font | Weight and size | Source and license |
|---|---|---|---|
| Display | [...] | [...] | [self-hosted in `assets/fonts/`] |
| HUD | [readable at a glance, tabular numbers] | [...] | [...] |

No system defaults, unless this is intentionally retro pixel art.

## Animation/Juice Spec

Starting points, to be tuned by play.

| Moment | Motion | Shake | Hit-stop | Particles | Popup |
|---|---|---|---|---|---|
| Main action | [squash 0.9, 80 ms] | none | none | [...] | none |
| Light hit | [...] | [2 px, 80 ms] | [30 ms] | [6] | [...] |
| Heavy hit | [...] | [6 px, 180 ms] | [80 ms] | [20] | [...] |
| Reward | [...] | none | none | [...] | [+score, rises and fades] |
| Loss | [...] | [8 px, 300 ms] | [150 ms] | [...] | none |

- **UI transitions:** [150-250 ms, ease-out in, ease-in out]; they never delay a retry
- **Reduced motion:** no shake, flashes or parallax; fades replace movement

## Screens

Title, pause, settings and game over use this palette, type and texture.

| Screen | How it belongs to the game world |
|---|---|
| Title | [...] |
| Pause | [...] |
| Settings | [...] |
| Game over | [...] |
