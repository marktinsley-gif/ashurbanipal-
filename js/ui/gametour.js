// The first-game tour (Mark, 2026-12-26): a few short cards that point at the parts of the game screen
// the first time someone plays on this device. Skip ends it; "Tour" in the top bar shows it again.

const STEPS = [
  ['.turn', 'Your dice', 'Each turn you take <b>two actions</b>, and each action uses <b>two dice</b>. Every number means a region and a building, shown under each die. The dashed die is the shared one, handed to you by the player before you.'],
  ['.turn', 'Choosing an action', 'Tap two dice to see what they can do. <b>Build</b>: one die picks the building, the other the region. <b>Connect</b> and <b>Produce</b>: one die picks the region, the other can be anything. Any two dice can also take silver.'],
  ['.map-wrap', 'The map', 'You start in all six capitals. You can build only where your connections reach. Places you can use light up once you’ve chosen your dice. Tap a region to zoom in.'],
  ['.pboard', 'Your board', 'Each column is one building type, built level by level, and each level scores when you build it. Complete a <b>row</b> (the same level in all six) to take a technology tile.'],
  ['.payout', 'Markets and producing', 'Goods are bought and sold at the capitals’ markets. <b>Produce</b> makes every building in a region sell, whoever owns it. This panel shows what everyone would get right now.'],
  ['.schedule', 'Eras and scoring', 'At the end of each era two regions score. Most buildings there wins the most. The order is set at the start, so you can plan for it.'],
  ['.players', 'The other players', 'Everyone’s next dice are on their cards. Think about what the next player could do with the die you hand on. The <b>Rules</b> button explains everything in full.'],
];

let step = -1;
let onDone = () => {};

/** Start the tour (from the first step). */
export function startTour(done = () => {}) {
  step = 0;
  onDone = done;
  draw();
}

/** Start the tour if this is the right moment: called after every redraw. */
export function maybeTour(ready, seen, done) {
  if (step >= 0) return place(); // keep the ring in place, without pulling the page back to it
  if (!seen && ready && !document.querySelector('.overlay')) startTour(done);
}

/** Take the tour off the screen, as when leaving a game part way through it. */
export function stopTour() {
  step = -1;
  document.querySelector('.gt-card')?.remove();
  document.querySelector('.gt-ring')?.remove();
}

function close() {
  stopTour();
  onDone();
}

/** Put the ring round the part of the screen this step is about. */
function place() {
  const ring = document.querySelector('.gt-ring');
  if (step < 0 || !ring) return;
  const target = document.querySelector(STEPS[step][0]);
  ring.style.display = target ? 'block' : 'none';
  if (!target) return;
  const r = target.getBoundingClientRect();
  Object.assign(ring.style, { top: `${r.top + scrollY - 6}px`, left: `${r.left + scrollX - 6}px`, width: `${r.width + 12}px`, height: `${Math.min(r.height, innerHeight * 0.8) + 12}px` });
}

function draw() {
  if (step < 0) return;
  const [sel, title, text] = STEPS[step];
  const target = document.querySelector(sel);
  let card = document.querySelector('.gt-card');
  if (!document.querySelector('.gt-ring')) { const ring = document.createElement('div'); ring.className = 'gt-ring'; document.body.append(ring); }
  if (!card) { card = document.createElement('div'); card.className = 'gt-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite'); document.body.append(card); }
  card.innerHTML = `<p class="gt-n">${step + 1} of ${STEPS.length}</p><h3>${title}</h3><p>${text}</p><div class="gt-b"><button type="button" class="gt-skip">${step === STEPS.length - 1 ? 'Close' : 'Skip the tour'}</button>${step ? '<button type="button" class="gt-back">Back</button>' : ''}${step < STEPS.length - 1 ? '<button type="button" class="primary gt-next">Next</button>' : '<button type="button" class="primary gt-skip">Play</button>'}</div>`;
  if (target) {
    target.style.scrollMarginTop = '64px';
    target.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  place();
  setTimeout(place, 450);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('.gt-card button');
  if (!b) return;
  e.stopPropagation();
  if (b.classList.contains('gt-skip')) return close();
  step = Math.max(0, Math.min(STEPS.length - 1, step + (b.classList.contains('gt-next') ? 1 : -1)));
  draw();
}, true);
