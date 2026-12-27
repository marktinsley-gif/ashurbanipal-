// The colours players can have. The first four go to the four seats until someone picks another.

/**
 * `ink` is the lettering on a piece of the colour. `day` and `night` outline it where it would vanish into the
 * panels of that look. `near` is the colour hardest to tell it from, so the two are kept apart when possible.
 */
export const COLOURS = [
  { id: 'red', name: 'Red', hex: '#f01414', ink: '#fff' }, // bright, to stand clear of the stables brown
  { id: 'blue', name: 'Blue', hex: '#1c2f9c', ink: '#fff', night: '#8fa0f0' },
  { id: 'black', name: 'Black', hex: '#212121', ink: '#fff', night: '#9db3b6', near: 'green' },
  { id: 'white', name: 'White', hex: '#fafafa', ink: '#212121', day: '#8b8468', near: 'turquoise' },
  { id: 'turquoise', name: 'Turquoise', hex: '#2fe6dc', ink: '#212121', day: '#12857f', near: 'white' },
  { id: 'green', name: 'Dark green', hex: '#0a4f4a', ink: '#fff', night: '#5fb3a8', near: 'black' },
];
const BY_ID = Object.fromEntries(COLOURS.map((c) => [c.id, c]));

/** A colour's id if there is such a colour, or null. Friends' devices send these, so anything may arrive. */
export const cleanColour = (id) => (typeof id === 'string' && Object.hasOwn(BY_ID, id) ? id : null);

/** The colour of the player in a seat. Games from before colours could be picked have the seat's usual one. */
export const colourOf = (players, seat) => BY_ID[cleanColour(players?.[seat]?.colour)] ?? COLOURS[seat];

/** CSS variables for a part of the page that belongs to one player: the colour, its lettering and its outline. */
export function colourStyle({ hex, ink, day, night }) {
  return `--pc:${hex};--pt:${ink}${day || night ? `;--pedge:light-dark(${day ?? hex}, ${night ?? hex})` : ''}`;
}

export const usualColours = () => COLOURS.slice(0, 4).map((c) => c.id);

/**
 * The seats' colours after the player in `seat` picks `want`, or null if another person has it (Mark, 2026-12-27:
 * only a colour that a computer player is using). A computer player who had it takes the picker's old colour.
 * @param {string[]} colours each seat's colour id
 * @param {(seat: number) => boolean} isPerson whether a person, not the computer, has the seat
 */
export function pickColour(colours, seat, want, isPerson) {
  const other = (id) => colours.findIndex((c, i) => c === id && i !== seat);
  const holder = other(want);
  if (holder >= 0 && isPerson(holder)) return null;
  const out = [...colours];
  out[seat] = want;
  const lookalike = other(BY_ID[want].near);
  if (holder >= 0) out[holder] = colours[seat];
  else if (lookalike >= 0 && !isPerson(lookalike) && colours[seat] !== want) out[lookalike] = colours[seat];
  return out;
}

/** Buttons for picking a colour. `taken` maps the colours other people have to their names. */
export function colourPicker(current, taken, esc) {
  return `<div class="colours" role="group" aria-label="Your colour">${COLOURS.map(({ id, name, hex }) => {
    const who = taken[id];
    return `<button type="button" data-colour="${id}" aria-pressed="${id === current}"${who ? ` disabled title="${esc(who)} has ${name.toLowerCase()}"` : ''}><i class="pchip" style="background:${hex}"></i>${name}</button>`;
  }).join('')}</div>`;
}
