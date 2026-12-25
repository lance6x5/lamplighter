const DORIAN = [0, 2, 3, 5, 7, 9, 10], D2 = 73.42;
/** The nth note of D Dorian, counted from D2. */
const note = n => D2 * 2 ** ((DORIAN[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12);

/** All sound, made in the browser. Nothing plays before the first key, click or touch. */
export function createAudio() {
  let ctx, master, ear, fx, bed, hiss, rainTone, windTone, windGain, glide, glideTone, volume = 0.7, muted = false, live = [];

  function start() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor();
    master = ctx.createGain(); fx = ctx.createGain(); bed = ctx.createGain();
    master.gain.value = 0; bed.gain.value = 0;
    fx.connect(master); bed.connect(master); master.connect(squash).connect(ctx.destination);
    ear = ctx.createAnalyser(); squash.connect(ear);
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const loop = (type, hz, gain, to) => { const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = hiss; src.loop = true; f.type = type; f.frequency.value = hz; g.gain.value = gain; src.connect(f).connect(g).connect(to); src.start(0, Math.random()); return [f, g]; };
    const swell = (param, hz, depth) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; o.connect(g).connect(param); o.start(); };
    // Rain has no pitch: each drop is a tiny burst of dulled noise, over soft pink noise. Pure tones here sound like beeps, white noise like static.
    const rain = (seconds, perSecond, wash) => {
      const rate = ctx.sampleRate, size = Math.floor(rate * seconds), edge = Math.floor(rate * 0.2), b = ctx.createBuffer(2, size, rate), s = ctx.createBufferSource();
      for (let c = 0; c < 2; c++) {
        const out = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0;
        const pink = Float32Array.from({ length: size + edge }, () => { const w = Math.random() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; return (b0 + b1 + b2 + w * 0.1848) * 0.2 * wash; });
        for (let i = 0; i < size; i++) { const k = Math.min(1, i / edge); out[i] = pink[i] * k + (k < 1 ? pink[size + i] * (1 - k) : 0); } // the end runs smoothly into the start
        for (let n = 0; n < perSecond * seconds; n++) {
          const from = Math.floor(Math.random() * size), ring = 0.002 + Math.random() * 0.006, loud = 0.08 + 0.92 * Math.random() ** 5, dull = 1 - Math.exp(-2 * Math.PI * (500 + Math.random() * 2200) / rate); let y = 0, z = 0;
          for (let k = 0, end = Math.floor(ring * 6 * rate); k < end; k++) { const t = k / rate; y += dull * (Math.random() * 2 - 1 - y); z += dull * (y - z); out[(from + k) % size] += z * 2.2 * loud * Math.min(1, t / 0.0008) * Math.exp(-t / ring); }
        }
      }
      s.buffer = b; s.loop = true; return s;
    };
    rainTone = ctx.createBiquadFilter(); rainTone.type = 'lowpass'; rainTone.Q.value = 0.3; rainTone.frequency.value = 5000;
    const rainGain = ctx.createGain(), fall = rain(9, 90, 0.1); rainGain.gain.value = 0.42; fall.connect(rainTone).connect(rainGain).connect(bed); fall.start(); swell(rainGain.gain, 0.09, 0.084);
    [windTone, windGain] = loop('bandpass', 230, 0.05, bed); swell(windGain.gain, 0.11, 0.02);
    glide = ctx.createGain(); glide.gain.value = 0; glide.connect(fx);
    [glideTone] = loop('lowpass', 400, 0.7, glide);
    // Quiet low notes, each swelling at its own pace.
    for (const [n, level, pace] of [[0, 0.045, 0.05], [4, 0.026, 0.07], [7, 0.014, 0.09]]) for (const off of [-2, 2]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = note(n); o.detune.value = off; g.gain.value = level; swell(g.gain, pace, level * 0.4); o.connect(g).connect(bed); o.start(); }
    level();
  }
  const level = () => { if (ctx) master.gain.setTargetAtTime(muted ? 0 : volume * volume * 1.4, ctx.currentTime, 0.03); };

  /** Ends a voice early without a click, also one that has not started yet. */
  function fade(v) {
    const t = ctx.currentTime, g = v.g.gain;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
    g.setTargetAtTime(0, t, 0.015);
    v.source.stop(t + 0.1);
  }

  /** One sound shape: quick attack, smooth end. At 16 voices the oldest is dropped. */
  function voice(source, at, length, gain, attack = 0.006) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    source.start(at, source.buffer ? Math.random() : undefined); source.stop(at + length + 0.02);
    const v = { g, source };
    live.push(v);
    source.onended = () => { live = live.filter(o => o !== v); g.disconnect(); };
    if (live.length > 16) fade(live.shift());
    g.connect(fx);
    return g;
  }
  function tone(hz, length, gain, { type = 'sine', to = hz, wait = 0, attack } = {}) {
    const at = ctx.currentTime + wait, o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(hz, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(voice(o, at, length, gain, attack));
  }
  function puff(hz, length, gain, { to = hz, type = 'bandpass', q = 1, wait = 0, attack } = {}) {
    const at = ctx.currentTime + wait, src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    src.buffer = hiss; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, at); f.frequency.exponentialRampToValueAtTime(to, at + length);
    src.connect(f).connect(voice(src, at, length, gain, attack));
  }
  // A soft wooden-bar note, an octave down: a bare high sine is a beep.
  const glass = (hz, length, gain, wait = 0) => { tone(hz / 2, length * 1.5 + 0.08, gain * 0.9, { wait, attack: 0.008 }); tone(hz * 1.97, 0.05, gain * 0.1, { wait }); puff(900, 0.03, gain * 0.25, { to: 400, type: 'lowpass', wait }); };
  const vary = k => 1 + (Math.random() - 0.5) * 2 * k;

  const sounds = {
    click: () => glass(note(21), 0.06, 0.18),
    jump: () => puff(620 * vary(0.08), 0.12, 0.2, { to: 240, type: 'lowpass', attack: 0.02 }),
    land: () => puff(300 * vary(0.1), 0.07, 0.16, { to: 140, type: 'lowpass' }),
    throw: ({ far = 0.5 }) => puff(1000, 0.24 + far * 0.08, 0.26, { to: 260, type: 'lowpass', attack: 0.04 }),
    catch: () => { glass(note(18), 0.18, 0.26); puff(700, 0.16, 0.16, { to: 1400 }); },
    ember: () => glass(note(25), 0.05, 0.07),
    fall: () => { tone(D2, 0.22, 0.45, { to: 50 }); for (let i = 0; i < 4; i++) puff(500, 0.05, 0.16, { wait: 0.05 + i * 0.05 }); },
    lamp: ({ row = 1 }) => { const n = 14 + (row - 1) % 14; puff(240, 0.2, 0.34, { to: 900, type: 'lowpass' }); glass(note(n), 0.32, 0.26, 0.03); glass(note(n + 4), 0.3, 0.18, 0.1); },
    bounce: () => { tone(note(3), 0.22, 0.4, { to: note(10) }); puff(400, 0.1, 0.24, { to: 1200 }); },
    hurt: () => { tone(95, 0.2, 0.45, { to: 48, type: 'triangle' }); puff(420, 0.14, 0.3, { to: 120, type: 'lowpass' }); },
    banish: () => { puff(1800, 0.45, 0.28, { to: 200 }); glass(note(23), 0.4, 0.2, 0.05); glass(note(25), 0.4, 0.16, 0.12); },
    snuff: () => { puff(1600, 0.35, 0.3, { to: 140 }); tone(note(8), 0.4, 0.14, { to: note(4) }); },
    bell: () => { for (const [k, g, l] of [[1, 0.3, 1.8], [2.01, 0.16, 1.2], [2.8, 0.1, 0.8], [4.1, 0.05, 0.5]]) tone(note(7) * k, l, g); },
    skylight: () => { glass(note(18), 0.4, 0.2); glass(note(22), 0.4, 0.16, 0.08); },
    crack: () => { puff(140, 0.7, 0.5, { to: 60, type: 'lowpass' }); for (let i = 0; i < 3; i++) puff(1400, 0.04, 0.24, { wait: i * 0.07 }); },
    expire: () => puff(500, 0.3, 0.26, { to: 120 }),
    won: () => { puff(160, 1.2, 0.4, { to: 1400, type: 'lowpass', attack: 0.2 }); [14, 16, 18, 20, 21].forEach((n, i) => glass(note(n), 0.9, 0.24, 0.1 + i * 0.14)); },
    best: () => [21, 23, 25, 27, 28].forEach((n, i) => glass(note(n), 0.7, 0.18, i * 0.14)),
    lost: () => { for (let i = 0; i < 7; i++) puff(700 / (1 + i * 0.6), 0.12, 0.3 * (1 - i * 0.1), { to: 80 + 200 / (1 + i), wait: i * 0.11 * (1 + i * 0.05) }); tone(150, 0.9, 0.18, { to: 80 }); },
  };

  return {
    /** Call from a key, click or touch. */
    unlock() { try { if (!ctx) start(); if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); } catch { ctx = null; } },
    /** Plays a sound by name. Unknown names are ignored. */
    play(name, options = {}) { if (ctx?.state === 'running') sounds[name]?.(options); },
    /** Follows the run: rain turns dull as the dark nears, and the cloak hums in a glide. */
    follow(state, on) {
      if (!ctx) return;
      const t = ctx.currentTime, near = Math.max(0, Math.min(1, state.hush / 6)), gliding = on && state.status === 'running' && state.p.gliding;
      bed.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.4 : 0.12);
      rainTone.frequency.setTargetAtTime(300 + 4700 * near ** 1.6, t, 0.15);
      windTone.frequency.setTargetAtTime(160 + state.v * 8 + Math.abs(state.wind) * 170, t, 0.3);
      windGain.gain.setTargetAtTime(0.05 + Math.abs(state.wind) * 0.15, t, 0.2);
      glide.gain.setTargetAtTime(gliding ? 0.12 : 0, t, 0.05);
      glideTone.frequency.setTargetAtTime(400 + (state.v - 7) / 7 * 500, t, 0.1);
    },
    /** Ends effects at once, for a pause or a hidden tab. */
    hush() { live.forEach(fade); live = []; if (ctx) { glide.gain.setTargetAtTime(0, ctx.currentTime, 0.02); bed.gain.setTargetAtTime(0, ctx.currentTime, 0.12); } },
    set(settings) { volume = settings.volume; muted = settings.muted; level(); },
    /** The loudest sample right now, for tests. */
    get loudness() { if (!ear) return 0; const d = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(d); return d.reduce((m, v) => Math.max(m, Math.abs(v)), 0); },
    get state() { return ctx?.state ?? 'none'; },
  };
}
