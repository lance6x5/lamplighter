/** The five districts. `planned` lists GDD features that are not built yet. */
export const DISTRICTS = Object.freeze([
  { name: 'The Lanes', base: 7.2, length: 800, gap: [0.45, 0.85], emberEvery: 10, planned: [] },
  { name: 'Old Market', base: 7.8, length: 860, gap: [0.55, 0.92], emberEvery: 10, planned: ['awnings'] },
  { name: 'Cathedral Row', base: 8.4, length: 920, gap: [0.6, 0.95], emberEvery: 11, planned: ['snuffers', 'wet slate'] },
  { name: 'The Docks', base: 9, length: 980, gap: [0.65, 1], emberEvery: 11, planned: ['cranes', 'crosswinds'] },
  { name: 'Bell Hill', base: 10.2, length: 1080, gap: [0.7, 1], emberEvery: 12, planned: ['collapsing roofs'] },
]);
