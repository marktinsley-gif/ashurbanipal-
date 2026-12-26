// End-of-game statistics page (Mark, 2026-12-26): points and silver over the game,
// who earned from whose connections, and where each player's silver came from and went.
// Reads state.stats, which the engine records (gameStats in game.js); games saved before it have none.
import { PLAYER_COLOURS } from './board.js';

let W = 640;
const HT = 220;
const PAD = { l: 34, r: 96, t: 12, b: 26 };

function chart(s, key, title, unit, h) {
  W = typeof innerWidth === 'number' && innerWidth < 600 ? 400 : 640; // bigger text on a phone
  const snap = s.stats.snap;
  const vals = s.players.map((_, i) => snap.map((row) => row[i]?.[key] ?? 0));
  const max = Math.max(10, ...vals.flat());
  const step = max > 200 ? 50 : max > 80 ? 20 : 10;
  const top = Math.ceil(max / step) * step;
  const n = snap.length - 1;
  const x = (k) => PAD.l + (k / Math.max(1, n)) * (W - PAD.l - PAD.r);
  const y = (v) => PAD.t + (1 - v / top) * (HT - PAD.t - PAD.b);
  const per = s.settings.roundsPerEra;
  let grid = '';
  for (let v = 0; v <= top; v += step) grid += `<line x1="${PAD.l}" x2="${W - PAD.r}" y1="${y(v)}" y2="${y(v)}" class="gs-grid"/><text x="${PAD.l - 6}" y="${y(v) + 4}" text-anchor="end" class="gs-ax">${v}</text>`;
  for (let e = 0; e * per <= n; e++) {
    if (e) grid += `<line x1="${x(e * per)}" x2="${x(e * per)}" y1="${PAD.t}" y2="${HT - PAD.b}" class="gs-era"/>`;
    if (e * per < n) grid += `<text x="${(x(e * per) + x(Math.min(n, (e + 1) * per))) / 2}" y="${HT - 8}" text-anchor="middle" class="gs-ax">Era ${e + 1}</text>`;
  }
  const order = s.players.map((_, i) => i).sort((a, b) => vals[b][n] - vals[a][n]);
  const lines = order.slice().reverse().map((i) => {
    const d = vals[i].map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const c = PLAYER_COLOURS[i];
    return `${i === 3 ? `<path d="${d}" class="gs-halo"/>` : ''}<path d="${d}" stroke="${c}" class="gs-line"/><circle cx="${x(n)}" cy="${y(vals[i][n])}" r="4" fill="${c}" class="gs-dot"/>`;
  }).join('');
  // Names at the line ends, pushed apart so they don't overlap.
  const tags = order.map((i) => ({ i, y: y(vals[i][n]) + 4 }));
  for (let k = 1; k < tags.length; k++) tags[k].y = Math.max(tags[k].y, tags[k - 1].y + 14);
  const over = tags.at(-1).y - (HT - PAD.b + 4);
  if (over > 0) tags.forEach((t) => { t.y -= over; });
  const names = tags.map(({ i, y: ty }) => `<text x="${x(n) + 8}" y="${ty}" class="gs-name">${h.esc(short(s.players[i].name))} ${vals[i][n]}</text>`).join('');
  const cols = snap.map((_, k) => `<rect x="${x(k) - (W - PAD.l - PAD.r) / Math.max(1, n) / 2}" y="${PAD.t}" width="${(W - PAD.l - PAD.r) / Math.max(1, n)}" height="${HT - PAD.t - PAD.b}" class="gs-hit" data-gs="${key}" data-k="${k}"><title>${when(k, per)}: ${order.map((i) => `${s.players[i].name} ${vals[i][k]}`).join(', ')}</title></rect>`).join('');
  return `<figure class="gs-chart"><figcaption>${title}</figcaption>
    <svg viewBox="0 0 ${W} ${HT}" role="img" aria-label="${title}, by round">${grid}${lines}${names}<line class="gs-cursor" x1="0" x2="0" y1="${PAD.t}" y2="${HT - PAD.b}" style="display:none"/>${cols}</svg>
    <p class="gs-read" data-gs-read="${key}" data-unit="${unit}">Tap the chart to see a round.</p></figure>`;
}

const short = (name) => (name.length > 12 ? `${name.slice(0, 11)}…` : name);
const when = (k, per) => (k === 0 ? 'Start' : `Era ${Math.ceil(k / per)}, round ${((k - 1) % per) + 1}`);

function tollTable(s, h) {
  const t = s.stats.tolls;
  const idx = s.players.map((_, i) => i);
  const max = Math.max(1, ...t.flat());
  const cell = (v) => `<td style="--a:${(v / max).toFixed(2)}">${v || '·'}</td>`;
  return `<h3>Who used whose connections</h3>
    <p class="muted small">Points each player (row) scored when others (column) used their roads, rivers and sea lanes.</p>
    <table class="gs-tolls"><thead><tr><th></th>${idx.map((j) => `<th>${h.pchip(j)}${h.esc(short(s.players[j].name))}</th>`).join('')}<th>Total</th></tr></thead><tbody>
    ${idx.map((i) => `<tr><th>${h.pchip(i)}${h.esc(short(s.players[i].name))}</th>${idx.map((j) => (i === j ? '<td class="gs-self"></td>' : cell(t[i][j]))).join('')}<td><b>${t[i].reduce((a, b) => a + b, 0)}</b></td></tr>`).join('')}
    </tbody></table>`;
}

function silverTable(s, h) {
  const st = s.stats;
  return `<h3>Silver in and out</h3>
    <table class="gs-silver"><thead><tr><th></th><th>From producing</th><th>From others producing</th><th>Spent</th><th>Left</th></tr></thead><tbody>
    ${s.result.ranking.map((i) => `<tr><th>${h.pchip(i)}${h.esc(short(s.players[i].name))}</th><td>${st.ownSale[i]}</td><td>${st.otherSale[i]}</td><td>${st.spent[i]}</td><td>${s.players[i].silver}</td></tr>`).join('')}
    </tbody></table>`;
}

function highlights(s, h) {
  const st = s.stats;
  const P = s.players;
  const name = (i) => `${h.pchip(i)}<b>${h.esc(P[i].name)}</b>`;
  const best = (f) => P.map((_, i) => i).reduce((a, b) => (f(b) > f(a) ? b : a));
  const out = [];
  // Lead changes over the game, counted at the end of each round.
  let leader = null;
  let changes = 0;
  let since = null;
  st.snap.slice(1).forEach((row, k) => {
    const top = Math.max(...row.map((r) => r[1]));
    const who = row.findIndex((r) => r[1] === top);
    if (row.filter((r) => r[1] === top).length > 1) return;
    if (leader !== null && who !== leader) changes++;
    if (who !== leader) since = k + 1;
    leader = who;
  });
  const win = s.result.ranking[0];
  if (changes) out.push(`The lead changed hands ${changes} time${changes === 1 ? '' : 's'}.`);
  else if (since === 1) out.push('One player led from the first round to the last.');
  if (leader === win && since > 1) out.push(`${name(win)} took the lead for good in ${when(since, s.settings.roundsPerEra).toLowerCase()}.`);
  const tollKing = best((i) => st.tolls[i].reduce((a, b) => a + b, 0));
  const tk = st.tolls[tollKing].reduce((a, b) => a + b, 0);
  if (tk) {
    const from = st.tolls[tollKing].indexOf(Math.max(...st.tolls[tollKing]));
    out.push(`${name(tollKing)} earned the most from connections, ${tk} points, ${st.tolls[tollKing][from]} of them from ${name(from)}.`);
  }
  const passive = best((i) => st.otherSale[i]);
  if (st.otherSale[passive]) out.push(`${name(passive)} made ${st.otherSale[passive]} silver when other players produced.`);
  const peak = best((i) => Math.max(...st.snap.map((r) => r[i][0])));
  out.push(`The most silver anyone held was ${Math.max(...st.snap.map((r) => r[peak][0]))}, by ${name(peak)}.`);
  return `<ul class="gs-high">${out.map((t) => `<li>${t}</li>`).join('')}</ul>`;
}

/** The stats page, or '' when this game has no statistics. */
export function statsPage(s, h) {
  if (!s.stats?.snap?.length || !s.result) return '';
  return `<div class="gstats">
    <h2 id="res-h">Game stats</h2>
    ${highlights(s, h)}
    ${chart(s, 1, 'Points over the game', 'points', h)}
    ${chart(s, 0, 'Silver in hand', 'silver', h)}
    ${tollTable(s, h)}
    ${silverTable(s, h)}
  </div>`;
}

export const hasStats = (s) => Boolean(s?.stats?.snap?.length && s.result);

// Tap or hover a round to read every player's number for it.
function show(e) {
  const r = e.target.closest?.('.gs-hit');
  if (!r) return;
  const svg = r.closest('svg');
  const cur = svg.querySelector('.gs-cursor');
  const cx = Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
  Object.assign(cur.style, { display: '' });
  cur.setAttribute('x1', cx);
  cur.setAttribute('x2', cx);
  const out = svg.parentElement.querySelector('.gs-read');
  if (out) out.textContent = r.querySelector('title').textContent;
}
document.addEventListener('click', show);
document.addEventListener('pointerover', show);
