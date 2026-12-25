// Artwork for the themed looks, drawn as SVG after Assyrian originals: palace
// reliefs, glazed brick panels and clay tablets. One set of drawings serves
// every look; each look supplies the colours through CSS variables (css/looks.css).

export const LOOKS = [
  { id: 'relief', name: 'Palace relief', text: 'Carved gypsum walls' },
  { id: 'brick', name: 'Glazed brick', text: 'Blue, yellow and white glaze' },
  { id: 'tablet', name: 'Clay tablet', text: 'The royal library' },
  { id: 'plain', name: 'Today’s look', text: 'For comparison' },
];

const f1 = (n) => Number(n.toFixed(1));
const range = (n) => Array.from({ length: n }, (_, i) => i);
const use = (id, cls, box, label) => `<svg class="${cls}" viewBox="${box}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><use href="#${id}"/></svg>`;

/** A twelve-petalled rosette, the most common ornament of the palaces. */
function rosette(cx, cy, r, petal, eye, n = 12) {
  const petals = range(n).map((i) => `<ellipse cx="${cx}" cy="${f1(cy - r * 0.62)}" rx="${f1(r * 0.17)}" ry="${f1(r * 0.36)}" transform="rotate(${(360 / n) * i} ${cx} ${cy})"/>`).join('');
  return `<g fill="${petal}">${petals}</g><circle cx="${cx}" cy="${cy}" r="${f1(r * 0.24)}" fill="${eye}"/>`;
}

/** One cuneiform wedge: a triangular head and a thin tail. */
const wedge = (x, y, s, turn = 0) => `<path d="M${x - s * 0.42} ${y}H${x + s * 0.42}Q${x + s * 0.12} ${f1(y + s * 0.4)} ${x} ${f1(y + s * 1.5)}Q${f1(x - s * 0.12)} ${f1(y + s * 0.4)} ${x - s * 0.42} ${y}Z"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;

/** The numbers 1 to 8 as a scribe pressed them: rows of up to three upright wedges. */
export function cuneiformNumber(n) {
  const rows = [];
  for (let left = n; left > 0; left -= 3) rows.push(Math.min(3, left));
  const h = rows.length === 1 ? 11 : rows.length === 2 ? 7 : 5;
  const step = h * 1.45;
  const top = 12 - (rows.length * step) / 2;
  return `<svg class="cunei" viewBox="0 0 24 24" aria-hidden="true">${rows.map((k, r) => range(k).map((i) => wedge(12 + (i - (k - 1) / 2) * 7, f1(top + r * step), h)).join('')).join('')}</svg>`;
}

// ------------------------------------------------------------------ rulers

const FACE = `<path class="skin" d="M40 34H66Q67 39 68 42L76 52Q75 55 70 54.5L72 57.5L70 59.5L71.5 62L69 64.5L70 69Q58 74 40 68Z"/>`;
const EYE = `<path class="line" d="M53.5 45Q60 39 67 45Q60 49 53.5 45Z"/><circle class="ink" cx="61" cy="44.5" r="2.1"/><path class="line thick" d="M51.5 40.5Q60 35 68 40"/><path class="line" d="M71 53Q69 50.5 67.5 52.5M66 59.5H70.5"/>`;
const EAR = `<path class="skin2" d="M45 43Q51 41 50 48Q49 54 46 53Q43 49 45 43Z"/><circle class="metal" cx="47" cy="57" r="2.2"/>`;
const HAIR = `<path class="hair" d="M42 33Q33 40 32 56Q31 64 25 68Q19 77 28 83Q40 87 48 79L48 40Z"/>`;
const ROBE = `<path class="robe" d="M10 100Q18 86 36 82H64Q82 86 90 100Z"/><path class="trim" d="M13 96Q21 88 37 85.5H63Q79 88 87 96" /><g class="metal">${range(6).map((i) => `<circle cx="${35 + i * 6}" cy="${f1(88 + Math.abs(2.5 - i) * -0.5)}" r="1.5"/>`).join('')}</g>`;
/** The long square beard of kings: rows of tight curls between straight locks. */
const beard = (d) => `<path class="hair" d="${d}"/>`;
const LONG_BEARD = beard('M45 54Q51 62 60 57Q66 55 71 57.5L69.5 59.5L71.5 62L69 64.5L71 68L73 92Q61 96 49 92Q47 74 44 62Z');
const SHORT_BEARD = beard('M45 54Q51 62 60 57Q66 55 71 57.5L69.5 59.5L71.5 62L69 64.5Q73 72 66 79Q52 79 44 62Z');
const POINT_BEARD = beard('M45 54Q51 62 60 57Q66 55 71 57.5L69.5 59.5L71.5 62L69 64.5Q75 74 74 87Q56 82 44 62Z');
const LIPS = `<path class="skin" d="M66 58.5Q70 57.5 71.5 59L70 60L71.5 62Q68 63.5 65.5 61.5Z"/>`;

const RULER_ART = {
  // Tall fez with a small point and rosette bands, as on the Nineveh lion hunt reliefs.
  AS: `${ROBE}<path class="ribbon" d="M41 32Q30 44 27 66L20 88L26 89Q34 66 44 38Z"/>${HAIR}${FACE}${LONG_BEARD}${LIPS}${EAR}${EYE}<path class="hat" d="M39 36L44 13Q53 9 63 12L69 35Q54 31 39 36Z"/><path class="hat" d="M50.5 11L54 1.5L57 11Z"/><path class="band" d="M39 36L40.5 29Q55 24.5 67.3 28.5L69 35Q54 31 39 36Z"/><path class="band" d="M43 17L44 13Q53 9 63 12L64 16Q53 13 43 17Z"/>${[45, 53.5, 62].map((x, i) => rosette(x, [30.5, 28.7, 29.3][i], 3, 'var(--a-metal)', 'var(--a-line)', 8)).join('')}`,
  // The pointed crown of Babylon with its long ribbon.
  BA: `${ROBE}<path class="ribbon" d="M42 30Q28 44 28 64L23 92L30 93Q35 66 46 36Z"/>${HAIR}${FACE}${LONG_BEARD}${LIPS}${EAR}${EYE}<path class="hat" d="M39 36Q42 18 58 1Q62 18 69 35Q54 31 39 36Z"/><path class="band" d="M39 36L40.5 30Q55 25.5 67.3 29.5L69 35Q54 31 39 36Z"/><path class="line" d="M46 26Q50 14 57 6M53 24Q55 14 58 6M60.5 24.5Q59.5 14 58.5 6"/>`,
  // The striped nemes cloth with the cobra; clean shaven, with the narrow false beard.
  EG: `${ROBE}<path class="hat" d="M66 32Q58 15 42 22Q27 32 25 60L20 86L46 88Q52 72 47 58L45 42Z"/><path class="line" d="M59 23Q40 24 32 40M50 26Q36 34 29 56M46 36Q36 46 27 68M46 46Q38 56 25 77M48 60Q40 68 24 84M49 72Q42 78 34 86"/>${FACE}${EYE}<path class="line" d="M53.5 45L48 46.5"/>${EAR}<path class="band" d="M43 38L44 32Q56 26 67 31L68 36Q56 31.5 43 38Z"/><path class="metal" d="M66 34Q71 31 68.5 26Q66 20 71 18Q76 20 74 26Q73 31 70 36Z"/><path class="hair" d="M62.5 71L70 69L73 88Q69 91 65.5 88Z"/>`,
  // A bulging Elamite cap with a feather, and a short beard.
  EL: `${ROBE}${HAIR}${FACE}${SHORT_BEARD}${LIPS}${EAR}${EYE}<path class="ribbon" d="M44 30Q32 26 24 10Q36 10 48 24Z"/><path class="line" d="M27 12Q36 18 45 28"/><path class="hat" d="M39 36Q30 10 54 9Q75 11 69 35Q54 31 39 36Z"/><path class="band" d="M39 36L38 30Q54 24.5 69.5 29L69 35Q54 31 39 36Z"/><path class="line" d="M42 24Q54 18 69 23M45 16Q54 12.5 65 16"/>`,
  // A close round cap and the pointed beard of the coast.
  PH: `${ROBE}${HAIR}${FACE}${POINT_BEARD}${LIPS}${EAR}${EYE}<path class="hat" d="M39 36Q36 17 54 15Q68 16 69 35Q54 31 39 36Z"/><path class="band" d="M39 36L38.5 31Q54 25.5 68.5 30L69 35Q54 31 39 36Z"/><g class="metal">${[43, 49, 55, 61, 66].map((x, i) => `<circle cx="${x}" cy="${[31.8, 30.2, 29.7, 30, 31][i]}" r="1.5"/>`).join('')}</g><path class="line" d="M54 15Q50 22 49 27M54 15Q59 21 60 27"/>`,
  // The pointed bronze helmet of Urartu with its curling relief.
  UR: `${ROBE}${HAIR}${FACE}${SHORT_BEARD}${LIPS}${EYE}<path class="metal edge" d="M38 37Q38 20 48 13Q54 9 55 0Q57 9 62 13Q70 20 70 36Q54 32 38 37Z"/><path class="line thick" d="M55 28Q46 29 46.5 22Q48 18 51 21M57 28Q66 29 65.5 22Q64 18 61 21"/><path class="metal edge" d="M41 36L52 34Q53 48 47 62Q41 54 41 36Z"/><path class="line" d="M38 33.5Q54 28.5 70 32.5"/>`,
};
export const rulerArt = (home, colour, label = '') => `<svg class="ruler-art" viewBox="0 0 100 100" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><circle cx="50" cy="50" r="49" fill="${colour}"/><circle cx="50" cy="50" r="44" fill="var(--a-ground)"/><g clip-path="url(#art-disc)"><use href="#ruler-${home}" transform="translate(5 9) scale(.91)" width="100" height="100"/></g></svg>`;

// ------------------------------------------------------------------ building scenes (120 x 56)

const GROUND = '<path class="line" d="M2 54H118"/>';
const ear = (x, y, h, lean = 0) => `<g transform="translate(${x} ${y}) rotate(${lean})"><path class="line thick" d="M0 0V-${h}"/>${range(4).map((i) => `<ellipse class="metal edge" cx="-3" cy="${-h + 13 - i * 4.5}" rx="2" ry="3.6" transform="rotate(-28 -3 ${-h + 13 - i * 4.5})"/><ellipse class="metal edge" cx="3" cy="${-h + 13 - i * 4.5}" rx="2" ry="3.6" transform="rotate(28 3 ${-h + 13 - i * 4.5})"/>`).join('')}<ellipse class="metal edge" cx="0" cy="${-h - 5}" rx="2" ry="4"/></g>`;
const cedar = (x, y, h) => `<g transform="translate(${x} ${y}) scale(${h / 50})"><path class="wood" d="M-2.5 0L-1.5 -46H1.5L2.5 0Z"/><path class="leaf" d="M0 -54Q3 -47 11 -44Q4 -42 0 -43Q-4 -42 -11 -44Q-3 -47 0 -54ZM0 -43Q6 -34 18 -31Q8 -28 0 -30Q-8 -28 -18 -31Q-6 -34 0 -43ZM0 -30Q8 -20 24 -16Q10 -12 0 -15Q-10 -12 -24 -16Q-8 -20 0 -30Z"/></g>`;
const horse = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="fig" d="M0 40Q2 22 14 12L17 4L21 9Q30 11 36 21L44 30Q45 36 39 37Q33 36 30 31Q25 32 24 40Z"/><path class="hair" d="M0 40Q-3 20 12 9L17 12Q8 20 7 40Z"/><path class="fig" d="M15 8L14 1L19 6Z"/><path class="ribbon" d="M20 9Q20 0 13 -5Q21 -9 26 -3Q29 3 24 10Z"/><path class="line" d="M22 8Q23 0 18 -4"/><path class="line thick" d="M22 10L25 32M25 21L39 27M25 21L14 26"/><circle class="metal edge" cx="25" cy="21" r="2.6"/><ellipse class="ink" cx="29" cy="17.5" rx="1.9" ry="1.4"/><circle class="ink" cx="41" cy="32" r="1"/></g>`;
const scales = (d, id) => `<path class="stone" d="${d}"/><path d="${d}" fill="url(#art-scales)"/>`;

const SCENES = {
  G: `${[8, 20, 32].map((x, i) => ear(x, 54, 32 + (i % 2) * 6, i * 4 - 4)).join('')}${[100, 111].map((x, i) => ear(x, 54, 36 - i * 5, 4)).join('')}
    <path class="fig" d="M47 26Q52 20 60 23Q70 25 78 22Q80 16 86 17Q93 18 95 25L96 30Q92 33 88 30Q86 35 82 37L82 54H78L77 40Q68 42 60 39L58 54H54L53 40Q47 36 47 26Z"/><path class="fig shade" d="M62 39L64 54H60.5L58.5 38ZM74 40L73 54H70L71 40Z"/><path class="line thick" d="M86 17Q87 8 95 9M47 27Q42 34 44 44"/><circle class="ink" cx="89" cy="23" r="1.2"/><path class="line" d="M80 22Q82 30 80 36M55 24Q57 32 54 38"/>`,
  T: `<path class="wood" d="M24 4H29V54H24ZM91 4H96V54H91ZM18 7H102V12H18Z"/><path class="cloth" d="M33 12H87V31H33Z"/><path class="line" d="M33 17H87M33 26H87"/>${range(6).map((i) => `<path class="metal" d="M${37.5 + i * 9} 18L${41 + i * 9} 21.5L${37.5 + i * 9} 25L${34 + i * 9} 21.5Z"/>`).join('')}<path class="line" d="${range(14).map((i) => `M${34.5 + i * 4} 31V46`).join('')}"/>${range(7).map((i) => `<path class="stone edge" d="M${34 + i * 8} 45H${39 + i * 8}L${40 + i * 8} 51H${33 + i * 8}Z"/>`).join('')}`,
  I: `<path class="stone edge" d="M8 54Q8 14 28 12L30 4H40L42 12Q60 16 60 54Z"/><path class="line" d="M10 40H22M46 40H59M13 27H55M20 18H49M34 12V27M24 27V34M46 27V40"/><path class="ink" d="M22 54V44Q34 28 46 44V54Z"/><path class="metal" d="M27 54Q24 46 31 42Q31 46 33 47Q32 40 37 37Q37 43 40 46Q43 49 40 54Z"/><path class="fig edge" d="M70 32H100Q101 38 110 39V42H98L96 47H103V54H76V47H82L80 42Q71 41 70 32Z"/><path class="wood" d="M84 27L104 8L107 11L88 30Z"/><path class="fig edge" d="M78 23L86 32L92 27L84 18Z"/>`,
  H: `<g opacity=".85">${horse(66, 14)}</g>${horse(38, 14)}<path class="stone edge" d="M4 28H28V33H26V54H6V33H4Z"/><path class="metal" d="M8 28Q11 20 16 24Q21 19 25 28Z"/>`,
  C: `${cedar(24, 54, 46)}${cedar(92, 54, 40)}${cedar(58, 54, 50)}<g class="wood edge"><rect x="66" y="47" width="22" height="7" rx="3.5"/></g><circle class="metal edge" cx="86" cy="50.5" r="3.3"/>`,
  P: `${scales('M2 54Q12 26 26 24Q34 6 48 10Q60 14 64 30Q74 34 80 54Z')}<path class="wood" d="M30 54V34H54V54H50V38H34V54Z"/><path class="ink" d="M34 54V38H50V54Z"/>${[[84, 40], [90, 28], [97, 40]].map(([x, y]) => `<path class="copper edge" d="M${x - 2} ${y}Q${x + 8} ${y + 3} ${x + 18} ${y}Q${x + 15} ${y + 6} ${x + 18} ${y + 12}Q${x + 8} ${y + 9} ${x - 2} ${y + 12}Q${x + 1} ${y + 6} ${x - 2} ${y}Z"/>`).join('')}`,
};
export const sceneArt = (good) => use(`scene-${good}`, 'scene', '0 0 120 56');

// ------------------------------------------------------------------ winged bull, winged disc, skyline

/** A row of feathers fanning along a wing. */
const feathers = (n, x, y, dx, dy, len, a0, a1, w) => range(n).map((i) => { const t = i / (n - 1); return `<path class="feather" d="M0 0Q${w} ${len * 0.5} 0 ${len}Q${-w} ${len * 0.5} 0 0Z" transform="translate(${f1(x + dx * i)} ${f1(y + dy * i)}) rotate(${f1(a0 + (a1 - a0) * t)})"/>`; }).join('');
const LAMASSU = `
  <path class="fig edge" d="M52 118Q46 104 58 98Q90 92 130 96L150 92Q166 102 164 126L162 206H146L145 146Q120 156 86 150L84 206H68L66 150Q54 140 52 118Z"/>
  <path class="fig shade" d="M90 150L98 206H84L82 150ZM128 152L134 206H120L116 154Z"/>
  <path class="hair" d="M53 110Q38 124 44 160L40 182Q48 190 53 180L52 156Q50 136 60 124Z"/>
  ${feathers(11, 138, 104, -9.5, -5.6, 62, 112, 150, 9)}${feathers(10, 142, 100, -8, -5, 44, 116, 150, 8)}${feathers(8, 146, 98, -6, -4.5, 28, 118, 150, 7)}
  <path class="hair" d="M66 206H86V199H67ZM145 206H164V199H145ZM85 206H99V200H85ZM119 206H135V200H119Z"/>
  <path class="line thick" d="M88 146Q110 138 132 146M146 130Q156 124 163 130"/>
  <g transform="translate(104 8) scale(.95)">${HAIR}${FACE}${LONG_BEARD}${LIPS}${EAR}${EYE}<path class="hat" d="M39 36L41 12H67L69 35Q54 31 39 36Z"/><path class="band" d="M40.5 16L41 10H67L67.5 16Z"/><path class="metal" d="${range(6).map((i) => `M${41.5 + i * 4.3} 10L${43.6 + i * 4.3} 4L${45.7 + i * 4.3} 10Z`).join('')}"/><path class="metal edge" d="M40 34Q58 34 70 21Q68 33 58 36Q48 38 40 34ZM40.5 28Q56 28 68 16Q66 26 57 30Q48 32 40.5 28Z"/></g>`;
const DISC = `${range(7).map((i) => `<path class="feather" d="M60 30L${108 + i * 0} ${f1(14 + i * 5)}Q${112 - i * 4} ${f1(20 + i * 5)} ${104 - i * 6} ${f1(22 + i * 5)}Z"/><path class="feather" d="M60 30L12 ${f1(14 + i * 5)}Q${8 + i * 4} ${f1(20 + i * 5)} ${16 + i * 6} ${f1(22 + i * 5)}Z"/>`).join('')}<path class="feather" d="M50 36L42 58Q60 64 78 58L70 36Z"/><path class="line" d="M54 40L50 58M60 42V60M66 40L70 58"/><circle class="metal edge" cx="60" cy="28" r="15"/>${rosette(60, 28, 12, 'var(--a-fig)', 'var(--a-line)', 12)}`;

const palm = (x, y, h) => `<g transform="translate(${x} ${y})"><path class="wood" d="M-3 0Q-1 ${-h / 2} -2 ${-h}H2Q3 ${-h / 2} 4 0Z"/><g transform="translate(0 ${-h})">${[-100, -68, -36, 0, 36, 68, 100].map((a) => `<path class="leaf" d="M0 2Q-5 -14 0 -28Q5 -14 0 2Z" transform="rotate(${a})"/>`).join('')}<circle class="metal" cx="-4" cy="4" r="3"/><circle class="metal" cx="4" cy="4" r="3"/></g></g>`;
/** A wall topped with the stepped battlements of the Assyrian palaces. */
function wall(x, y, w, h, cls, m = 18) {
  const n = Math.round(w / m);
  const s = w / n;
  let d = `M${x} ${y + h}V${y}`;
  for (let i = 0; i < n; i++) d += `h${f1(s * 0.15)}v-4h${f1(s * 0.15)}v-4h${f1(s * 0.15)}v-4h${f1(s * 0.1)}v4h${f1(s * 0.15)}v4h${f1(s * 0.15)}v4H${f1(x + s * (i + 1))}`;
  return `<path class="${cls}" d="${d}V${y + h}Z"/>`;
}
const arch = (x, y, w, h) => `<path class="ink" d="M${x} ${y}V${y - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${y - h + w / 2}V${y}Z"/>`;
function skyline() {
  const base = 190;
  const zig = range(5).map((i) => wall(980 + i * 26, base - 34 - i * 27, 270 - i * 52, 34, i % 2 ? 'w2' : 'w1', 14)).join('');
  const towers = [40, 210, 380].map((x) => wall(x, 100, 66, 90, 'w1')).join('') + [640, 742].map((x) => wall(x, 62, 72, 128, 'w1')).join('');
  return `<path class="hill" d="M0 190V120Q120 60 240 104Q360 40 520 100Q640 58 780 110Q900 70 1040 96Q1200 40 1320 92Q1390 74 1440 96V190Z"/>
  ${zig}${wall(0, 128, 640, 62, 'w2')}${wall(812, 128, 168, 62, 'w2')}${towers}${wall(706, 92, 42, 98, 'w2', 14)}
  <path class="glaze" d="M640 84H712V92H640ZM742 84H814V92H742ZM40 122H106V129H40ZM210 122H276V129H210ZM380 122H446V129H380Z"/>${[653, 676, 699, 755, 778, 801].map((x) => rosette(x, 75, 8, 'var(--a-metal)', 'var(--a-line)', 8)).join('')}
  ${arch(709, 190, 36, 76)}<svg x="640" y="110" width="66" height="80" viewBox="0 0 144 210"><use href="#lamassu" width="144" height="210"/></svg><g transform="translate(1454 0) scale(-1 1)"><svg x="640" y="110" width="66" height="80" viewBox="0 0 144 210"><use href="#lamassu" width="144" height="210"/></svg></g>
  ${[130, 150, 320, 520, 560, 598, 850, 890, 930, 1290, 1330, 1392].map((x, i) => palm(x, 194, 38 + ((i * 7) % 18))).join('')}
  <path class="water" d="M0 190H1440V230H0Z"/><path class="ripple" d="${range(3).map((r) => `M${-20 + r * 14} ${200 + r * 11}${range(54).map(() => 'q7 -6 14 0t14 0').join('')}`).join('')}"/>`;
}

const sheet = () => `<svg id="art-sheet" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <clipPath id="art-disc"><circle cx="50" cy="50" r="44"/></clipPath>
  <pattern id="art-curls" width="6" height="10" patternUnits="userSpaceOnUse"><rect width="6" height="10" style="fill:var(--a-hair)"/><circle cx="3" cy="3" r="2.1" fill="none" style="stroke:var(--a-curl)" stroke-width=".9"/><circle cx="3" cy="3" r=".6" style="fill:var(--a-curl)"/><path d="M1 6V10M3 6V10M5 6V10" style="stroke:var(--a-curl)" stroke-width=".7"/></pattern>
  <pattern id="art-scales" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 5Q0 0 5 0Q10 0 10 5M-5 10Q-5 5 0 5Q5 5 5 10M5 10Q5 5 10 5Q15 5 15 10" fill="none" style="stroke:var(--a-line)" stroke-width=".9"/></pattern>
  ${Object.entries(RULER_ART).map(([k, v]) => `<symbol id="ruler-${k}" viewBox="0 0 100 100"><g class="art">${v}</g></symbol>`).join('')}
  ${Object.entries(SCENES).map(([k, v]) => `<symbol id="scene-${k}" viewBox="0 0 120 56"><g class="art">${GROUND}${v}</g></symbol>`).join('')}
  <symbol id="lamassu" viewBox="36 0 144 210" overflow="visible"><g class="art">${LAMASSU}</g></symbol>
  <symbol id="disc" viewBox="0 0 120 64"><g class="art">${DISC}</g></symbol>
  <symbol id="skyline" viewBox="0 0 1440 230" preserveAspectRatio="xMidYMax slice"><g class="art sky">${skyline()}</g></symbol>
  </defs></svg>`;

/** The city of Nineveh along the Tigris, for the start page. */
export const skylineArt = () => `<svg class="skyline" viewBox="0 0 1440 230" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><use href="#skyline" width="1440" height="230"/></svg>`;
export const discArt = () => use('disc', 'wdisc', '0 0 120 64');

// Ashurbanipal's name in cuneiform (Ashshur-bani-apli). Outlines from Noto Sans
// Cuneiform, SIL Open Font License 1.1.
export const nameArt = () => `<svg class="cuneiform-name" viewBox="0 -800 4794 1040" role="img" aria-label="Ashurbanipal’s name in cuneiform"><path d="M100 -204Q112 -261 112 -315Q112 -369 100 -420Q184 -397 303 -375Q422 -353 582 -339Q742 -325 947 -325V-299Q742 -299 582 -285Q422 -271 303 -249Q184 -227 100 -204ZM1714 133 1709 112Q1700 -24 1692 -127Q1685 -230 1677 -309Q1588 -308 1521 -300Q1454 -291 1401 -276Q1348 -262 1302 -244Q1255 -227 1207 -207Q1212 -233 1214 -262Q1217 -291 1217 -322Q1217 -351 1214 -382Q1212 -412 1207 -442Q1247 -425 1291 -408Q1335 -390 1388 -376Q1442 -361 1512 -352Q1582 -342 1674 -340Q1665 -429 1655 -495Q1645 -561 1632 -618Q1619 -675 1602 -736Q1653 -724 1707 -724Q1761 -724 1818 -736Q1801 -675 1788 -605Q1775 -535 1765 -443Q1755 -351 1748 -224Q1740 -98 1735 78Q1780 19 1824 -39Q1868 -97 1909 -155Q1906 -200 1900 -256Q1893 -311 1885 -367Q1877 -423 1868 -472Q1859 -520 1851 -553Q1843 -586 1837 -593Q1857 -589 1878 -587Q1898 -585 1920 -585Q1942 -585 1964 -587Q1987 -589 2012 -593Q2005 -585 1996 -545Q1986 -505 1976 -446Q1965 -387 1956 -322Q1948 -258 1942 -201Q2010 -297 2066 -384Q2122 -472 2159 -543H2156Q2139 -622 2118 -668Q2098 -713 2080 -735Q2100 -731 2120 -729Q2141 -727 2163 -727Q2185 -727 2208 -729Q2230 -731 2255 -735Q2238 -716 2218 -674Q2199 -633 2182 -563Q2229 -514 2276 -474Q2322 -435 2374 -404Q2312 -370 2232 -314Q2153 -259 2064 -188Q1976 -117 1886 -36Q1797 46 1714 133ZM2704 174Q2697 115 2680 64Q2663 13 2634 -30Q2666 -32 2706 -38Q2745 -43 2791 -52Q2787 -122 2781 -194Q2775 -266 2768 -330Q2760 -395 2752 -443Q2744 -491 2735 -514Q2758 -510 2780 -508Q2802 -506 2822 -506Q2843 -506 2864 -508Q2884 -510 2905 -514Q2894 -487 2885 -439Q2876 -391 2869 -330Q2862 -268 2856 -200Q2849 -131 2844 -63Q2957 -87 3098 -124Q3240 -160 3402 -206Q3564 -251 3738 -299Q3560 -347 3393 -392Q3226 -437 3081 -474Q2936 -511 2822 -534Q2708 -558 2634 -563Q2663 -607 2680 -658Q2697 -709 2704 -767Q2747 -738 2833 -698Q2919 -657 3035 -610Q3151 -562 3286 -510Q3422 -457 3565 -403Q3708 -349 3847 -297L3845 -296H3847Q3708 -244 3564 -190Q3420 -136 3284 -84Q3148 -31 3032 17Q2915 65 2831 105L2825 173H2803L2800 120Q2770 135 2746 148Q2721 162 2704 174ZM4520 112Q4511 22 4501 -48Q4491 -118 4480 -176Q4468 -233 4453 -283Q4438 -333 4417 -383Q4441 -379 4465 -376Q4489 -373 4514 -373Q4491 -511 4466 -598Q4441 -686 4418 -736Q4447 -732 4476 -730Q4504 -727 4534 -727Q4559 -727 4584 -729Q4609 -731 4634 -736Q4615 -688 4586 -596Q4556 -504 4541 -373Q4563 -374 4586 -376Q4608 -379 4633 -383Q4599 -300 4576 -180Q4554 -61 4546 112ZM4202 112Q4202 -93 4188 -253Q4174 -413 4152 -533Q4130 -653 4107 -736Q4158 -724 4212 -724Q4266 -724 4323 -736Q4300 -653 4278 -534Q4256 -414 4242 -254Q4228 -94 4228 112Z"/></svg>`;

// ------------------------------------------------------------------ map decoration

const ship = (x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})"><path class="m-fill" d="M-30 0Q-36 -10 -32 -22L-27 -20Q-28 -8 -20 -6H20Q30 -8 31 -24L38 -27L36 -18Q36 4 22 9H-20Q-28 8 -30 0Z"/><path class="m-line" d="M0 -6V-40M-20 -34H20M-20 -34Q-14 -22 -18 -12H18Q14 -22 20 -34M0 -40L-28 -20M0 -40L30 -22"/><path class="m-line" d="${range(6).map((i) => `M${-17 + i * 7} 2L${-22 + i * 7} 15`).join('')}"/></g>`;
const fish = (x, y, s = 1, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path class="m-fill" d="M-12 0Q-2 -8 10 0Q-2 8 -12 0Z"/><path class="m-fill" d="M-10 0L-17 -5V5Z"/><path class="m-line" d="M2 -4Q0 0 2 4"/></g>`;
const mount = (x, y, w, h) => { const d = `M${x} ${y}Q${x + w * 0.2} ${y - h} ${x + w * 0.38} ${y - h * 0.9}Q${x + w * 0.5} ${y - h * 0.5} ${x + w * 0.6} ${y - h * 0.7}Q${x + w * 0.85} ${y - h * 0.7} ${x + w} ${y}Z`; return `<path class="m-hill" d="${d}"/><path class="m-scales" d="${d}"/>`; };
const mpalm = (x, y, h) => `<g transform="translate(${x} ${y})"><path class="m-line" d="M0 0V${-h}"/>${[-105, -62, -20, 20, 62, 105].map((a) => `<path class="m-fill" d="M0 0Q-3 -7 0 -14Q3 -7 0 0Z" transform="translate(0 ${-h}) rotate(${a})"/>`).join('')}</g>`;
const mcedar = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="m-fill" d="M-1 0V-4H-11Q-3 -8 -1 -12H-8Q-2 -16 0 -24Q2 -16 8 -12H1Q3 -8 11 -4H1V0Z"/></g>`;
const pyramid = (x, y, w, h) => `<path class="m-fill" d="M${x} ${y}L${x + w * 0.55} ${y - h}L${x + w} ${y}Z"/><path class="m-line" d="M${x + w * 0.55} ${y - h}L${x + w * 0.7} ${y}"/>`;
const camel = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="m-fill" d="M-20 0L-18 -16Q-22 -24 -14 -27Q-8 -30 -4 -38Q0 -42 4 -36Q8 -29 15 -28Q22 -28 24 -38Q24 -45 30 -46L38 -43L37 -40L31 -39Q31 -24 19 -18L18 0H15L13 -16H-10L-11 0H-14L-15 -14L-17 0Z"/></g>`;
const ziggurat = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="m-fill" d="M-34 0V-10H-26V-19H-18V-28H-10V-37H10V-28H18V-19H26V-10H34V0Z"/><path class="m-line" d="M-26 -10H26M-18 -19H18M-10 -28H10M-4 0V-37M4 0V-37"/></g>`;
export const MAP_ART = `<g class="map-art" aria-hidden="true">
  ${ship(120, 120, 1.15)}${ship(88, 372, 0.85, true)}${ship(318, 100, 0.7)}
  ${[[210, 60, 1, 10], [60, 215, 1.2, -8], [250, 300, 1, 20], [150, 330, 0.9, -12], [30, 40, 1, 0], [1062, 60, 1.1, 80], [1050, 180, 1, 95], [296, 706, 0.8, 80], [930, 756, 0.9, 0]].map((a) => fish(...a)).join('')}
  ${mount(545, 62, 120, 40)}${mount(640, 56, 90, 32)}${mount(850, 52, 110, 38)}
  ${mount(930, 262, 90, 38)}${mount(965, 300, 100, 40)}${mount(960, 372, 110, 42)}${mount(1010, 418, 85, 34)}
  ${mcedar(452, 262, 1)}${mcedar(470, 268, 0.85)}${mcedar(436, 270, 0.8)}
  ${camel(410, 655, 0.9)}${camel(365, 690, 0.7)}${mpalm(335, 725, 26)}${mpalm(350, 728, 20)}
  ${pyramid(206, 690, 38, 30)}${pyramid(186, 694, 26, 19)}
  ${ziggurat(590, 742, 0.8)}${mpalm(640, 748, 26)}${mpalm(655, 750, 20)}
  </g>`;
export const MAP_DEFS = `<pattern id="map-waves" width="28" height="16" patternUnits="userSpaceOnUse"><path class="wave" d="M0 5q3.5 -4 7 0t7 0t7 0t7 0M-7 13q3.5 -4 7 0t7 0t7 0t7 0t7 0"/></pattern><pattern id="map-scales" width="12" height="12" patternUnits="userSpaceOnUse"><path class="scale" d="M0 6Q0 0 6 0Q12 0 12 6M-6 12Q-6 6 0 6Q6 6 6 12M6 12Q6 6 12 6Q18 6 18 12"/></pattern>`;

// ------------------------------------------------------------------ borders

const BANDS = {
  relief: { ground: '#cfc5b2', line: '#8d8069', a: '#f4eee0', b: '#8d8069' },
  brick: { ground: '#0d4a55', line: '#e9b93c', a: '#fbf4df', b: '#e9b93c' },
  tablet: { ground: '#b98557', line: '#6d4223', a: '#6d4223', b: '#6d4223' },
};
const uri = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
function borderBand(look) {
  const c = BANDS[look];
  if (look === 'tablet') {
    // A ruled line of writing. Decorative wedges only: it is not a real text.
    const at = [[10, 6, 0], [20, 6, 0], [34, 13, -90], [34, 19, -90], [60, 6, 0], [72, 11, -45], [88, 6, 0], [97, 6, 0], [106, 6, 0], [120, 16, -90], [146, 6, 0], [158, 9, -45], [158, 17, -45], [178, 6, 0], [190, 12, -90], [190, 18, -90], [216, 6, 0], [225, 6, 0]];
    return uri(240, 26, `<path d="M0 1H240M0 25H240" stroke="${c.line}" stroke-opacity=".55"/><g fill="${c.a}" fill-opacity=".72">${at.map(([x, y, r]) => wedge(x, y, 9, r)).join('')}</g>`);
  }
  return uri(52, 26, `<rect width="52" height="26" fill="${c.ground}"/><path d="M0 1.5H52M0 24.5H52" stroke="${c.line}" stroke-width="2"/>${rosette(13, 13, 9.5, c.a, c.b)}<path d="M39 5L47 13L39 21L31 13Z" fill="${c.b}"/><path d="M39 9L43 13L39 17L35 13Z" fill="${c.a}"/>`);
}
/** Stepped battlements, to stand on top of a panel or bar. */
const merlons = (colour) => uri(36, 14, `<path d="M0 14V12H5V8H10V4H14V0H22V4H26V8H31V12H36V14Z" fill="${colour}"/>`);

const MERLON = { relief: '#3b3a45', brick: '#e9b93c', tablet: '#8a5832' };

/** Switch the page to a look. 'plain' removes the artwork. */
export function applyLook(look) {
  const root = document.documentElement;
  if (!document.getElementById('art-sheet')) document.body.insertAdjacentHTML('afterbegin', sheet());
  if (look === 'plain') {
    delete root.dataset.look;
    return;
  }
  root.dataset.look = look;
  root.style.setProperty('--band', borderBand(look));
  root.style.setProperty('--merlons', merlons(MERLON[look]));
}
