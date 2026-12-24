/** Every gameplay number. Distances in meters, times in seconds, flame from 0 to 100. */
export const TUNING = Object.freeze({
  dt: 1 / 120,
  speedMax: 14, speedPerLamp: 0.2, speedPower: 0.8, accel: 3,
  steer: 5, jump: 6.2, gravity: 18, glideFall: 1.1,
  buffer: 0.1, coyote: 0.08, edgeForgive: 0.3, mantle: 0.35,
  gapSafety: 0.8, airGlide: 1.3, airPlain: 0.69, riseMax: 0.6, dropMax: 0.8,
  flameStart: 100, flameMax: 100, drain: 2, lampCost: 12, pierceCost: 6, ember: 6, fallCost: 25, expireCost: 20,
  throwRange: 22, throwAngle: 6, autoAngle: 40, flameSpeed: 34, flameWait: 3, passed: 3, emptyThrow: 14,
  lampReach: 1.5, catchReach: 1.95, emberReach: 1.2,
  hushStart: 8, hushMax: 8, hushBase: 0.25, hushGrow: 0.003, hushCap: 0.6, hushAway: 2, hushPerLamp: 1.2,
  lampScore: 10, streakStep: 0.1,
  fallDepth: 2.5, rescueTime: 0.6,
  lookAhead: 80, roofWidth: 7, plankWidth: 1.4, climb: 80, climbRise: 6, squareEvery: 260,
});
