// What you see when you zoom into a region: a picture of the land, its market and when it scores, and the
// story of any town you tap.
import { GOODS, PLACE_BY_ID, REGION_BY_ID } from '../data/map.js';
import { arch, cedar, palm, rosette, wall } from './art.js';
import { regionDie } from './panels.js';
import { dieOf } from './scenes.js';

const f1 = (n) => Number(n.toFixed(1));
const range = (n) => Array.from({ length: n }, (_, i) => i);
const at = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const pyramid = (x, y, w, h) => `<path class="stone" d="M${x} ${y}L${x + w / 2} ${y - h}L${x + w} ${y}Z"/><path class="fig shade" d="M${x + w / 2} ${y - h}L${x + w} ${y}H${f1(x + w * 0.62)}Z"/>`;
/** A stepped temple tower with a stair up the front and a shrine on top. */
const ziggurat = (x, y, w, steps, h) => `${range(steps).map((i) => wall(f1(x + (i * w) / (steps * 2.5)), y - (i + 1) * h, f1(w - (i * w) / (steps * 1.25)), h, i % 2 ? 'stone' : 'fig', 11)).join('')}<path class="fig shade" d="M${x + w / 2 - 7} ${y}L${x + w / 2 - 3} ${y - steps * h + 2}H${x + w / 2 + 3}L${x + w / 2 + 7} ${y}Z"/>`;
const sea = (y) => `<path class="ld-sea" d="M0 ${y}H360V96H0Z"/><path class="ld-wave" d="${range(2).map((r) => `M${-8 + r * 10} ${y + 7 + r * 8}${range(20).map(() => 'q5 -4 10 0t10 0').join('')}`).join('')}"/>`;
const ground = (y) => `<path class="ld-land" d="M0 ${y}H360V96H0Z"/>`;
const peaks = (list, y) => list.map(([x, w, h]) => `<path class="ld-hill" d="M${x} ${y}L${x + w / 2} ${y - h}L${x + w} ${y}Z"/><path class="fig" d="M${x + w / 2} ${y - h}L${f1(x + w * 0.64)} ${f1(y - h * 0.72)}L${f1(x + w * 0.56)} ${f1(y - h * 0.76)}L${x + w / 2} ${f1(y - h * 0.66)}L${f1(x + w * 0.44)} ${f1(y - h * 0.77)}L${f1(x + w * 0.36)} ${f1(y - h * 0.72)}Z"/>`).join('');
const boat = (x, y, s) => at(x, y, s, '<use href="#scene-sea" width="120" height="56"/>');

const LANDS = {
  EG: `${ground(74)}${pyramid(150, 74, 76, 48)}${pyramid(206, 74, 100, 62)}${pyramid(286, 74, 48, 30)}${palm(22, 78, 34)}${palm(40, 80, 42)}${palm(126, 79, 30)}<path class="fig" d="M80 76L83 26L86 20L89 26L92 76Z"/><path class="line" d="M86 32V68M84 40H88M84 50H88M84 60H88"/>${sea(82)}`,
  PH: `${cedar(24, 70, 48)}${cedar(52, 72, 38)}${ground(70)}${wall(74, 42, 86, 30, 'fig', 12)}${wall(88, 22, 22, 50, 'stone', 7)}${wall(134, 26, 20, 46, 'stone', 7)}${arch(114, 72, 13, 20)}${sea(72)}${boat(178, 24, 1.05)}${boat(300, 42, 0.62)}`,
  UR: `${peaks([[0, 120, 58], [236, 124, 66], [70, 130, 74], [170, 110, 56]], 78)}${ground(78)}<path class="stone" d="M112 80Q122 56 150 54L228 52Q250 58 262 80Z"/>${wall(140, 34, 90, 22, 'fig', 12)}${wall(134, 22, 20, 36, 'stone', 7)}${wall(176, 16, 20, 42, 'stone', 7)}${wall(216, 22, 20, 36, 'stone', 7)}${arch(160, 56, 10, 15)}${cedar(30, 84, 30)}${cedar(56, 86, 24)}${cedar(304, 84, 30)}${cedar(332, 86, 24)}`,
  AS: `${ground(80)}${wall(0, 50, 360, 32, 'fig', 14)}${wall(128, 22, 38, 60, 'stone', 11)}${wall(196, 22, 38, 60, 'stone', 11)}${wall(164, 36, 34, 46, 'fig', 11)}${arch(171, 82, 20, 32)}<path class="metal" d="M128 34H166V38H128ZM196 34H234V38H196Z"/><svg x="98" y="42" width="32" height="42" viewBox="0 0 144 210"><use href="#lamassu" width="144" height="210"/></svg><g transform="translate(362 0) scale(-1 1)"><svg x="98" y="42" width="32" height="42" viewBox="0 0 144 210"><use href="#lamassu" width="144" height="210"/></svg></g>${wall(24, 34, 26, 48, 'stone', 9)}${wall(312, 34, 26, 48, 'stone', 9)}${palm(74, 84, 36)}${palm(290, 84, 34)}`,
  BA: `${ground(80)}${ziggurat(222, 80, 118, 5, 12)}${wall(20, 46, 200, 36, 'fig', 12)}<g class="ld-glaze">${wall(80, 16, 28, 66, 'g', 9)}${wall(136, 16, 28, 66, 'g', 9)}${wall(106, 28, 32, 54, 'g', 9)}</g><path class="metal" d="M80 28H108V31H80ZM136 28H164V31H136ZM106 40H138V43H106Z"/>${[94, 150].map((x) => [40, 54, 68].map((y) => rosette(x, y, 5.6, '#fbf4df', '#f0c44c', 8)).join('')).join('')}${arch(113, 82, 18, 30)}${palm(48, 84, 38)}${palm(196, 84, 34)}${palm(350, 84, 30)}`,
  EL: `${peaks([[-20, 110, 40], [250, 130, 48]], 78)}${ground(78)}${ziggurat(94, 80, 168, 4, 15)}${palm(74, 84, 36)}${palm(282, 84, 40)}${palm(24, 86, 28)}${palm(330, 86, 30)}`,
};
export const landArt = (id) => `<svg class="land-art" viewBox="0 0 360 96" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><rect class="ld-sky" width="360" height="96"/><circle class="ld-sun" cx="${{ EG: 118, PH: 250, UR: 330, AS: 60, BA: 200, EL: 60 }[id]}" cy="22" r="10"/><g class="art">${LANDS[id]}</g></svg>`;

let town = null; // the town whose story is open
/** The panel under the zoomed map. */
export function landPanel(s, id, h) {
  const r = REGION_BY_ID[id];
  if (town && PLACE_BY_ID[town].region !== id) town = null;
  const eras = (s?.schedule ?? []).flatMap((e, i) => (e.primary === id ? [`era ${i + 1} (${s.settings.primaryPoints.filter(Boolean).join(', ')})`] : e.secondary === id ? [`era ${i + 1} (${s.settings.secondaryPoints.filter(Boolean).join(', ')})`] : []));
  const p = town ? PLACE_BY_ID[town] : null;
  return `<div class="land-panel">${landArt(id)}<div class="ld-body"><h3>${regionDie(dieOf(id), 26)}${r.name}</h3>
    ${s ? `<p class="ld-prices"><small>Market</small>${GOODS.map((g) => `<span>${h.goodChip(g)}<b>${s.prices[id][g]}</b></span>`).join('')}</p>` : ''}
    ${eras.length ? `<p class="ld-eras"><small>Scores</small>${eras.join(' and ')}</p>` : ''}
    <p class="ld-town">${p ? `<b>${h.esc(p.name)}</b> ${h.esc(p.note)}` : 'Tap a town to read about it.'}</p></div></div>`;
}
/** Tapping a town on the zoomed map opens its story; build spots you can choose keep their own job. */
export function installLands(render) {
  document.addEventListener('click', (e) => {
    const place = e.target.closest('svg.board.zoomed [data-place]');
    if (!place || e.target.closest('.target') || !PLACE_BY_ID[place.dataset.place]) return;
    town = place.dataset.place;
    render();
  });
}
