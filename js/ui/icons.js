// Small icons for the four goods, drawn in white on a 16 by 16 grid, so they
// read on top of each good's colour: a wheat ear, a spool of cloth, an anvil,
// a horse's head, a cedar tree and an oxhide copper ingot.

const SHAPES = {
  G: '<path d="M8 15.5V5.5" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/><ellipse cx="8" cy="3" rx="1.3" ry="2.1"/><ellipse cx="5.9" cy="6.2" rx="1.2" ry="2" transform="rotate(-35 5.9 6.2)"/><ellipse cx="10.1" cy="6.2" rx="1.2" ry="2" transform="rotate(35 10.1 6.2)"/><ellipse cx="5.9" cy="9.6" rx="1.2" ry="2" transform="rotate(-35 5.9 9.6)"/><ellipse cx="10.1" cy="9.6" rx="1.2" ry="2" transform="rotate(35 10.1 9.6)"/>',
  T: '<rect x="3" y="2" width="10" height="2.2" rx="0.6"/><rect x="3" y="11.8" width="10" height="2.2" rx="0.6"/><rect x="5" y="4.2" width="6" height="7.6"/><path d="M5 6h6M5 8h6M5 10h6" stroke-width="0.8" class="ink"/>',
  I: '<path d="M1.5 4.5h10.2c0 1.8 1.4 2.9 3.3 3.1v1.3h-4.3l-.9 2.6h2.4v2.4H3.8v-2.4h2.4l.9-2.6H5.4C3.3 8.9 1.5 7 1.5 4.5z"/>',
  connect: '<circle cx="3.5" cy="12.5" r="2.3"/><circle cx="12.5" cy="3.5" r="2.3"/><path d="M3.5 12.5L12.5 3.5" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 1.4"/>',
  produce: '<path d="M8 1.5v12M3 14.5h10M2.5 4.5h11" stroke="#fff" stroke-width="1.3" fill="none" stroke-linecap="round"/><path d="M1 9l1.8-4.5L4.6 9zM11.4 9l1.8-4.5L15 9z"/><path d="M.8 9h4c0 1.5-.9 2.2-2 2.2S.8 10.5.8 9zM11.2 9h4c0 1.5-.9 2.2-2 2.2s-2-.7-2-2.2z"/>',
  C: '<path d="M8 1L3 7h3L2 11.5h4.6V15h2.8v-3.5H14L10 7h3z"/>',
  P: '<path d="M2 4.2c1.6.6 3.3.8 6 .8s4.4-.2 6-.8c-.5 1.6-.5 3.2-.2 4.8.3 1.3.3 2.4.2 2.8-1.6-.6-3.3-.8-6-.8s-4.4.2-6 .8c.5-1.6.5-3.2.2-4.8C1.9 5.7 1.9 4.6 2 4.2z"/>',
  develop: '<path d="M3 13.5L8 8.5l5 5M3 8.5L8 3.5l5 5" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  income: '<circle cx="8" cy="8" r="5.8"/><path d="M8 4.6v6.8M6 6.4h3.2a1.2 1.2 0 010 2.4H6.8a1.2 1.2 0 000 2.4H10" stroke="#5d4a36" stroke-width="1.2" fill="none"/>',
  H: '<path d="M4.2 15.2c.2-3.4 1-5.4 2.2-6.6L3.5 9.8c-.8.3-1.7-.2-1.8-1.1L1.6 7.6 6 3.4 6.6.9l1.6 1.8c3.4.6 5.6 3.6 5.9 7.4l.3 5.1z"/>',
};

const INK = { G: '#f0b429', T: '#7e57c2', I: '#78909c', H: '#8d5524', C: '#2e7d32', P: '#d2691e' };

/** The icon as SVG content, in a 16-unit box at (x, y) scaled to `size`. */
export function iconSvg(good, x, y, size) {
  const s = size / 16;
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" stroke="none" class="gicon">${SHAPES[good].replace('class="ink"', `stroke="${INK[good]}"`)}</g>`;
}

/** A small coloured tile with the icon, for use in HTML. */
export function iconChip(good, colour, label) {
  return `<svg class="gchip" viewBox="0 0 16 16" width="16" height="16" role="img" aria-label="${label}"><rect width="16" height="16" rx="3.5" fill="${colour}"/>${iconSvg(good, 2, 2, 12)}</svg>`;
}
