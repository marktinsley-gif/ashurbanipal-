// The start page's introduction: a brief overview above the buttons, and a tour of the map.
import { BUILDING_NAMES, GOODS } from '../data/map.js';

const goods = (h) => GOODS.map((g) => `<span class="ht-good">${h.goodChip(g)} ${BUILDING_NAMES[g].toLowerCase()}</span>`).join(' ');
/** What the map's symbols mean, folded away until someone wants it. */
const mapKey = (h) => `<details class="home-key"><summary>What do the symbols mean?</summary><ul>
  <li class="hk-all"><span>Places to build: ${goods(h)}</span></li>
  <li><i class="hk-star">✸</i><span>A capital, with a market</span></li>
  <li><i class="hk-line road"></i><span>A road you can build</span></li>
  <li><i class="hk-line sea"></i><span>A sea lane you can build</span></li>
  <li><i class="hk-line river"></i><span>A river route, between two river towns</span></li></ul></details>`;

export const overview = (st) => `<div class="home-intro"><p>You rule one of six kingdoms in 650 BC. Build in towns, link them by road, river and sea, and control the regions that score. The most points after ${st.eras === 6 ? 'six' : st.eras} eras wins.</p><p class="muted">4 players, ${st.eras * st.roundsPerEra} turns each</p></div>`;

// Each step: the region the map zooms to (or null for all of it), a heading, and the words.
const STEPS = [
  [null, 'A tour of the map', () => 'Four quick steps show you the map and how the game works. Or tap a region to explore it yourself.'],
  ['BA', 'Build in towns', (h) => `Each square is a place to build, coloured by what can go there: ${goods(h)}`],
  ['AS', 'Trade in the capitals', () => 'A star marks a capital. Each has a market with its own prices, which rise as players buy and fall as they sell.'],
  ['PH', 'Link the towns', () => 'Dashed lines are roads, dotted blue lines are sea lanes, and rivers can carry boats. Build them, and you score when rivals use them.'],
  [null, 'Rule the regions', () => 'At the end of each era, two regions score for whoever has the most buildings there. The most points at the end wins.'],
];
let step = 0;
/** Whether the player has zoomed into a region of their own choice, rather than the tour's. */
export const exploring = (region) => Boolean(region) && region !== STEPS[step][0];
export function tour(h) {
  const [, title, text] = STEPS[step];
  const next = step < STEPS.length - 1 ? `<button type="button" class="primary" data-step="${step + 1}">Next</button>` : '<button type="button" class="primary" id="tour-play">Play</button>';
  return `<div class="home-tour"><h2>${title}</h2><p>${text(h)}</p><div><button type="button" data-step="${step - 1}" ${step ? '' : 'disabled'}>Back</button><span role="img" aria-label="Step ${step + 1} of ${STEPS.length}">${STEPS.map((_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</span>${next}</div></div>${mapKey(h)}`;
}

/** `zoom(region)` shows a region on the map, and `play()` opens the options for a new game. Both redraw the page. */
export function installHome(zoom, play) {
  const show = (part) => document.querySelector(`.home ${part}`).scrollIntoView({ behavior: 'smooth' });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step], #tour-play, #to-tour');
    if (!b) return;
    if (b.id === 'to-tour') show('.map-wrap');
    else if (b.id === 'tour-play') { play(); show('.panel'); } else {
      step = Number(b.dataset.step);
      zoom(STEPS[step][0]);
      document.querySelector('.home-tour .primary').focus({ preventScroll: true });
    }
  });
}
