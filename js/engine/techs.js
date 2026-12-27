// Technology tiles (Mark, 2026-12-23). One copy of each, so it's a race.
// Completing a row lets you take any tile still available.

import { BUILDING_NAMES, GOOD_NAMES, GOODS } from '../data/map.js';
// One unit of each good, for tile texts.
const GOOD_UNIT = { G: 'sack of grain', T: 'bale of textiles', I: 'bar of iron', H: 'horse', C: 'cedar log', P: 'ingot of copper' };

export const TECH_GROUPS = [
  { id: 'dice', name: 'Dice' },
  { id: 'points', name: 'Points' },
  { id: 'silver', name: 'Silver' },
  { id: 'discount', name: 'Building discounts' },
  { id: 'boost', name: 'Production boosts' },
  { id: 'connect', name: 'Connections' },
];

export const TECHS = [
  { id: 'setdie', group: 'dice', name: 'Diviner', text: 'Once per turn, set one unused die to any value.' },
  { id: 'nudge', group: 'dice', name: 'Astrologer', text: 'Once per turn, turn one unused die up or down by 1 (6 and 1 wrap round).' },
  { id: 'reroll', group: 'dice', name: 'Extispicy', text: 'Once per turn, re-roll one unused die.' },
  { id: 'extradie', group: 'dice', name: 'Second sight', text: 'Roll one extra die each turn: use 4 of your 6 dice, then pass on 1 of the 2 left.' },
  { id: 'pts5', group: 'points', name: 'Royal favour (5)', text: 'Score 5 points now.', points: 5 },
  { id: 'pts4', group: 'points', name: 'Royal favour (4)', text: 'Score 4 points now.', points: 4 },
  { id: 'pts3', group: 'points', name: 'Royal favour (3)', text: 'Score 3 points now.', points: 3 },
  { id: 'pts2', group: 'points', name: 'Royal favour (2)', text: 'Score 2 points now.', points: 2 },
  // One-time silver, to help a player out of a pinch early on (Mark, 2026-12-26: 6, 8, 10 and 12).
  ...[12, 10, 8, 6].map((n) => ({ id: 'sv' + n, group: 'silver', name: `Tribute (${n})`, text: `Gain ${n} silver now.`, silver: n })),
  ...GOODS.map((g) => ({ id: 'd' + g, group: 'discount', good: g, name: `${BUILDING_NAMES[g]} builders`, text: `Your ${BUILDING_NAMES[g].toLowerCase().replace(/s?$/, 's')} need one fewer good (so level 1 and 2 ones are free).` })),
  ...GOODS.map((g) => ({ id: 'x' + g, group: 'boost', good: g, name: `${GOOD_NAMES[g]} trade`, text: `+1 silver for each ${GOOD_UNIT[g]} your buildings sell.` })),
  { id: 'dual', group: 'connect', name: 'Road gangs', text: 'When you connect, you may build a second connection in the other die’s region (paid in full).' },
  { id: 'sealanes', group: 'connect', name: 'Phoenician pilots', text: 'You may build sea lanes and river routes.' },
  { id: 'cheaproad', group: 'connect', name: 'Royal road', text: 'Your connections need one fewer good.' },
  { id: 'waystation', group: 'connect', name: 'Way stations', text: 'Your connections cost 3 silver less, but never under 2.' }, // (Mark, 2026-12-27)
  { id: 'borrow', group: 'connect', name: 'Caravan treaty', text: 'For longest route, one other player’s connection counts as yours too (the one that helps you most).' },
];

export const TECH_BY_ID = Object.fromEntries(TECHS.map((t) => [t.id, t]));
