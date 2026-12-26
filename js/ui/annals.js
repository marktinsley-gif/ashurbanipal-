// The end of the game as an Assyrian king would record it: a title for each ruler, and a clay tablet of
// their deeds that can be shared as a picture.
import { BUILDING_NAMES, GOODS, PLACE_BY_ID, REGION_BY_ID, REGIONS, SPOTS } from '../data/map.js';
import { RULER_BY_HOME } from '../data/rulers.js';
import { routeLeaders } from '../engine/game.js';
import { PLAYER_COLOURS } from './board.js';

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
async function drawing(symbol) {
  const box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px';
  const curls = document.getElementById('art-curls').outerHTML;
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="600" height="600"><defs>${curls}</defs>${document.getElementById(symbol).innerHTML}</svg>`;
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

/** The titles, and a place for the tablet, on the results screen. */
export function annals(s, h) {
  const t = titles(s);
  return `<ul class="an-titles">${s.result.ranking.map((i) => `<li>${h.portrait(s.players[i].home, 'an-face')}<span><b>${t[i].name}</b><small>${h.pchip(i)}${h.esc(s.players[i].name)}, ${t[i].say}</small></span></li>`).join('')}</ul>
    <button id="an-open">Read the royal tablets</button>`;
}
/** Opens the tablets of a game: { ranking, players: [{ name, home, words }] }. It sits outside the part of the page that is redrawn. */
export function openTablets(game, h) {
  closeTablets();
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="annals"><div class="dialog an-dialog" role="dialog" aria-modal="true" aria-label="The royal tablets"><nav>${game.ranking.map((i) => `<button data-tablet="${i}">${h.pchip(i)}${h.esc(game.players[i].name)}</button>`).join('')}</nav><canvas></canvas><div class="buttons"><button class="primary" id="an-share">Share or save the picture</button><button id="an-close">Close</button></div></div></div>`);
  const box = document.getElementById('annals');
  const show = (i) => {
    box.querySelectorAll('[data-tablet]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.tablet) === i));
    drawTablet(box.querySelector('canvas'), game.players[i].words, game.players[i].home, PLAYER_COLOURS[i]);
  };
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.tablet !== undefined) show(Number(b.dataset.tablet));
    else if (b?.id === 'an-close' || e.target === box) closeTablets();
    else if (b?.id === 'an-share') share(box.querySelector('canvas'));
  });
  show(game.ranking[0]);
}
const closeTablets = () => document.getElementById('annals')?.remove();
async function share(canvas) {
  const blob = await new Promise((done) => { canvas.toBlob(done, 'image/png'); });
  const file = new File([blob], 'royal-tablet.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* the player changed their mind */ } return; }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function installAnnals(state, h) {
  document.addEventListener('click', (e) => {
    const s = state();
    if (e.target.closest('#an-open') && s?.result) openTablets({ ranking: s.result.ranking, players: s.players.map((p, i) => ({ name: p.name, home: p.home, words: inscription(s, i) })) }, h);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeTablets(); });
}
