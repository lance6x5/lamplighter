/**
 * The five districts and the endless night.
 * `features` turns on hazards. `helper` is what the neighbor does in every run once the district is lit.
 */
export const DISTRICTS = Object.freeze([
  { name: 'The Lanes', hush: 1, base: 7.2, length: 800, gap: [0.45, 0.85], emberEvery: 10, features: [], helper: 'planks', neighbor: 'The baker', help: 'lays planks twice as wide' },
  { name: 'Old Market', hush: 1.05, base: 7.8, length: 860, gap: [0.55, 0.92], emberEvery: 10, features: ['awnings'], helper: 'bells', neighbor: 'The bell-ringer', help: 'pushes the dark back at every square' },
  { name: 'Cathedral Row', hush: 1.12, base: 8.4, length: 920, gap: [0.6, 0.95], emberEvery: 11, features: ['snuffers', 'slate'], helper: 'skylights', neighbor: 'The chimney sweep', help: 'opens warm skylights that feed your flame' },
  { name: 'The Docks', hush: 1.2, base: 9, length: 980, gap: [0.65, 1], emberEvery: 11, features: ['cranes', 'wind'], helper: 'lines', neighbor: 'The net-mender', help: 'strings stronger lines, so a fall costs 15' },
  { name: 'Bell Hill', hush: 1.32, base: 10.2, length: 1080, gap: [0.7, 1], emberEvery: 12, features: ['cracks', 'slate', 'wind'], helper: null, neighbor: 'Marrow', help: 'keeps the lighthouse burning: the endless night is open' },
  // No Great Lamp. Hazards change every `block` meters, then all come at once.
  { name: 'The Endless Night', hush: 1.1, base: 7.8, length: 1e9, ramp: 2400, gap: [0.5, 1], emberEvery: 10, endless: true, block: 300, features: [], cycle: [[], ['awnings'], ['snuffers', 'slate'], ['cranes', 'wind'], ['cracks'], ['awnings', 'snuffers', 'slate', 'cranes', 'wind', 'cracks']], helper: null },
]);

/** Share of a district's lamps needed for two and three stars. Lighting the Great Lamp gives the first. */
export const STARS = Object.freeze([0.55, 0.85]);

/** Cloaks and the stars that open them. They change looks only. */
export const CLOAKS = Object.freeze([{ name: 'Oxblood', stars: 0 }, { name: 'Slate', stars: 6 }, { name: 'Moonlit wool', stars: 12 }]);
