// The hall of kings: games finished on this device, each with its result and royal tablets.
import { rulerArt } from './art.js';
import { openTablets, summary } from './annals.js';
import { openStats, statsFrom, statsRecord } from './gamestats.js';
import { REGION_BY_ID } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';

const KEY = 'assyria-playtest/hall';
const MOST = 30;
export function hall() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') ?? []; } catch { return []; }
}
/** What is kept of a finished game: words and results only, so later changes to the map or rules can't spoil it. */
export function record(s, at = Date.now()) {
  const stats = statsRecord(s); // games finished since 27 December 2026 keep their stats too
  return { at, ...summary(s), ...(stats ? { stats } : {}) };
}
// Points by kind and colours are left out: games kept before 26 and 27 December 2026 don't have them.
const key = (g) => JSON.stringify([g.ranking, g.players.map(({ from, colour, ...p }) => p)]);
const same = (a, b) => key(a) === key(b);
/** Keeps a finished game once, however often its results are shown. */
export function remember(s) {
  if (!s?.result) return;
  const game = record(s);
  const games = hall();
  const old = games.findIndex((g) => same(g, game));
  if (old >= 0 && (games[old].stats || !game.stats)) return;
  if (old >= 0) games[old] = { ...game, at: games[old].at }; // kept before stats were: add them
  else games.unshift(game);
  try { localStorage.setItem(KEY, JSON.stringify(games.slice(0, MOST))); } catch { /* no storage: nothing is kept */ }
}

const date = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export function hallPage(games, h) {
  if (!games.length) return '<p>Your finished games will be listed here, with the winner and every player’s royal tablet. They’re kept on this device only.</p>';
  return `<ul class="hall">${games.map((g, k) => {
    const w = g.players[g.ranking[0]];
    const r = RULER_BY_HOME[w.home];
    return `<li><span class="hl-face">${r ? rulerArt(w.home, REGION_BY_ID[w.home].colour) : ''}</span><div><small>${date(g.at)}</small><h3>${h.esc(w.name)}</h3><p>${r ? `${h.esc(r.name)} · ` : ''}${h.esc(w.title)}</p>
      <ol>${g.ranking.map((i) => `<li>${h.pchip(i, g.players)}${h.esc(g.players[i].name)} <b>${g.players[i].points}</b></li>`).join('')}</ol><div class="hl-b"><button data-hall="${k}">${w.from ? 'See the results and tablets' : 'Read the tablets'}</button>${g.stats ? `<button data-hall-stats="${k}">Game stats</button>` : ''}</div></div></li>`;
  }).join('')}</ul><p class="muted small">Kept on this device only.</p>`;
}
export function installHall(games, h) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hall]');
    if (b) openTablets(games()[Number(b.dataset.hall)], h);
    const st = e.target.closest('[data-hall-stats]');
    const g = st && games()[Number(st.dataset.hallStats)];
    if (g?.stats) openStats(statsFrom(g), h);
  });
}
