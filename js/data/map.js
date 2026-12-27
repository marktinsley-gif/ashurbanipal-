// The map: Ashurbanipal's world around 650 BC.
//
// Every place is a real site of the period. Each region's capital holds the
// region's market, and every player starts with presence there.
// Build spots list the building types allowed there:
//   G farm (grain), T weaving house (textiles), I forge (iron), H stables (horses),
//   C lumber camp (cedar), P copper mine (copper).
// A spot such as 'GT' takes either type, as in Brass.
// x and y place each town on the board: true to the real geography in its
// broad layout, but spread out like a board-game map so every town has room.

// Goods in die order: a die used to build builds this good. Each region's die
// number pairs it with the good that suits it least, so the only build that
// needs a double is the region's weakest one. Regions are numbered west to
// east across the map (Mark, 2026-12-23): 1 Egypt, 2 Phoenicia, 3 Urartu,
// 4 Assyria, 5 Babylonia, 6 Elam.
export const GOODS = ['I', 'H', 'G', 'C', 'P', 'T'];
export const GOOD_NAMES = { G: 'Grain', T: 'Textiles', I: 'Iron', H: 'Horses', C: 'Cedar', P: 'Copper' };
export const BUILDING_NAMES = { G: 'Farm', T: 'Weaving house', I: 'Forge', H: 'Stables', C: 'Lumber camp', P: 'Copper mine' };

// One colour for a die number: its building, its good and its region (Mark, 2026-12-27).
export const GOOD_COLOURS = { I: '#5f97c6', H: '#8f4a38', G: '#ffc32b', C: '#3fa657', P: '#fb7c33', T: '#9468de' };
/** The pips of a region's die: dark on yellow, where white is hard to see. */
export const pipColour = (v) => (GOODS[v - 1] === 'G' ? '#3a2d1e' : '#fff');

export const REGIONS = [
  { id: 'EG', name: 'Egypt', capital: 'memphis', colour: GOOD_COLOURS.I },
  { id: 'PH', name: 'Phoenicia', capital: 'tyre', colour: GOOD_COLOURS.H },
  { id: 'UR', name: 'Urartu', capital: 'tushpa', colour: GOOD_COLOURS.G },
  { id: 'AS', name: 'Assyria', capital: 'nineveh', colour: GOOD_COLOURS.C },
  { id: 'BA', name: 'Babylonia', capital: 'babylon', colour: GOOD_COLOURS.P },
  { id: 'EL', name: 'Elam', capital: 'susa', colour: GOOD_COLOURS.T },
];

// Starting prices (silver shekels) in each region's market, by what the region
// was known for. PLACEHOLDER numbers.
export const START_PRICES = {
  AS: { G: 5, T: 5, I: 3, H: 5, C: 8, P: 6 },
  BA: { G: 3, T: 2, I: 7, H: 6, C: 7, P: 8 },
  EG: { G: 2, T: 4, I: 8, H: 6, C: 7, P: 6 },
  EL: { G: 4, T: 7, I: 5, H: 2, C: 5, P: 5 },
  PH: { G: 6, T: 3, I: 5, H: 8, C: 2, P: 5 },
  UR: { G: 8, T: 6, I: 4, H: 4, C: 5, P: 2 },
};

const P = (id, name, region, x, y, slots, note, extra = {}) => ({ id, name, region, x, y, slots, note, ...extra });

export const PLACES = [
  // Assyria: the imperial heartland on the Tigris, plus the western provinces.
  P('nineveh', 'Nineveh', 'AS', 790, 275, ['C', 'I', 'H', 'TI'], "Ashurbanipal's capital and library; palace workshops and the royal armoury.", { capital: true }),
  P('kalhu', 'Kalhu', 'AS', 770, 355, ['I', 'H'], 'Nimrud. Fort Shalmaneser stored weapons and mustered chariot horses.'),
  P('assur', 'Assur', 'AS', 685, 375, ['T', 'TI', 'G'], 'The old religious capital; a merchant city famous for its textile trade.'),
  P('arbela', 'Arbela', 'AS', 885, 320, ['H', 'C'], "Ishtar's city on the plain below the Zagros, where horses came in from the east."),
  P('dursharrukin', 'Dur-Sharrukin', 'AS', 725, 195, ['I', 'H', 'C'], "Sargon II's palace city, with stores of iron tools and bars."),
  P('guzana', 'Guzana', 'AS', 640, 255, ['P'], 'Tell Halaf. A provincial capital among the Khabur grain lands.'),
  P('harran', 'Harran', 'AS', 575, 190, ['H', 'I'], "The moon god Sin's city, on the great caravan crossroads."),
  P('carchemish', 'Carchemish', 'AS', 485, 205, ['PI', 'C'], 'The Euphrates crossing; its "mina of Carchemish" was a trade standard.'),

  // Babylonia: irrigated plains, wool and temple workshops.
  P('babylon', 'Babylon', 'BA', 650, 565, ['P', 'GT', 'TI', 'G'], 'The great city on the Euphrates; grain, wool and temple workshops.', { capital: true }),
  P('sippar', 'Sippar', 'BA', 610, 490, ['C', 'T'], "The sun god's temple estates kept huge herds and fields."),
  P('durkurigalzu', 'Dur-Kurigalzu', 'BA', 700, 450, ['H'], 'A Kassite fortress city where the Tigris and Euphrates come close.'),
  P('borsippa', 'Borsippa', 'BA', 560, 620, ['T', 'GT'], "Nabu's temple city, twin of Babylon, with its weaving workshops."),
  P('nippur', 'Nippur', 'BA', 755, 570, ['G', 'GT'], "Enlil's holy city, ringed by canals and farmland."),
  P('uruk', 'Uruk', 'BA', 720, 655, ['T', 'GT', 'G'], "Ishtar's Eanna temple ran great flocks and textile workshops."),
  P('ur', 'Ur', 'BA', 820, 705, ['G', 'P', 'T'], 'The old port city, where copper from Magan came up the Gulf.', { port: true }),
  P('der', 'Der', 'BA', 830, 450, ['H'], 'The frontier gate to Elam and the horse country of the Zagros.'),

  // Elam: the Susiana plain and the Iranian highlands.
  P('susa', 'Susa', 'EL', 990, 540, ['P', 'T', 'I', 'H'], 'The Elamite capital on its rich plain, sacked by Ashurbanipal in 647 BC.', { capital: true }),
  P('madaktu', 'Madaktu', 'EL', 915, 480, ['H', 'P', 'GC'], 'Royal city on the road from Der, where Elam met Assyrian armies.'),
  P('bitimbi', 'Bit-Imbi', 'EL', 950, 400, ['H', 'I', 'C'], 'A fortress guarding the wooded mountain passes.'),
  P('duruntash', 'Dur-Untash', 'EL', 945, 630, ['I', 'C'], 'Chogha Zanbil, the great ziggurat city.'),
  P('hidalu', 'Hidalu', 'EL', 1040, 670, ['H', 'C', 'I'], 'A royal refuge in the foothills, rich in pasture.'),
  P('anshan', 'Anshan', 'EL', 1065, 590, ['P', 'H', 'IP'], 'Highland city of copper mines and horse breeding.'),
  P('liyan', 'Liyan', 'EL', 1000, 725, ['T', 'C'], 'The Elamite port on the Gulf.', { port: true }),

  // Egypt: the Nile valley and delta; grain above all.
  P('memphis', 'Memphis', 'EG', 120, 610, ['P', 'C', 'GT', 'G'], "Ptah's city, Egypt's old capital and greatest market.", { capital: true }),
  P('heliopolis', 'Heliopolis', 'EG', 215, 590, ['G', 'T'], "Ra's temple city, with vast estates."),
  P('sais', 'Sais', 'EG', 85, 480, ['T', 'GT', 'G'], 'Seat of Psamtik I, who freed Egypt from Assyria around 656 BC.', { port: true }),
  P('bubastis', 'Bubastis', 'EG', 140, 540, ['G', 'GT'], "Bastet's city in the eastern delta."),
  P('tanis', 'Tanis', 'EG', 185, 470, ['T', 'G'], 'Delta royal city and port facing the Levant.', { port: true }),
  P('pelusium', 'Pelusium', 'EG', 265, 505, ['H', 'P'], "Egypt's eastern gate, where the Way of Horus leaves for Gaza.", { port: true }),
  P('herakleopolis', 'Herakleopolis', 'EG', 70, 690, ['G', 'GH'], 'Capital of Middle Egypt, among the richest grain lands.'),
  P('thebes', 'Thebes', 'EG', 175, 725, ['H', 'P', 'G'], "Amun's city, last seat of the Kushite kings, with their prized horses and desert mines."),

  // Phoenicia and the Levant: purple cloth, metals and sea trade.
  P('tyre', 'Tyre', 'PH', 320, 410, ['C', 'I', 'TC', 'T'], 'The island city of merchants and Tyrian purple.', { capital: true, port: true }),
  P('sidon', 'Sidon', 'PH', 330, 340, ['C', 'TI', 'T'], 'Rival of Tyre, famous for metalwork and dyed cloth.', { port: true }),
  P('byblos', 'Byblos', 'PH', 345, 275, ['C', 'I'], "Egypt's oldest trading partner, the cedar port.", { port: true }),
  P('arwad', 'Arwad', 'PH', 370, 210, ['T', 'C'], 'The island fortress port of the north.', { port: true }),
  P('akko', 'Akko', 'PH', 355, 480, ['C'], 'Harbour town with grain lands behind it.'),
  P('damascus', 'Damascus', 'PH', 460, 420, ['P', 'C', 'GH'], 'Aramean oasis city where caravan roads meet.'),
  P('hamath', 'Hamath', 'PH', 455, 290, ['H', 'GC'], 'On the Orontes, known for its chariot horses.'),
  P('gaza', 'Gaza', 'PH', 345, 555, ['P'], 'The last stop before the desert road to Egypt.'),

  // Urartu: the mountain kingdom of horses and metalwork.
  P('tushpa', 'Tushpa', 'UR', 775, 135, ['P', 'H', 'I', 'IP'], 'The Urartian capital on the Van rock.', { capital: true }),
  P('erebuni', 'Erebuni', 'UR', 790, 50, ['P', 'GH'], 'Fortress and granary city in the Ararat plain.'),
  P('argishtihinili', 'Argishtihinili', 'UR', 650, 55, ['P', 'H'], 'Royal city with irrigated fields on the Araxes.'),
  P('musasir', 'Musasir', 'UR', 905, 215, ['I', 'P', 'C'], "Haldi's temple in the wooded hills, whose bronze treasure Sargon II carried off."),
  P('bastam', 'Bastam', 'UR', 925, 110, ['H', 'G', 'P'], 'A fortress with vast stables for the royal horses.'),
  P('altintepe', 'Altintepe', 'UR', 495, 95, ['P', 'IP'], 'Western stronghold near the copper mines, famed for its bronze work.'),
  P('kayalidere', 'Kayalidere', 'UR', 610, 125, ['H', 'C', 'I'], 'A hill fortress on the road to the west.'),
];

// Roads ('land'), sea lanes ('sea') and river routes ('river'). Sea lanes and
// river routes need the Phoenician pilots technology. A river route may run
// beside a road between the same towns: they are separate connections.
const L = (a, b, kind = 'land') => ({ a, b, kind });

export const LINKS = [
  // Assyria
  L('nineveh', 'dursharrukin'), L('nineveh', 'kalhu'), L('nineveh', 'arbela'), L('kalhu', 'arbela'), L('kalhu', 'assur'),
  L('nineveh', 'guzana'), L('guzana', 'harran'), L('harran', 'carchemish'),
  // Babylonia
  L('babylon', 'sippar'), L('babylon', 'borsippa'), L('babylon', 'nippur'), L('sippar', 'durkurigalzu'), L('durkurigalzu', 'der'),
  L('nippur', 'der'), L('nippur', 'uruk'), L('borsippa', 'uruk'), L('uruk', 'ur'),
  // Elam
  L('susa', 'madaktu'), L('madaktu', 'bitimbi'), L('susa', 'duruntash'), L('duruntash', 'hidalu'), L('susa', 'bitimbi'),
  L('hidalu', 'anshan'), L('anshan', 'liyan'),
  // Egypt
  L('memphis', 'heliopolis'), L('memphis', 'herakleopolis'), L('memphis', 'sais'), L('heliopolis', 'bubastis'),
  L('bubastis', 'tanis'), L('bubastis', 'pelusium'), L('tanis', 'pelusium'), L('herakleopolis', 'thebes'), L('sais', 'bubastis'),
  // Phoenicia
  L('tyre', 'sidon'), L('tyre', 'akko'), L('sidon', 'damascus'), L('sidon', 'byblos'), L('byblos', 'arwad'),
  L('arwad', 'hamath'), L('damascus', 'hamath'), L('akko', 'gaza'), L('tyre', 'damascus'),
  // Urartu
  L('tushpa', 'musasir'), L('tushpa', 'bastam'), L('tushpa', 'kayalidere'), L('bastam', 'erebuni'), L('erebuni', 'argishtihinili'),
  L('argishtihinili', 'kayalidere'), L('kayalidere', 'altintepe'),
  // Between regions
  L('arbela', 'musasir'), L('guzana', 'kayalidere'), L('carchemish', 'altintepe'),
  L('assur', 'durkurigalzu'), L('arbela', 'der'),
  L('carchemish', 'hamath'), L('sippar', 'carchemish'), L('sippar', 'damascus'),
  L('der', 'madaktu'), L('ur', 'duruntash'),
  L('pelusium', 'gaza'),
  // Sea lanes
  L('tyre', 'tanis', 'sea'), L('byblos', 'sais', 'sea'), L('sidon', 'pelusium', 'sea'), L('arwad', 'tyre', 'sea'), L('ur', 'liyan', 'sea'),
  L('tyre', 'pelusium', 'sea'), L('sidon', 'sais', 'sea'), // added 2026-12-26 so Tyrian ships have sea lanes to use
  // River routes. Tigris: rafts on inflated skins carried goods downstream from Nineveh.
  L('nineveh', 'kalhu', 'river'), L('kalhu', 'assur', 'river'), L('assur', 'durkurigalzu', 'river'),
  // Euphrates: boats came down from Carchemish to Sippar, Babylon and the south.
  L('carchemish', 'sippar', 'river'), L('sippar', 'babylon', 'river'), L('babylon', 'uruk', 'river'), L('uruk', 'ur', 'river'),
  // Nile: the main highway of Egypt, from Thebes down to the delta branches.
  L('thebes', 'herakleopolis', 'river'), L('herakleopolis', 'memphis', 'river'), L('memphis', 'sais', 'river'),
  L('memphis', 'bubastis', 'river'), L('bubastis', 'tanis', 'river'), L('bubastis', 'pelusium', 'river'),
  // Karun and Dez: Elam's rivers to the Gulf marshes.
  L('susa', 'duruntash', 'river'), L('duruntash', 'ur', 'river'),
];

// Towns taken off the map for the shorter game (Mark, 2026-12-25; he may want some back).
// To restore a town, delete it from this list and remove any joining road that bypasses it.
// Its spaces above are the 121-space map's and may need trimming.
export const REMOVED_TOWNS = ['dursharrukin', 'borsippa', 'bitimbi', 'heliopolis', 'arwad', 'bastam', 'altintepe', 'tanis', 'hidalu'];
// Roads that join the network up where a removed town used to be.
const JOINING_ROADS = [
  L('babylon', 'uruk'), // was via Borsippa
  L('memphis', 'bubastis'), // was via Heliopolis
  L('byblos', 'hamath'), // was via Arwad
  L('tushpa', 'erebuni'), // was via Bastam
  L('kayalidere', 'carchemish'), // was via Altintepe
  L('duruntash', 'anshan'), // was via Hidalu
];
{
  const gone = new Set(REMOVED_TOWNS);
  for (let i = PLACES.length - 1; i >= 0; i--) if (gone.has(PLACES[i].id)) PLACES.splice(i, 1);
  for (let i = LINKS.length - 1; i >= 0; i--) if (gone.has(LINKS[i].a) || gone.has(LINKS[i].b)) LINKS.splice(i, 1);
  LINKS.push(...JOINING_ROADS);
}
export const PLACE_BY_ID = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
LINKS.forEach((l, i) => (l.id = i));

/** Every build spot, numbered: { id, place, types }. */
export const SPOTS = [];
for (const p of PLACES) {
  p.spots = [];
  for (const types of p.slots) {
    const s = { id: SPOTS.length, place: p.id, types };
    SPOTS.push(s);
    p.spots.push(s.id);
  }
}

/** For each place, the links that touch it. */
export const LINKS_AT = Object.fromEntries(PLACES.map((p) => [p.id, LINKS.filter((l) => l.a === p.id || l.b === p.id)]));

/** A place's position on the board. */
export const project = (p) => ({ x: p.x, y: p.y });
export const BOARD = { w: 1100, h: 770 };
