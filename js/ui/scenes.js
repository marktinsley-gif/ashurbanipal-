// Scenes and hints: the ruler steles, what each action offers, the end of an era and the list of moves.
import { GOODS, BUILDING_NAMES, REGIONS, REGION_BY_ID } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';
import { homeFactor, majorityPoints, optionsFor, presence } from '../engine/game.js';
import { TECHS } from '../engine/techs.js';
import { rosette, skylineArt } from './art.js';
import { colourOf, colourStyle } from '../data/colours.js';
import { regionDie } from './panels.js';
import { eraLands } from './eras.js';
import { procession } from './procession.js';

export const rulerName = (p) => RULER_BY_HOME[p.home]?.name ?? '';
export const dieOf = (id) => REGIONS.findIndex((r) => r.id === id) + 1;

// ------------------------------------------------------------------ ruler steles

/** A ruler card shaped like a round-topped stele, with the portrait carved at the top. */
export function stele(r, { by, attrs, s }, h) {
  return `<button class="stele${by >= 0 ? ' taken' : ''}" ${attrs} style="--rc:${REGION_BY_ID[r.home].colour}">
    <span class="st-arch">${h.portrait(r.home, 'st-face')}</span>
    <b class="st-name">${h.esc(r.name)}</b>
    <span class="st-home">${regionDie(dieOf(r.home), 22)}${h.esc(REGION_BY_ID[r.home].name)}</span>
    <span class="st-title">${h.esc(r.title)}</span>
    <span class="st-text">${h.esc(r.text)}</span>
    ${by >= 0 ? `<span class="st-by">${h.pchip(by)}${h.esc(s.players[by].name)}</span>` : ''}</button>`;
}

// ------------------------------------------------------------------ what an action would give

/** One line on what a choice offers right now, and whether it offers anything. */
export function choiceHint(s, you, c) {
  const o = optionsFor(s, you, c.kind, c.region, c.good);
  if (c.kind === 'produce') {
    const pay = o.targets[0]?.pay ?? [];
    const others = pay.reduce((a, n, i) => a + (i === you ? 0 : n), 0);
    const mine = pay[you] ?? 0;
    return { ok: mine + others > 0, text: mine + others ? `you get ${mine} silver, others ${others}` : 'nothing there yet' };
  }
  const can = o.targets.filter((t) => t.affordable);
  if (!o.targets.length) return { ok: false, text: 'nowhere to build' };
  if (!can.length) return { ok: false, text: `too dear: from ${Math.min(...o.targets.map((t) => t.silver))} silver` };
  const what = c.kind === 'build' ? (can.length === 1 ? 'space' : 'spaces') : can.length === 1 ? 'route' : 'routes';
  return { ok: true, text: `${can.length} ${what}, from ${Math.min(...can.map((t) => t.silver))} silver` };
}

// ------------------------------------------------------------------ dice

const lastHands = new Map();
/**
 * True once each time player i rolls their dice for their next turn (at the end of their turn,
 * Mark 2026-12-26), so the tumble plays once and not on every redraw.
 */
export function justRolled(s, i) {
  const key = (s.players[i]?.hand ?? []).join('');
  const was = lastHands.get(i);
  lastHands.set(i, key);
  return was !== undefined && key !== '' && key !== was;
}

// ------------------------------------------------------------------ points if the era ended now

/** Points a region would pay each player if the era ended now, with home regions doubled. */
export const projected = (s, rid, table) => majorityPoints(s, rid, table).map((n, i) => (s.players[i].home === rid ? n * homeFactor(s, i) : n));

/** For the map: every player's buildings in each region, whoever leads first, and whether the region scores this era. */
export function regionCounts(s) {
  if (!s?.schedule.length) return null;
  const e = s.phase === 'over' ? null : s.schedule[s.era];
  return Object.fromEntries(REGIONS.map((r) => {
    // Well separated values give the order the majority rules would, ties and all.
    const worth = majorityPoints(s, r.id, [1e6, 1e4, 1e2, 1]);
    const counts = presence(s, r.id).map(({ player, buildings }) => ({ player, buildings })).sort((a, b) => worth[b.player] - worth[a.player] || a.player - b.player);
    return [r.id, { counts, scoring: e?.primary === r.id || e?.secondary === r.id }];
  }));
}

// ------------------------------------------------------------------ end of an era

let shownEra = null; // the last era whose scoring you have seen
let latestEra = 0;
export function closeEraScene() { shownEra = latestEra; }
const re = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function eraScene(s, h) {
  const ends = s.log.filter((l) => l.k === 'era' && l.t.startsWith('End of era '));
  latestEra = ends.length;
  if (shownEra === null || shownEra > latestEra) shownEra = latestEra;
  if (shownEra === latestEra || s.phase === 'over') return '';
  const n = latestEra, e = s.schedule[n - 1], next = s.schedule[n];
  const text = ends[n - 1].t;
  const part = (rid, label) => {
    const seg = text.split(`${REGION_BY_ID[rid].name} (${label}): `)[1]?.split(/\. [A-Z][a-z]+ \(|\.$/)[0] ?? '';
    const got = s.players.map((p, i) => ({ i, n: Number(seg.match(new RegExp(`(?:^|, )${re(p.name)} (\\d+)`))?.[1] ?? 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    return `<section><h3>${regionDie(dieOf(rid), 34)}${REGION_BY_ID[rid].name}</h3>${got.length ? `<ol>${got.map((x) => `<li>${h.portrait(s.players[x.i].home, 'es-face')}<span>${h.pchip(x.i)}${h.esc(s.players[x.i].name)}${s.players[x.i].home === rid && homeFactor(s, x.i) > 1 ? '<small>home region, doubled</small>' : ''}</span><b>+${x.n}</b></li>`).join('')}</ol>` : '<p class="muted">Nobody has buildings here.</p>'}</section>`;
  };
  const order = s.players.map((p, i) => i).sort((a, b) => s.players[b].points - s.players[a].points);
  return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="era-h"><div class="dialog erascene">
    <div class="es-head">${h.disc()}<h2 id="era-h">Era ${n} ends</h2></div>
    <div class="es-regions">${part(e.primary, 'first')}${part(e.secondary, 'second')}</div>
    <p class="es-order"><b>Standings</b>${order.map((i) => `<span>${h.pchip(i)}${h.esc(s.players[i].name)} <b>${s.players[i].points}</b></span>`).join('')}</p>
    ${next ? `<h3 class="eo-next">Era ${n + 1} begins</h3>${eraLands(s, n, h)}` : ''}
    <div class="buttons"><button class="primary" id="era-ok">Carry on</button></div></div></div>`;
}

// ------------------------------------------------------------------ the list of moves

const goodOfBuilding = (t) => GOODS.find((g) => t.includes(BUILDING_NAMES[g].toLowerCase()));
/** Split a log line into an icon, a headline and the small print. */
function readMove(s, l) {
  const name = l.p !== null && l.p !== undefined ? s.players[l.p].name : '';
  let t = name && l.t.startsWith(name) ? l.t.slice(name.length).replace(/^'s /, '').trim() : l.t;
  t = t.replace(/^\w/, (c) => c.toUpperCase());
  let m;
  if ((m = t.match(/^Builds a (level \d+) (.+?) in (.+?) for (\d+) silver(?: \((.+?)\))?(?:, scoring (\d+))?\.(.*)$/))) return { icon: goodOfBuilding(m[2]), head: `${m[2][0].toUpperCase()}${m[2].slice(1)}, ${m[1]}, in ${m[3]}`, cost: m[4] === '0' ? '0' : `−${m[4]}`, pts: m[6], more: [m[5], m[7].trim()].filter(Boolean).join('. ') };
  if ((m = t.match(/^Builds the (.+?) (\S+(?: \S+)*? to .+?) (free \(stables\)|for (\d+) silver)\.(.*)$/))) return { icon: 'connect', head: `${m[1][0].toUpperCase()}${m[1].slice(1)}, ${m[2]}`, cost: m[4] ? `−${m[4]}` : 'free', more: m[5].trim() };
  if ((m = t.match(/^Produces in (\w+)\. ?(?:Paid: (.+?)\.)?(.*)$/))) {
    const mine = m[2]?.match(new RegExp(`(?:^|, )${re(name)} (\\d+)`))?.[1];
    return { icon: 'produce', head: `Produces in ${m[1]}`, cost: mine ? `+${mine}` : '', more: [m[2] ? `Paid ${m[2]}` : '', m[3].trim()].filter(Boolean).join('. ') };
  }
  if ((m = t.match(/^Takes (\d+) silver\.$/))) return { icon: 'income', head: 'Takes silver', cost: `+${m[1]}`, more: '' };
  if ((m = t.match(/^Takes (.+?): (.*)$/)) && TECHS.some((x) => x.name === m[1])) return { tile: TECHS.find((x) => x.name === m[1]).id, head: m[1], more: m[2] };
  if (/^Develops /.test(t)) return { icon: 'develop', head: t.replace(/\.$/, ''), more: '' };
  return { head: t.replace(/\.$/, ''), more: '' };
}
export function moveList(s, h) {
  const lines = s.log.slice(-60).reverse();
  return `<section class="log moves"><h2>What happened</h2><ol>${lines.map((l) => {
    if (l.k === 'era') { const [a, ...b] = l.t.split('. '); return `<li class="mv-era"><b>${h.esc(a.replace(/\.$/, ''))}</b>${b.length ? `<span>${h.esc(b.join('. '))}</span>` : ''}</li>`; }
    const m = readMove(s, l);
    const who = l.p !== null && l.p !== undefined;
    return `<li style="${who ? colourStyle(colourOf(s.players, l.p)) : '--pc:transparent'}"><span class="mv-i">${m.tile ? h.emblem(m.tile, 28) : m.icon ? h.actionIcon(m.icon) : ''}</span><div>${who ? `<small>${h.esc(s.players[l.p].name)}</small>` : ''}<b>${h.esc(m.head)}</b>${m.more ? `<span>${h.esc(m.more)}</span>` : ''}</div><span class="mv-c">${m.cost ? `<b class="${m.cost[0] === '+' ? 'up' : ''}">${m.cost}</b>` : ''}${m.pts ? `<small>+${m.pts} pt${m.pts === '1' ? '' : 's'}</small>` : ''}</span></li>`;
  }).join('')}</ol></section>`;
}

// ------------------------------------------------------------------ finished rows and the winner

export const rowRosette = () => `<svg class="row-ros" viewBox="0 0 40 40" role="img" aria-label="Row complete, tile taken"><circle cx="20" cy="20" r="19" fill="#0d4a55"/>${rosette(20, 20, 17, '#f0c44c', '#fbf4df')}</svg>`;

export function victory(s, h) {
  const w = s.players[s.result.ranking[0]];
  const r = RULER_BY_HOME[w.home];
  return `<div class="victory">${skylineArt()}<div class="v-face">${h.portrait(w.home, 'v-port')}</div>
    <h2 id="res-h">${h.esc(w.name)} wins</h2><p>${r ? `${h.esc(r.name)}${r.name.includes(' of ') ? '' : ` of ${REGION_BY_ID[w.home].name}`} is the greatest ruler of the age` : ''}</p>${procession(s)}</div>`;
}
