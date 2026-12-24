# [Game Title]: Audio Spec

**Status**: Draft | Approved by [name] on [date]

All sound is synthesized with the Web Audio API. Replace every `[...]`.

## Direction

- **Sound world:** [materials and space that match the art: glass, wood, static]
- **Key and scale:** [e.g. D minor pentatonic; tonal sounds stay in it]
- **Avoid:** [...]

## SFX Map

| Event | Synthesis | Pitch | Length | Gain | Variation |
|---|---|---|---|---|---|
| UI click | [sine blip] | [...] | [40 ms] | [0.2] | [...] |
| Action | [...] | [...] | [80 ms] | [0.3] | [+/- 5% pitch] |
| Hit | [noise burst, low-pass] | [...] | [120 ms] | [0.5] | [...] |
| Reward | [two-note rise] | [...] | [200 ms] | [0.4] | [climbs with combo] |
| Ambient bed | [filtered noise, slow LFO] | [...] | loop | [0.08] | [follows intensity] |
| Win sting | [...] | [...] | [1.2 s] | [0.5] | none |
| Fail sting | [...] | [...] | [0.8 s] | [0.5] | none |

## Mix and Behavior

- **Routing:** SFX and ambient buses -> master gain -> compressor -> output
- **Unlock:** create or resume the `AudioContext` on the first user gesture
- **Clicks:** every sound has a short attack and release; none starts or stops dead
- **Voice limit:** [16]; the oldest quiet sound is dropped first
- **Pause or hidden tab:** the ambient bed fades out and SFX stop
- **Settings:** volume and mute persist between visits
- **No sound-only information:** each cue has a visual match
