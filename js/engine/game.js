// The rules engine. Pure functions over a plain JSON state, so a game can be
// saved, replayed exactly and shared between devices.
//
// A turn: take your dice, rolled at the end of your last turn (Mark, 2026-12-26:
// everyone can see them and plan ahead), and add the shared die passed on by the
// player before you. Take two actions, each using two dice:
//   - Build: one die picks the building (1 lumber camp, 2 copper mine, 3 forge,
//     4 weaving house, 5 stables, 6 farm) and the other the region
//     (1 Assyria ... 6 Urartu);
//   - Connect or Produce: either die picks the region, the other can be anything.
// The die left over becomes the next player's shared die. Then you roll your dice
// for your next turn.

import { GOODS, GOOD_NAMES, BUILDING_NAMES, LINKS, LINKS_AT, PLACES, PLACE_BY_ID, REGIONS, REGION_BY_ID, SPOTS, START_PRICES } from '../data/map.js';
import { TECHS, TECH_BY_ID } from './techs.js';
import { RULERS, RULER_BY_HOME, DISCOUNT_TILES } from '../data/rulers.js';
import { LEVELS, mergeSettings } from './settings.js';
import { createRng, nextInt, shuffle } from './rng.js';

export class IllegalActionError extends Error {}

export const goodOf = (v) => GOODS[v - 1];
/** Points (scored when built) and output of a building, by type and level. */
export const pointsOf = (st, type, level) => (st.pointsByType?.[type] ?? st.buildingPoints)[level - 1] ?? 0;
export const outputOf = (st, type, level) => (st.outputByType?.[type] ?? st.output)[level - 1] ?? 0;
/** One line on what makes each building type different, for the player board. */
export function jobText(st, type) {
  if (type === 'T') return 'Few points early, many late';
  if (type === 'G') return 'Steady points from level 1';
  if (type === 'I') return `Produces more; +${st.forgePoints ?? 0} pt each time it produces`;
  if (type === 'C') return `Counts as 2 for majorities from level ${st.lumberDoubleFrom}`;
  if (type === 'H') return (st.stablesFreeRoad ?? []).length >= 8 ? 'A free road with every one built' : `Free road at levels ${(st.stablesFreeRoad ?? []).join(', ')}`;
  if (type === 'P') return `Technology tile at levels ${(st.copperTech ?? []).join(', ')}`;
  return '';
}

/** How many buildings one counts as for majorities (a high lumber camp counts twice). */
export const presenceWeight = (st, b) => (b.type === 'C' && st.lumberDoubleFrom && b.level >= st.lumberDoubleFrom ? 2 : 1);
export const regionOf = (v) => REGIONS[v - 1].id;
export { LEVELS };
const CAPITALS = REGIONS.map((r) => r.capital);

const fail = (msg) => {
  throw new IllegalActionError(msg);
};

// ------------------------------------------------------------------ setup

/**
 * @param {{ seed: number, settings?: any, players: { name: string, kind: string, level?: string | null }[] }} setup
 */
export function createGame(setup) {
  const settings = mergeSettings(setup.settings);
  const rng = createRng(setup.seed);
  const order = shuffle(REGIONS.map((r) => r.id), rng);
  // With this rule the scoring order depends on the rulers, so it is settled when the draft ends (beginPlay).
  const later = settings.rulers && settings.leadersScoreLater;
  const state = {
    version: 1,
    settings,
    rng,
    players: setup.players.map((p) => ({
      name: p.name,
      kind: p.kind,
      ...(p.colour ? { colour: p.colour } : {}),
      level: p.level ?? null,
      silver: settings.startingSilver,
      points: 0,
      from: { eras: 0, tolls: 0, buildings: 0, route: 0, techs: 0, forge: 0 },
      board: Object.fromEntries(GOODS.map((g) => [g, 0])),
      rows: 0,
      rowsDone: [],
      skipped: Object.fromEntries(GOODS.map((g) => [g, []])),
      developed: [],
      techLog: [],
      hand: [], // dice rolled at the end of this player's last turn, for their next one
      techs: [],
    })),
    spots: SPOTS.map(() => null),
    links: LINKS.map(() => null),
    prices: structuredClone(START_PRICES),
    schedule: later ? [] : scheduleFrom(order, settings),
    regionOrder: order,
    era: 0,
    round: 0,
    turn: 0, // index of the player whose turn it is
    dice: [],
    shared: 1 + nextInt(rng, 6),
    acted: 0,
    usedPowers: [],
    pending: null,
    phase: 'play',
    result: null,
    log: [],
    lastScoring: null,
  };
  // The order of play is shuffled (Mark, 2026-12-26), so the host or the person playing computers
  // doesn't always start, and the same player doesn't always hand you your shared die.
  const n = state.players.length;
  state.order = settings.randomOrder === false ? state.players.map((_, i) => i) : shuffle(state.players.map((_, i) => i), rng);
  state.first = state.order[0];
  state.turn = state.first;
  log(state, null, `Order of play: ${state.order.map((i) => state.players[i].name).join(', ')}.`);
  if (!later) logFirstEra(state);
  if (settings.rulers) {
    // Rulers are drafted in reverse player order: the last player picks first.
    state.pending = { type: 'ruler', player: state.order[n - 1], options: RULERS.map((r) => r.home) };
    return state;
  }
  turnOrder(state).forEach((i) => rollHand(state, i));
  if (!gameStats(state).snap.length) snapshot(state);
  startTurn(state);
  return state;
}

/** The players' indices in order of play (games saved before 2026-12-26 go 0, 1, 2...). */
export const turnOrder = (state) => state.order ?? state.players.map((_, i) => (i + (state.first ?? 0)) % state.players.length);
/** Who plays after player i, and so gets the die they hand on. */
export const nextPlayer = (state, i) => { const o = turnOrder(state); return o[(o.indexOf(i) + 1) % o.length]; };
/** Who plays before player i, and so hands them their shared die. */
export const prevPlayer = (state, i) => { const o = turnOrder(state); return o[(o.indexOf(i) + o.length - 1) % o.length]; };

/** Each era scores two regions; an era's second region is the next era's first. */
function scheduleFrom(order, settings) {
  return order.map((id, i) => ({ primary: id, secondary: order[(i + 1) % order.length] })).slice(0, settings.eras);
}

function logFirstEra(state) {
  const s = state.schedule[0];
  log(state, null, `Era 1 begins. ${REGION_BY_ID[s.primary].name} scores first, ${REGION_BY_ID[s.secondary].name} second.`);
}

/**
 * The ruler draft is over: settle the scoring order and start the first turn.
 * The first two regions to score are ones no player's ruler comes from (Mark, 2026-12-25).
 * The order was shuffled at setup, so picking from it in turn keeps both parts random.
 */
function beginPlay(state) {
  if (!state.schedule.length) {
    const homes = new Set(state.players.map((p) => p.home));
    const first = state.regionOrder.filter((id) => !homes.has(id)).slice(0, 2);
    const rest = state.regionOrder.filter((id) => !first.includes(id));
    state.schedule = scheduleFrom([...first, ...rest], state.settings);
    logFirstEra(state);
  }
  // Everyone rolls their dice for their first turn, in turn order.
  turnOrder(state).forEach((i) => rollHand(state, i));
  if (!gameStats(state).snap.length) snapshot(state);
  startTurn(state);
}

function log(state, player, text, kind = 'move') {
  state.log.push({ p: player, k: kind, t: text });
}

function roll(state) {
  return 1 + nextInt(state.rng, 6);
}

/** How many dice a player rolls for their turn. */
export const handSize = (state, player) => state.settings.dice + (state.players[player].techs.includes('extradie') ? 1 : 0);

/** A player rolls their dice for their next turn: the last step of their turn (Mark, 2026-12-26). */
function rollHand(state, player) {
  const p = state.players[player];
  p.hand = Array.from({ length: handSize(state, player) }, () => roll(state));
}

function startTurn(state) {
  const p = state.players[state.turn];
  if (!Array.isArray(p.hand)) p.hand = [];
  // Second sight taken since the last roll adds its die now.
  while (p.hand.length < handSize(state, state.turn)) p.hand.push(roll(state));
  state.dice = [{ v: state.shared, shared: true, used: false }];
  for (const v of p.hand) state.dice.push({ v, shared: false, used: false });
  p.hand = [];
  state.acted = 0;
  state.usedPowers = [];
  state.pending = { type: 'turn', player: state.turn };
}

// ------------------------------------------------------------------ the network

const water = (l) => l.kind === 'sea' || l.kind === 'river';
/** Ruler powers (test, 2026-12-25): Psamtik builds river routes, Baal of Tyre sea lanes, without the tile. */
const canWater = (p, l) => p.techs.includes('sealanes') || (l.kind === 'river' && ['nile', 'nile2', 'nile3', 'nile4'].includes(p.power)) || (l.kind === 'sea' && p.power === 'tyre');
const toll = (state, link) => (water(link) ? state.settings.tollSea : state.settings.tollLand);

/**
 * Cheapest routes for a player over built connections, counting the points
 * other players would get. Sources are the player's own buildings and every capital.
 * @returns {Map<string, { cost: number, hops: number, via: number | null, from: string | null }>}
 */
const routeMemo = new Map(); // small cache: computer players ask for the same routes many times a move

export function routes(state, player, sources = null) {
  const key = player + '|' + state.links.join(',') + '|' + (sources ? 'from ' + sources.join(',') : state.spots.map((b) => (b && b.owner === player ? 1 : 0)).join('')) + '|' + state.settings.tollSea + state.settings.tollLand;
  const hit = routeMemo.get(key);
  if (hit) return hit;
  const found = findRoutes(state, player, sources);
  if (routeMemo.size > 400) routeMemo.delete(routeMemo.keys().next().value);
  routeMemo.set(key, found);
  return found;
}

function findRoutes(state, player, sources) {
  const start = sources ?? sourcePlaces(state, player);
  const best = new Map();
  const queue = [];
  for (const id of start) {
    best.set(id, { cost: 0, hops: 0, via: null, from: null });
    queue.push(id);
  }
  // Few places, so a simple scan beats a heap.
  const done = new Set();
  while (queue.length) {
    queue.sort((a, b) => weight(best.get(a)) - weight(best.get(b)));
    const id = queue.shift();
    if (done.has(id)) continue;
    done.add(id);
    const here = best.get(id);
    for (const l of LINKS_AT[id]) {
      const owner = state.links[l.id];
      if (owner === null) continue;
      const other = l.a === id ? l.b : l.a;
      const step = { cost: here.cost + (owner === player ? 0 : toll(state, l)), hops: here.hops + 1, via: l.id, from: id };
      const old = best.get(other);
      if (!old || weight(step) < weight(old)) {
        best.set(other, step);
        queue.push(other);
      }
    }
  }
  return best;
}
const weight = (r) => r.cost * 1000 + r.hops;

function sourcePlaces(state, player) {
  const set = new Set(CAPITALS);
  state.spots.forEach((b, i) => {
    if (b && b.owner === player) set.add(SPOTS[i].place);
  });
  return [...set];
}

/** The links on the route found by `routes` to `place`. */
function routeLinks(found, place) {
  const out = [];
  let r = found.get(place);
  while (r && r.via !== null) {
    out.push(r.via);
    r = found.get(r.from);
  }
  return out;
}

/** Points owed to other players for using their links: [{ owner, points, link }]. */
function tollsFor(state, player, links) {
  const out = [];
  for (const id of links) {
    const owner = state.links[id];
    if (owner === null || owner === player) continue;
    out.push({ owner, points: toll(state, LINKS[id]) + (LINKS[id].kind === 'river' && ['nile', 'nile2', 'nile3', 'nile4'].includes(state.players[owner].power) ? 1 : 0), link: id });
  }
  return out;
}

/** How a player reaches a place: null when they can't, else the tolls owed. */
export function reach(state, player, place) {
  const found = routes(state, player);
  if (!found.has(place)) return null;
  return tollsFor(state, player, routeLinks(found, place));
}

/**
 * The markets a player can buy from when spending at `place`: every capital
 * they can trace built connections to from there (the place itself, if it is
 * a capital). Distance costs nothing extra beyond the points owed to the
 * owners of other players' connections on the way.
 */
export function marketsFrom(state, player, place) {
  const found = routes(state, player, [place]);
  const out = [];
  for (const r of REGIONS) {
    if (!found.has(r.capital)) continue;
    out.push({ region: r.id, tolls: tollsFor(state, player, routeLinks(found, r.capital)) });
  }
  return out;
}

// ------------------------------------------------------------------ costs

/** The goods a building of this type and level needs before any discount, as a list. */
export function fullGoods(state, type, level) {
  const recipe = state.settings.recipes[type];
  return Array.from({ length: state.settings.buildGoods[level - 1] }, (_, i) => recipe[i % recipe.length]);
}

/** The goods a player pays for: the full list, less one with that type's discount tile. */
export function buildingGoods(state, player, type, level, drop) {
  const goods = fullGoods(state, type, level);
  if (state.players[player].techs.includes('d' + type) && goods.length) {
    // The player chooses which good the discount tile removes; it may leave none (Mark, 2026-12-23).
    const i = drop && goods.includes(drop) ? goods.lastIndexOf(drop) : goods.length - 1;
    goods.splice(i, 1);
  }
  return goods;
}

/** The kinds of good a building discount tile could remove here (empty when there's no choice). */
export function discountChoices(state, player, type, level) {
  if (!state.players[player].techs.includes('d' + type)) return [];
  const n = state.settings.buildGoods[level - 1];
  const recipe = state.settings.recipes[type];
  const kinds = [...new Set(Array.from({ length: n }, (_, i) => recipe[i % recipe.length]))];
  return kinds.length > 1 ? kinds : [];
}

/** What a building costs in goods, with the discount the player chose or else the one that saves most. */
function buildingPurchase(state, player, place, type, level, drop, markets = {}) {
  const kinds = discountChoices(state, player, type, level);
  if (!kinds.length) return { buy: purchase(state, player, place, buildingGoods(state, player, type, level), markets), drop: null, kinds };
  const tries = kinds.map((k) => ({ drop: k, buy: purchase(state, player, place, buildingGoods(state, player, type, level, k), markets) }));
  const pick = tries.find((t) => t.drop === drop) ?? tries.reduce((a, b) => (b.buy.silver < a.buy.silver ? b : a));
  return { ...pick, kinds };
}

/**
 * Work out the cheapest way to buy `goods` when spending at `place`, or with
 * the markets the player chose.
 * @returns {{ silver: number, buys: { good: string, qty: number, region: string, unit: number }[], tolls: any[] }}
 */
function purchase(state, player, place, goods, chosen = {}) {
  const counts = {};
  for (const g of goods) counts[g] = (counts[g] ?? 0) + 1;
  const markets = marketsFrom(state, player, place);
  if (!markets.length) fail('You are not connected to any market from there.');
  const buys = [];
  const tolls = [];
  let silver = 0;
  for (const [good, qty] of Object.entries(counts)) {
    // Test power 'rival3' (Babylonia): goods bought at Babylon's market cost 1 less.
    let options = markets.map((m) => ({ ...m, unit: Math.max(1, state.prices[m.region][good] - (m.region === 'BA' && state.players[player].power === 'rival3' ? 1 : 0)) }));
    if (chosen[good]) {
      options = options.filter((m) => m.region === chosen[good]);
      if (!options.length) fail(`You can't reach the ${REGION_BY_ID[chosen[good]]?.name ?? 'chosen'} market from here.`);
    }
    const tollPts = (m) => m.tolls.reduce((a, t) => a + t.points, 0);
    options.sort((a, b) => a.unit - b.unit || tollPts(a) - tollPts(b));
    const m = options[0];
    buys.push({ good, qty, region: m.region, unit: m.unit });
    silver += m.unit * qty;
    for (const t of m.tolls) if (!tolls.some((x) => x.link === t.link)) tolls.push(t);
  }
  return { silver, buys, tolls };
}

function pay(state, player, cost) {
  const p = state.players[player];
  p.silver -= cost.silver;
  gameStats(state).spent[player] += cost.silver;
  for (const b of cost.buys) {
    const prices = state.prices[b.region];
    prices[b.good] = Math.min(state.settings.priceMax, prices[b.good] + b.qty);
  }
  payTolls(state, player, cost.tolls);
}

/**
 * Game statistics for the end-of-game page (2026-12-26). Only recorded, never read by the rules.
 * snap: silver and points of each player at the start and after every round;
 * tolls[owner][payer]: points `owner` got from `payer` using their connections;
 * ownSale / otherSale: silver from producing yourself / from others producing; spent: silver spent.
 */
export function gameStats(state) {
  const n = state.players.length;
  const zero = () => state.players.map(() => 0);
  state.stats ??= { snap: [], tolls: state.players.map(() => zero()), ownSale: zero(), otherSale: zero(), spent: zero() };
  if (state.stats.tolls.length !== n) state.stats.tolls = state.players.map(() => zero());
  return state.stats;
}

function snapshot(state) {
  gameStats(state).snap.push(state.players.map((p) => [p.silver, p.points]));
}

function payTolls(state, player, tolls) {
  const seen = new Set();
  for (const t of tolls) {
    if (seen.has(t.link)) continue;
    seen.add(t.link);
    if (t.owner !== player && state.players[player]) gameStats(state).tolls[t.owner][player] += t.points;
    state.players[t.owner].points += t.points;
    state.players[t.owner].from.tolls += t.points;
    if (LINKS[t.link]?.kind === 'sea' && state.players[t.owner].power === 'tyre') state.players[t.owner].silver += 2;
  }
}

const describeBuys = (buys) => buys.map((b) => `${b.qty} ${GOOD_NAMES[b.good].toLowerCase()} from ${REGION_BY_ID[b.region].name} at ${b.unit}`).join(', ');
const describeTolls = (state, tolls) => {
  if (!tolls.length) return '';
  const by = {};
  for (const t of tolls) by[t.owner] = (by[t.owner] ?? 0) + t.points;
  return ' Tolls: ' + Object.entries(by).map(([o, n]) => `${state.players[o].name} +${n}`).join(', ') + '.';
};

// ------------------------------------------------------------------ options

/**
 * Every legal target for an action, with its cost.
 * @param {'build' | 'connect' | 'produce'} kind
 * @param {string} region region id
 * @param {string} [good] for build, the building type
 * @returns {{ kind: string, region: string, good?: string, targets: any[], why: string }}
 */
export function optionsFor(state, player, kind, region, good, drop) {
  const p = state.players[player];
  const targets = [];
  if (kind === 'build') {
    const level = p.board[good] + 1;
    if (level > LEVELS) return { kind, region, good, targets, why: `Your ${BUILDING_NAMES[good].toLowerCase()} column is full.` };
    const found = routes(state, player);
    for (const s of SPOTS) {
      const place = PLACE_BY_ID[s.place];
      if (place.region !== region || state.spots[s.id] || !s.types.includes(good)) continue;
      if (!found.has(s.place) || placementBlock(state, player, s.id, good)) continue;
      if (!marketsFrom(state, player, s.place).length) continue;
      const routeTolls = tollsFor(state, player, routeLinks(found, s.place));
      const { buy, drop: dropped, kinds } = buildingPurchase(state, player, s.place, good, level, drop);
      const silver = state.settings.buildSilver[level - 1] + buy.silver;
      const t = { spot: s.id, place: s.place, level, silver, buys: buy.buys, tolls: [...routeTolls, ...buy.tolls], affordable: silver <= p.silver };
      if (kinds.length) Object.assign(t, { discount: dropped, discounts: kinds });
      targets.push(t);
    }
    return { kind, region, good, targets, why: targets.length ? '' : 'No open spot you can use there takes that building.' };
  }
  if (kind === 'connect') {
    const found = routes(state, player);
    for (const l of LINKS) {
      if (state.links[l.id] !== null) continue;
      if (PLACE_BY_ID[l.a].region !== region && PLACE_BY_ID[l.b].region !== region) continue;
      if (water(l) && !canWater(p, l)) continue;
      const ends = [l.a, l.b].filter((id) => found.has(id) && marketsFrom(state, player, id).length);
      if (!ends.length) continue;
      ends.sort((x, y) => weight(found.get(x)) - weight(found.get(y)));
      const from = ends[0];
      const routeTolls = tollsFor(state, player, routeLinks(found, from));
      const base = linkCost(state, player, l);
      const buy = purchase(state, player, from, base.goods);
      const silver = linkTotal(base, buy.silver);
      targets.push({ link: l.id, from, base: { silver: base.silver, less: base.less }, silver, buys: buy.buys, tolls: [...routeTolls, ...buy.tolls], affordable: silver <= p.silver });
    }
    return { kind, region, targets, why: targets.length ? '' : 'No connection there touches your network.' };
  }
  targets.push({ produce: true, ...previewProduce(state, player, region), affordable: true });
  return { kind, region, targets, why: '' };
}

/** Connections a player could build for free (stables): any region, normal rules, no cost. */
export function freeRoadTargets(state, player) {
  const seen = new Set();
  const out = [];
  for (const r of REGIONS) {
    for (const t of optionsFor(state, player, 'connect', r.id).targets) {
      if (seen.has(t.link)) continue;
      seen.add(t.link);
      out.push({ ...t, silver: 0, buys: [], affordable: true });
    }
  }
  return out;
}

/** The actions a pair of dice allows: [{ kind, a, r, region, good? }], where r is the region die. */
export function pairChoices(state, i, j) {
  const out = [];
  const seen = new Set();
  for (const [a, r] of [[i, j], [j, i]]) {
    const good = goodOf(state.dice[a].v);
    const region = regionOf(state.dice[r].v);
    if (!seen.has('b' + good + region)) {
      seen.add('b' + good + region);
      out.push({ kind: 'build', a, r, good, region });
    }
  }
  for (const [a, r] of [[i, j], [j, i]]) {
    const region = regionOf(state.dice[r].v);
    if (seen.has('c' + region)) continue;
    seen.add('c' + region);
    out.push({ kind: 'connect', a, r, region });
    out.push({ kind: 'produce', a, r, region });
  }
  return out;
}

/**
 * Where a building can sell when its region produces (Mark, 2026-12-26): any market its owner can trace
 * built connections to from its town, paying the usual tolls. Its own region's market comes first when it
 * can reach it (the default), then the best price, then fewest tolls. With settings.sellConnected off, only its own region's market.
 */
export function sellOptions(state, spot) {
  const b = state.spots[spot];
  const region = PLACE_BY_ID[SPOTS[spot].place].region;
  const local = { region, tolls: [] };
  if (!state.settings.sellConnected) return [local];
  const list = marketsFrom(state, b.owner, SPOTS[spot].place);
  if (!list.length) return [local];
  const tp = (m) => m.tolls.reduce((a, t) => a + t.points, 0);
  return list.sort((x, y) => (y.region === region) - (x.region === region) || state.prices[y.region][b.type] - state.prices[x.region][b.type] || tp(x) - tp(y));
}

/** The choice to keep a building's goods back: no silver, no tolls, no fall in price and no forge point (Mark, 2026-12-27). */
export const HOLD = 'none';
/** Goods can be kept back only when every market the building can reach means tolls. Takes its sellOptions. */
export const canHold = (state, opts) => state.settings.holdBack && opts.every((o) => o.tolls.length > 0);

/**
 * What producing in a region would pay each player, before it happens. `choices` maps a spot to the market
 * its owner sells at; any other building sells at its best price. Prices only fall once everyone has sold.
 */
export function previewProduce(state, player, region, choices = {}) {
  const totals = Object.fromEntries(GOODS.map((g) => [g, 0]));
  const pay = state.players.map(() => 0);
  const dropsAt = {};
  const tolls = state.players.map(() => []);
  const sales = {};
  state.spots.forEach((b, i) => {
    if (!b || PLACE_BY_ID[SPOTS[i].place].region !== region) return;
    if (choices[i] === HOLD) { sales[i] = HOLD; return; }
    const qty = outputOf(state.settings, b.type, b.level);
    totals[b.type] += qty;
    const opts = sellOptions(state, i);
    const m = opts.find((o) => o.region === choices[i]) ?? opts[0];
    sales[i] = m.region;
    pay[b.owner] += qty * (state.prices[m.region][b.type] + bonusFor(state.players[b.owner], b.type));
    (dropsAt[m.region] ??= {})[b.type] = (dropsAt[m.region][b.type] ?? 0) + qty;
    tolls[b.owner].push(...m.tolls);
  });
  return { totals, pay, drops: dropsAt[region] ?? {}, dropsAt, tolls, sales };
}

/** The players with a choice when this region produces: of market, or whether to sell if that means tolls. In order of play from `player`. */
export function sellers(state, player, region) {
  const who = new Set();
  state.spots.forEach((b, i) => {
    if (!b || PLACE_BY_ID[SPOTS[i].place].region !== region) return;
    const opts = sellOptions(state, i);
    if (opts.length > 1 || canHold(state, opts)) who.add(b.owner);
  });
  const o = turnOrder(state);
  const k = o.indexOf(player);
  return [...o.slice(k), ...o.slice(0, k)].filter((i) => who.has(i));
}

function bonusFor(p, good) {
  return p.techs.includes('x' + good) ? 1 : 0;
}

/** Silver and goods a connection costs this player. */
function linkCost(state, player, l) {
  const base = water(l) ? state.settings.seaCost : state.settings.landCost;
  const goods = [...base.goods];
  if (state.players[player].techs.includes('cheaproad')) goods.pop();
  return { silver: base.silver, goods, less: state.players[player].techs.includes('waystation') ? 3 : 0 };
}
/** What a connection costs in all: its silver and goods, less the Way stations discount, which never takes it under 2. */
export const linkTotal = (base, goodsSilver) => {
  const full = base.silver + goodsSilver;
  return base.less ? Math.min(full, Math.max(2, full - base.less)) : full;
};

/** Each good produced drops in price by the amount produced (as in Clans of Caledonia). */
export function priceDrops(totals) {
  const drops = {};
  for (const g of GOODS) if (totals[g] > 0) drops[g] = totals[g];
  return drops;
}

/**
 * Brass-style placement limits: you may have only one building in each town,
 * and a spot that takes two types can only be used for a type while the town
 * has no open spot for that type alone. Returns why not, or '' if allowed.
 */
export function placementBlock(state, player, spotId, kind) {
  const spot = SPOTS[spotId];
  const place = PLACE_BY_ID[spot.place];
  if (place.spots.some((id) => state.spots[id]?.owner === player)) return `You already have a building in ${place.name}.`;
  if (spot.types.length > 1 && place.spots.some((id) => id !== spotId && !state.spots[id] && SPOTS[id].types === kind)) return `Use the ${BUILDING_NAMES[kind].toLowerCase()}-only spot in ${place.name} first.`;
  return '';
}

/** Whether a die can still be used this turn. */
const free = (state, i) => Number.isInteger(i) && state.dice[i] && !state.dice[i].used;

// ------------------------------------------------------------------ actions

/**
 * Apply one action and return the new state. Throws IllegalActionError.
 * Actions (all carry `player`):
 *   { type: 'act', do: 'build' | 'connect' | 'produce', a, r, spot?, link?, markets? }
 *     a and r are dice indexes; r sets the region, a the building (for build) or anything
 *   { type: 'income', a, r }
 *   { type: 'reroll', die }               (Extispicy)
 *   { type: 'connect2', link?, markets? } (Road gangs: the second connection; no link = skip)
 *   { type: 'freeroad', link? }          (stables: a free road at some levels; no link = skip)
 *   { type: 'sell', choices }            where each of your buildings sells: { spot: region }, or HOLD to keep its goods
 *   { type: 'nudge', die, delta: 1 | -1 } (Astrologer)
 *   { type: 'setdie', die, value }       (Diviner)
 *   { type: 'pass', die }                choose the die passed on, when more than one is left
 *   { type: 'tech', tech }
 */
export function applyAction(prev, action) {
  if (prev.phase === 'over') fail('The game is over.');
  const state = structuredClone(prev);
  const pending = state.pending;
  const player = action.player ?? pending?.player;
  if (!pending || player !== pending.player) fail('It is not your turn.');
  const p = state.players[player];

  if (pending.type === 'ruler') {
    if (action.type !== 'ruler' || !pending.options.includes(action.home)) fail('Choose one of the rulers on offer.');
    const r = RULER_BY_HOME[action.home];
    p.home = r.home;
    p.power = r.power;
    log(state, player, `${p.name} is ${r.name} of ${REGION_BY_ID[r.home].name}: ${r.text}`);
    const left = pending.options.filter((h) => h !== r.home);
    const n = state.players.length;
    const next = player !== turnOrder(state)[0] ? { type: 'ruler', player: prevPlayer(state, player), options: left } : null;
    if (r.power === 'tyre') p.silver = state.settings.tyreSilver; // Baal starts richer (Mark, 2026-12-25)
    if (r.power === 'nile4') p.silver = state.settings.egyptSilver; // so does Psamtik (2026-12-26)
    if (r.power === 'nile4') {
      // Psamtik starts with a level 1 farm in Memphis.
      const spot = SPOTS.find((sp) => sp.place === 'memphis' && sp.types === 'G' && !state.spots[sp.id])
        ?? SPOTS.find((sp) => PLACE_BY_ID[sp.place].region === 'EG' && sp.types.includes('G') && !state.spots[sp.id]);
      if (spot) {
        state.spots[spot.id] = { owner: player, type: 'G', level: 1 };
        p.board.G = 1;
        scoreBuilding(state, state.spots[spot.id]);
      }
    }
    state.pending = next;
    if (r.power === 'library') {
      const taken = new Set(state.players.flatMap((q) => q.techs));
      const options = DISCOUNT_TILES.filter((t) => !taken.has(t));
      if (options.length) state.pending = { type: 'tech', player, options, resume: next, src: 'ruler' };
    }
    if (!state.pending) beginPlay(state);
    return state;
  }

  if (pending.type === 'tech') {
    if (action.type !== 'tech') fail('Choose a technology first.');
    if (!pending.options.includes(action.tech)) fail('That technology is not on offer.');
    p.techs.push(action.tech);
    p.techLog.push({ era: state.era, round: state.round, src: pending.src ?? 'row' });
    const tech = TECH_BY_ID[action.tech];
    if (tech.silver) p.silver += tech.silver;
    if (tech.points) {
      p.points += tech.points;
      p.from.techs = (p.from.techs ?? 0) + tech.points;
    }
    log(state, player, `${p.name} takes ${tech.name}: ${tech.text}`);
    state.pending = pending.resume;
    if (!state.pending) {
      // The last starting pick of the ruler draft: play begins.
      beginPlay(state);
      return state;
    }
    afterAction(state);
    return state;
  }

  if (pending.type === 'freeroad') {
    if (action.type !== 'freeroad') fail('Build your free road or skip it.');
    if (action.link !== undefined && action.link !== null) {
      const l = LINKS[action.link];
      if (!l) fail('Choose a connection.');
      buildLink(state, player, PLACE_BY_ID[l.a].region, action.link, {}, true);
    } else log(state, player, `${p.name} skips the free road.`);
    state.pending = pending.resume;
    afterAction(state);
    return state;
  }

  if (pending.type === 'connect2') {
    if (action.type !== 'connect2') fail('Build your second connection or skip it.');
    if (action.link !== undefined && action.link !== null) buildLink(state, player, pending.region, action.link, action.markets ?? {});
    else log(state, player, `${p.name} skips the second connection.`);
    state.pending = pending.resume;
    afterAction(state);
    return state;
  }

  if (pending.type === 'sell') {
    if (action.type !== 'sell') fail('Choose where your goods sell.');
    const choices = { ...pending.choices };
    state.spots.forEach((b, i) => {
      if (!b || b.owner !== player || PLACE_BY_ID[SPOTS[i].place].region !== pending.region) return;
      const want = action.choices?.[i];
      if (want === HOLD && !canHold(state, sellOptions(state, i))) fail('You can only keep goods back when selling them would mean paying tolls.');
      if (want !== undefined && want !== HOLD && !sellOptions(state, i).some((o) => o.region === want)) fail('That market is not connected to that building.');
      if (want !== undefined) choices[i] = want;
    });
    if (pending.queue.length) {
      state.pending = { ...pending, player: pending.queue[0], queue: pending.queue.slice(1), choices };
      return state;
    }
    state.pending = pending.resume;
    produce(state, pending.producer, pending.region, choices);
    afterAction(state);
    return state;
  }

  if (pending.type === 'pass') {
    if (action.type !== 'pass' || !free(state, action.die)) fail('Choose one of your unused dice to pass on.');
    state.shared = state.dice[action.die].v;
    endTurn(state);
    return state;
  }

  switch (action.type) {
    case 'reroll': {
      if (!p.techs.includes('reroll') || state.usedPowers.includes('reroll')) fail('You cannot re-roll now.');
      if (!free(state, action.die)) fail('Choose an unused die to re-roll.');
      const d = state.dice[action.die];
      const was = d.v;
      d.v = roll(state);
      state.usedPowers.push('reroll');
      log(state, player, `${p.name} re-rolls a ${was} and gets a ${d.v}.`);
      return state;
    }
    case 'nudge': {
      if (!p.techs.includes('nudge') || state.usedPowers.includes('nudge')) fail('You cannot turn a die now.');
      if (!free(state, action.die) || (action.delta !== 1 && action.delta !== -1)) fail('Choose an unused die and a direction.');
      const d = state.dice[action.die];
      d.v = ((d.v - 1 + action.delta + 6) % 6) + 1;
      state.usedPowers.push('nudge');
      log(state, player, `${p.name} turns a die to ${d.v}.`);
      return state;
    }
    case 'raid': {
      // Teumman (test power 'raids'): once per era, set the shared die you were given.
      if (!['raids', 'raids2'].includes(p.power) || (p.power === 'raids2' && Math.abs(action.value - state.dice[0].v) !== 1) || state.raidEra?.[player] === state.era || state.dice[0].used || !state.dice[0].shared) fail('You cannot raid now.');
      if (!Number.isInteger(action.value) || action.value < 1 || action.value > 6) fail('Choose a value.');
      state.dice[0].v = action.value;
      state.raidEra = { ...(state.raidEra ?? {}), [player]: state.era };
      log(state, player, `${p.name} raids: the shared die becomes a ${action.value}.`);
      return state;
    }
    case 'setdie': {
      if (!p.techs.includes('setdie') || state.usedPowers.includes('setdie')) fail('You cannot set a die now.');
      if (!free(state, action.die) || !Number.isInteger(action.value) || action.value < 1 || action.value > 6) fail('Choose an unused die and a value.');
      state.dice[action.die].v = action.value;
      state.usedPowers.push('setdie');
      log(state, player, `${p.name} sets a die to ${action.value}.`);
      return state;
    }
    case 'income':
    case 'act': {
      const { a, r } = action;
      if (!free(state, a) || !free(state, r) || a === r) fail('Choose two different unused dice.');
      const av = state.dice[a].v;
      const rv = state.dice[r].v;
      if (action.type === 'income') {
        p.silver += state.settings.incomeAction;
        log(state, player, `${p.name} takes ${state.settings.incomeAction} silver.`);
      } else {
        if (!['build', 'connect', 'produce', 'develop'].includes(action.do)) fail('Choose build, connect or produce.');
        doAction(state, player, av, rv, action);
      }
      state.dice[a].used = true;
      state.dice[r].used = true;
      state.acted++;
      afterAction(state);
      return state;
    }
    default:
      fail('Unknown action.');
  }
}

function doAction(state, player, av, rv, action) {
  const p = state.players[player];
  const kind = action.do === 'build' ? goodOf(av) : action.do;
  const region = regionOf(rv);
  const rname = REGION_BY_ID[region].name;
  if (action.do === 'build') {
    const spot = SPOTS[action.spot];
    if (!spot) fail('Choose a build spot.');
    const place = PLACE_BY_ID[spot.place];
    if (place.region !== region) fail(`That spot is not in ${rname}.`);
    if (state.spots[spot.id]) fail('That spot is taken.');
    if (!spot.types.includes(kind)) fail(`That spot cannot take a ${BUILDING_NAMES[kind].toLowerCase()}.`);
    const blocked = placementBlock(state, player, spot.id, kind);
    if (blocked) fail(blocked);
    const level = p.board[kind] + 1;
    if (level > LEVELS) fail('That column of your board is full.');
    const found = routes(state, player);
    if (!found.has(spot.place)) fail(`You are not connected to ${place.name}.`);
    if (!marketsFrom(state, player, spot.place).length) fail(`You can't reach a market from ${place.name}.`);
    const routeTolls = tollsFor(state, player, routeLinks(found, spot.place));
    const { buy } = buildingPurchase(state, player, spot.place, kind, level, action.discount, action.markets ?? {});
    const silver = state.settings.buildSilver[level - 1] + buy.silver;
    if (silver > p.silver) fail(`That costs ${silver} silver and you have ${p.silver}.`);
    pay(state, player, { silver, buys: buy.buys, tolls: [...routeTolls, ...buy.tolls] });
    state.spots[spot.id] = { owner: player, type: kind, level };
    p.board[kind] = level;
    const scored = scoreBuilding(state, state.spots[spot.id]);
    log(state, player, `${p.name} builds a level ${level} ${BUILDING_NAMES[kind].toLowerCase()} in ${place.name} for ${silver} silver${buy.buys.length ? ` (buying ${describeBuys(buy.buys)})` : ''}${scored ? `, scoring ${scored}` : ''}.${describeTolls(state, [...routeTolls, ...buy.tolls])}`);
    checkRows(state, player);
    // Building jobs: a copper mine at some levels gives a technology tile; stables give a free road.
    if (kind === 'P' && (state.settings.copperTech ?? []).includes(level)) {
      const options = techOptions(state, p.rows);
      if (options.length) {
        state.pending = { type: 'tech', player, options, resume: state.pending, src: 'copper' };
        log(state, player, `${p.name}'s level ${level} copper mine earns a technology tile.`);
      }
    }
    if (kind === 'H' && (state.settings.stablesFreeRoad ?? []).includes(level) && freeRoadTargets(state, player).length) {
      state.pending = { type: 'freeroad', player, resume: state.pending };
    }
    return;
  }
  if (action.do === 'develop') {
    developAction(state, player, av, rv, action);
    return;
  }
  if (kind === 'connect') {
    buildLink(state, player, region, action.link, action.markets ?? {});
    if (p.techs.includes('dual')) {
      const other = regionOf(av);
      const second = optionsFor(state, player, 'connect', other);
      if (second.targets.some((t) => t.affordable)) state.pending = { type: 'connect2', player, region: other, resume: state.pending };
    }
    return;
  }
  // Produce. Players with a choice of market say where each building sells, in order of play (Mark, 2026-12-26).
  const queue = sellers(state, player, region);
  if (queue.length) {
    state.pending = { type: 'sell', player: queue[0], queue: queue.slice(1), producer: player, region, choices: {}, resume: state.pending };
    return;
  }
  produce(state, player, region);
}

/** A completed row earns a technology. With Develop, a skipped level may not count (settings.developRows). */
function checkRows(state, player) {
  const p = state.players[player];
  const lowest = Math.min(...GOODS.map((g) => p.board[g]));
  for (let L = 1; L <= lowest; L++) {
    if (p.rowsDone.includes(L)) continue;
    if (!state.settings.developRows && GOODS.some((g) => p.skipped[g].includes(L))) continue;
    p.rowsDone.push(L);
    p.rows = p.rowsDone.length;
    const options = techOptions(state, p.rows);
    if (options.length) state.pending = { type: 'tech', player, options, resume: state.pending, src: state.developing ? 'devrow' : 'row' };
    log(state, player, `${p.name} completes row ${L}.`);
  }
}

/**
 * Develop (Mark, 2026-12-24): the two dice name two building types; skip one level in each
 * (a double skips two in that type). You may develop just one of them. 1 iron per level,
 * bought at the cheapest market your network reaches (my choice: no region die is used).
 * steps: { good: levels } e.g. { T: 1, P: 1 } or { T: 2 }.
 */
export function developCost(state, player, steps) {
  const p = state.players[player];
  if (p.power === 'smiths') {
    // Rusa II (test power): Develop costs no iron.
    for (const [g, k] of Object.entries(steps)) if (p.board[g] + k > LEVELS) return null;
    return { silver: 0, buys: [], tolls: [], tp: 0, affordable: true };
  }
  let n = 0;
  for (const [g, k] of Object.entries(steps)) {
    if (p.board[g] + k > LEVELS) return null;
    n += k;
  }
  const found = routes(state, player);
  let best = null;
  for (const place of found.keys()) {
    if (!marketsFrom(state, player, place).length) continue;
    const buy = purchase(state, player, place, Array(n).fill('I'));
    const tolls = [...tollsFor(state, player, routeLinks(found, place)), ...buy.tolls];
    const tp = tolls.reduce((a, t) => a + t.points, 0);
    if (!best || buy.silver + tp < best.silver + best.tp) best = { silver: buy.silver, buys: buy.buys, tolls, tp };
  }
  if (best) best.affordable = best.silver <= p.silver;
  return best;
}

/** The develop choices for two dice values. */
export function developChoices(av, rv) {
  const ga = goodOf(av), gr = goodOf(rv);
  if (ga === gr) return [{ [ga]: 2 }, { [ga]: 1 }];
  return [{ [ga]: 1, [gr]: 1 }, { [ga]: 1 }, { [gr]: 1 }];
}

function developAction(state, player, av, rv, action) {
  const p = state.players[player];
  if (!state.settings.develop) fail('Develop is switched off in this game.');
  const steps = action.steps ?? {};
  const ok = developChoices(av, rv).some((c) => JSON.stringify(Object.entries(c).sort()) === JSON.stringify(Object.entries(steps).sort()));
  if (!ok) fail('Develop the building types on your two dice: one level each, or two with a double.');
  const c = developCost(state, player, steps);
  if (!c) fail('You cannot develop that.');
  if (!c.affordable) fail('Not enough silver.');
  pay(state, player, c);
  for (const [good, skip] of Object.entries(steps)) {
    for (let k = 1; k <= skip; k++) p.skipped[good].push(p.board[good] + k);
    p.board[good] += skip;
    p.developed.push({ good, skip, era: state.era, to: p.board[good] });
    if (p.power === 'smiths2') { p.points += skip; p.from.develop = (p.from.develop ?? 0) + skip; } // test power: Urartu
  }
  const before = p.rowsDone.length;
  state.developing = true;
  checkRows(state, player);
  state.developing = false;
  if (p.rowsDone.length > before) p.developed[p.developed.length - 1].completed = p.rowsDone.length - before;
  log(state, player, `${p.name} develops ${Object.entries(steps).map(([g, k]) => `${k} ${BUILDING_NAMES[g].toLowerCase()}`).join(' and ')}.`);
}

function buildLink(state, player, region, linkId, markets, free = false) {
  const p = state.players[player];
  const rname = REGION_BY_ID[region].name;
  {
    const l = LINKS[linkId];
    if (!l) fail('Choose a connection.');
    if (state.links[l.id] !== null) fail('That connection is already built.');
    if (PLACE_BY_ID[l.a].region !== region && PLACE_BY_ID[l.b].region !== region) fail(`That connection doesn't touch ${rname}.`);
    if (water(l) && !canWater(p, l)) fail('You need Phoenician pilots to build sea lanes and river routes.');
    const found = routes(state, player);
    const ends = [l.a, l.b].filter((id) => found.has(id) && marketsFrom(state, player, id).length);
    if (!ends.length) fail('That connection does not touch your network.');
    ends.sort((x, y) => weight(found.get(x)) - weight(found.get(y)));
    const from = ends[0];
    const routeTolls = tollsFor(state, player, routeLinks(found, from));
    const base = free ? { silver: 0, goods: [] } : linkCost(state, player, l);
    const buy = free ? { silver: 0, buys: [], tolls: [] } : purchase(state, player, from, base.goods, markets);
    const silver = free ? 0 : linkTotal(base, buy.silver);
    if (silver > p.silver) fail(`That costs ${silver} silver and you have ${p.silver}.`);
    pay(state, player, { silver, buys: buy.buys, tolls: [...routeTolls, ...buy.tolls] });
    state.links[l.id] = player;
    log(state, player, `${p.name} builds the ${l.kind === 'sea' ? 'sea lane' : l.kind === 'river' ? 'river route' : 'road'} ${PLACE_BY_ID[l.a].name} to ${PLACE_BY_ID[l.b].name} ${free ? 'free (stables)' : `for ${silver} silver`}.${describeTolls(state, [...routeTolls, ...buy.tolls])}`);
  }
}

function produce(state, player, region, choices = {}) {
  const p = state.players[player];
  const rname = REGION_BY_ID[region].name;
  const prev = previewProduce(state, player, region, choices);
  prev.pay.forEach((n, i) => {
    state.players[i].silver += n;
    gameStats(state)[i === player ? 'ownSale' : 'otherSale'][i] += n;
  });
  prev.tolls.forEach((t, owner) => payTolls(state, owner, t));
  // Forge job: each forge in the region scores points when it produces.
  const fp = state.settings.forgePoints ?? 0;
  if (fp) state.spots.forEach((b, i) => {
    if (b && b.type === 'I' && prev.sales[i] !== HOLD && PLACE_BY_ID[SPOTS[i].place].region === region) {
      state.players[b.owner].points += fp;
      state.players[b.owner].from.forge = (state.players[b.owner].from.forge ?? 0) + fp;
    }
  });
  for (const [r, ds] of Object.entries(prev.dropsAt)) for (const [g, d] of Object.entries(ds)) state.prices[r][g] = Math.max(state.settings.priceMin, state.prices[r][g] - d);
  const paid = prev.pay.map((n, i) => (n ? `${state.players[i].name} ${n}` : '')).filter(Boolean).join(', ');
  const falls = Object.entries(prev.dropsAt).flatMap(([r, ds]) => Object.entries(ds).map(([g, d]) => `${GOOD_NAMES[g].toLowerCase()} -${d}${r === region ? '' : ` in ${REGION_BY_ID[r].name}`}`));
  const away = Object.entries(prev.sales).filter(([, r]) => r !== region && r !== HOLD).map(([i, r]) => `${state.players[state.spots[i].owner].name}'s ${BUILDING_NAMES[state.spots[i].type].toLowerCase()} in ${REGION_BY_ID[r].name}`);
  const held = Object.entries(prev.sales).filter(([, r]) => r === HOLD).map(([i]) => `${state.players[state.spots[i].owner].name}'s ${BUILDING_NAMES[state.spots[i].type].toLowerCase()} in ${PLACE_BY_ID[SPOTS[i].place].name}`);
  // Each player pays for a connection once, however many buildings and goods use it.
  const tolled = prev.tolls.flatMap((t) => [...new Map(t.map((x) => [x.link, x])).values()]);
  log(state, player, `${p.name} produces in ${rname}. ${paid ? `Paid: ${paid}.` : held.length ? 'Nobody sold.' : 'Nothing there yet.'}${falls.length ? ' Prices fall: ' + falls.join(', ') + '.' : ''}${away.length ? ` Sold elsewhere: ${away.join(', ')}.` : ''}${held.length ? ` Kept back: ${held.join(', ')}.` : ''}${describeTolls(state, tolled)}`);
}

function techOptions(state, row) {
  const taken = new Set(state.players.flatMap((p) => p.techs));
  return TECHS.filter((t) => !taken.has(t.id)).map((t) => t.id);
}

function afterAction(state) {
  if (state.pending.type !== 'turn') return;
  if (state.acted < 2) return;
  const left = state.dice.map((d, i) => (d.used ? -1 : i)).filter((i) => i >= 0);
  if (left.length > 1) {
    state.pending = { type: 'pass', player: state.turn };
    return;
  }
  state.shared = left.length ? state.dice[left[0]].v : roll(state);
  endTurn(state);
}

/** Inflation: at the end of each era (except the last), every price rises (Mark, 2026-12-23). */
function inflate(state) {
  const n = state.settings.inflation;
  if (!n) return;
  for (const r of Object.keys(state.prices)) for (const g of GOODS) state.prices[r][g] = Math.min(state.settings.priceMax, state.prices[r][g] + n);
  log(state, null, `Inflation: every market price rises by ${n}.`, 'era');
}

function endTurn(state) {
  const n = state.players.length;
  rollHand(state, state.turn);
  state.turn = nextPlayer(state, state.turn);
  if (state.turn === turnOrder(state)[0]) {
    state.round++;
    if (state.round < state.settings.roundsPerEra) snapshot(state);
    if (state.round >= state.settings.roundsPerEra) {
      scoreEra(state);
      state.round = 0;
      state.era++;
      if (state.era >= state.settings.eras) {
        finish(state);
        snapshot(state);
        return;
      }
      snapshot(state);
      inflate(state);
      const s = state.schedule[state.era];
      log(state, null, `Era ${state.era + 1} begins. ${REGION_BY_ID[s.primary].name} scores first, ${REGION_BY_ID[s.secondary].name} second.`, 'era');
    }
  }
  startTurn(state);
}

/** Buildings per player in a region, with connections there as the tie-break. */
export function presence(state, region) {
  const rows = state.players.map((_, i) => ({ player: i, buildings: 0, links: 0 }));
  state.spots.forEach((b, i) => {
    if (b && PLACE_BY_ID[SPOTS[i].place].region === region) rows[b.owner].buildings += presenceWeight(state.settings, b);
  });
  state.links.forEach((o, i) => {
    if (o === null) return;
    const l = LINKS[i];
    if (PLACE_BY_ID[l.a].region === region || PLACE_BY_ID[l.b].region === region) rows[o].links++;
  });
  // Test power 'rival2' (Babylonia): one extra building in Babylonia's majorities, once you have one there.
  if (region === 'BA') rows.forEach((r) => { if (r.buildings > 0 && state.players[r.player].power === 'rival2') r.buildings += 1; });
  return rows;
}

/** How much a player's home region multiplies their majority points: Ashurbanipal's home is not doubled (Mark, 2026-12-26). */
export function homeFactor(state, player) {
  return state.players[player].power === 'military2' ? state.settings.assyriaHomeMultiplier ?? 1 : state.settings.homeMultiplier ?? 2;
}

/** Points for a region's majority: ties share the places' points, rounded down. */
export function majorityPoints(state, region, table) {
  const rows = presence(state, region).filter((r) => r.buildings > 0);
  // Shamash-shum-ukin (test power 'rival') wins ties in Assyria and Babylonia.
  // Test power 'military': wins ties in every region.
  const edge = (r) => ((state.players[r.player].power === 'rival' && (region === 'AS' || region === 'BA')) || state.players[r.player].power === 'military' ? 1 : 0);
  // Test power 'military2': wins any tie in buildings, before connections are counted.
  const strong = (r) => (state.players[r.player].power === 'military2' ? 1 : 0);
  rows.sort((a, b) => b.buildings - a.buildings || strong(b) - strong(a) || b.links - a.links || edge(b) - edge(a));
  const out = state.players.map(() => 0);
  let i = 0;
  while (i < rows.length) {
    let j = i;
    while (j + 1 < rows.length && rows[j + 1].buildings === rows[i].buildings && strong(rows[j + 1]) === strong(rows[i]) && rows[j + 1].links === rows[i].links && edge(rows[j + 1]) === edge(rows[i])) j++;
    let sum = 0;
    for (let k = i; k <= j; k++) sum += table[k] ?? 0;
    const each = Math.floor(sum / (j - i + 1));
    for (let k = i; k <= j; k++) out[rows[k].player] = each;
    i = j + 1;
  }
  return out;
}

function scoreEra(state) {
  const s = state.schedule[state.era];
  const lines = [];
  for (const [region, table, label] of [
    [s.primary, state.settings.primaryPoints, 'first'],
    [s.secondary, state.settings.secondaryPoints, 'second'],
  ]) {
    // Home regions (test, Mark 2026-12-25): a player's home region scores multiplied for them.
    const pts = majorityPoints(state, region, table).map((n, i) => (state.players[i].home === region ? n * homeFactor(state, i) : n));
    pts.forEach((n, i) => {
      state.players[i].points += n;
      state.players[i].from.eras += n;
    });
    const got = pts.map((n, i) => (n ? `${state.players[i].name} ${n}` : '')).filter(Boolean).join(', ');
    lines.push(`${REGION_BY_ID[region].name} (${label}): ${got || 'nobody has buildings there'}`);
  }
  // Option (test): each player's home region also scores for them, as a second region, in eras it isn't scheduled.
  if (state.settings.homeEveryEra) {
    state.players.forEach((p, i) => {
      if (!p.home || p.home === s.primary || p.home === s.secondary) return;
      const n = majorityPoints(state, p.home, state.settings.secondaryPoints)[i];
      p.points += n;
      p.from.eras += n;
      if (n) lines.push(`${p.name}'s homeland ${REGION_BY_ID[p.home].name}: ${n}`);
    });
  }
  state.lastScoring = { era: state.era };
  log(state, null, `End of era ${state.era + 1}. ${lines.join('. ')}.`, 'era');
}

/** A new building scores for its owner as soon as it goes on the map (Mark, 2026-12-26). Returns its points. */
function scoreBuilding(state, { owner, type, level }) {
  const n = pointsOf(state.settings, type, level);
  state.players[owner].points += n;
  state.players[owner].from.buildings += n;
  return n;
}

/**
 * The longest route a player can trace using only their own connections
 * (roads and sea lanes), counting each connection once. Towns may be passed
 * through more than once.
 */
const routeCache = new WeakMap();

export function longestRoute(state, player) {
  // States are copied on every action, so a cache keyed on the links array is safe.
  let byPlayer = routeCache.get(state.links);
  if (!byPlayer) routeCache.set(state.links, (byPlayer = new Map()));
  const key = player + (state.players[player].techs.includes('borrow') ? 'b' : '');
  if (byPlayer.has(key)) return byPlayer.get(key);
  let best = routeWith(state, player, null);
  if (state.players[player].techs.includes('borrow')) {
    // Caravan treaty: the one other player's connection that helps most.
    const ends = new Set();
    state.links.forEach((o, j) => { if (o === player) ends.add(LINKS[j].a).add(LINKS[j].b); });
    state.links.forEach((o, i) => {
      if (o === null || o === player) return;
      if (ends.has(LINKS[i].a) || ends.has(LINKS[i].b)) best = Math.max(best, routeWith(state, player, i));
    });
  }
  byPlayer.set(key, best);
  return best;
}

/** The longest trail over a player's own connections, plus one extra link if given. */
export function routeWith(state, player, extra) {
  const mine = LINKS.filter((l, i) => state.links[i] === player || i === extra);
  if (!mine.length) return 0;
  const bit = new Map(mine.map((l, k) => [l.id, 1n << BigInt(k)]));
  const at = new Map();
  for (const l of mine) for (const end of [l.a, l.b]) (at.get(end) ?? at.set(end, []).get(end)).push(l);
  // Longest walk from a place without reusing a link, memoised on (place, links used).
  const memo = new Map();
  const walk = (place, used) => {
    const key = place + ':' + used;
    if (memo.has(key)) return memo.get(key);
    let best = 0;
    for (const l of at.get(place) ?? []) {
      const b = bit.get(l.id);
      if (used & b) continue;
      best = Math.max(best, 1 + walk(l.a === place ? l.b : l.a, used | b));
    }
    memo.set(key, best);
    return best;
  };
  let best = 0;
  for (const place of at.keys()) best = Math.max(best, walk(place, 0n));
  return best;
}

/**
 * Route lengths, the leaders, and the points each player would get now for
 * their place. Tied players share the average of the places they cover,
 * rounded down. A player with no connections scores nothing.
 */
export function routeLeaders(state) {
  const lengths = state.players.map((_, i) => longestRoute(state, i));
  const top = Math.max(0, ...lengths);
  const table = state.settings.longestRoute;
  const points = lengths.map(() => 0);
  const order = lengths.map((n, i) => i).sort((a, b) => lengths[b] - lengths[a]);
  for (let at = 0; at < order.length; ) {
    let end = at;
    while (end + 1 < order.length && lengths[order[end + 1]] === lengths[order[at]]) end++;
    let sum = 0;
    for (let k = at; k <= end; k++) sum += table[k] ?? 0;
    const each = Math.floor(sum / (end - at + 1));
    for (let k = at; k <= end; k++) if (lengths[order[k]] > 0) points[order[k]] = each;
    at = end + 1;
  }
  return { lengths, top, points, leaders: top > 0 ? lengths.flatMap((n, i) => (n === top ? [i] : [])) : [] };
}

function finish(state) {
  if (state.settings.silverPerPoint > 0) {
    state.players.forEach((p) => {
      const n = Math.floor(p.silver / state.settings.silverPerPoint);
      p.points += n;
      p.from.silver = n;
    });
  }
  const route = routeLeaders(state);
  route.points.forEach((n, i) => {
    state.players[i].points += n;
    state.players[i].from.route = n;
  });
  if (route.top) log(state, null, `Longest routes: ${state.players.map((p, i) => `${p.name} ${route.lengths[i]} (+${route.points[i]})`).join(', ')}.`, 'era');
  const ranking = state.players.map((p, i) => i).sort((a, b) => state.players[b].points - state.players[a].points || state.players[b].silver - state.players[a].silver);
  state.result = { ranking };
  state.phase = 'over';
  state.pending = null;
  state.dice = [];
  log(state, null, `Game over. ${ranking.map((i) => `${state.players[i].name} ${state.players[i].points}`).join(', ')}.`, 'era');
}

/** Region names in die order, for the dice legend. */
export const DIE_REGIONS = REGIONS.map((r) => r.name);
export { PLACES };
