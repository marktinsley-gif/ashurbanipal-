// A picture for every action: a card after each of your own, and the latest move while you wait.
// Like the list of moves in scenes.js, this reads the wording of the log lines in game.js.
import { GOODS, BUILDING_NAMES } from '../data/map.js';
import { TECHS } from '../engine/techs.js';
import { sceneArt } from './art.js';
import { emblem } from './panels.js';

const cap = (t) => t[0].toUpperCase() + t.slice(1);
/** The picture, headline and small print for a line of the log, or null for a line without a picture. */
function picture(s, l) {
  const name = l.p !== null && l.p !== undefined ? s.players[l.p].name : null;
  if (!name || !l.t.startsWith(name)) return null;
  const t = l.t.slice(name.length).trim();
  let m;
  if ((m = t.match(/^builds a (level \d+) (.+?) in (.+?) for (\d+) silver(?: \(.+?\))?(?:, scoring (\d+))?\./))) {
    return { art: GOODS.find((g) => BUILDING_NAMES[g].toLowerCase() === m[2]), head: `${cap(m[2])}, ${m[1]}`, sub: `${m[3]}${m[5] ? ` · +${m[5]} pt${m[5] === '1' ? '' : 's'}` : ''}` };
  }
  if ((m = t.match(/^builds the (road|sea lane|river route) (.+? to .+?) (?:free|for \d)/))) return { art: { road: 'road', 'sea lane': 'sea', 'river route': 'river' }[m[1]], head: cap(m[1]), sub: m[2] };
  if ((m = t.match(/^produces in (\w+)\. ?(?:Paid: (.+?)\.)?/))) {
    const mine = m[2]?.split(', ').find((x) => x.startsWith(`${name} `))?.slice(name.length + 1);
    return { art: 'produce', head: 'Goods sold', sub: `${m[1]}${mine ? ` · +${mine} silver` : ''}` };
  }
  if ((m = t.match(/^develops (.+)\.$/))) return { art: 'develop', head: 'Develop', sub: cap(m[1]) };
  if ((m = t.match(/^takes (\d+) silver\.$/))) return { art: 'income', head: 'Silver', sub: `+${m[1]} silver` };
  if ((m = t.match(/^takes (.+?): /))) {
    const tile = TECHS.find((x) => x.name === m[1]);
    if (tile) return { tile: tile.id, head: tile.name, sub: 'Technology tile' };
  }
  return null;
}
const draw = (p, n) => (p.tile ? emblem(p.tile, n) : sceneArt(p.art));

/** The latest pictured move by anyone else, for the panel shown while you wait. */
export function lastMove(s, you, h) {
  for (let i = s.log.length - 1; i >= Math.max(0, s.log.length - 12); i--) {
    const l = s.log[i];
    if (l.p === you) return '';
    const p = picture(s, l);
    if (p) return `<div class="last-move">${draw(p, 56)}<div><small>${h.pchip(l.p)}${h.esc(s.players[l.p].name)}</small><b>${h.esc(p.head)}</b><span>${h.esc(p.sub)}</span></div></div>`;
  }
  return '';
}

/** The cards sit outside the part of the page that is redrawn, so a redraw doesn't restart them. */
export function installCards() {
  document.body.insertAdjacentHTML('beforeend', '<div id="action-card" aria-hidden="true"></div>');
}

let seen = null; // the length of the log at the last redraw
let hide = 0;
/** Shows a card for a moment after each of your own actions. */
export function showCards(s, you, h) {
  const log = s?.log ?? null;
  const from = seen;
  seen = log ? log.length : null;
  if (!log || you === null || from === null || log.length <= from || log.length - from > 12) return;
  const cards = log.slice(from).filter((l) => l.p === you).map((l) => picture(s, l)).filter(Boolean);
  if (!cards.length) return;
  const box = document.getElementById('action-card');
  box.innerHTML = cards.map((p) => `<div class="bc">${draw(p, 64)}<b>${h.esc(p.head)}</b><span>${h.esc(p.sub)}</span></div>`).join('');
  clearTimeout(hide);
  hide = setTimeout(() => { box.innerHTML = ''; }, 1700);
}
