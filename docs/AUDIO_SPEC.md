# Lamplighter: Audio Spec

**Status**: Approved 2026-12-24

All sound is synthesized with the Web Audio API.

## Direction

- **Sound world:** Rain on slate, glass, iron, breath and wind
- **Key and scale:** D Dorian; tonal sounds stay in it
- **Avoid:** Chiptune, cinematic drums
- **Sound that informs:** The Hush is heard as the rain losing its high end behind you, matched by black fog at the screen's near edge.

## SFX Map

- **UI click**
  - Synthesis: Struck glass: sine plus 2.7x partial
  - Pitch: D5
  - Length: 60 ms
  - Gain: 0.18
- **Action: jump**
  - Synthesis: Band-passed noise puff
  - Pitch: 600 Hz falling
  - Length: 90 ms
  - Gain: 0.22
  - Variation: ±6% filter
- **Action: glide**
  - Synthesis: Looped soft noise, low-pass opens with speed
  - Pitch: 400-900 Hz
  - Length: while held
  - Gain: 0.12
  - Variation: follows speed
- **Action: throw**
  - Synthesis: Rushing flame, falling pitch
  - Pitch: 900 to 300 Hz
  - Length: 240 ms
  - Gain: 0.30
  - Variation: follows distance
- **Reward: catch**
  - Synthesis: Glass ring and a breath of flame
  - Pitch: A4
  - Length: 180 ms
  - Gain: 0.32
- **Hit: missed roof**
  - Synthesis: Low thud plus flapping noise
  - Pitch: D2
  - Length: 220 ms
  - Gain: 0.45
- **Reward: lamp lit**
  - Synthesis: Gas whoomp, then a two-note bell
  - Pitch: next note of D Dorian
  - Length: 320 ms
  - Gain: 0.40
  - Variation: climbs with streak
- **Ambient bed**
  - Synthesis: Wind noise and a fifth drone
  - Pitch: D2 + A2
  - Length: loop
  - Gain: 0.07
  - Variation: darkens as the dark nears
- **Win sting: new best**
  - Synthesis: Five bells rising
  - Pitch: D-F-A-C-D
  - Length: 1.4 s
  - Gain: 0.45
- **Fail sting**
  - Synthesis: Flame gutter: noise with falling flutter
  - Pitch: falls to 80 Hz
  - Length: 0.9 s
  - Gain: 0.45

**Added in Phase 4, waiting for the user's OK.** All synthesized, all in D Dorian where tonal:

- **Awning bounce:** a rising boing with a puff of cloth
- **Crate or Snuffer hit:** a dull low thud
- **Snuffer destroyed:** a falling hiss, then two glass notes
- **Lamp put out:** a falling breath
- **Bell-ringer:** one struck bell with long partials
- **Skylight:** two quick glass notes
- **Cracked roof:** a low rumble with three dry clicks
- **Wind:** the ambient wind rises in pitch and volume with each gust

## Mix and Behavior

- **Routing:** SFX and ambient buses -> master gain -> compressor -> output
- **Unlock:** create or resume the `AudioContext` on the first user gesture
- **Clicks:** every sound has a short attack and release; none starts or stops dead
- **Voice limit:** 16; the oldest quiet sound is dropped first
- **Pause or hidden tab:** the ambient bed fades out and SFX stop
- **Settings:** volume and mute persist between visits
- **No sound-only information:** each cue has a visual match
