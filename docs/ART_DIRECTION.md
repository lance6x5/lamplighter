# Lamplighter: Art Direction

**Status**: Approved 2026-12-24

**Changed in Phase 3, waiting for the user's OK:**

- No focus-blur pass. The approved mockup did not use it, and it costs phones the most.
- The houses you run on have flat slate tops with steep slate sides, so the safe surface is always clear.
- When the Hush catches Wren, the dark closes in from the near edge; when the flame dies, it shrinks to smoke. The camera does not turn around.
- When frames drop, rain thins before the moon's shadows go, because shadows show the gaps.
- The street you lit is a drawn map over the view from above.

Gate B: no rendering code until this is approved. See [style-frame.html](style-frame.html) for the look in motion. It is a mockup for approval; none of it moves into `src/`.

## Visual Theme

- **In one sentence:** A real port city at midnight in the rain, lit only where you have been.
- **Mood:** Hushed, brave, warm
- **References:** Photographs of Victorian streets after rain; Atkinson Grimshaw's moonlit docks for fog and wet light; stage lighting with one warm key and one cold fill
- **Avoid:** Purple fantasy skyline, neon, a cute mascot, clean plastic surfaces
- **Shape language:** Wren is a narrow figure with one wide shape, the cloak. Threats are tall, hooded and carry no light. Roofs are all slopes; anything flat is safe.

## Color Palette

Six key colors. Lights, characters, effects and HUD use only these. Real materials vary around them as light falls on them, and no new hue is added.

- **Background**
  - Hex: `#0B1422`
  - Used for: The darkest areas
- **Midground**
  - Hex: `#34466A`
  - Used for: Fog, slate and sky at distance
  - Contrast against background: 2.0:1, low on purpose
- **Foreground**
  - Hex: `#EDE4D3`
  - Used for: Text, moonlit edges
  - Contrast against background: 14.6:1
- **Interactive / danger**
  - Hex: `#A98BFF`
  - Used for: Snuffers' eyes, the Hush's leading edge
  - Contrast against background: 6.9:1
- **Accent / reward**
  - Hex: `#FFB452`
  - Used for: Flame, lit lamps, windows
  - Contrast against background: 10.5:1
- **Oxblood**
  - Hex: `#B4483A`
  - Used for: Wren's cloak, brick in lamp light
  - Contrast against background: 3.5:1

- Danger and reward also differ in shape or motion, never in color alone.
- Squint test: in a blurred grayscale screenshot, the player and threats still stand out.

## Layering & Atmosphere

- **Sky**
  - Content: Moving clouds lit by a full moon
  - Treatment: Shader; one draw
- **City**
  - Content: Domes and spires dissolving in fog
  - Depth: true 3D
  - Treatment: Plain shapes; the fog carries the depth
- **Play field**
  - Content: Houses, walkways, lamps
  - Depth: true 3D
  - Treatment: Full materials and shadows
- **Air**
  - Content: Rain, chimney smoke, sparks
  - Depth: true 3D
  - Treatment: Instanced
- **Screen**
  - Content: Vignette that tightens as flame drops, fine film grain
  - Depth: fixed
  - Treatment: The light itself is the flame meter

- **Light:** A cold moon from behind and ahead, so every wet roof has a bright edge. Each lit lamp adds one warm light; the nearest three cast on the scene and one casts shadows.
- **Ambient motion:** Clouds cross the moon; gutters drip; windows light one by one after a lamp does
- **Texture:** All surfaces share one procedural set: color, bump and wetness come from the same height map

## 3D Rendering Style

- **Method:** WebGL through Three.js (MIT license), kept in the repo at `vendor/three/` so the game has no build step and no outside server. Models are built in code; no downloaded 3D files.
- **Realism means:** believable proportions, physically based materials, one clear light source, and wear on everything. It does not mean photographs or scanned people.
- **Faces:** covered or too far to read, by design. Hood, helmet or window. Character comes from posture and movement.
- **Camera:** Behind and above Wren, 50° lens on desktop and wider on phones. It drops lower at speed and turns to follow a thrown flame.
- **Scale:** Wren is 1.75 m tall; houses are 13-16 m; street width 16 m
- **Finish:** filmic tone mapping, soft glow on real light sources only, light grain

- **Slate roofs**
  - Look: Wet, dark, overlapping tiles with moss
  - Roughness: 0.24-0.6, shiniest where rain runs
- **Brick**
  - Look: Uneven, sooty, mortar set back
  - Roughness: 0.7-0.95
- **Timber walkways**
  - Look: Worn planks, slightly out of line
  - Roughness: 0.35-0.8, wet on top
- **Cloak**
  - Look: Heavy wool that hangs, folds and fills with air
  - Roughness: 0.8-1
- **Lamps**
  - Look: Painted iron, thin glass, a real flame shape
  - Roughness: 0.3-0.6

**Performance budget** (measured on a desktop Radeon RX 6700 XT: 117 draw calls and 58,000 triangles at 60 FPS; not yet run on a real phone)

| | Desktop | Phone |
|---|---|---|
| Draw calls | 400 | 150 |
| Triangles | 900,000 | 250,000 |
| Shadow maps | 2 at 2048 px | 1 at 1024 px |
| Pixel ratio | up to 1.5 | up to 1.25 |
| Glow pass | on | on |

- Repeated objects are instanced or merged, and textures are generated once at load.
- If frames drop below 50 FPS for 2 s, quality steps down in this order: lamp shadows, rain and moon shadow detail, all shadows, pixel ratio. The rules of the game never change.
- Without WebGL, the page says so in plain words.

## Typography

- **Display**
  - Font: Almendra
  - Weight and size: 700, 176 px title
  - Source and license: Google Fonts, SIL Open Font License; self-host in `assets/fonts/`
- **HUD**
  - Font: Alegreya Sans
  - Weight and size: 700, 28 px, tabular numbers
  - Source and license: Google Fonts, SIL Open Font License; self-host in `assets/fonts/`

## Animation/Juice Spec

- **Direction of the world:** Forward, into the city. Only the Hush comes from behind, so anything entering from the screen's near edge means danger.
- **Cause first:** every reaction starts on the frame that causes it, never shortly after.
- **Weight:** heavy things recoil slowly and small ones snap.
- **Stillness:** a short pause sits between the biggest action and its result.
- **No idle wobble:** nothing bobs or pulses unless it tells the player something.
- **Trails:** blur and echoes follow real speed, and are gone when motion stops.
- **Glow:** at most 45% opacity, darker and richer than the thing it surrounds.

- **Jump**
  - Motion: Knees drive up, cloak fills, water kicks off the boots
  - Particles: 6 drops
- **Throw**
  - Motion: The lantern snaps forward; the world cools as light leaves
  - Particles: 12 sparks along the arc
- **Light a lamp**
  - Motion: Flame catches, glass flares, roofs warm outward
  - Shake: 2 px, 80 ms
  - Hit-stop: 50 ms
  - Particles: 14 sparks
  - Popup: +score, rises and fades
- **Catch the flame**
  - Motion: Lantern swings back; warm light returns in 120 ms
  - Hit-stop: 30 ms
  - Particles: 8 sparks
- **Missed roof**
  - Motion: The line bends and throws Wren up
  - Shake: 6 px, 180 ms
  - Hit-stop: 80 ms
  - Particles: water and slate chips
  - Popup: -25 beside the flame
- **Great Lamp**
  - Motion: 0.6 s of stillness, then light sweeps the whole quarter
  - Shake: 3 px, 300 ms
  - Hit-stop: 120 ms
  - Particles: sparks over every roof
- **Loss**
  - Motion: The flame shrinks to a point, 0.4 s of stillness, then dark
  - Hit-stop: 150 ms
  - Particles: one thread of smoke

- **Between screens:** The flame. On the title it burns in the lantern; starting carries it onto the roof, and on game over it is the retry button. No crossfades.
- **UI transitions:** 150-250 ms, fast start and soft stop; they never delay a retry
- **Reduced motion:** no shake, flashes, slow motion or camera swing; fades replace movement

These motion rules adapt HeyGen's Apache-2.0 `hyperframes-animation` and `motion-doctrine` skills from scripted video to interactive play.

## Screens

- **Title:** Wren on the walkway, back turned, lantern raised over the dark city
- **Pause:** Rain hangs still; the menu is painted on a shop sign
- **Settings:** Volume is the height of a lamp flame
- **Game over:** The street you lit, seen from above
