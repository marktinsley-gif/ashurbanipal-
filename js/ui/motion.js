// New moves shown as they happen: a connection draws itself, a building drops in, producing towns ripple.
import { PLACE_BY_ID, REGIONS, SPOTS } from '../data/map.js';
import { GOOD_COLOURS } from './board.js';

const TIME = { link: 1100, spot: 650, ripple: 1300 };
let last = null; // the state's pieces at the last redraw
let playing = []; // moves still being shown: { type, id, from }

/** Call after each redraw. The page is rebuilt every time, so a move under way picks up where it was. */
export function showMotion(s) {
  if (!s) { last = null; playing = []; return; }
  const now = performance.now();
  if (last && s.log.length >= last.log && s.log.length - last.log < 12) {
    s.links.forEach((o, id) => { if (o !== null && last.links[id] === null) playing.push({ type: 'link', id, from: now }); });
    s.spots.forEach((b, id) => { if (b && !last.spots[id]) playing.push({ type: 'spot', id, from: now }); });
    for (const l of s.log.slice(last.log)) {
      const region = REGIONS.find((r) => l.t.match(/ produces in (\w+)\. Paid/)?.[1] === r.name);
      if (region) playing.push({ type: 'ripple', id: region.id, from: now });
    }
  } else playing = [];
  last = { links: [...s.links], spots: [...s.spots], log: s.log.length };
  playing = playing.filter((m) => now - m.from < TIME[m.type]);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const map = document.querySelector('.game svg.board');
  if (map) for (const m of playing) SHOW[m.type](map, m.id, { duration: TIME[m.type], delay: m.from - now, fill: 'backwards' }, s);
}

const SHOW = {
  link(map, id, timing) {
    const road = map.querySelector(`.link.built[data-link="${id}"]`);
    if (!road) return;
    const long = road.getTotalLength();
    // Its dark edge and the gold mark for a new move are drawn just before it, and grow with it.
    const under = [road.previousElementSibling, road.previousElementSibling?.previousElementSibling].filter((x) => x?.matches('.link-casing, .link-fresh'));
    for (const path of [road, ...under]) {
      path.animate([{ strokeDasharray: `${long} ${long}`, strokeDashoffset: long }, { strokeDasharray: `${long} ${long}`, strokeDashoffset: 0 }], { ...timing, easing: 'ease-in-out' });
    }
  },
  spot(map, id, timing) {
    const spot = map.querySelector(`.spot.built[data-spot="${id}"]`);
    if (!spot) return;
    spot.style.transformBox = 'fill-box';
    spot.style.transformOrigin = 'center bottom';
    spot.animate([{ transform: 'translateY(-26px) scale(1.7)', opacity: 0 }, { transform: 'translateY(0) scale(1.5)', opacity: 1, offset: 0.55 }, { transform: 'scale(1.3, .8)', offset: 0.7 }, { transform: 'none' }], { ...timing, easing: 'ease-in' });
  },
  ripple(map, region, timing, s) {
    s.spots.forEach((b, id) => {
      const spot = b && PLACE_BY_ID[SPOTS[id].place].region === region ? map.querySelector(`.spot.built[data-spot="${id}"]`) : null;
      if (!spot) return;
      const box = spot.querySelector('rect');
      const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      for (const [k, v] of Object.entries({ cx: +box.getAttribute('x') + 8.5, cy: +box.getAttribute('y') + 8.5, r: 26, fill: 'none', stroke: GOOD_COLOURS[b.type], 'stroke-width': 4, 'pointer-events': 'none' })) ring.setAttribute(k, v);
      ring.style.transformBox = 'fill-box';
      ring.style.transformOrigin = 'center';
      map.append(ring);
      ring.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], timing).onfinish = () => ring.remove();
    });
  },
};
