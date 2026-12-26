// The opening of an era: pictures of the two regions about to score.
import { REGION_BY_ID } from '../data/map.js';
import { presence } from '../engine/game.js';
import { landArt } from './lands.js';
import { regionDie } from './panels.js';
import { dieOf } from './scenes.js';

/** The two regions an era scores, with their points, who is ahead and whose home it is. */
export function eraLands(s, n, h) {
  const e = s.schedule[n];
  const card = (rid, points, label) => {
    const have = presence(s, rid).map((x, i) => ({ i, n: x.buildings })).filter((x) => x.n).sort((a, b) => b.n - a.n);
    const home = s.players.findIndex((p) => p.home === rid);
    return `<section class="eo-land">${landArt(rid)}<div><small>${label}</small><h3>${regionDie(dieOf(rid), 30)}${REGION_BY_ID[rid].name}</h3>
      <p class="eo-pts">${points.filter(Boolean).map((p, i) => `<span><b>${p}</b>${['1st', '2nd', '3rd', '4th'][i]}</span>`).join('')}</p>
      <p>${have.length ? `Buildings now: ${have.map((x) => `<span class="eo-n">${h.pchip(x.i)}<b>${x.n}</b></span>`).join('')}` : 'Nobody has built here yet.'}</p>
      ${home >= 0 ? `<p class="muted">Home of ${h.pchip(home)}${h.esc(s.players[home].name)}</p>` : ''}</div></section>`;
  };
  return `<div class="eo-lands">${card(e.primary, s.settings.primaryPoints, 'Scores first')}${card(e.secondary, s.settings.secondaryPoints, 'Scores second')}</div>`;
}

let wasDrafting = false;
let open = false;
export const closeOpening = () => { open = false; };
/** The card for era 1, once every ruler is chosen. Later eras open on the card that ends the one before. */
export function opening(s, drafting, h) {
  if (wasDrafting && !drafting) open = true;
  wasDrafting = drafting;
  if (!open || drafting || s.phase === 'over' || !s.schedule[s.era]) return '';
  return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="eo-h"><div class="dialog erascene">
    <div class="es-head">${h.disc()}<h2 id="eo-h">Era ${s.era + 1} begins</h2></div>${eraLands(s, s.era, h)}
    <div class="buttons"><button class="primary" id="eo-ok">Begin</button></div></div></div>`;
}
