// The game table's side panels and small emblems (chosen by Mark, 2026-12-26): technology tiles,
// region dice, player cards, the era track, market prices, new moves on the map and final scores.
import { GOODS, GOOD_NAMES, BUILDING_NAMES, PLACE_BY_ID, REGIONS, REGION_BY_ID, SPOTS, pipColour } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';
import { LEVELS, homeFactor, presence, previewProduce, routeLeaders, sellOptions, turnOrder } from '../engine/game.js';
import { TECH_BY_ID } from '../engine/techs.js';
import { GOOD_COLOURS } from './board.js';
import { colourOf, colourStyle } from '../data/colours.js';
import { iconSvg } from './icons.js';
import { projected, rulerName } from './scenes.js';

// Which rulers' powers are unfolded, remembered because the page is redrawn on every move.
const opened = new Set();
document.addEventListener('toggle', (e) => { const home = e.target.dataset?.powerOf; if (home) opened[e.target.open ? 'add' : 'delete'](home); }, true);

// ------------------------------------------------------------------ region dice

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
/** A die in its region's colour with white pips: the same mark the map uses beside each region's name. */
export const regionDie = (v, size = 34) => `<svg class="rdie" viewBox="0 0 34 34" width="${size}" height="${size}" aria-hidden="true"><rect width="34" height="34" rx="7" fill="${REGIONS[v - 1].colour}"/><path d="M7 1.4H27" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/><path d="M7 32.6H27" stroke="#000" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round"/>${PIPS[v].map((k) => `<circle cx="${8 + ((k - 1) % 3) * 9}" cy="${8 + Math.floor((k - 1) / 3) * 9}" r="3.1" fill="${pipColour(v)}"/>`).join('')}</svg>`;
const dieOf = (id) => REGIONS.findIndex((r) => r.id === id) + 1;

// ------------------------------------------------------------------ technology tile emblems

const CREAM = '#fbf4df', GOLD = '#f0c44c', INK = '#0a2b33';
const smallDie = (x, y, s, v, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s / 34})"><rect x="-17" y="-17" width="34" height="34" rx="7" fill="${CREAM}" stroke="${INK}" stroke-width="2"/>${PIPS[v].map((k) => `<circle cx="${-9 + ((k - 1) % 3) * 9}" cy="${-9 + Math.floor((k - 1) / 3) * 9}" r="3.4" fill="${INK}"/>`).join('')}</g>`;
const petals = (cx, cy, r) => `<g fill="${CREAM}">${Array.from({ length: 12 }, (_, i) => `<ellipse cx="${cx}" cy="${cy - r * 0.68}" rx="${r * 0.17}" ry="${r * 0.32}" transform="rotate(${i * 30} ${cx} ${cy})"/>`).join('')}</g>`;
const badge = (text) => `<circle cx="47" cy="47" r="12.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><text x="47" y="52.5" class="emb-t">${text}</text>`;
const big = (g) => `<rect x="11" y="11" width="38" height="38" rx="7" fill="${GOOD_COLOURS[g]}" stroke="${CREAM}" stroke-width="2"/>${iconSvg(g, 16, 16, 28)}`;
const coinBadge = `<circle cx="47" cy="47" r="12.5" fill="#e9edee" stroke="${INK}" stroke-width="2"/><text x="47" y="52" class="emb-t">+1</text>`;
const line = (d, w = 3.4, c = GOLD) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const EMBLEMS = {
  // An eight-pointed star of Ishtar over the die the diviner fixes.
  setdie: `${smallDie(30, 38, 28, 6)}<path d="M30 5l2.2 6 5.6-2.6-2.6 5.6 6 2.2-6 2.2 2.6 5.6-5.6-2.6-2.2 6-2.2-6-5.6 2.6 2.6-5.6-6-2.2 6-2.2-2.6-5.6 5.6 2.6z" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/>`,
  nudge: `${smallDie(24, 30, 28, 3)}${line('M48 26V11M42 17l6-6 6 6', 4)}${line('M48 34V49M42 43l6 6 6-6', 4)}`,
  reroll: `${smallDie(30, 30, 23, 5, 14)}${line('M11 34A20 20 0 0 1 44 15.5M49 26A20 20 0 0 1 16 44.5')}${line('M44.5 7.5V16H36M15.5 52.5V44H24')}`,
  extradie: `${smallDie(23, 24, 25, 4, -8)}${smallDie(36, 37, 25, 2, 8)}${badge('+1')}`,
  dual: `${line('M8 40L30 24L52 40', 7, INK)}${line('M8 40L30 24L52 40', 4, CREAM)}<circle cx="8.5" cy="40" r="5.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="30" cy="24" r="5.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><circle cx="51.5" cy="40" r="5.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>`,
  // A Phoenician ship with its striped sail.
  sealanes: `<path d="M10 37H50Q52 30 55 28Q56 46 43 48H18Q8 47 6 30Q9 32 10 37Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/><path d="M30 37V8" stroke="${CREAM}" stroke-width="2.6"/><path d="M16 11H44Q41 21 44 31H16Q19 21 16 11Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.6"/><path d="M23.5 11Q26 21 23.5 31M36.5 11Q34 21 36.5 31" stroke="${INK}" stroke-width="1.6" fill="none"/>${line('M7 54q4-4 8 0t8 0t8 0t8 0t8 0t6 0', 2, CREAM)}`,
  cheaproad: `<path d="M22 8H38L50 52H10Z" fill="${CREAM}" stroke="${INK}" stroke-width="1.6"/><path d="M27 8.5L24 20H36L33 8.5M23 24L20.5 34H39.5L37 24M19.5 38L16 51.5H44L40.5 38" fill="none" stroke="${INK}" stroke-width="1.6"/>${badge('−1')}`,
  // A walled post by the road, where royal messengers changed horses.
  waystation: `<path d="M4 47Q18 37 30 42T56 34" fill="none" stroke="${INK}" stroke-width="8.5"/><path d="M4 47Q18 37 30 42T56 34" fill="none" stroke="${CREAM}" stroke-width="5.5"/><path d="M12 35V15H17V19H22V15H28V19H33V15H38V35Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/><path d="M21 35V28Q25 22 29 28V35Z" fill="${INK}"/>${badge('−3')}`,
  borrow: `${[0, 1].map((i) => `<rect x="${i ? 26 : 8}" y="${i ? 26 : 14}" width="26" height="19" rx="9.5" transform="rotate(32 ${i ? 39 : 21} ${i ? 35.5 : 23.5})" fill="none" stroke="${INK}" stroke-width="9"/><rect x="${i ? 26 : 8}" y="${i ? 26 : 14}" width="26" height="19" rx="9.5" transform="rotate(32 ${i ? 39 : 21} ${i ? 35.5 : 23.5})" fill="none" stroke="${i ? GOLD : CREAM}" stroke-width="5.5"/>`).join('')}`,
};
// Tribute: a stack of silver rings, as silver was weighed, not coined (2026-12-26).
for (const n of [6, 8, 10, 12]) EMBLEMS[`sv${n}`] = `${[0, 1, 2].map((k) => `<ellipse cx="26" cy="${40 - k * 9}" rx="17" ry="6.5" fill="#dfe5e8" stroke="${INK}" stroke-width="1.8"/><ellipse cx="26" cy="${40 - k * 9}" rx="8" ry="2.8" fill="#0f5a66" stroke="${INK}" stroke-width="1.2"/>`).join('')}<circle cx="47" cy="47" r="12.5" fill="${GOLD}" stroke="${INK}" stroke-width="2"/><text x="47" y="52.5" class="emb-t"${n > 9 ? ' style="font-size:13px"' : ''}>${n}</text>`;
for (const n of [2, 3, 4, 5]) EMBLEMS[`pts${n}`] = `${petals(30, 30, 25)}<circle cx="30" cy="30" r="12.5" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/><text x="30" y="37" class="emb-t emb-n">${n}</text>`;
for (const g of GOODS) { EMBLEMS['d' + g] = big(g) + badge('−1'); EMBLEMS['x' + g] = big(g) + coinBadge; }

export const emblem = (id, size = 60) => `<svg class="emblem" viewBox="0 0 60 60" width="${size}" height="${size}" role="img" aria-label="${TECH_BY_ID[id].name}"><rect x="1" y="1" width="58" height="58" rx="5" fill="#0f5a66"/><rect x="3.2" y="3.2" width="53.6" height="53.6" rx="3.5" fill="none" stroke="#e9b93c" stroke-width="1.8"/><path d="M4 2.2H56" stroke="#fff" stroke-opacity=".35" stroke-width="1.4"/>${EMBLEMS[id]}</svg>`;

// ------------------------------------------------------------------ player cards

export function playerCards(s, h) {
  const route = routeLeaders(s);
  const top = Math.max(...s.players.map((p) => p.points));
  // Cards in order of play (shuffled each game, 2026-12-26).
  return `<section class="players pcards">${turnOrder(s).map((i) => [s.players[i], i]).map(([p, i]) => {
    const lead = route.leaders.includes(i);
    const r = p.home ? RULER_BY_HOME[p.home] : null;
    return `<article class="pl pcard${s.pending?.player === i ? ' active' : ''}" style="${colourStyle(colourOf(s.players, i))}">
      <div class="pc-top">${h.portrait(p.home, 'pc-face')}<div class="pc-name"><b>${h.pchip(i)}${h.esc(p.name)}</b><span class="muted">${p.home ? `${h.esc(rulerName(p))}<br>` : ''}${h.seatLabel(s, i)}</span></div><span class="pc-score${p.points === top ? ' leads' : ''}"><b>${p.points}</b><small>pts</small></span></div>
      <dl class="pc-stats"><div><dt>Silver</dt><dd>${p.silver}</dd></div><div><dt>Rows</dt><dd>${p.rows}</dd></div><div title="Longest route of their own connections: worth ${route.points[i]} points if the game ended now"><dt>Route</dt><dd>${route.lengths[i]}${lead ? '<i aria-label="longest">★</i>' : ''}</dd></div></dl>
      <div class="pc-cols">${GOODS.map((g) => `<div title="${BUILDING_NAMES[g]}: level ${p.board[g]} of ${LEVELS}">${h.goodChip(g)}<b>${p.board[g]}</b></div>`).join('')}</div>
      ${p.hand?.length && s.phase !== 'over' ? `<div class="pc-hand" title="Dice rolled for their next turn"><small>Next turn</small>${p.hand.map((v) => regionDie(v, 22)).join('')}</div>` : ''}
      ${p.techs.length ? `<div class="pc-techs">${p.techs.map((t) => `<span title="${TECH_BY_ID[t].name}: ${h.esc(TECH_BY_ID[t].text)}">${emblem(t, 32)}</span>`).join('')}</div>` : ''}
      ${r ? `<details class="pc-power" data-power-of="${p.home}" ${opened.has(p.home) ? 'open' : ''}><summary>${h.esc(r.title)}</summary><p>${h.esc(r.name)}, ${REGION_BY_ID[p.home].name}. ${h.esc(r.text)}${homeFactor(s, i) > 1 ? ` Double majority points in ${REGION_BY_ID[p.home].name}.` : ''}</p></details>` : ''}
    </article>`;
  }).join('')}</section>`;
}

// ------------------------------------------------------------------ era track

export function eraTrack(s, h) {
  const over = s.phase === 'over';
  const step = (e, i) => {
    const state = over || i < s.era ? 'done' : i === s.era ? 'now' : '';
    return `<li class="${state}" title="Era ${i + 1}: ${REGION_BY_ID[e.primary].name}, then ${REGION_BY_ID[e.secondary].name}"><small>Era ${i + 1}</small>${regionDie(dieOf(e.primary), 36)}${regionDie(dieOf(e.secondary), 24)}</li>`;
  };
  const e = over ? null : s.schedule[s.era];
  const table = (rid, pts) => {
    const pres = presence(s, rid);
    const gain = projected(s, rid, s.settings[rid === e.primary ? 'primaryPoints' : 'secondaryPoints']);
    const most = Math.max(1, ...pres.map((x) => x.buildings));
    const order = pres.map((x, j) => ({ ...x, j })).filter((x) => x.buildings).sort((a, b) => b.buildings - a.buildings || a.j - b.j);
    return `<div class="et-reg">${regionDie(dieOf(rid), 24)}<b>${REGION_BY_ID[rid].name}</b><span class="et-pts">${pts.map((n) => `<i>${n}</i>`).join('')}</span>
      <ul>${order.map((x) => `<li><span>${h.pchip(x.j)}${h.esc(s.players[x.j].name)}</span><i class="et-bar" style="width:${(x.buildings / most) * 100}%;background:${colourOf(s.players, x.j).hex}"></i><b>${x.buildings}</b><span class="et-gain">${gain[x.j] ? `+${gain[x.j]} pts` : ''}</span></li>`).join('') || '<li class="muted">Nobody has built here yet.</li>'}</ul></div>`;
  };
  return `<section class="schedule etrack"><h2>Era scoring${h.disc()}</h2><ol class="et-steps">${s.schedule.map(step).join('')}</ol>
    ${e ? `<p class="et-now"><b>Scoring at the end of era ${s.era + 1}</b> <span class="muted">buildings, and points if it ended now</span></p>${table(e.primary, s.settings.primaryPoints.filter(Boolean))}${table(e.secondary, s.settings.secondaryPoints.filter(Boolean))}` : ''}</section>`;
}

// ------------------------------------------------------------------ market

export function marketTable(s, hl, h) {
  const all = REGIONS.flatMap((r) => GOODS.map((g) => s.prices[r.id][g]));
  const lo = Math.min(...all), hi = Math.max(...all);
  return `<section class="market mshade"><h2>Markets <small>price in silver</small></h2><table><thead><tr><th>Region</th>${GOODS.map((g) => `<th title="${GOOD_NAMES[g]}">${h.goodChip(g)}</th>`).join('')}</tr></thead><tbody>${REGIONS.map((r, i) => `<tr class="${hl === r.id ? 'hl' : ''}"><th>${regionDie(i + 1, 22)} ${r.name}</th>${GOODS.map((g) => {
    const v = s.prices[r.id][g];
    const best = v === Math.min(...REGIONS.map((q) => s.prices[q.id][g]));
    return `<td><span class="mp" style="--heat:${Math.round(((v - lo) / Math.max(1, hi - lo)) * 100)}%">${v}${best ? '<i title="Cheapest market for this good"></i>' : ''}</span></td>`;
  }).join('')}</tr>`).join('')}</tbody></table><p class="muted small mkey"><span class="mp" style="--heat:0%">low</span><span class="mp" style="--heat:50%">middle</span><span class="mp" style="--heat:100%">high</span> <span class="mk2"><span class="mp" style="--heat:0%">1<i></i></span> cheapest market for that good</span></p></section>`;
}

// ------------------------------------------------------------------ produce now (mock-up for Mark, 2026-12-26)

/** What producing in each region right now would pay each player: a bar per region in the players' colours. */
export function payoutPanel(s, you, h) {
  // Each building is shown at the best price it can reach; a * marks a player who could choose to sell elsewhere (Mark, 2026-12-26).
  const rows = REGIONS.map((r) => {
    const best = {};
    const maybe = new Set();
    s.spots.forEach((b, i) => {
      if (!b || PLACE_BY_ID[SPOTS[i].place].region !== r.id) return;
      const opts = sellOptions(s, i);
      best[i] = opts.reduce((a, o) => (s.prices[o.region][b.type] > s.prices[a.region][b.type] ? o : a)).region;
      if (opts.length > 1) maybe.add(b.owner);
    });
    return { r, pay: previewProduce(s, you ?? 0, r.id, best).pay, maybe };
  });
  const max = Math.max(1, ...rows.map((x) => x.pay.reduce((a, b) => a + b, 0)));
  const mineBest = Number.isInteger(you) ? Math.max(...rows.map((x) => x.pay[you])) : -1;
  const order = turnOrder(s);
  const star = (on) => (on ? '<sup>*</sup>' : '');
  return `<section class="payout"><h2>Produce now <small>silver each player would get</small></h2><ol>${rows.map(({ r, pay, maybe }) => {
    const total = pay.reduce((a, b) => a + b, 0);
    const mine = Number.isInteger(you) ? pay[you] : null;
    return `<li class="${mine !== null && mine === mineBest && mine > 0 ? 'best' : ''}"><span class="po-reg">${regionDie(REGIONS.indexOf(r) + 1, 22)}${h.esc(r.name)}</span>
      <span class="po-bar">${total ? order.filter((i) => pay[i]).map((i) => `<i style="width:${(pay[i] / max) * 100}%;${colourStyle(colourOf(s.players, i))};background:var(--pc)" title="${h.esc(s.players[i].name)}: ${maybe.has(i) ? 'up to ' : ''}${pay[i]} silver"><b>${pay[i] / max > 0.09 ? pay[i] + star(maybe.has(i)) : ''}</b></i>`).join('') : '<em>nothing built</em>'}</span>
      ${mine !== null ? `<span class="po-you" title="What you would get">${mine ? `+${mine}${star(maybe.has(you))}` : '–'}</span>` : ''}</li>`;
  }).join('')}</ol><p class="muted small">Whoever produces, everyone's buildings in that region sell. Amounts assume each building sells at the best price it can reach. <sup>*</sup>This player can choose another market, so may get less. Goods that can only be sold by paying tolls may be kept back. ${Number.isInteger(you) ? 'Gold marks where you would get the most.' : ''}</p></section>`;
}

// ------------------------------------------------------------------ new moves on the map

let seen = null; // the map as it stood when you last ended a turn
let wasMine = false;
/** The spots and links other players have built since your last turn ended. */
export function newMoves(s, you) {
  const mine = s.pending?.player === you;
  // A shorter log than last time means a different game.
  if (!seen || s.log.length < seen.log || (wasMine && !mine)) seen = { spots: [...s.spots], links: [...s.links], log: s.log.length };
  wasMine = mine;
  const spots = new Set(s.spots.flatMap((b, i) => (b && b.owner !== you && !seen.spots[i] ? [i] : [])));
  const links = new Set(s.links.flatMap((o, i) => (o !== null && o !== you && seen.links[i] === null ? [i] : [])));
  return { spots, links };
}

// ------------------------------------------------------------------ results

export const SOURCES = [['eras', 'Eras', '#0f6b78'], ['buildings', 'Buildings', '#e0aa27'], ['tolls', 'Tolls', '#a3341d'], ['route', 'Longest route', '#6fa9ab'], ['forge', 'Forges', '#5f6f7a'], ['techs', 'Tiles', '#c98b52']];
export function resultBars(s, h) {
  const r = s.result;
  const max = Math.max(1, ...s.players.map((p) => p.points));
  return `<ol class="rbars">${r.ranking.map((i, n) => {
    const p = s.players[i];
    return `<li><span class="rb-n">${n + 1}</span>${h.portrait(p.home, 'rb-face')}<div><p><b>${h.pchip(i)}${h.esc(p.name)}</b><b class="rb-t">${p.points}</b></p><div class="rb-bar" style="width:${(p.points / max) * 100}%">${SOURCES.map(([k, label, c]) => (p.from[k] ? `<i style="flex:${p.from[k]};background:${c};color:${['buildings', 'route', 'techs'].includes(k) ? '#1d1a16' : '#fff'}" title="${label}: ${p.from[k]}"><span>${p.from[k] / max > 0.05 ? p.from[k] : ''}</span></i>` : '')).join('')}</div></div></li>`;
  }).join('')}</ol><p class="rb-key">${SOURCES.filter(([k]) => s.players.some((p) => p.from[k])).map(([, label, c]) => `<span><i style="background:${c}"></i>${label}</span>`).join('')}</p>`;
}
