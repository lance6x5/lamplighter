/** The GDD's formulas, as pure functions. */

/** Running speed after `lamps` lamps in a district. */
export const speed = (T, district, lamps) => Math.min(T.speedMax, district.base + T.speedPerLamp * lamps ** T.speedPower);

/** Seconds from take-off to landing on a roof `rise` higher, with or without the glide. */
export function airtime(T, rise, glide) {
  const up = T.jump / T.gravity, drop = (T.jump * T.jump) / (2 * T.gravity) - rise;
  if (drop < 0) return 0;
  const capDrop = (T.glideFall * T.glideFall) / (2 * T.gravity);
  if (!glide || drop <= capDrop) return up + Math.sqrt((2 * drop) / T.gravity);
  return up + T.glideFall / T.gravity + (drop - capDrop) / T.glideFall;
}

/** Widest fair gap at speed `v`. Lower roofs earn no extra distance. */
export const maxGap = (T, v, rise, glide) => T.gapSafety * v * Math.min(glide ? T.airGlide : T.airPlain, airtime(T, rise, glide));

/** How many seconds of lead the Hush gains each second. */
export const hushRate = (T, t, away) => Math.min(T.hushCap, T.hushBase + T.hushGrow * t) * (away ? T.hushAway : 1);
