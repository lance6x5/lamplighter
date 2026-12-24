# Lamplighter: Audio Spec

**Status**: Draft, waiting for approval

All sound is synthesized with the Web Audio API.

## Direction

- **Sound world:** Glass, brass, breath and wind down an empty street
- **Key and scale:** D Dorian; tonal sounds stay in it
- **Avoid:** Chiptune, cinematic drums
- **Sound that informs:** The dark is heard as wind losing its high end, matched by the screen's left edge going black.

## SFX Map

| Event | Synthesis | Pitch | Length | Gain | Variation |
|---|---|---|---|---|---|
| UI click | Struck glass: sine plus 2.7x partial | D5 | 60 ms | 0.18 | none |
| Action: jump | Band-passed noise puff | 600 Hz falling | 90 ms | 0.22 | ±6% filter |
| Action: glide | Looped soft noise, low-pass opens with speed | 400-900 Hz | while held | 0.12 | follows speed |
| Hit: missed roof | Low thud plus flapping noise | D2 | 220 ms | 0.45 | none |
| Reward: lamp lit | Gas whoomp, then a two-note bell | next note of D Dorian | 320 ms | 0.40 | climbs with streak |
| Ambient bed | Wind noise and a fifth drone | D2 + A2 | loop | 0.07 | darkens as the dark nears |
| Win sting: new best | Five bells rising | D-F-A-C-D | 1.4 s | 0.45 | none |
| Fail sting | Flame gutter: noise with falling flutter | falls to 80 Hz | 0.9 s | 0.45 | none |

## Mix and Behavior

- **Routing:** SFX and ambient buses -> master gain -> compressor -> output
- **Unlock:** create or resume the `AudioContext` on the first user gesture
- **Clicks:** every sound has a short attack and release; none starts or stops dead
- **Voice limit:** 16; the oldest quiet sound is dropped first
- **Pause or hidden tab:** the ambient bed fades out and SFX stop
- **Settings:** volume and mute persist between visits
- **No sound-only information:** each cue has a visual match
