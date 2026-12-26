// The Install button on the start page. Chrome and Edge can show their own install prompt, which the page has to
// catch early and keep; everywhere else the button opens the steps for that phone or computer.
const STEPS = {
  iphone: ['iPhone or iPad', ['Open this page in <b>Safari</b>.', 'Tap <b>Share</b> (a square with an arrow pointing up). If you can’t see it, tap the <b>three dots</b> by the address first.', 'Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.']],
  android: ['Android', ['Open this page in <b>Chrome</b>.', 'Tap the <b>three dots</b> at the top right.', 'Tap <b>Add to Home screen</b>, then <b>Install</b>.']],
  mac: ['Mac', ['In <b>Safari</b>, open the <b>File</b> menu and choose <b>Add to Dock</b>.', 'In <b>Chrome</b> or <b>Edge</b>, click the install icon at the right of the address bar.']],
  computer: ['Windows and other computers', ['Open this page in <b>Chrome</b> or <b>Edge</b>.', 'Click the install icon at the right of the address bar, then <b>Install</b>.']],
};

let prompt = null;
let done = false;

/** Which steps suit this device. iPads call themselves Macs, but only they have a touch screen. */
export function device({ userAgent: ua, maxTouchPoints: touch } = navigator) {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return /Macintosh/.test(ua) ? 'mac' : 'computer';
}
const installed = () => done || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

export const installButton = () => (installed() ? '' : '<button type="button" id="install">Install as an app</button>');

const close = () => document.getElementById('install-over')?.remove();
function showSteps() {
  close();
  const mine = device();
  const list = ([, steps]) => `<ol>${steps.map((t) => `<li>${t}</li>`).join('')}</ol>`;
  const others = Object.entries(STEPS).filter(([k]) => k !== mine).map(([, v]) => `<details><summary>${v[0]}</summary>${list(v)}</details>`).join('');
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="install-over"><div class="dialog in-dialog" role="dialog" aria-modal="true" aria-labelledby="in-h"><h2 id="in-h">Install the game</h2>
    <p>It gets its own icon and opens full screen, like any other app. There’s nothing to download from a store.</p>
    <h3>${STEPS[mine][0]}</h3>${list(STEPS[mine])}
    <p class="muted">On another device?</p>${others}
    <div class="buttons"><button class="primary" id="install-close">Close</button></div></div></div>`);
  document.getElementById('install-close').focus();
}

/** `redraw` is called when the button should come or go. */
export function installInstall(redraw) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e;
  });
  window.addEventListener('appinstalled', () => {
    done = true;
    close();
    redraw();
  });
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#install')) {
      if (!prompt) return showSteps();
      const p = prompt;
      prompt = null; // a prompt can only be used once
      await p.prompt();
    } else if (e.target.id === 'install-over' || e.target.id === 'install-close') close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
