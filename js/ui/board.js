// Draws the map as one SVG string. With a game state it also shows who owns
// each building and connection, and marks the choices the player can click.

import { iconSvg } from './icons.js';
import { BOARD, BUILDING_NAMES, LINKS, PLACES, PLACE_BY_ID, REGIONS, SPOTS, project } from '../data/map.js';

export const GOOD_COLOURS = { G: '#f0b429', T: '#7e57c2', I: '#78909c', H: '#8d5524', C: '#2e7d32', P: '#d2691e' };
export const PLAYER_COLOURS = ['#1565c0', '#c62828', '#212121', '#fafafa'];
export const PLAYER_NAMES_COLOUR = ['Blue', 'Red', 'Black', 'White'];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The painted ground: seas, lakes, mountains and deserts as one shaded relief picture in
// board coordinates (made by terrain.py in the project's art files). It is a CSS background, so that redrawing
// the board on every change does not reload it.
const TERRAIN = 'img/ground.webp';
if (typeof Image !== 'undefined') new Image().src = TERRAIN;
/** Background styles that show the part of the picture inside a view box. */
function terrainStyle([x, y, w, h]) {
  const at = (start, part, whole) => (whole - part < 1 ? 0 : (start / (whole - part)) * 100).toFixed(3);
  return `background:url(${TERRAIN}) ${at(x, w, BOARD.w)}% ${at(y, h, BOARD.h)}% / ${((BOARD.w / w) * 100).toFixed(3)}% ${((BOARD.h / h) * 100).toFixed(3)}% no-repeat`;
}
// Rivers run through their river towns, so each river route is drawn as the
// stretch of river between its two towns (Mark, 2026-12-25: river and route are one line).
// Entries are town ids or [x, y] points.
const RIVERS = [
  [[150, 770], 'thebes', [120, 700], 'herakleopolis', [95, 645], 'memphis', [100, 540], 'sais', [40, 445]], // Nile
  ['memphis', 'bubastis', [185, 470], [195, 448]], // Nile, eastern branch (Tanis was at the bend)
  ['bubastis', 'pelusium'], // Nile, Pelusiac branch
  [[470, 0], [500, 120], 'carchemish', [540, 290], [590, 400], 'sippar', 'babylon', [690, 620], 'uruk', [790, 690], 'ur', [832, 734]], // Euphrates
  [[600, 140], [690, 200], [760, 240], 'nineveh', 'kalhu', 'assur', 'durkurigalzu', [760, 500], [800, 600], [846, 731]], // Tigris
  [[1040, 470], 'susa', 'duruntash', [880, 690], 'ur'], // Karun and Dez, to the marshes by Ur
];
/** Smooth curve through every point (Catmull-Rom as cubic Béziers): the whole river, and each stretch between towns. */
const RIVER_PATHS = (() => {
  const full = [];
  const stretch = new Map();
  for (const r of RIVERS) {
    const pts = r.map((e) => (typeof e === 'string' ? [PLACE_BY_ID[e].x, PLACE_BY_ID[e].y] : e));
    const P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [p0, p1, p2, p3] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      segs.push(`C${c1.map((n) => n.toFixed(1))} ${c2.map((n) => n.toFixed(1))} ${p2}`);
    }
    full.push(`M${pts[0]}${segs.join('')}`);
    // Each stretch from one town to the next town along the river.
    const towns = r.map((e, i) => [e, i]).filter(([e]) => typeof e === 'string');
    for (let k = 0; k < towns.length - 1; k++) {
      const [a, i] = towns[k], [b, j] = towns[k + 1];
      const d = `M${pts[i]}${segs.slice(i, j).join('')}`;
      stretch.set(`${a}|${b}`, d);
      // Reversed for a link listed the other way round.
      const rp = pts.slice(i, j + 1).reverse();
      const Q = (x) => rp[Math.max(0, Math.min(rp.length - 1, x))];
      let rd = `M${rp[0]}`;
      for (let x = 0; x < rp.length - 1; x++) {
        const [q0, q1, q2, q3] = [x === 0 ? P(j + 1) : Q(x - 1), Q(x), Q(x + 1), x + 2 >= rp.length ? P(i - 1) : Q(x + 2)];
        rd += `C${[q1[0] + (q2[0] - q0[0]) / 6, q1[1] + (q2[1] - q0[1]) / 6].map((n) => n.toFixed(1))} ${[q2[0] - (q3[0] - q1[0]) / 6, q2[1] - (q3[1] - q1[1]) / 6].map((n) => n.toFixed(1))} ${q2}`;
      }
      stretch.set(`${b}|${a}`, rd);
    }
  }
  return { full, stretch };
})();

const curve = (pts) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) d += `Q${pts[i][0]},${pts[i][1]} ${(pts[i][0] + pts[i + 1][0]) / 2},${(pts[i][1] + pts[i + 1][1]) / 2}`;
  const l = pts[pts.length - 1];
  return d + `L${l[0]},${l[1]}`;
};
// The width each name is set to, so it fits its plate in any font.
const REGION_NAME_WIDTH = { AS: 86, BA: 121, EG: 71, EL: 59, PH: 120, UR: 82 };
// Each region's die and name, on open land clear of towns, roads, rivers and the sea.
const REGION_LABELS = { AS: [603, 328], BA: [522, 682], EG: [161, 583], EL: [993, 460], PH: [408, 505], UR: [630, 34] };

// Sea lanes that would run along a neighbouring one bow out to sea instead (negative: the other way).
const SEA_BENDS = { 'byblos|sais': -50, 'sidon|pelusium': -95 };

/** Names on the water: what the Assyrians called it, with the modern name below. */
const SEA_NAMES = `<text class="mn-sea" x="150" y="190">THE UPPER SEA</text><text class="mn-gloss" x="150" y="211">Mediterranean</text>
  <text class="mn-isle" x="166" y="298">Yadnana</text><text class="mn-gloss" x="166" y="315">Cyprus</text>
  <text class="mn-sea small" x="900" y="763">LOWER SEA</text>`;

/** A capital's marker: an eight-pointed star on a gold-rimmed medallion in the region's colour. */
function capitalMark(x, y, colour) {
  const points = Array.from({ length: 16 }, (_, i) => {
    const angle = (Math.PI * i) / 8 - Math.PI / 2;
    const radius = i % 2 ? 5 : 11;
    return `${(x + radius * Math.cos(angle)).toFixed(1)},${(y + radius * Math.sin(angle)).toFixed(1)}`;
  }).join(' ');
  return `<circle class="cap-edge" cx="${x}" cy="${y}" r="16"/><circle class="cap-mark" cx="${x}" cy="${y}" r="14.2" fill="${colour}"/><polygon class="cap-star" points="${points}"/><circle cx="${x}" cy="${y}" r="2.6" fill="${colour}"/>`;
}

/** The pips of a die face, centred on a 34px tile whose top-left is (-17, -29). */
function pips(v) {
  const at = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v];
  return at.map((k) => { const cx = -17 + 8 + ((k - 1) % 3) * 9, cy = -29 + 8 + Math.floor((k - 1) / 3) * 9; return `<circle cx="${cx}" cy="${cy}" r="3" fill="#fff"/>`; }).join('');
}

// How far right each name plate may reach before it meets a town, the sea or the map's edge.
const TAG_LIMIT = { AS: 751, BA: 689, EG: 325, EL: 1090, PH: 584, UR: 766 };
const TAG_SCALE = 0.75; // names are drawn at three quarters of REGION_NAME_WIDTH
/** A region's die and name, then one disc for each player with their number of buildings there (Mark, 2026-12-26). */
function regionTag(r, i, info, zoom) {
  const [x, y] = REGION_LABELS[r.id];
  const nameWidth = REGION_NAME_WIDTH[r.id] * TAG_SCALE;
  const counts = info?.counts ?? [];
  const width = nameWidth + 42 + (counts.length ? counts.length * 19 + 8 : 0);
  const discs = counts.map(({ player, buildings }, k) => {
    const cx = (nameWidth + 36.5 + k * 19).toFixed(1);
    return `<g class="rt-num${buildings ? '' : ' rt-zero'}"><circle cx="${cx}" cy="0" r="8.5" fill="${PLAYER_COLOURS[player]}"/><text x="${cx}" y="4.7" style="fill:${player === 3 ? '#212121' : '#fff'}">${buildings}</text></g>`;
  }).join('');
  return `<g class="region-tag"${zoom} transform="translate(${Math.min(x, TAG_LIMIT[r.id] - width + 15).toFixed(0)},${y - 12})"><rect class="region-plate${info?.scoring ? ' rt-now' : ''}" x="-15" y="-15" width="${width.toFixed(0)}" height="30" rx="7" stroke="${r.colour}"/><g transform="translate(0,9) scale(${TAG_SCALE * 0.94})"><rect x="-17" y="-29" width="34" height="34" rx="7" fill="${r.colour}"/>${pips(i + 1)}</g><text class="region-label" x="19" y="7" textLength="${nameWidth.toFixed(0)}" lengthAdjust="spacingAndGlyphs">${esc(r.name)}</text>${discs}</g>`;
}

/** Convex hull of points (monotone chain). */
function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper = [];
  for (const q of p.slice().reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}
// Towns whose build spots sit above the town rather than below it.
const ABOVE = new Set(['nineveh', 'tushpa', 'tanis', 'sais', 'heliopolis', 'bubastis', 'kalhu', 'babylon', 'borsippa', 'erebuni', 'sippar', 'dursharrukin']);

/**
 * @param {any} state the game state, or null for an empty map
 * @param {{ targets?: { spots?: Set<number>, links?: Set<number> }, selected?: string | null, region?: string | null }} opts
 */
/** A view box round one region, in the board's proportions. */
function zoomBox(regionId) {
  const ps = PLACES.filter((p) => p.region === regionId).map(project);
  if (!ps.length) return [0, 0, BOARD.w, BOARD.h];
  let x0 = Math.min(...ps.map((p) => p.x)) - 90, x1 = Math.max(...ps.map((p) => p.x)) + 90;
  let y0 = Math.min(...ps.map((p) => p.y)) - 70, y1 = Math.max(...ps.map((p) => p.y)) + 70;
  const ratio = BOARD.w / BOARD.h;
  let w = x1 - x0, h = y1 - y0;
  if (w / h < ratio) { const nw = h * ratio; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / ratio; y0 -= (nh - h) / 2; h = nh; }
  x0 = Math.max(0, Math.min(BOARD.w - w, x0));
  y0 = Math.max(0, Math.min(BOARD.h - h, y0));
  return [x0, y0, Math.min(w, BOARD.w), Math.min(h, BOARD.h)];
}

export function renderBoard(state, opts = {}) {
  const targets = opts.targets ?? {};
  const out = [];
  const vb = opts.zoom ? zoomBox(opts.zoom) : [0, 0, BOARD.w, BOARD.h];
  const zoomable = !opts.zoom && opts.zoomable !== false;
  const zAttr = (id) => (zoomable ? ` data-zoom="${id}"` : '');
  out.push(`<svg class="board${opts.zoom ? ' zoomed' : ''}" viewBox="${vb.map((n) => n.toFixed(0)).join(' ')}" style="${terrainStyle(vb.map((n) => Math.round(n)))}" role="img" aria-label="Map of the Near East around 650 BC${opts.zoom ? `, zoomed into ${esc(REGIONS.find((r) => r.id === opts.zoom)?.name ?? '')}` : ''}">`);
  out.push(`<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" class="hatch"/></pattern></defs>`);
  // When zoomed in, clicking open land outside the regions zooms back out (Mark, 2026-12-23).
  out.push(`<rect class="land${opts.zoom ? ' unzoom' : ''}" x="0" y="0" width="${BOARD.w}" height="${BOARD.h}"${opts.zoom ? ' data-unzoom="1"' : ''}/>`);
  // Each river is a dark bank with lighter water on top. Land, sea and lakes are painted in TERRAIN.
  for (const d of RIVER_PATHS.full) out.push(`<path class="river-bank" d="${d}"/>`);
  for (const d of RIVER_PATHS.full) out.push(`<path class="river" d="${d}"/>`);

  const alongRiver = (i, id, at, name) => `<path id="${id}" d="${RIVER_PATHS.full[i]}" fill="none"/><text class="mn-river" dy="-6"><textPath href="#${id}" startOffset="${at}%">${name}</textPath></text>`;
  out.push(`<g class="map-names" pointer-events="none">${SEA_NAMES}${alongRiver(3, 'rn-e', 5, 'Euphrates')}${alongRiver(4, 'rn-t', 72, 'Tigris')}</g>`);

  // Region areas: a shaded, padded outline round each region's towns, with
  // the region's die number beside its name.
  REGIONS.forEach((r, i) => {
    const hull = convexHull(PLACES.filter((p) => p.region === r.id).map((p) => [p.x, p.y]));
    const d = hull.map(([x, y], j) => `${j ? 'L' : 'M'}${x},${y}`).join('') + 'Z';
    out.push(`<path class="region-area" d="${d}" fill="${r.colour}" stroke="${r.colour}"${zAttr(r.id)}><title>${esc(r.name)}${zoomable ? ': click to zoom in' : ''}</title></path>`);
  });
  REGIONS.forEach((r, i) => out.push(regionTag(r, i, opts.regions?.[r.id], zAttr(r.id))));

  // Connections.
  for (const l of LINKS) {
    const a = project(PLACE_BY_ID[l.a]);
    const b = project(PLACE_BY_ID[l.b]);
    const owner = state?.links?.[l.id] ?? null;
    const target = targets.links?.has(l.id);
    const cls = ['link', l.kind, owner !== null ? 'built' : '', target ? 'target' : '', opts.selected === `l${l.id}` ? 'selected' : ''].join(' ');
    let d;
    if (l.kind === 'river' && RIVER_PATHS.stretch.has(`${l.a}|${l.b}`)) {
      // The river itself: its stretch between the two towns.
      d = RIVER_PATHS.stretch.get(`${l.a}|${l.b}`);
    } else if (l.kind === 'sea') {
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const bend = SEA_BENDS[`${l.a}|${l.b}`] ?? Math.min(60, len * 0.25);
      const cx = mx + (dy / len) * bend, cy = my - (dx / len) * bend;
      d = `M${a.x},${a.y}Q${cx.toFixed(1)},${cy.toFixed(1)} ${b.x},${b.y}`;
    } else {
      d = `M${a.x},${a.y}L${b.x},${b.y}`;
    }
    const stroke = owner !== null ? ` style="stroke:${PLAYER_COLOURS[owner]}"` : '';
    if (opts.fresh?.links.has(l.id)) out.push(`<path class="link-fresh" d="${d}"/>`);
    if (owner !== null) out.push(`<path class="link-casing" d="${d}"/>`);
    out.push(`<path class="${cls}" d="${d}"${stroke} data-link="${l.id}"><title>${esc(PLACE_BY_ID[l.a].name)} to ${esc(PLACE_BY_ID[l.b].name)}${l.kind === 'sea' ? ' (sea lane)' : l.kind === 'river' ? ' (river route)' : ''}</title></path>`);
    if (target) out.push(`<path class="link-hit" d="${d}" data-link="${l.id}"/>`);
  }

  // Places and their build spots.
  for (const p of PLACES) {
    const c = project(p);
    const region = REGIONS.find((r) => r.id === p.region);
    const n = p.spots.length;
    const size = 17;
    const gap = 2;
    const w = n * size + (n - 1) * gap;
    const below = !ABOVE.has(p.id);
    const left = 0;
    const sx = c.x - w / 2 + left * (w / 2 + 12);
    const clear = p.capital ? 18 : 9; // how far the build spots sit from the town's centre
    const sy = below ? c.y + clear : c.y - clear - size;
    const dim = opts.region && p.region !== opts.region ? ' dim' : '';
    out.push(`<g class="place${p.capital ? ' capital' : ''}${dim}" data-place="${p.id}"${zAttr(p.region)}>`);
    if (p.capital) {
      out.push(capitalMark(c.x, c.y, region.colour));
    } else {
      out.push(`<circle class="town" cx="${c.x}" cy="${c.y}" r="5.5" fill="${region.colour}"/>`);
    }
    p.spots.forEach((sid, i) => { if (opts.fresh?.spots.has(sid)) out.push(`<rect class="spot-fresh" x="${sx + i * (size + gap) - 0.5}" y="${sy - 0.5}" width="${size + 1}" height="${size + 1}" rx="3"/>`); });
    p.spots.forEach((sid, i) => {
      const s = SPOTS[sid];
      const x = sx + i * (size + gap);
      const b = state?.spots?.[sid] ?? null;
      const target = targets.spots?.has(sid) ? ' target' + (opts.selected === `s${sid}` ? ' selected' : '') : '';
      if (b) {
        out.push(`<g class="spot built${target}" data-spot="${sid}"><rect x="${x}" y="${sy}" width="${size}" height="${size}" rx="2" fill="${PLAYER_COLOURS[b.owner]}"/><text x="${x + size / 2}" y="${sy + size / 2 + 4}" class="lvl"${b.owner === 3 ? ' style="fill:#212121"' : ''}>${b.level}</text><rect x="${x + size - 7}" y="${sy - 3}" width="9" height="9" rx="2" fill="${GOOD_COLOURS[b.type]}" stroke="#fff" stroke-width="0.8"/>${iconSvg(b.type, x + size - 6, sy - 2, 7)}<title>${esc(p.name)}: level ${b.level} ${BUILDING_NAMES[b.type].toLowerCase()}</title></g>`);
      } else {
        const t = s.types.split('');
        const w2 = size / t.length;
        const parts = t.map((g, j) => `<rect x="${x + j * w2}" y="${sy}" width="${w2}" height="${size}" fill="${GOOD_COLOURS[g]}"/>${t.length === 1 ? iconSvg(g, x + 1.5, sy + 1.5, size - 3) : iconSvg(g, x + j * w2 - 0.5, sy + size / 2 - (w2 + 1) / 2, w2 + 1)}`).join('');
        out.push(`<g class="spot empty${target}" data-spot="${sid}"><clipPath id="c${sid}"><rect x="${x}" y="${sy}" width="${size}" height="${size}" rx="2"/></clipPath><g clip-path="url(#c${sid})">${parts}</g><rect class="spot-edge" x="${x}" y="${sy}" width="${size}" height="${size}" rx="2"/><title>${esc(p.name)}: build spot for ${t.map((g) => BUILDING_NAMES[g].toLowerCase()).join(' or ')}</title></g>`);
      }
    });
    const ly = below ? sy + size + (p.capital ? 14 : 11) : sy - (p.capital ? 5 : 4);
    const lx = c.x + left * (w / 2 + 12);
    out.push(`<text class="place-name${p.capital ? ' cap' : ''}" x="${lx}" y="${ly}">${esc(p.name)}</text>`);
    out.push(`<title>${esc(p.name)}${p.capital ? ' (capital and market)' : ''}: ${esc(p.note)}</title>`);
    out.push(`</g>`);
  }
  out.push('</svg>');
  return out.join('');
}
