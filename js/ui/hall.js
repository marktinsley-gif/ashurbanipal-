// The hall of kings: games finished on this device, each with its result and royal tablets.
import { rulerArt } from './art.js';
import { inscription, titles, openTablets } from './annals.js';
import { REGION_BY_ID } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';

const KEY = 'assyria-playtest/hall';
const MOST = 30;
export function hall() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') ?? []; } catch { return []; }
}
/** What is kept of a finished game: words and results only, so later changes to the map or rules can't spoil it. */
export function record(s, at = Date.now()) {
  const t = titles(s);
  return {
    at,
    ranking: s.result.ranking,
    players: s.players.map((p, i) => ({ name: p.name, home: p.home, points: p.points, title: t[i].name, words: inscription(s, i) })),
  };
}
const same = (a, b) => JSON.stringify([a.ranking, a.players]) === JSON.stringify([b.ranking, b.players]);
/** Keeps a finished game once, however often its results are shown. */
export function remember(s) {
  if (!s?.result) return;
  const game = record(s);
  const games = hall();
  if (games.some((g) => same(g, game))) return;
  try { localStorage.setItem(KEY, JSON.stringify([game, ...games].slice(0, MOST))); } catch { /* no storage: nothing is kept */ }
}

const date = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export function hallPage(games, h) {
  if (!games.length) return '<p>Your finished games will be listed here, with the winner and every player’s royal tablet. They’re kept on this device only.</p>';
  return `<ul class="hall">${games.map((g, k) => {
    const w = g.players[g.ranking[0]];
    const r = RULER_BY_HOME[w.home];
    return `<li><span class="hl-face">${r ? rulerArt(w.home, REGION_BY_ID[w.home].colour) : ''}</span><div><small>${date(g.at)}</small><h3>${h.esc(w.name)}</h3><p>${r ? `${h.esc(r.name)} · ` : ''}${h.esc(w.title)}</p>
      <ol>${g.ranking.map((i) => `<li>${h.pchip(i)}${h.esc(g.players[i].name)} <b>${g.players[i].points}</b></li>`).join('')}</ol><button data-hall="${k}">Read the tablets</button></div></li>`;
  }).join('')}</ul><p class="muted small">Kept on this device only.</p>`;
}
export function installHall(games, h) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hall]');
    if (b) openTablets(games()[Number(b.dataset.hall)], h);
  });
}
