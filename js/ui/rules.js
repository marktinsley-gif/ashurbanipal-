// The rules with their pictures: on the start page, and over the game from the title bar. The words are
// RULES_HTML in text.js, where each [[name]] stands for a picture below. Numbers in the pictures come from
// the settings, so they follow any change to the rules.
import { BUILDING_NAMES, GOODS, GOOD_NAMES, REGIONS, REGION_BY_ID } from '../data/map.js';
import { RULERS } from '../data/rulers.js';
import { TECHS, TECH_GROUPS } from '../engine/techs.js';
import { sceneArt } from './art.js';
import { GOOD_COLOURS, PLAYER_COLOURS } from './board.js';
import { emblem, regionDie } from './panels.js';
import { rowRosette } from './scenes.js';
import { RULES_HTML } from './text.js';

const [BLUE, RED, BLACK, WHITE] = PLAYER_COLOURS;
const fig = (body, caption = '') => `<figure class="ru-fig">${body}${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;
const svg = (w, h, label, body) => `<svg class="ru-map" viewBox="0 0 ${w} ${h}" style="max-width:${w}px" role="img" aria-label="${label}">${body}</svg>`;
const chips = (g, n, h) => h.goodChip(g).repeat(n);
const points = (n) => `${n} point${n === 1 ? '' : 's'}`;

// ------------------------------------------------------------------ pieces of a map

const town = (x, y, name, dy = 24) => `<circle cx="${x}" cy="${y}" r="7" class="ru-town"/><text x="${x}" y="${y + dy}">${name}</text>`;
const road = (x1, y1, x2, y2, colour) => (colour ? `<path class="ru-edge" d="M${x1} ${y1}L${x2} ${y2}"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="${colour}" class="ru-road"/>` : `<path class="ru-plan" d="M${x1} ${y1}L${x2} ${y2}"/>`);
const house = (x, y, colour, level, ink = '#fff') => `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" rx="3" fill="${colour}" class="ru-house"/><text x="${x}" y="${y + 5}" style="fill:${ink}">${level}</text>`;

// ------------------------------------------------------------------ how a turn works

const step = (n, title, body) => `<section class="gd-step"><span class="gd-n">${n}</span><div><h4>${title}</h4>${body}</div></section>`;
const act = (art, name, text) => `<li>${sceneArt(art)}<b>${name}</b><span>${text}</span></li>`;
const pair = (a, b, art) => `<div class="gd-pair">${regionDie(a, 40)}${regionDie(b, 40)}<span>${BUILDING_NAMES[GOODS[a - 1]]}<small>in ${REGIONS[b - 1].name}</small></span>${sceneArt(art)}</div>`;

const PICTURES = {
  turn: (st) => `<h3>A turn in four steps</h3>
    ${step(1, 'Roll your dice', `<p>You roll ${st.dice} dice and add the shared die from the player before you.</p><div class="gd-dice">${[3, 5, 1, 6].slice(0, st.dice).map((v) => regionDie(v, 40)).join('')}<i>+</i><span class="gd-shared">${regionDie(2, 40)}</span></div>`)}
    ${step(2, 'Pair them up', `<p>Every number is both a building and a region, so two dice can be read two ways.</p><div class="gd-pairs">${pair(3, 5, 'G')}<em>or</em>${pair(5, 3, 'P')}</div>`)}
    ${step(3, 'Take two actions, with two dice each', `<ul class="gd-acts">${[
      act('I', 'Build', 'your next level of that building, in that region'),
      act('road', 'Connect', 'a road or route touching that region'),
      act('produce', 'Produce', 'everyone’s buildings there sell their goods'),
      act('develop', 'Develop', 'skip a level of each building, for iron'),
      act('income', 'Take silver', `${st.incomeAction} silver, with any two dice`),
    ].join('')}</ul>`)}
    ${step(4, 'Hand one die on', '<p>Choose one unused die. It becomes the next player’s shared die.</p>')}`,

  eras: (st) => fig(`<ol class="ru-eras">${Array.from({ length: st.eras }, (_, i) => `<li><small>Era ${i + 1}</small><span>${'<i></i>'.repeat(st.roundsPerEra)}</span><b>★</b></li>`).join('')}</ol>`, `Each dot is a round, and each star is when two regions score.`),

  row: (st, h) => fig(`<div class="ru-row">${GOODS.map((g) => `<span>${h.goodChip(g)}</span>`).join('')}<i>→</i>${rowRosette()}<i>→</i>${emblem('setdie', 44)}</div>`, 'The same level in all six columns completes a row and earns a tile.'),

  dice: (st, h) => `<ul class="ru-dice">${GOODS.map((g, i) => `<li>${regionDie(i + 1, 40)}<span><b>${h.goodChip(g)}${BUILDING_NAMES[g]}</b><small>makes ${GOOD_NAMES[g].toLowerCase()}</small></span><span><b>${REGIONS[i].name}</b><small>region</small></span></li>`).join('')}</ul>`,

  toll: (st) => fig(svg(440, 96, 'You use your own road and then another player’s road to reach a town. The other player scores a toll.',
    `${road(50, 42, 160, 42, BLUE)}${road(160, 42, 270, 42, RED)}${town(160, 42, 'Der')}${house(50, 42, BLUE, 2)}<text x="50" y="72">You</text>${town(270, 42, 'Madaktu')}<path class="ru-arrow" d="M60 20Q160 -4 262 22M262 22L251 14M262 22L250 26"/><g transform="translate(384 42)"><rect x="-46" y="-20" width="92" height="40" rx="8" fill="${RED}" class="ru-house"/><text y="6" style="fill:#fff;font-weight:700">Red +${st.tollLand}</text></g>`),
  `You reach Madaktu along your own road and Red’s. Red scores ${points(st.tollLand)}.`),

  buying: (st, h) => fig(`<div class="ru-flow"><span class="ru-price">${h.goodChip('C')}<b>5</b></span><span class="ru-do"><span>You buy ${chips('C', 2, h)}</span><small>pay 5 + 5 = 10 silver</small></span><span class="ru-price up">${h.goodChip('C')}<b>7</b></span></div>`, 'You pay the old price for both, and then the price rises by 1 for each.'),

  buildings: (st, h) => `<ul class="ru-builds">${['T', 'G', 'I', 'C', 'H', 'P'].map((g) => {
    const p = st.pointsByType[g] ?? st.buildingPoints;
    const top = Math.max(...['T', 'G', 'I', 'C', 'H', 'P'].flatMap((x) => st.pointsByType[x] ?? st.buildingPoints), 1);
    const job = {
      T: 'Worth nothing at first, then far more than anything else.',
      G: 'Steady points from level 1.',
      I: `Produces more (up to ${Math.max(...(st.outputByType.I ?? st.output))} iron) and scores ${points(st.forgePoints)} each time it produces.`,
      C: `From level ${st.lumberDoubleFrom}, counts as two buildings for majorities.`,
      H: `Levels ${st.stablesFreeRoad.join(', ')} each give a free road to any region you can connect to.`,
      P: `Levels ${st.copperTech.join(', ')} each give a technology tile, without needing a row.`,
    }[g];
    return `<li>${sceneArt(g)}<div><h4>${h.goodChip(g)}${BUILDING_NAMES[g]}</h4><p>${job}</p><p class="ru-needs">Needs ${st.recipes[g].map((x) => `${h.goodChip(x)} ${GOOD_NAMES[x].toLowerCase()}`).join(' and ')}</p></div>
      <ol aria-label="Points for levels 1 to 8">${p.map((n, i) => `<li title="Level ${i + 1}"><b>${n}</b><i style="height:${Math.max(2, Math.round((n / top) * 44))}px"></i><small>${i + 1}</small></li>`).join('')}</ol></li>`;
  }).join('')}</ul><p class="muted small">The bars show the points each level scores when you build it.</p>`,

  connections: (st, h) => {
    const cost = (c) => `${c.silver} silver ${c.goods.map((g) => `+ ${h.goodChip(g)}`).join(' ')}`;
    return `<ul class="gd-acts three">${[['road', 'Road', st.landCost, st.tollLand], ['sea', 'Sea lane', st.seaCost, st.tollSea], ['river', 'River route', st.seaCost, st.tollSea]].map(([a, n, c, t]) => act(a, n, `${cost(c)}<br>toll ${points(t)}`)).join('')}</ul>`;
  },

  produce: (st, h) => fig(`<div class="ru-flow"><span class="ru-price">${h.goodChip('G')}<b>6</b></span><span class="ru-do"><span>${h.pchip(0)}You sell ${chips('G', 2, h)} <b>+12 silver</b></span><span>${h.pchip(1)}Red sells ${chips('G', 1, h)} <b>+6 silver</b></span></span><span class="ru-price down">${h.goodChip('G')}<b>3</b></span></div>`, 'Everyone sells at 6. Three grain were sold, so the price then falls by 3.'),

  develop: (st, h) => fig(`<div class="ru-dev"><span class="built">${h.goodChip('H')}<small>Level 1, built</small></span><span class="skip">Skipped<small>Level 2, for 1 ${h.goodChip('I')}</small></span><span class="next">${h.goodChip('H')}<small>Level 3, build this next</small></span></div>`),

  tiles: () => `<ul class="ru-tiles">${TECH_GROUPS.map((g) => {
    const text = {
      dice: 'Set, turn or re-roll a die once per turn, or roll an extra die each turn.',
      points: `Score ${TECHS.filter((t) => t.points).map((t) => t.points).join(', ').replace(/, (\d+)$/, ' or $1')} points when you take the tile.`,
      discount: 'One for each building. It needs one fewer good, so its level 1 and 2 buildings need none.',
      boost: 'One for each good. Get 1 more silver for each of that good your buildings sell.',
      connect: 'Build a second connection in the other die’s region (paid in full), build sea lanes and river routes, need one fewer good for connections, or count one other player’s connection as yours for longest route.',
    }[g.id];
    return `<li><b>${g.name}</b><span class="ru-emb">${TECHS.filter((t) => t.group === g.id).map((t) => emblem(t.id, 42)).join('')}</span><p>${text}</p></li>`;
  }).join('')}</ul>`,

  majority: (st) => {
    const have = [['Blue', BLUE, 4], ['Red', RED, 3], ['Black', BLACK, 2], ['White', WHITE, 1]];
    return fig(`<div class="ru-maj"><span class="ru-h"></span><span class="ru-h">Buildings</span><span class="ru-h">First region</span><span class="ru-h">Second region</span>${have.map(([n, c, k], i) => `<span><i class="pchip" style="background:${c}"></i> ${n}</span><span class="ru-sq">${`<i style="background:${c}"></i>`.repeat(k)}</span><b>${st.primaryPoints[i]}</b><b>${st.secondaryPoints[i]}</b>`).join('')}</div>`, 'The points for having the most buildings, second most, and so on.');
  },

  route: (st) => fig(svg(440, 120, 'A network of five roads whose longest route is four roads long.',
    `<path class="ru-glow" d="M40 80L135 40L235 74L325 36L405 78"/>${[[40, 80, 135, 40], [135, 40, 235, 74], [235, 74, 325, 36], [325, 36, 405, 78], [135, 40, 175, 100]].map((r) => road(...r, BLUE)).join('')}${[[40, 80], [135, 40], [235, 74], [325, 36], [405, 78], [175, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" class="ru-town"/>`).join('')}${[[86, 48], [186, 45], [276, 43], [374, 47]].map(([x, y], i) => `<text x="${x}" y="${y}" style="font-weight:700">${i + 1}</text>`).join('')}`),
  `This player’s longest route is 4. The side road isn’t on it, so it doesn’t count. 1st to 4th place score ${st.longestRoute.join(', ').replace(/, (\d+)$/, ' and $1')}.`),

  rulers: (st, h) => `<ul class="ru-rulers">${RULERS.map((r) => `<li>${h.portrait(r.home, 'ru-face')}<div><b>${r.name}${r.name.includes(' of ') ? '' : ` of ${REGION_BY_ID[r.home].name}`}</b><small>${r.title}</small><p>${r.text}</p></div></li>`).join('')}</ul>`,
};

// ------------------------------------------------------------------ the page

/** The whole rules, with a list of sections to jump to. */
export function rules(st, h) {
  const names = [];
  const body = RULES_HTML.replace(/\[\[(\w+)\]\]/g, (_, name) => PICTURES[name](st, h))
    .replace(/<h3>(.+?)<\/h3>/g, (_, name) => { names.push(name); return `<h3 data-section="${names.length - 1}" tabindex="-1">${name}</h3>`; });
  return `<div class="rules"><nav aria-label="Sections">${names.map((n, i) => `<button data-jump="${i}">${n}</button>`).join('')}</nav>${body}</div>`;
}
const close = () => document.getElementById('rules-over')?.remove();
/** Over a game, the rules sit outside the part of the page that is redrawn, so other players' moves don't close them. */
export function installRules(settings, h) {
  document.addEventListener('click', (e) => {
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      const section = jump.closest('.rules').querySelector(`[data-section="${jump.dataset.jump}"]`);
      section.scrollIntoView({ block: 'start' });
      section.focus({ preventScroll: true });
    } else if (e.target.closest('#open-rules')) {
      close();
      document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="rules-over"><div class="dialog" role="dialog" aria-modal="true" aria-label="Rules"><div class="ru-top"><h2>Rules</h2><button class="primary" id="rules-close">Close</button></div>${rules(settings(), h)}</div></div>`);
      document.getElementById('rules-close').focus();
    } else if (e.target.id === 'rules-over' || e.target.id === 'rules-close') close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
