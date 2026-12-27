// End-of-game statistics page (Mark, 2026-12-26): points and silver over the game,
// who earned from whose connections, and where each player's silver came from and went.
// Reads state.stats, which the engine records (gameStats in game.js); games saved before it have none.
import { colourOf } from '../data/colours.js';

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
    const { hex: c, day } = colourOf(s.players, i);
    return `${day ? `<path d="${d}" class="gs-halo"/>` : ''}<path d="${d}" stroke="${c}" class="gs-line"/><circle cx="${x(n)}" cy="${y(vals[i][n])}" r="4" fill="${c}" class="gs-dot"/>`;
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
    <table class="gs-tolls"><thead><tr><th></th>${idx.map((j) => `<th>${h.pchip(j, s.players)}${h.esc(short(s.players[j].name))}</th>`).join('')}<th>Total</th></tr></thead><tbody>
    ${idx.map((i) => `<tr><th>${h.pchip(i, s.players)}${h.esc(short(s.players[i].name))}</th>${idx.map((j) => (i === j ? '<td class="gs-self"></td>' : cell(t[i][j]))).join('')}<td><b>${t[i].reduce((a, b) => a + b, 0)}</b></td></tr>`).join('')}
    </tbody></table>`;
}

function silverTable(s, h) {
  const st = s.stats;
  return `<h3>Silver in and out</h3>
    <table class="gs-silver"><thead><tr><th></th><th>From producing</th><th>From others producing</th><th>Spent</th><th>Left</th></tr></thead><tbody>
    ${s.result.ranking.map((i) => `<tr><th>${h.pchip(i, s.players)}${h.esc(short(s.players[i].name))}</th><td>${st.ownSale[i]}</td><td>${st.otherSale[i]}</td><td>${st.spent[i]}</td><td>${s.players[i].silver}</td></tr>`).join('')}
    </tbody></table>`;
}

function highlights(s, h) {
  const out = highlightList(s, (i) => `${h.pchip(i, s.players)}<b>${h.esc(s.players[i].name)}</b>`);
  return `<ul class="gs-high">${out.map((t) => `<li>${t}</li>`).join('')}</ul>`;
}

/** The highlight sentences; `name(i)` writes a player's name (as HTML on the page, as text in the picture). */
function highlightList(s, name) {
  const st = s.stats;
  const P = s.players;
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
  return out;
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

// ------------------------------------------------------------------ the stats as a picture to share (Mark, 2026-12-27)

const PW = 1080;
const INK = '#2b2219';
const MUTED = '#6d655a';

/** Draws the stats page on a canvas, in the style of the results picture. */
export async function drawStats(canvas, s) {
  await Promise.all([document.fonts.load('40px Marcellus'), document.fonts.load("30px 'Alegreya Sans'"), document.fonts.load("700 30px 'Alegreya Sans'")]).catch(() => {});
  const P = s.players;
  const lines = highlightList(s, (i) => P[i].name);
  // The picture grows with the number of highlight lines and players.
  const m = document.createElement('canvas').getContext('2d');
  m.font = "30px 'Alegreya Sans', sans-serif";
  const hl = lines.reduce((a, line) => a + wrap(m, line, PW - 152 - 30).length * 38 + 8, 0);
  const PH = 244 + hl + 24 + 390 + 60 + 60 + 48 + P.length * 52 + 44 + 22 + 38 + P.length * 48 + 130;
  canvas.width = PW;
  canvas.height = PH;
  const c = canvas.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, PH);
  sky.addColorStop(0, '#0a3c49');
  sky.addColorStop(0.5, '#0d4550');
  sky.addColorStop(1, '#08303a');
  c.fillStyle = sky;
  c.fillRect(0, 0, PW, PH);
  // A band of glazed-brick rosettes along the top and bottom.
  for (const y of [22, PH - 22]) for (let x = 30; x < PW; x += 60) rosette(c, x, y);
  c.fillStyle = '#fbf5e6';
  round(c, 36, 52, PW - 72, PH - 104, 22);
  c.fill();
  const L = 76;
  const R = PW - 76;
  const win = s.result.ranking[0];
  c.fillStyle = INK;
  c.font = "60px Marcellus, Georgia, serif";
  c.fillText('Game stats', L, 140);
  c.font = "30px 'Alegreya Sans', sans-serif";
  c.fillStyle = MUTED;
  c.fillText(`${P[win].name} wins with ${P[win].points} points · ${P.length} players · ${s.settings.eras} eras`, L, 186);
  // Highlights.
  let y = 244;
  c.font = "30px 'Alegreya Sans', sans-serif";
  for (const line of lines) {
    const rows = wrap(c, line, R - L - 30);
    c.fillStyle = '#c9961f';
    c.beginPath(); c.arc(L + 7, y - 10, 6, 0, 7); c.fill();
    c.fillStyle = INK;
    rows.forEach((t, k) => c.fillText(t, L + 30, y + k * 38));
    y += rows.length * 38 + 8;
  }
  // Points over the game.
  y += 24;
  y = picChart(c, s, 1, 'Points over the game', L, y, R, 390);
  // Who used whose connections.
  y += 60;
  c.fillStyle = INK;
  c.font = "38px Marcellus, Georgia, serif";
  c.fillText('Who used whose connections', L, y);
  c.font = "24px 'Alegreya Sans', sans-serif";
  c.fillStyle = MUTED;
  c.fillText('Points each player (row) scored from each other player (column)', L, y + 34);
  y += 60;
  const idx = P.map((_, i) => i);
  const name0 = 250;
  const colW = (R - L - name0) / (idx.length + 1);
  const t = s.stats.tolls;
  const max = Math.max(1, ...t.flat());
  const rowH = 52;
  c.font = "700 24px 'Alegreya Sans', sans-serif";
  idx.forEach((j) => { chip(c, L + name0 + colW * j + colW / 2, y + 22, 13, colourOf(s.players, j).hex); });
  c.fillStyle = INK;
  c.textAlign = 'center';
  c.fillText('Total', L + name0 + colW * idx.length + colW / 2, y + 31);
  y += 48;
  for (const i of idx) {
    c.textAlign = 'left';
    chip(c, L + 14, y + rowH / 2, 13, colourOf(s.players, i).hex);
    c.fillStyle = INK;
    c.font = "700 28px 'Alegreya Sans', sans-serif";
    c.fillText(fit(c, P[i].name, name0 - 50), L + 38, y + rowH / 2 + 10);
    c.textAlign = 'center';
    idx.forEach((j) => {
      const x = L + name0 + colW * j;
      c.fillStyle = i === j ? 'rgba(43,34,25,.07)' : `rgba(224,170,39,${((t[i][j] / max) * 0.55).toFixed(2)})`;
      c.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      if (i !== j) { c.fillStyle = INK; c.font = "28px 'Alegreya Sans', sans-serif"; c.fillText(t[i][j] ? String(t[i][j]) : '·', x + colW / 2, y + rowH / 2 + 10); }
    });
    c.font = "700 28px 'Alegreya Sans', sans-serif";
    c.fillStyle = INK;
    c.fillText(String(t[i].reduce((a, b) => a + b, 0)), L + name0 + colW * idx.length + colW / 2, y + rowH / 2 + 10);
    y += rowH;
  }
  // Silver in and out.
  y += 44;
  c.textAlign = 'left';
  c.fillStyle = INK;
  c.font = "38px Marcellus, Georgia, serif";
  c.fillText('Silver in and out', L, y);
  y += 22;
  const heads = ['Producing', 'Others producing', 'Spent', 'Left'];
  const cw = (R - L - name0) / heads.length;
  c.font = "700 22px 'Alegreya Sans', sans-serif";
  c.fillStyle = MUTED;
  c.textAlign = 'center';
  heads.forEach((hd, k) => c.fillText(hd, L + name0 + cw * k + cw / 2, y + 26));
  y += 38;
  const st = s.stats;
  for (const i of s.result.ranking) {
    c.textAlign = 'left';
    chip(c, L + 14, y + 24, 13, colourOf(s.players, i).hex);
    c.fillStyle = INK;
    c.font = "700 28px 'Alegreya Sans', sans-serif";
    c.fillText(fit(c, P[i].name, name0 - 50), L + 38, y + 34);
    c.textAlign = 'center';
    c.font = "28px 'Alegreya Sans', sans-serif";
    [st.ownSale[i], st.otherSale[i], st.spent[i], P[i].silver].forEach((v, k) => c.fillText(String(v), L + name0 + cw * k + cw / 2, y + 34));
    c.fillStyle = 'rgba(43,34,25,.12)';
    c.fillRect(L, y + 48, R - L, 1);
    y += 48;
  }
  c.textAlign = 'left';
  c.font = "22px 'Alegreya Sans', sans-serif";
  c.fillStyle = MUTED;
  c.fillText("Ashurbanipal's world", L, PH - 76);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `Game stats. ${highlightList(s, (i) => P[i].name).join(' ')}`);
  return y;
}

function picChart(c, s, key, title, L, top, R, height) {
  const snap = s.stats.snap;
  const vals = s.players.map((_, i) => snap.map((row) => row[i]?.[key] ?? 0));
  const max = Math.max(10, ...vals.flat());
  const step = max > 200 ? 50 : max > 80 ? 20 : 10;
  const ceil = Math.ceil(max / step) * step;
  const n = snap.length - 1;
  c.fillStyle = INK;
  c.font = "38px Marcellus, Georgia, serif";
  c.textAlign = 'left';
  c.fillText(title, L, top);
  const t0 = top + 30;
  const b0 = top + height - 36;
  const l0 = L + 48;
  const r0 = R - 190;
  const x = (k) => l0 + (k / Math.max(1, n)) * (r0 - l0);
  const y = (v) => t0 + (1 - v / ceil) * (b0 - t0);
  c.font = "20px 'Alegreya Sans', sans-serif";
  c.lineWidth = 1;
  for (let v = 0; v <= ceil; v += step) {
    c.strokeStyle = 'rgba(43,34,25,.12)';
    c.beginPath(); c.moveTo(l0, y(v)); c.lineTo(r0, y(v)); c.stroke();
    c.fillStyle = MUTED; c.textAlign = 'right'; c.fillText(String(v), l0 - 10, y(v) + 7);
  }
  const per = s.settings.roundsPerEra;
  c.textAlign = 'center';
  for (let e = 0; e * per <= n; e++) {
    if (e) { c.strokeStyle = 'rgba(43,34,25,.3)'; c.setLineDash([5, 7]); c.beginPath(); c.moveTo(x(e * per), t0); c.lineTo(x(e * per), b0); c.stroke(); c.setLineDash([]); }
    if (e * per < n) { c.fillStyle = MUTED; c.fillText(`Era ${e + 1}`, (x(e * per) + x(Math.min(n, (e + 1) * per))) / 2, b0 + 28); }
  }
  const order = s.players.map((_, i) => i).sort((a, b) => vals[b][n] - vals[a][n]);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const i of order.slice().reverse()) {
    const path = () => { c.beginPath(); vals[i].forEach((v, k) => (k ? c.lineTo(x(k), y(v)) : c.moveTo(x(k), y(v)))); };
    const { hex, day } = colourOf(s.players, i);
    if (day) { c.strokeStyle = MUTED; c.lineWidth = 9; path(); c.stroke(); }
    c.strokeStyle = hex; c.lineWidth = 5; path(); c.stroke();
    chip(c, x(n), y(vals[i][n]), 9, hex);
  }
  const tags = order.map((i) => ({ i, y: y(vals[i][n]) + 9 }));
  for (let k = 1; k < tags.length; k++) tags[k].y = Math.max(tags[k].y, tags[k - 1].y + 30);
  const over = tags.at(-1).y - (b0 + 10);
  if (over > 0) tags.forEach((tg) => { tg.y -= over; });
  c.textAlign = 'left';
  c.font = "700 24px 'Alegreya Sans', sans-serif";
  c.fillStyle = INK;
  for (const { i, y: ty } of tags) c.fillText(`${fit(c, s.players[i].name, 120)} ${vals[i][n]}`, x(n) + 18, ty);
  return top + height;
}

function chip(c, x, y, r, colour) {
  c.fillStyle = MUTED;
  c.beginPath(); c.arc(x, y, r + 1.5, 0, 7); c.fill();
  c.fillStyle = colour;
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

function rosette(c, x, y) {
  c.fillStyle = '#fbf5e6';
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; c.beginPath(); c.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 6, 3.5, a, 0, 7); c.fill(); }
  c.fillStyle = '#e0aa27';
  c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
}

function round(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function wrap(c, text, width) {
  const out = [''];
  for (const word of text.split(' ')) {
    const next = `${out[out.length - 1]} ${word}`.trim();
    if (c.measureText(next).width > width && out[out.length - 1]) out.push(word); else out[out.length - 1] = next;
  }
  return out;
}

function fit(c, text, width) {
  if (c.measureText(text).width <= width) return text;
  let t = text;
  while (t.length > 1 && c.measureText(`${t}…`).width > width) t = t.slice(0, -1);
  return `${t}…`;
}

/** Share the stats picture, or download it where sharing files isn't possible. */
export async function shareStats(s) {
  const canvas = document.createElement('canvas');
  await drawStats(canvas, s);
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  const file = new File([blob], 'game-stats.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* the player changed their mind */ } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ------------------------------------------------------------------ stats kept in the hall of kings (Mark, 2026-12-27)

/** What the hall keeps of a game's stats: numbers only, with the few settings the page needs. */
export function statsRecord(s) {
  if (!hasStats(s)) return null;
  const { snap, tolls, ownSale, otherSale, spent } = s.stats;
  return { snap, tolls, ownSale, otherSale, spent, silver: s.players.map((p) => p.silver), per: s.settings.roundsPerEra, eras: s.settings.eras };
}

/** A game kept in the hall, shaped like a finished state for the stats page and picture. */
export function statsFrom(g) {
  const { silver, per, eras, ...stats } = g.stats;
  return {
    players: g.players.map((p, i) => ({ name: p.name, colour: p.colour, points: p.points, silver: silver[i] ?? 0 })),
    settings: { roundsPerEra: per, eras },
    result: { ranking: g.ranking },
    stats,
  };
}

/** Opens the stats page over the hall of kings, outside the part of the page that is redrawn. */
export function openStats(s, h) {
  closeStats();
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="gs-hall"><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="res-h">${statsPage(s, h)}
    <div class="buttons"><button class="primary" id="gs-share">Share the stats</button><button id="gs-close">Close</button></div></div></div>`);
  const box = document.getElementById('gs-hall');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.id === 'gs-share') shareStats(s);
    else if (b?.id === 'gs-close' || e.target === box) closeStats();
  });
}
const closeStats = () => document.getElementById('gs-hall')?.remove();
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeStats(); });
