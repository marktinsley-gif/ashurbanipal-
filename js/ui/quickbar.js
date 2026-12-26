// The bar at the bottom of a phone: silver, points and buttons that jump to each part of the page.
const STOPS = [['.map-wrap', 'Map'], ['.turn', 'Dice'], ['.pboard', 'Board'], ['.players', 'Players'], ['.market', 'Prices'], ['.schedule', 'Era']];
// The bar stays in the page while the game behind it is redrawn, so a redraw can't swallow a tap.
export function installQuickBar() {
  document.body.insertAdjacentHTML('beforeend', '<nav id="qbar" aria-label="Jump to" hidden></nav>');
  const bar = document.getElementById('qbar');
  bar.innerHTML = `<span><b id="qb-s"></b> silver</span><span><b id="qb-p"></b> pts</span>${STOPS.map(([q, label]) => `<button type="button" data-stop="${q}">${label}</button>`).join('')}`;
  let last = 0;
  const go = (e) => {
    const b = e.target.closest('[data-stop]');
    if (!b || (e.type === 'click' && Date.now() - last < 700)) return;
    last = e.type === 'click' ? 0 : Date.now();
    jump(b.dataset.stop);
  };
  bar.addEventListener('pointerup', go);
  bar.addEventListener('click', go);
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; mark(); }); } }, { passive: true, capture: true });
}
function jump(q) {
  const el = document.querySelector(q);
  if (!el) return;
  const top = () => el.getBoundingClientRect().top - 8;
  const want = top();
  // A plain jump: a smooth one can be cut short when the page redraws or on some phone browsers.
  window.scrollTo(0, window.scrollY + want);
  if (Math.abs(want) > 4 && Math.abs(top() - want) < 2) el.scrollIntoView({ block: 'start' });
  el.animate?.([{ boxShadow: '0 0 0 5px #f0c44c' }, { boxShadow: '0 0 0 5px #f0c44c00' }], { duration: 900 });
  mark(q);
}
function mark(force) {
  const bar = document.getElementById('qbar');
  if (!bar || bar.hidden) return;
  let now = force;
  if (!now) for (const [q] of STOPS) { const el = document.querySelector(q); if (el && el.getBoundingClientRect().top < 140) now = q; }
  for (const b of bar.querySelectorAll('[data-stop]')) b.classList.toggle('here', b.dataset.stop === now);
}
export function updateQuickBar(s, you) {
  const bar = document.getElementById('qbar');
  if (!bar) return;
  const p = s && you !== null ? s.players[you] : null;
  bar.hidden = !p || !document.querySelector('main.game');
  document.documentElement.classList.toggle('has-bar', !bar.hidden);
  if (bar.hidden) return;
  document.getElementById('qb-s').textContent = p.silver;
  document.getElementById('qb-p').textContent = p.points;
  const dice = bar.querySelector('[data-stop=".turn"]');
  const yours = s.pending?.player === you;
  dice.classList.toggle('you', yours);
  dice.setAttribute('aria-label', yours ? 'Dice, your turn' : 'Dice');
  mark();
}
