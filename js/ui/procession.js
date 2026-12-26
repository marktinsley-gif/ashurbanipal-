// The victory procession: bearers from every land where the winner built walk past with what was made there,
// after the tribute scenes carved in the palaces.
import { GOODS, GOOD_NAMES, PLACE_BY_ID, REGIONS, SPOTS } from '../data/map.js';

const LOADS = {
  G: '<path class="cloth" d="M2 20Q0 6 7 3H15Q22 6 20 20Z"/><path class="line" d="M7 3Q11 7 15 3"/><path class="metal" d="M11 -9Q7 -5 9 3H13Q15 -5 11 -9Z"/><path class="line" d="M11 -7V3"/>',
  T: '<path class="robe" d="M0 6H24V12H0Z"/><path class="cloth" d="M0 12H24V18H0Z"/><path class="ribbon" d="M0 0H24V6H0Z"/><path class="line" d="M4 0V18M20 0V18"/>',
  I: '<path class="stone" d="M0 18L3 11H19L22 18ZM5 11L8 4H16L19 11Z"/>',
  H: '<path class="wood" d="M0 14H24V18H0Z"/><path class="line thick" d="M5 14V5Q12 -3 19 5V14"/><circle class="metal edge" cx="5" cy="5" r="2.4"/><circle class="metal edge" cx="19" cy="5" r="2.4"/>',
  C: '<path class="wood" d="M-6 6H30V12H-6ZM-2 12H26V18H-2Z"/><circle class="metal edge" cx="30" cy="9" r="3"/><circle class="metal edge" cx="26" cy="15" r="3"/>',
  P: '<path class="copper edge" d="M0 4Q12 8 24 4Q21 11 24 18Q12 14 0 18Q3 11 0 4Z"/>',
};
/** One bearer, seen from the side, in the hat of their land. */
const bearer = (home, good, i) => `<g class="pr-one" style="animation-delay:${(i * -0.37).toFixed(2)}s"><g class="art">
  <path class="skin2 pr-foot" d="M20 112H34Q36 116 33 117H20Z"/><path class="skin pr-foot b" d="M34 112H48Q50 116 47 117H34Z"/>
  <path class="robe" d="M20 44Q12 78 16 112H52Q53 78 46 44Z"/><path class="ribbon" d="M24 44L50 84L51 95L18 47Z"/><path class="trim" d="M16 108H52"/>
  <path class="skin" d="M34 54Q40 68 60 62L61 67Q38 76 28 58Z"/></g>
  <svg x="8" y="0" width="50" height="50" viewBox="0 0 100 100"><use href="#ruler-${home}"/></svg>
  <g class="art" transform="translate(56 45)">${LOADS[good]}</g></g>`;

/** Who comes: for each land, the good the winner's buildings there make most of. */
export function tribute(s) {
  const w = s.result.ranking[0];
  return REGIONS.flatMap((r) => {
    const count = Object.fromEntries(GOODS.map((g) => [g, 0]));
    s.spots.forEach((b, id) => { if (b?.owner === w && PLACE_BY_ID[SPOTS[id].place].region === r.id) count[b.type] += 1; });
    const good = GOODS.reduce((a, g) => (count[g] > count[a] ? g : a));
    return count[good] ? [{ region: r, good }] : [];
  });
}
export function procession(s) {
  const all = tribute(s);
  if (!all.length) return '';
  const words = all.map(({ region, good }) => `${GOOD_NAMES[good].toLowerCase()} from ${region.name}`);
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0];
  const w = all.length * 100;
  return `<div class="procession"><svg viewBox="0 0 ${Math.max(620, w + 20)} 128" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Bearers bring ${list}"><path class="pr-ground" d="M-2000 117H4000V128H-2000Z"/><g class="pr-walk">${all.map(({ region, good }, i) => `<g transform="translate(${(Math.max(620, w + 20) - w) / 2 + (all.length - 1 - i) * 100 + 8} 0)">${bearer(region.id, good, i)}</g>`).join('')}</g></svg><p>Tribute: ${list}.</p></div>`;
}
