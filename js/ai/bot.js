// Computer players. They look at every legal move for the dice they have and
// pick the one a simple scoring rule likes best. They play sensibly, not well.
// Since 2026-12-26 they value a building's majority by the actual race in its region.

import { GOODS, LINKS, PLACE_BY_ID, REGIONS, SPOTS } from '../data/map.js';
import { TECH_BY_ID } from '../engine/techs.js';
import { HOLD, applyAction, canHold, developChoices, developCost, freeRoadTargets, goodOf, homeFactor, linkTotal, majorityPoints, marketsFrom, sellOptions, nextPlayer, outputOf, pointsOf, routeWith, optionsFor, pairChoices, previewProduce, reach, regionOf, routeLeaders } from '../engine/game.js';
import { nextFloat } from '../engine/rng.js';
import { TUNED } from './tuned.js';


/**
 * Leanings for testing strategies: each multiplies part of the scoring rule.
 * The app's computer players use 'balanced'.
 */
export const STYLES = {
  balanced: {},
  builder: { build: 1.6, row: 1.5, connect: 0.6, route: 0.3, majority: 0.7 },
  networkOld: { connect: 1.8, route: 2.5, build: 0.8, toll: 0.4 },
  majority: { majority: 3, build: 1.1, connect: 0.8, route: 0.5 },
  merchant: { produce: 1.8, build: 0.9, row: 0.8 },
  networkLite: { connect: 1.3, route: 1.8 },
  builderNet: { build: 1.6, row: 1.5, route: 1.5 },
  // Strategies built round the building jobs (2026-12-24). `favour` multiplies the
  // value of building those types; `spread` scales the pull to build some of everything.
  late: { favour: { T: 2.2 }, late: 2.5, spread: 0.4, row: 0.5 },
  money: { favour: { I: 2.2 }, produce: 1.8, spread: 0.4, row: 0.5 },
  majorities: { favour: { C: 2.2 }, majority: 2.2, spread: 0.4, row: 0.5 },
  network: { favour: { H: 2, P: 1.6 }, connect: 1.5, route: 2, tech: 2, spread: 0.4, row: 0.5 },
  // One leaning per building type (2026-12-24).
  farm: { favour: { G: 2.2 }, spread: 0.4, row: 0.5 },
  weaving: { favour: { T: 2.2 }, late: 2.5, spread: 0.4, row: 0.5 },
  forge: { favour: { I: 2.2 }, produce: 1.8, spread: 0.4, row: 0.5 },
  lumber: { favour: { C: 2.2 }, majority: 2.2, spread: 0.4, row: 0.5 },
  stables: { favour: { H: 2.2 }, connect: 1.5, route: 2, spread: 0.4, row: 0.5 },
  copper: { favour: { P: 2.2 }, tech: 2, spread: 0.4, row: 0.5 },
};
/** Weights in use: tuned by self-play, then multiplied by the leaning's own. Overridable for the tuner. */
let weights = TUNED;
export function setWeights(next) {
  weights = next ?? TUNED;
}
const tw = (k) => weights[k] ?? 1;
const styleOf = (style) => (typeof style === 'object' && style ? style : STYLES[style]);
const w = (style, k) => (styleOf(style)?.[k] ?? 1) * tw(k);
const fav = (style, g) => styleOf(style)?.favour?.[g] ?? 1;
/** Players lean into their tiles: a discount or boost for a building type makes it worth building more of. */
// Lean into discount (d) and boost (x) tiles; the extra pull is tuned by self-play (leanD, leanB).
const lean = (p, g) => (p.techs.includes('d' + g) ? 1 + 0.35 * tw('leanD') : 1) * (p.techs.includes('x' + g) ? 1 + 0.25 * tw('leanB') : 1);
const favFor = (p, style, g) => fav(style, g) * lean(p, g);

/** How many of its own points a computer player would give up to keep a rival from scoring one toll point. */
const tollWeight = (style) => 0.6 * w(style, 'toll');

/**
 * Choose where to buy the goods for a build or connection, weighing the toll points handed to rivals
 * against the silver saved (2026-12-27: they used to buy at the cheapest price whatever the tolls).
 * Returns the target as it was, or with new `buys`, `silver`, `tolls` and the `markets` to ask for.
 */
function weighTolls(state, player, t, style) {
  if (!t.buys?.length || !t.tolls?.length) return t;
  const place = t.spot !== undefined ? SPOTS[t.spot].place : t.from;
  const sv = Math.max(0.05, silverValue(state, player));
  const points = (tolls) => tolls.reduce((a, x) => a + x.points, 0);
  const options = marketsFrom(state, player, place);
  let silver = t.silver;
  const markets = {};
  const tolls = new Map((reach(state, player, place) ?? []).map((x) => [x.link, x]));
  const buys = t.buys.map((b) => {
    let best = null;
    for (const m of options) {
      const unit = state.prices[m.region][b.good];
      const cost = unit * b.qty * sv + points(m.tolls) * tollWeight(style);
      if (!best || cost < best.cost - 1e-9) best = { cost, unit, m };
    }
    silver += (best.unit - b.unit) * b.qty;
    markets[b.good] = best.m.region;
    for (const x of best.m.tolls) tolls.set(x.link, x);
    return { ...b, region: best.m.region, unit: best.unit };
  });
  if (t.base) silver = linkTotal(t.base, buys.reduce((a, b) => a + b.unit * b.qty, 0));
  if (silver > state.players[player].silver) return t; // can't afford to be choosy
  return { ...t, silver, buys, tolls: [...tolls.values()], markets, affordable: true };
}
/** The affordable targets for an action, each buying where this player would. */
const targetsFor = (state, player, kind, region, good, style) => optionsFor(state, player, kind, region, good).targets.filter((t) => t.affordable).map((t) => weighTolls(state, player, t, style));

/** The fraction of the game still to come, from 1 at the start to 0 at the end. */
function remaining(state) {
  const total = state.settings.eras * state.settings.roundsPerEra;
  const done = state.era * state.settings.roundsPerEra + state.round;
  return Math.max(0, 1 - done / total);
}

/** How many points a silver shekel is worth to a computer player now. */
/**
 * How many points a silver shekel is worth to a player now: only what they can still usefully
 * spend. It falls as the game runs out and as their purse outgrows what their remaining
 * actions could spend, reaching nothing at the end (fixed 2026-12-24: bots hoarded late).
 */
function silverValue(state, player) {
  const st = state.settings;
  const floor = st.silverPerPoint > 0 ? 1 / st.silverPerPoint : 0;
  const total = st.eras * st.roundsPerEra;
  const roundsLeft = total - (state.era * st.roundsPerEra + state.round); // this round included
  const actionsLeft = Math.max(0, roundsLeft * 2 - (state.pending?.player === player ? state.acted : 0));
  if (actionsLeft <= 0) return floor;
  const p = state.players[player];
  // What one more build would typically cost this player: the goods for their next levels at middling prices.
  const levels = GOODS.map((g) => Math.min(8, p.board[g] + 1));
  const typical = Math.max(4, (levels.reduce((a, l) => a + st.buildGoods[l - 1], 0) / levels.length) * 6);
  // They can usefully spend on perhaps three actions in four; beyond that, silver is spare.
  const need = actionsLeft * 0.75 * typical;
  const scarcity = Math.max(0, Math.min(1, 1 - p.silver / need));
  const base = 0.05 + 0.25 * remaining(state);
  return Math.max(floor, base * tw('silver') * (0.1 + 0.9 * scarcity) * Math.min(1, actionsLeft / 4));
}

/** Value of one more building in a region for the majorities still to come. */
function majorityValue(state, region, player) {
  let v = 0;
  const home = player !== undefined && state.players[player].home === region;
  if (home && state.settings.homeEveryEra) for (let e = state.era; e < state.schedule.length; e++) {
    const s = state.schedule[e];
    if (s.primary !== region && s.secondary !== region) v += state.settings.secondaryPoints[0] * 0.3 / (1 + (e - state.era));
  }
  for (let e = state.era; e < state.schedule.length; e++) {
    const s = state.schedule[e];
    const soon = 1 / (1 + (e - state.era));
    if (s.primary === region) v += state.settings.primaryPoints[0] * 0.3 * soon;
    if (s.secondary === region) v += state.settings.secondaryPoints[0] * 0.3 * soon;
  }
  return v;
}

/**
 * Majority value of a building on a given spot, from the actual race in the region: the points
 * it adds (and takes from rivals) at the region's coming scorings, blended with the flat estimate
 * for scorings further off, where the race will have changed (2026-12-26).
 */
function majorityGain(state, region, player, spot, kind, level) {
  const sched = state.schedule;
  const st = state.settings;
  const mult = (i) => (state.players[i].home === region ? homeFactor(state, i) : 1);
  let after = null;
  let v = 0;
  for (let e = state.era; e < sched.length; e++) {
    const s = sched[e];
    const table = s.primary === region ? st.primaryPoints : s.secondary === region ? st.secondaryPoints : null;
    if (!table) continue;
    const d = e - state.era;
    const exactW = MAJ_EXACT[Math.min(d, MAJ_EXACT.length - 1)];
    const flat = table[0] * 0.3 * mult(player) / (1 + d);
    let exact = 0;
    if (exactW > 0) {
      after ??= { ...state, spots: state.spots.map((b, i) => (i === spot ? { owner: player, type: kind, level } : b)) };
      const p0 = majorityPoints(state, region, table);
      const p1 = majorityPoints(after, region, table);
      exact = (p1[player] - p0[player]) * mult(player);
      let lost = 0;
      for (let i = 0; i < p0.length; i++) if (i !== player) lost += (p0[i] - p1[i]) * mult(i);
      exact += lost * MAJ_DENY * tw('deny');
    }
    v += exactW * exact + (1 - exactW) * flat;
  }
  return v;
}
const MAJ_EXACT = [0.8, 0.4, 0.15, 0]; // how far to trust the current race, by eras ahead
const MAJ_DENY = 0.3; // points taken from rivals count this much

function value(state, player, kind, region, t, style) {
  const p = state.players[player];
  const sv = silverValue(state, player);
  const left = remaining(state);
  const tollCost = t.tolls?.reduce((a, x) => a + x.points, 0) ?? 0;
  if (GOODS.includes(kind)) {
    const lvl = t.level;
    const st = state.settings;
    let v = pointsOf(st, kind, lvl) * w(style, 'build');
    // Climbing a column opens its later levels: worth more where the points rise steeply.
    const ahead = Math.min(8, lvl + 3);
    v += Math.max(0, pointsOf(st, kind, ahead) - pointsOf(st, kind, lvl)) * 0.25 * left * w(style, 'late');
    const presence = kind === 'C' && st.lumberDoubleFrom && lvl >= st.lumberDoubleFrom ? 2 : 1;
    if (t.spot !== undefined && tw('exactMaj') > 0) v += majorityGain(state, region, player, t.spot, kind, lvl) * w(style, 'majority');
    else v += majorityValue(state, region, player) * presence * w(style, 'majority') * (p.home === region ? homeFactor(state, player) : 1);
    v += outputOf(st, kind, lvl) * state.prices[region][kind] * left * 2.5 * sv * w(style, 'produce') ** 0.5;
    if (kind === 'H' && (st.stablesFreeRoad ?? []).includes(lvl)) v += (1 + 2.5 * left) * w(style, 'connect');
    if (kind === 'P' && (st.copperTech ?? []).includes(lvl)) v += (2 + 5 * left) * w(style, 'tech');
    v *= favFor(p, style, kind);
    const lowest = Math.min(...GOODS.map((g) => p.board[g]));
    if (p.board[kind] === lowest) v += 2.5 * w(style, 'row'); // works toward the next row and its technology
    if (p.board[kind] > lowest + 2) v -= 1.5 * w(style, 'spread');
    v -= t.silver * sv;
    v -= tollCost * 0.6 * w(style, 'toll');
    return v;
  }
  if (kind === 'connect') {
    const l = LINKS[t.link];
    const other = l.a === t.from ? l.b : l.a;
    const reachable = reach(state, player, other) !== null;
    let v = 0.8 * left + (p.silver > 30 ? 1 : 0);
    if (!reachable) {
      const open = PLACE_BY_ID[other].spots.filter((s) => !state.spots[s]).length;
      v += open * (0.6 + 1.2 * left) + 0.5;
    }
    v *= w(style, 'connect');
    // Worth more if it lengthens our own longest route and we're in the race for it.
    const race = routeLeaders(state);
    const now = race.lengths[player];
    if (now >= race.top - 2) {
      if (routeWith(state, player, t.link) > now) v += state.settings.longestRoute[0] * (now + 1 >= race.top ? 0.25 : 0.12) * w(style, 'route');
    }
    v -= t.silver * sv;
    v -= tollCost * 0.6 * w(style, 'toll');
    return v;
  }
  // produce: what everyone would really sell, and the tolls that brings in and hands out
  const t2 = forecast(state, player, region, style);
  const mine = t2.pay[player];
  // Forge job: each forge in the region scores when it produces; rivals' forges score for them.
  let forge = 0;
  const fp = state.settings.forgePoints ?? 0;
  if (fp) state.spots.forEach((b, i) => { if (b && b.type === 'I' && t2.sales[i] && t2.sales[i] !== HOLD) forge += b.owner === player ? fp : -fp / 3; });
  const rivals = t2.pay.reduce((a, n, i) => (i === player ? a : a + n * silverValue(state, i)), 0);
  const paid = tollPoints(t2.tolls[player]) * tollWeight(style);
  const earned = t2.tolls.reduce((a, l, i) => a + (i === player ? 0 : tollPoints(l, player)), 0) * w(style, 'tollIncome');
  return mine * sv * w(style, 'produce') + forge - rivals * 0.35 * tw('rival') - 0.5 - paid + earned;
}

/** Develop: skipping levels makes this column's future builds score as higher levels. */
function developValue(state, player, good, skip, style) {
  const p = state.players[player];
  const st = state.settings;
  const left = remaining(state);
  const lvl = p.board[good];
  const done = 1 - left;
  // Builds still expected in this column: its pace so far; a favoured column expects to be filled.
  const pace = lvl / Math.max(0.2, done);
  const m = Math.round(Math.max(pace * left, favFor(p, style, good) > 1 ? (LEVELS_MAX - lvl) * Math.min(1, 1.5 * left) : 1.5 * left));
  if (m <= 0) return 0;
  // Compare the levels those builds would reach with and without skipping (fixed 2026-12-25: the old
  // version capped both at the top, so skipping a column's own scoring levels looked free).
  const worth = (L) => {
    let v = pointsOf(st, good, L) - st.buildGoods[L - 1] * 5 * silverValue(state, player);
    if (good === 'H' && (st.stablesFreeRoad ?? []).includes(L)) v += 1.5;
    if (good === 'P' && (st.copperTech ?? []).includes(L)) v += (2 + 5 * left) * w(style, 'tech');
    return v;
  };
  let gain = 0;
  for (let L = lvl + skip + 1; L <= Math.min(LEVELS_MAX, lvl + skip + m); L++) gain += worth(L);
  for (let L = lvl + 1; L <= Math.min(LEVELS_MAX, lvl + m); L++) gain -= worth(L);
  return gain * favFor(p, style, good) * w(style, 'late') ** 0.5 + (p.power === 'smiths2' ? skip : 0);
}

/** Develop's pull towards rows: completing one now earns the best tile on offer; closing the gap helps too. */
function developRowValue(state, player, steps, style) {
  const p = state.players[player];
  const st = state.settings;
  const left = remaining(state);
  const after = { ...p.board };
  for (const [g, k] of Object.entries(steps)) after[g] = Math.min(8, after[g] + k);
  let v = 0;
  if (st.developRows) {
    const was = Math.min(...GOODS.map((g) => p.board[g]));
    const now = Math.min(...GOODS.map((g) => after[g]));
    if (now > was) {
      const taken = new Set(state.players.flatMap((q) => q.techs));
      const best = Math.max(0, ...Object.keys(TECH_BY_ID).filter((t) => !taken.has(t)).map((t) => techValue(state, player, t)));
      v += (now - was) * best * w(style, 'row');
    }
    // Raising a column that holds the row back, like building there.
    for (const g of Object.keys(steps)) if (p.board[g] === was) v += 1.5 * w(style, 'row');
  } else {
    const lowest = Math.min(...GOODS.map((g) => p.board[g]));
    for (const [g, k] of Object.entries(steps)) for (let j = 1; j <= k; j++) if (p.board[g] + j > lowest && p.board[g] + j <= 6) v -= 4 * left * w(style, 'row');
  }
  return v;
}
const LEVELS_MAX = 8;

/** How much a computer player wants a technology tile now. */
function techValue(state, player, id) {
  return rawTechValue(state, player, id) * tw('techs');
}
function rawTechValue(state, player, id) {
  const p = state.players[player];
  const left = remaining(state);
  const t = TECH_BY_ID[id];
  if (id === 'extradie') return 4 + 8 * left;
  if (id === 'setdie') return 3 + 7 * left;
  if (id === 'nudge') return 2 + 5 * left;
  if (id === 'reroll') return 1.5 + 4 * left;
  if (t.points) return t.points * (0.4 + 0.6 * (1 - left)); // better saved for late in the game
  if (t.silver) return t.silver * silverValue(state, player); // worth most when silver is short
  if (t.group === 'discount') return (8 - p.board[t.good]) * 0.8 * left + 0.5;
  if (t.group === 'boost') {
    let out = 0;
    state.spots.forEach((b) => { if (b && b.owner === player && b.type === t.good) out += outputOf(state.settings, b.type, b.level); });
    return (out + 2) * 1.2 * left + 0.3;
  }
  if (id === 'dual') return 2 + 6 * left;
  if (id === 'sealanes') return 2 + 6 * left;
  if (id === 'cheaproad') return 1.5 + 4 * left;
  if (id === 'waystation') return p.techs.includes('cheaproad') ? 0 : 1 + 2.7 * left; // Royal road already leaves little to save
  if (id === 'borrow') {
    const r = routeLeaders(state);
    return r.lengths[player] >= r.top - 2 ? 2 + 4 * left : 1;
  }
  return 0;
}

/** Use a dice tile when it clearly improves the best move. */
function usePower(state, player, style) {
  const p = state.players[player];
  const has = (id) => p.techs.includes(id) && !state.usedPowers.includes(id);
  const raid = ['raids', 'raids2'].includes(p.power) && state.raidEra?.[player] !== state.era && state.dice[0]?.shared && !state.dice[0].used;
  if (!has('setdie') && !has('nudge') && !has('reroll') && !raid) return null;
  // The value of an action depends on its kind, region and good, not on which dice: memoise.
  const memo = new Map();
  const bestOf = (kind, region, good) => {
    const key = kind + region + (good ?? '');
    if (memo.has(key)) return memo.get(key);
    let v = -Infinity;
    for (const t of targetsFor(state, player, kind, region, good, style)) v = Math.max(v, value(state, player, kind === 'build' ? good : kind, region, t, style));
    memo.set(key, v);
    return v;
  };
  const income = state.settings.incomeAction * silverValue(state, player) - 2;
  const pairValue = (x, y) => Math.max(income, bestOf('build', regionOf(y), goodOf(x)), bestOf('build', regionOf(x), goodOf(y)), ...[x, y].flatMap((d) => [bestOf('connect', regionOf(d)), bestOf('produce', regionOf(d))]));
  const free = state.dice.map((d, i) => (d.used ? -1 : i)).filter((i) => i >= 0);
  const bestWith = (i, v) => {
    let m = -Infinity;
    const val = (j) => (j === i ? v : state.dice[j].v);
    for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) m = Math.max(m, pairValue(val(free[x]), val(free[y])));
    return m;
  };
  const base = bestWith(-1, 0);
  let best = null;
  const consider = (gain, action) => { if (gain > 0.8 && (!best || gain > best.gain)) best = { gain, action }; };
  for (const i of free) {
    const cur = state.dice[i].v;
    const vals = [1, 2, 3, 4, 5, 6].map((v) => (v === cur ? base : bestWith(i, v)));
    if (has('setdie')) vals.forEach((x, k) => k + 1 !== cur && consider(x - base, { type: 'setdie', die: i, value: k + 1 }));
    if (has('nudge')) for (const delta of [1, -1]) { const v = ((cur - 1 + delta + 6) % 6) + 1; consider(vals[v - 1] - base, { type: 'nudge', die: i, delta }); }
    if (raid && i === 0) vals.forEach((x, k) => k + 1 !== cur && (p.power === 'raids' || Math.abs(k + 1 - cur) === 1) && consider(x - base - 1.5, { type: 'raid', value: k + 1 })); // once an era: keep it for a big gain
    if (has('reroll')) consider(vals.reduce((a, b) => a + b, 0) / 6 - base, { type: 'reroll', die: i });
  }
  return best?.action ?? null;
}

/** All the moves for a turn step, each with its value. */
function candidates(state, player, style, leftCtx = null) {
  const out = [];
  const free = state.dice.map((d, i) => (d.used ? -1 : i)).filter((i) => i >= 0);
  const sv = silverValue(state, player);
  for (let x = 0; x < free.length; x++) {
    for (let y = x + 1; y < free.length; y++) {
      for (const c of pairChoices(state, free[x], free[y])) {
        for (const t of targetsFor(state, player, c.kind, c.region, c.good, style)) {
          const action = { type: 'act', do: c.kind, a: c.a, r: c.r };
          if (t.spot !== undefined) action.spot = t.spot;
          if (t.link !== undefined) action.link = t.link;
          if (t.markets) action.markets = t.markets;
          if (t.markets && t.discount) action.discount = t.discount;
          out.push({ action, v: value(state, player, c.kind === 'build' ? c.good : c.kind, c.region, t, style) });
        }
      }
      out.push({ action: { type: 'income', a: free[x], r: free[y] }, v: state.settings.incomeAction * sv - 2 });
      if (state.settings.develop && !styleOf(style)?.noDevelop) for (const steps of developChoices(state.dice[free[x]].v, state.dice[free[y]].v)) {
        const c = developCost(state, player, steps);
        if (!c || !c.affordable) continue;
        let v = -(c.silver * sv + c.tp * 0.6);
        for (const [good, skip] of Object.entries(steps)) v += developValue(state, player, good, skip, style);
        v += developRowValue(state, player, steps, style);
        out.push({ action: { type: 'act', do: 'develop', a: free[x], r: free[y], steps }, v });
      }
    }
  }
  // The last action of a turn decides which die is passed on: count what it gives the next player.
  if (state.acted === 1 && tw('leftover') > 0) {
    const ctx = leftCtx ?? { state, memo: new Map() };
    for (const c of out) {
      const left = free.filter((i) => i !== c.action.a && i !== c.action.r).map((i) => state.dice[i].v);
      if (left.length) c.v -= tw('leftover') * 0.25 * Math.min(...left.map((d) => dieValueFor(ctx.state, player, d, ctx.memo)));
    }
  }
  return out;
}

/** How much the next player would like to be handed a die showing `d`: their best build it opens. */
function dieValueFor(state, player, d, memo) {
  if (memo.has(d)) return memo.get(d);
  const who = nextPlayer(state, player);
  const good = goodOf(d);
  const region = regionOf(d);
  let best = 0;
  const tried = new Set();
  const tryBuild = (g, r) => {
    if (tried.has(g + r)) return;
    tried.add(g + r);
    for (const t of targetsFor(state, who, 'build', r, g, 'balanced')) best = Math.max(best, value(state, who, g, r, t, 'balanced'));
  };
  // Their dice are rolled already (Mark, 2026-12-26), so count only the builds this die opens with them.
  const hand = state.players[who].hand ?? [];
  if (hand.length) {
    for (const h of hand) {
      tryBuild(good, regionOf(h));
      tryBuild(goodOf(h), region);
    }
  } else {
    for (const r of REGIONS) tryBuild(good, r.id);
    for (const g of GOODS) if (g !== good) tryBuild(g, region);
  }
  memo.set(d, best);
  return best;
}

/**
 * Where a player sells each of their buildings in a producing region, or whether they keep goods back:
 * silver and forge points, less the tolls handed to rivals. A connection is paid for once however many
 * buildings use it, so the buildings are settled together, from two starting points.
 */
function sellChoices(state, player, region, style) {
  const st = state.settings;
  const sv = Math.max(st.holdBack ? 0 : 0.05, silverValue(state, player));
  const rows = [];
  state.spots.forEach((b, i) => {
    if (!b || b.owner !== player || PLACE_BY_ID[SPOTS[i].place].region !== region) return;
    const qty = outputOf(st, b.type, b.level);
    const sales = sellOptions(state, i);
    const opts = sales.map((o) => ({ region: o.region, tolls: o.tolls, gain: qty * state.prices[o.region][b.type] * sv + (b.type === 'I' ? st.forgePoints ?? 0 : 0) }));
    if (canHold(state, sales)) opts.push({ region: HOLD, tolls: [], gain: 0 });
    rows.push({ spot: i, opts });
  });
  const worth = (picks) => {
    const links = new Map();
    let v = 0;
    picks.forEach((k, r) => { const o = rows[r].opts[k]; v += o.gain; for (const t of o.tolls) links.set(t.link, t.points); });
    for (const n of links.values()) v -= n * tollWeight(style);
    return v;
  };
  let best = null;
  for (const start of [rows.map(() => 0), rows.map((r) => r.opts.length - 1)]) {
    const picks = [...start];
    let v = worth(picks);
    for (let pass = 0, moved = true; moved && pass < 4; pass++) {
      moved = false;
      for (let r = 0; r < rows.length; r++) for (let k = 0; k < rows[r].opts.length; k++) {
        const next = picks.with(r, k);
        const x = worth(next);
        if (x > v + 1e-9) { v = x; picks[r] = k; moved = true; }
      }
    }
    if (!best || v > best.v + 1e-9) best = { v, picks };
  }
  return Object.fromEntries(rows.map((r, i) => [r.spot, r.opts[best.picks[i]].region]));
}

/** What producing in a region would really bring, with every owner selling (or keeping back) as a computer player would. */
const forecasts = new WeakMap();
function forecast(state, player, region, style) {
  let m = forecasts.get(state);
  if (!m) forecasts.set(state, (m = new Map()));
  const key = player + region;
  if (!m.has(key)) {
    const choices = Object.assign({}, ...state.players.map((_, i) => sellChoices(state, i, region, i === player ? style : 'balanced')));
    m.set(key, previewProduce(state, player, region, choices));
  }
  return m.get(key);
}
/** Toll points in a list, counting each connection once. */
const tollPoints = (list, owner = null) => [...new Map(list.map((x) => [x.link, x])).values()].reduce((a, x) => a + (owner === null || x.owner === owner ? x.points : 0), 0);

/** Finish any follow-up steps (a tile, a free road) the way a computer player would, without noise. */
function settle(state, player, style) {
  let s = state;
  let guard = 0;
  // Other players' choices of where to sell are settled too, as they would make them (best price).
  while (s.phase !== 'over' && (s.pending.player === player || s.pending.type === 'sell') && s.pending.type !== 'turn' && s.pending.type !== 'pass' && guard++ < 10) {
    s = applyAction(s, chooseBotAction(s, 'normal', { s: 1 }, style, true));
  }
  return s;
}

/**
 * Plan the whole turn: for the most promising first actions, play each out and add the best
 * second action it leaves (which already counts the die passed on).
 */
function planTurn(state, player, style, list) {
  const top = [];
  const seen = new Set();
  for (const c of list) {
    const key = JSON.stringify(c.action);
    if (seen.has(key)) continue;
    seen.add(key);
    top.push(c);
    if (top.length >= PLAN_WIDTH) break;
  }
  let best = null;
  const leftCtx = { state, memo: new Map() }; // the next player's wishes, judged once from the turn's start
  for (const c of top) {
    let total = c.v;
    try {
      const s2 = settle(applyAction(state, { ...c.action, player }), player, style);
      if (s2.phase !== 'over' && s2.pending.type === 'turn' && s2.pending.player === player && s2.acted === 1) {
        const second = candidates(s2, player, style, leftCtx);
        total += Math.max(...second.map((x) => x.v));
      }
    } catch {
      continue;
    }
    if (!best || total > best.total) best = { total, action: c.action };
  }
  return best?.action ?? list[0].action;
}
const PLAN_WIDTH = 6;

/**
 * Choose the next action for the player whose step is pending.
 * @param {any} state
 * @param {'easy' | 'normal'} level
 * @param {{ s: number }} rng
 * @param {string} [style] a key of STYLES, for strategy tests
 */
export function chooseBotAction(state, level, rng, style = 'balanced', quiet = false) {
  const pending = state.pending;
  const player = pending.player;
  if (pending.type === 'ruler') {
    // Rulers tested as roughly even: pick one at random.
    return { type: 'ruler', home: pending.options[Math.floor(nextFloat(rng) * pending.options.length)], player };
  }
  if (pending.type === 'tech') {
    const scored = pending.options.map((t) => ({ t, v: techValue(state, player, t) + (quiet ? 0 : nextFloat(rng) * 0.5) }));
    scored.sort((x, y) => y.v - x.v);
    return { type: 'tech', tech: scored[0].t, player };
  }
  if (pending.type === 'freeroad') {
    let best = null;
    for (const t of freeRoadTargets(state, player)) {
      const v = value(state, player, 'connect', PLACE_BY_ID[LINKS[t.link].a].region, t, style);
      if (!best || v > best.v) best = { v, link: t.link };
    }
    return best ? { type: 'freeroad', link: best.link, player } : { type: 'freeroad', player };
  }
  if (pending.type === 'connect2') {
    const opts = targetsFor(state, player, 'connect', pending.region, undefined, style);
    let best = null;
    for (const t of opts) {
      const v = value(state, player, 'connect', pending.region, t, style);
      if (v > 0 && (!best || v > best.v)) best = { v, link: t.link, markets: t.markets };
    }
    return best ? { type: 'connect2', link: best.link, ...(best.markets ? { markets: best.markets } : {}), player } : { type: 'connect2', player };
  }
  if (pending.type === 'sell') return { type: 'sell', choices: sellChoices(state, player, pending.region, style), player };
  if (pending.type === 'pass') {
    // Pass on the die least useful to the next player.
    const free = state.dice.map((d, i) => (d.used ? -1 : i)).filter((i) => i >= 0);
    const memo = new Map();
    free.sort((i, j) => dieValueFor(state, player, state.dice[i].v, memo) - dieValueFor(state, player, state.dice[j].v, memo));
    return { type: 'pass', die: free[0], player };
  }
  const power = pending.type === 'turn' ? usePower(state, player, style) : null;
  if (power) return { ...power, player };
  const noise = level === 'easy' ? 3 : 0.6;
  const list = candidates(state, player, style).map((c) => ({ ...c, v: c.v + nextFloat(rng) * noise }));
  list.sort((x, y) => y.v - x.v);
  // 'normal' plans both actions of the turn together; 'easy' and 'greedy' take the best single move.
  if (level === 'normal' && pending.type === 'turn' && state.acted === 0) return { ...planTurn(state, player, style, list), player };
  return { ...list[0].action, player };
}

/** Which of these technology tiles a computer player would take now (used for starting tiles). */
export function pickTile(state, player, options) {
  return options.reduce((a, b) => (techValue(state, player, b) > techValue(state, player, a) ? b : a));
}

export { SPOTS };
