// Every number the rules have not settled yet. These are PLACEHOLDERS, chosen
// only so a first playtest runs; the settings panel lets you change any of them
// before a game starts.

export const LEVELS = 8;
/** Settings that hold one number per level. */
export const PER_LEVEL = ['buildSilver', 'output', 'buildingPoints', 'buildGoods'];

export const DEFAULT_SETTINGS = Object.freeze({
  // Length
  eras: 6,
  roundsPerEra: 3, // 18 rounds in all (Mark, 2026-12-25; was 4)

  // Dice: roll this many each turn, plus the shared die from the player before you.
  dice: 4,

  // Money
  startingSilver: 20,
  tyreSilver: 28, // Baal of Tyre's starting silver (35 on 2026-12-25; 28 with two more sea lanes, 2026-12-26)
  sellConnected: true, // goods sell at any connected market, owner's choice (Mark, 2026-12-26)
  holdBack: true, // when a region produces, an owner who would pay tolls may keep goods back instead (Mark, 2026-12-27)
  assyriaHomeMultiplier: 1, // Ashurbanipal's home is not doubled (Mark, 2026-12-26)
  egyptSilver: 28, // Psamtik's starting silver (2026-12-26)
  develop: true, // Develop action: skip levels for 1 iron each (Mark, 2026-12-24)
  developRows: true, // skipped levels count towards rows (Mark, 2026-12-24)
  rulers: true, // players draft rulers, last player first: home region doubles majority points, plus a power (Mark, 2026-12-25)
  leadersScoreLater: true, // the first two regions in the scoring order are ones no player's ruler comes from (Mark, 2026-12-25)
  homeEveryEra: false, // test: your home region also scores for you in eras it isn't scheduled
  homeMultiplier: 2, // home region majority points are multiplied by this for its player (only when players have homes)
  incomeAction: 4, // silver for spending a pair of dice on "take silver" instead

  // Market prices
  priceMin: 1,
  priceMax: 15,
  inflation: 0, // rise in every price at the end of each era: off (Mark, 2026-12-24; was 1)

  // Buildings, by level 1 to 8
  buildSilver: [0, 0, 0, 0, 0, 0, 0, 0], // flat fee on top of the goods: none (Mark, 2026-12-22)
  output: [1, 1, 1, 2, 2, 2, 3, 3], // goods produced
  buildingPoints: [0, 2, 3, 4, 6, 9, 12, 15], // scored when built (Mark, 2026-12-26), rising every level; up by half (2026-12-28)
  // Building jobs (2026-12-24, first guesses): each type differs in one way.
  // Points and output by type replace the shared rows above for that type.
  pointsByType: {
    T: [0, 0, 0, 2, 6, 14, 24, 35], // weaving house: nothing early, a lot late (Mark, 2026-12-25: clearly different)
    G: [3, 4, 6, 6, 8, 9, 12, 15], // farm: steady from level 1
    I: [0, 0, 2, 3, 4, 8, 10, 14], // forge: scores a little less when built...
  },
  outputByType: {
    I: [1, 1, 2, 2, 3, 3, 4, 4], // ...but produces more (tuned down from 2-5: it flooded the game with silver)
  },
  forgePoints: 1, // ...and each forge scores this many points whenever it produces (added in tuning)
  lumberDoubleFrom: 6, // a lumber camp at this level or above counts as two buildings for majorities (tuned from 4)
  stablesFreeRoad: [2, 4, 6, 8], // levels at which a stables gives a free road (even levels only, Mark 2026-12-25)
  copperTech: [2, 4, 6], // levels at which a copper mine gives a technology tile (tuned from 3 and 6)
  silverPerPoint: 0, // if set, leftover silver scores 1 point per this many at the end (off by default)
  // How many goods a building needs, levels 1 to 8 (Mark, 2026-12-22: more goods as buildings level up).
  buildGoods: [1, 1, 2, 2, 3, 4, 5, 6],
  // Which goods: taken in this order, starting again from the first when the list runs out.
  // Two goods each, alternating; no building needs iron or horses (Mark, 2026-12-25).
  recipes: { T: ['G', 'C'], H: ['G', 'T'], C: ['P', 'G'], I: ['C', 'P'], G: ['P', 'T'], P: ['C', 'T'] },
  // End-game points for 1st to 4th longest route of your own connections (Mark, 2026-12-23).
  // Tied players share the average of their places, rounded down (Mark, 2026-12-23).
  longestRoute: [15, 10, 5, 0],

  // Connections
  landCost: { silver: 2, goods: ['H'] },
  seaCost: { silver: 3, goods: ['C'] },
  tollLand: 1, // points to the owner when someone else uses their road
  tollSea: 2, // points to the owner when someone else uses their sea lane

  // Era scoring: points for 1st, 2nd, 3rd, 4th most buildings in the region.
  // Up by half so that tolls count for less (Mark, 2026-12-28).
  primaryPoints: [12, 6, 3, 0],
  secondaryPoints: [6, 3, 0, 0],
});

/** Merge saved or edited settings over the defaults, keeping only known keys. */
export function mergeSettings(custom) {
  const out = structuredClone(DEFAULT_SETTINGS);
  if (!custom || typeof custom !== 'object') return out;
  for (const k of Object.keys(out)) {
    if (custom[k] === undefined || typeof custom[k] !== typeof out[k]) continue;
    if (Array.isArray(out[k]) !== Array.isArray(custom[k])) continue;
    if (PER_LEVEL.includes(k) && (!Array.isArray(custom[k]) || custom[k].length !== LEVELS)) continue;
    out[k] = structuredClone(custom[k]);
  }
  return out;
}
