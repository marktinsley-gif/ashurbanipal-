// The six rulers (Mark, 2026-12-25). Each player drafts one: their home region
// scores double majority points for them, and they get the ruler's power.
// Balanced in simulation (all rulers 20-33% wins, 4 players).
export const RULERS = [
  { home: 'AS', name: 'Ashurbanipal', power: 'military2', title: 'Assyria’s armies', text: 'You win every tie for a majority, in any region, before connections are counted. Your home region does not score double.' },
  { home: 'BA', name: 'Shamash-shum-ukin', power: 'library', title: 'Babylon’s scribes', text: 'Start the game with a building discount tile of your choice.' },
  { home: 'EG', name: 'Psamtik I', power: 'nile4', title: 'Lord of the Nile', text: 'Start with 28 silver and a level 1 farm in Memphis. Build river routes without the Phoenician pilots tile. You score 3 points, instead of the usual 2, each time another player uses one of your river routes.' },
  { home: 'EL', name: 'Teumman', power: 'raids', title: 'Elamite raids', text: 'Once per era, set the shared die you were handed to any number before you use it.' },
  { home: 'PH', name: 'Baal I', power: 'tyre', title: 'Tyrian ships', text: 'Start with 28 silver. Build sea lanes without the Phoenician pilots tile; whenever someone uses one of your sea lanes you also take 2 silver.' },
  { home: 'UR', name: 'Rusa II', power: 'smiths', title: 'Urartian smiths', text: 'Develop costs you no iron.' },
];
export const RULER_BY_HOME = Object.fromEntries(RULERS.map((r) => [r.home, r]));
export const DISCOUNT_TILES = ['dG', 'dT', 'dI', 'dH', 'dC', 'dP'];
