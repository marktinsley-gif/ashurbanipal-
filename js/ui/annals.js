// The end of the game as an Assyrian king would record it: a title for each ruler, and a clay tablet of
// their deeds that can be shared as a picture.
import { BUILDING_NAMES, GOODS, PLACE_BY_ID, REGION_BY_ID, REGIONS, SPOTS } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';
import { routeLeaders } from '../engine/game.js';
import { colourOf } from '../data/colours.js';
import { SOURCES } from './panels.js';

const some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** What each player did, taken from the finished game. */
function deeds(s, i) {
  const p = s.players[i];
  const mine = s.spots.flatMap((b, id) => (b?.owner === i ? [{ ...b, place: PLACE_BY_ID[SPOTS[id].place] }] : []));
  const count = (rid) => mine.filter((b) => b.place.region === rid).length;
  const most = REGIONS.filter((r) => count(r.id) === Math.max(...REGIONS.map((q) => count(q.id))));
  return {
    p, mine,
    towns: new Set(mine.map((b) => b.place.id)).size,
    best: mine.reduce((a, b) => (!a || b.level > a.level ? b : a), null),
    region: most.length === 1 ? most[0].name : null, // no single answer when two regions tie
    links: s.links.filter((o) => o === i).length,
    route: routeLeaders(s).lengths[i],
  };
}

const TITLES = [
  ['Lord of the four quarters', (d) => d.p.from.eras, (n) => `${some(n, 'point')} from majorities`],
  ['The great builder', (d) => d.p.from.buildings, (n) => `${some(n, 'point')} from buildings`],
  ['Keeper of the royal road', (d) => d.route, (n) => `a route of ${some(n, 'connection')}`],
  ['Taker of tolls', (d) => d.p.from.tolls, (n) => `${some(n, 'point')} from tolls`],
  ['Friend of the scribes', (d) => d.p.techs.length, (n) => some(n, 'technology tile')],
  ['Master of the treasury', (d) => d.p.silver, (n) => `${n} silver left in the chest`],
  ['Founder of cities', (d) => d.towns, (n) => `buildings in ${some(n, 'town')}`],
];
/** One title each, no two alike: whatever a ruler did best compared with the others. */
export function titles(s) {
  const all = s.players.map((_, i) => deeds(s, i));
  const claims = TITLES.flatMap(([name, of, say]) => {
    const n = all.map(of);
    const rest = (i) => Math.max(1, (n.reduce((a, b) => a + b, 0) - n[i]) / (n.length - 1));
    return n.map((v, i) => ({ i, name, say: say(v), lead: v === Math.max(...n) && v > 0 ? 1 : 0, by: v / rest(i) }));
  }).sort((a, b) => b.lead - a.lead || b.by - a.by);
  const out = [];
  for (const c of claims) if (!out[c.i] && !out.some((x) => x?.name === c.name)) out[c.i] = c;
  return out;
}

/** The words of the tablet, after the royal inscriptions: name and titles, deeds, and a plea to later kings. */
export function inscription(s, i) {
  const d = deeds(s, i);
  const r = RULER_BY_HOME[d.p.home];
  const lines = [];
  if (d.mine.length) lines.push(`In ${some(s.settings.eras, 'era')} I built in ${some(d.towns, 'town')}${d.region ? `, and most of all in ${d.region}` : ''}.`);
  if (d.best) lines.push(`In ${d.best.place.name} I built ${d.best.type === 'H' ? 'stables' : `a ${BUILDING_NAMES[d.best.type].toLowerCase()}`} of the ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][d.best.level - 1]} level${d.best.level > 4 ? ', the like of which no king before me had seen' : ''}.`);
  if (d.links) lines.push(`I opened ${d.links === 1 ? 'a road' : `${d.links} roads and routes`}. ${d.p.from.tolls ? `The other kings used ${d.links === 1 ? 'it' : 'them'} and gave me ${some(d.p.from.tolls, 'point')}.` : ''}`.trim());
  if (d.p.techs.length) lines.push(`I set ${some(d.p.techs.length, 'tablet')} in my library, for my own reading.`);
  return { head: `I, ${r ? `${r.name}, king of ${REGION_BY_ID[d.p.home].name}` : d.p.name}`, lines, end: 'You who come after me: when this palace grows old, read my name, and set it back in its place.', sign: `${d.p.name} · ${titles(s)[i].name} · ${some(d.p.points, 'point')}` };
}

// ------------------------------------------------------------------ the tablet as a picture

/** A drawing from the art sheet as an image a canvas can use: its colours are copied out of the stylesheet. */
async function drawing(symbol, w = 100, h = 100, scale = 6) {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px';
  const curls = document.getElementById('art-curls').outerHTML;
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * scale}" height="${h * scale}"><defs>${curls}${symbol === 'skyline' ? document.getElementById('lamassu').outerHTML : ''}</defs>${document.getElementById(symbol).innerHTML}</svg>`;
  document.body.append(box);
  for (const el of box.querySelectorAll('path, circle, ellipse, rect')) {
    const c = getComputedStyle(el);
    const fill = c.fill.includes('url(') ? 'url(#art-curls)' : c.fill;
    el.setAttribute('style', `fill:${fill};stroke:${c.stroke};stroke-width:${c.strokeWidth};stroke-dasharray:${c.strokeDasharray};stroke-linejoin:round;stroke-linecap:round`);
  }
  const src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(box.firstElementChild))}`;
  box.remove();
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
const W = 1080, H = 1350;
function wrap(c, text, width) {
  const out = [''];
  for (const word of text.split(' ')) {
    const next = `${out[out.length - 1]} ${word}`.trim();
    if (c.measureText(next).width > width) out.push(word); else out[out.length - 1] = next;
  }
  return out;
}
/** Draws a player's tablet on a canvas. */
async function drawTablet(canvas, words, home, colour) {
  const turn = (canvas.turn = (canvas.turn ?? 0) + 1);
  const [face] = await Promise.all([home ? drawing(`ruler-${home}`) : null, document.fonts.load('40px Marcellus'), document.fonts.load("36px 'Alegreya Sans'")]);
  if (canvas.turn !== turn) return; // another tablet was asked for meanwhile
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0b3842';
  c.fillRect(0, 0, W, H);
  // The clay: a rounded slab, lit from the top left, with fine grit.
  const slab = new Path2D();
  slab.moveTo(92, 60);
  slab.bezierCurveTo(300, 34, 800, 40, 992, 62);
  slab.bezierCurveTo(1044, 74, 1046, 130, 1042, 200);
  slab.bezierCurveTo(1054, 500, 1050, 900, 1040, 1180);
  slab.bezierCurveTo(1042, 1270, 1020, 1296, 960, 1300);
  slab.bezierCurveTo(700, 1320, 380, 1314, 110, 1298);
  slab.bezierCurveTo(48, 1290, 40, 1250, 40, 1180);
  slab.bezierCurveTo(28, 860, 32, 460, 40, 170);
  slab.bezierCurveTo(40, 100, 50, 70, 92, 60);
  c.save();
  c.shadowColor = '#0009';
  c.shadowBlur = 40;
  c.shadowOffsetY = 14;
  const clay = c.createLinearGradient(0, 0, W, H);
  clay.addColorStop(0, '#edcfa0');
  clay.addColorStop(0.5, '#dcb684');
  clay.addColorStop(1, '#c1935f');
  c.fillStyle = clay;
  c.fill(slab);
  c.restore();
  c.save();
  c.clip(slab);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 2600; k++) {
    c.fillStyle = rnd() > 0.5 ? '#7a4c2018' : '#fff3d822';
    c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3.5, 1 + rnd() * 3);
  }
  c.lineWidth = 16;
  c.strokeStyle = '#fff2d455';
  c.stroke(slab);
  c.restore();
  const ink = '#3a2412';
  const rule = (y) => { c.fillStyle = '#8a5f3666'; c.fillRect(110, y, W - 220, 2.5); c.fillStyle = '#fff2d466'; c.fillRect(110, y + 2.5, W - 220, 2); c.fillStyle = ink; };
  // The portrait, in the player's own colour.
  c.fillStyle = colour;
  c.beginPath(); c.arc(W / 2, 226, 132, 0, 7); c.fill();
  c.fillStyle = '#11606b';
  c.beginPath(); c.arc(W / 2, 226, 119, 0, 7); c.fill();
  if (face) {
    c.save();
    c.beginPath(); c.arc(W / 2, 226, 119, 0, 7); c.clip();
    c.drawImage(face, W / 2 - 119, 107, 238, 238);
    c.restore();
  }
  c.textAlign = 'center';
  c.fillStyle = ink;
  c.font = '50px Marcellus';
  let y = 432;
  for (const l of wrap(c, words.head, 860)) { c.fillText(l, W / 2, y); y += 58; }
  rule(y - 20);
  y += 44;
  const body = 42, lead = 56;
  c.font = `${body}px 'Alegreya Sans'`;
  for (const para of words.lines) {
    for (const l of wrap(c, para, 870)) { c.fillText(l, W / 2, y); y += lead; }
    y += 24;
  }
  rule(y - 24);
  y += 40;
  c.font = `italic ${body - 2}px 'Alegreya Sans'`;
  for (const l of wrap(c, words.end, 800)) { c.fillText(l, W / 2, y); y += lead - 2; }
  c.font = '34px Marcellus';
  c.fillText(words.sign, W / 2, 1236);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', [words.head, ...words.lines, words.end, words.sign].join(' '));
}

/** Draws the result of a game on a canvas: the winner before Nineveh, and every player's points and where they came from. */
async function drawResult(canvas, game) {
  const turn = (canvas.turn = (canvas.turn ?? 0) + 1);
  const winner = game.players[game.ranking[0]];
  const [city, faces] = await Promise.all([
    drawing('skyline', 1440, 230, 1.5),
    Promise.all(game.players.map((p) => (p.home ? drawing(`ruler-${p.home}`) : null))),
    document.fonts.load('40px Marcellus'), document.fonts.load("36px 'Alegreya Sans'"), document.fonts.load("700 36px 'Alegreya Sans'"),
  ]);
  if (canvas.turn !== turn) return;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a3c49');
  sky.addColorStop(0.28, '#1b7780');
  sky.addColorStop(0.5, '#0d4550');
  sky.addColorStop(1, '#08303a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.drawImage(city, 500, 0, 1200, 345, -60, 70, 1200, 345); // the gate stands behind the winner
  const face = (i, x, y, r) => {
    const p = game.players[i];
    c.fillStyle = p.home ? REGION_BY_ID[p.home].colour : colourOf(game.players, i).hex;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.save();
    c.beginPath(); c.arc(x, y, r * 0.9, 0, 7); c.clip();
    c.fillStyle = '#11606b';
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
    if (faces[i]) c.drawImage(faces[i], x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
    c.restore();
  };
  const cream = '#fbf4df', gold = '#f0c44c';
  const fit = (font, size, text, width) => { do { c.font = font.replace('#', size); size -= 2; } while (c.measureText(text).width > width && size > 20); };
  c.save();
  c.shadowColor = '#f0c44c99';
  c.shadowBlur = 50;
  face(game.ranking[0], W / 2, 326, 150);
  c.restore();
  face(game.ranking[0], W / 2, 326, 150);
  c.textAlign = 'center';
  c.fillStyle = cream;
  c.font = '34px Marcellus';
  c.fillText('Ashurbanipal’s world', W / 2, 52);
  fit('#px Marcellus', 76, `${winner.name} wins`, 960);
  c.fillText(`${winner.name} wins`, W / 2, 566);
  const r = RULER_BY_HOME[winner.home];
  c.fillStyle = gold;
  const line = r ? `${r.name}, king of ${REGION_BY_ID[winner.home].name}` : winner.title;
  fit("#px 'Alegreya Sans'", 38, line, 960);
  c.fillText(line, W / 2, 618);
  // One row for each player, best first.
  const parts = SOURCES.filter(([k]) => game.players.some((p) => p.from?.[k]));
  const top = Math.max(1, ...game.players.map((p) => p.points));
  game.ranking.forEach((i, k) => {
    const p = game.players[i], y = 662 + k * 142;
    c.fillStyle = k ? '#ffffff12' : '#f0c44c2e';
    c.beginPath(); c.roundRect(60, y, W - 120, 130, 14); c.fill();
    face(i, 134, y + 65, 50);
    c.textAlign = 'left';
    c.fillStyle = colourOf(game.players, i).hex;
    c.strokeStyle = cream;
    c.lineWidth = 3;
    c.beginPath(); c.arc(218, y + 33, 12, 0, 7); c.fill(); c.stroke();
    c.fillStyle = cream;
    fit('#px Marcellus', 36, p.name, 320);
    c.fillText(p.name, 242, y + 45);
    const used = c.measureText(p.name).width;
    c.fillStyle = gold;
    fit("#px 'Alegreya Sans'", 28, p.title, 610 - used);
    c.fillText(p.title, 260 + used, y + 45);
    c.textAlign = 'right';
    c.fillStyle = cream;
    c.font = '56px Marcellus';
    c.fillText(p.points, W - 86, y + 84);
    let x = 206;
    const wide = 690;
    c.fillStyle = cream; // a pale edge, so that dark colours stand out
    c.fillRect(x - 2, y + 66, (parts.reduce((n, [key]) => n + (p.from?.[key] ?? 0), 0) / top) * wide + 2, 42);
    c.textAlign = 'center';
    c.font = "700 24px 'Alegreya Sans'";
    for (const [key, , colour] of parts) {
      const n = p.from?.[key] ?? 0, w = (n / top) * wide;
      if (!n) continue;
      c.fillStyle = colour;
      c.fillRect(x, y + 68, Math.max(1, w - 2), 38);
      c.fillStyle = ['buildings', 'route', 'techs'].includes(key) ? '#1d1a16' : '#fff';
      if (w > 34) c.fillText(n, x + w / 2, y + 95);
      x += w;
    }
  });
  // What the colours mean, in one centred row.
  let size = 26;
  const gap = 28;
  const width = () => { c.font = `${size}px 'Alegreya Sans'`; return parts.reduce((a, [, name]) => a + 30 + c.measureText(name).width + gap, -gap); };
  while (width() > W - 120) size -= 1;
  let x = (W - width()) / 2;
  c.textAlign = 'left';
  for (const [, name, colour] of parts) {
    c.fillStyle = colour;
    c.beginPath(); c.roundRect(x, 1262, 20, 20, 4); c.fill();
    c.strokeStyle = '#fbf4df88';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = cream;
    c.fillText(name, x + 30, 1280);
    x += 30 + c.measureText(name).width + gap;
  }
  c.textAlign = 'center';
  c.fillStyle = '#fbf4dfbb';
  c.font = "24px 'Alegreya Sans'";
  c.fillText(new Date(game.at ?? Date.now()).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), W / 2, 1326);
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', `${winner.name} wins. ${game.ranking.map((i) => `${game.players[i].name}, ${game.players[i].title}: ${some(game.players[i].points, 'point')}`).join('. ')}.`);
}

/** What the pictures need from a finished game: words and results only. */
export function summary(s) {
  const t = titles(s);
  return {
    ranking: s.result.ranking,
    players: s.players.map((p, i) => ({ name: p.name, colour: colourOf(s.players, i).id, home: p.home, points: p.points, title: t[i].name, words: inscription(s, i), from: { ...p.from } })),
  };
}

/** The titles, and a place for the tablet, on the results screen. */
export function annals(s, h) {
  const t = titles(s);
  return `<ul class="an-titles">${s.result.ranking.map((i) => `<li>${h.portrait(s.players[i].home, 'an-face')}<span><b>${t[i].name}</b><small>${h.pchip(i, s.players)}${h.esc(s.players[i].name)}, ${t[i].say}</small></span></li>`).join('')}</ul>
    <div class="buttons an-buttons"><button id="an-result">Share the results</button><button id="an-open">Read the royal tablets</button></div>`;
}
/** Opens the pictures of a game (see summary): its result, or the tablets. Games kept before the result picture lack its
 * points by kind, so they have tablets only. It sits outside the part of the page that is redrawn. */
export function openTablets(game, h, first = game.ranking[0]) {
  closeTablets();
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="annals"><div class="dialog an-dialog" role="dialog" aria-modal="true" aria-label="Pictures of the game"><nav>${game.players[0].from ? '<button data-tablet="result">Results</button>' : ''}${game.ranking.map((i) => `<button data-tablet="${i}">${h.pchip(i, game.players)}${h.esc(game.players[i].name)}</button>`).join('')}</nav><canvas></canvas><div class="buttons"><button class="primary" id="an-share">Share or save the picture</button><button id="an-close">Close</button></div></div></div>`);
  const box = document.getElementById('annals');
  let shown;
  const show = (i) => {
    box.querySelectorAll('[data-tablet]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tablet === String(i)));
    shown = i;
    if (i === 'result') drawResult(box.querySelector('canvas'), game);
    else drawTablet(box.querySelector('canvas'), game.players[i].words, game.players[i].home, colourOf(game.players, i).hex);
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.tablet !== undefined) show(b.dataset.tablet);
    else if (b?.id === 'an-close' || e.target === box) closeTablets();
    else if (b?.id === 'an-share') share(box.querySelector('canvas'), shown === 'result' ? 'results.png' : 'royal-tablet.png');
  });
  show(first);
}
const closeTablets = () => document.getElementById('annals')?.remove();
async function share(canvas, name) {
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* the player changed their mind */ } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function installAnnals(state, h) {
  document.addEventListener('click', (e) => {
    const s = state();
    const b = s?.result && e.target.closest('#an-open, #an-result');
    if (b) openTablets(summary(s), h, b.id === 'an-result' ? 'result' : undefined);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTablets(); });
}
