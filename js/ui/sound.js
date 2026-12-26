// Quiet sounds made in the browser, with no files to load: a lyre, frame drum, dice, tools and silver.
// Like scenes.js, this reads the wording of the log lines in game.js.

/** One plucked string (Karplus-Strong): a burst of noise that settles into a note. */
function string(ctx, hz, seconds, soft) {
  const rate = ctx.sampleRate, n = Math.round(seconds * rate), gap = Math.round(rate / hz);
  const buffer = ctx.createBuffer(1, n, rate), d = buffer.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < n; i++) {
    if (i < gap) { smooth += (Math.random() * 2 - 1 - smooth) * soft; d[i] = smooth; } else d[i] = (d[i - gap] * 0.5 + d[Math.max(0, i - gap - 1)] * 0.5) * 0.996;
  }
  const peak = d.reduce((a, x) => Math.max(a, Math.abs(x)), 0.01);
  for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / (0.1 * n)) / peak;
  return buffer;
}
function start(ctx, out, node, at, level) {
  const g = ctx.createGain();
  g.gain.value = level;
  node.connect(g).connect(out);
  node.start(at);
}
const pluck = (ctx, out, at, hz, level = 0.5) => { const n = ctx.createBufferSource(); n.buffer = string(ctx, hz, 1.6, 0.45); start(ctx, out, n, at, level); };
/** A knock: a very short burst of noise round one pitch. */
function knock(ctx, out, at, hz, level = 0.5, seconds = 0.07, q = 5) {
  const n = Math.round(ctx.sampleRate * seconds), buffer = ctx.createBuffer(1, n, ctx.sampleRate), d = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  src.buffer = buffer;
  Object.assign(f, { type: 'bandpass' });
  f.frequency.value = hz;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = level * Math.sqrt(q) * 4;
  src.connect(f).connect(g).connect(out);
  src.start(at);
}
/** A tone that dies away: low for the drum, high pairs for silver. */
function tone(ctx, out, at, from, to, seconds, level) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, at);
  o.frequency.exponentialRampToValueAtTime(to, at + seconds * 0.4);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(level, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + seconds);
}
const drum = (ctx, out, at, level = 0.8) => { tone(ctx, out, at, 130, 68, 0.55, level); knock(ctx, out, at, 420, level * 0.25, 0.04, 2); };
const silver = (ctx, out, at, hz, level = 0.12) => { tone(ctx, out, at, hz, hz, 0.35, level); tone(ctx, out, at, hz * 1.51, hz * 1.51, 0.22, level * 0.6); };

export const SOUNDS = {
  turn: (c, o, t) => [220, 293.7, 329.6].forEach((hz, i) => pluck(c, o, t + i * 0.13, hz, 0.4)),
  dice: (c, o, t) => [0, 0.06, 0.11, 0.19, 0.25, 0.36, 0.41, 0.55].forEach((d, i) => knock(c, o, t + d, 1500 + ((i * 397) % 900), 0.42 - i * 0.035, 0.035, 4)),
  build: (c, o, t) => [0, 0.17, 0.34].forEach((d, i) => knock(c, o, t + d, [720, 760, 560][i], 0.45, 0.07, 6)),
  road: (c, o, t) => [0, 0.12, 0.24, 0.36].forEach((d, i) => knock(c, o, t + d, i % 2 ? 330 : 270, 0.45, 0.06, 3)),
  silver: (c, o, t) => [2100, 2480, 1890, 2700].forEach((hz, i) => silver(c, o, t + i * 0.075, hz)),
  tablet: (c, o, t) => { knock(c, o, t, 950, 0.3, 0.05, 3); [329.6, 440].forEach((hz, i) => pluck(c, o, t + 0.12 + i * 0.12, hz, 0.35)); },
  era: (c, o, t) => { [0, 0.42, 0.63].forEach((d) => drum(c, o, t + d)); [146.8, 220, 293.7, 349.2, 440].forEach((hz, i) => pluck(c, o, t + 0.95 + i * 0.09, hz, 0.34)); },
};
const LINES = [[/^End of era|^Game over/, 'era'], [/ takes [^.]+?: | develops /, 'tablet'], [/ builds a level /, 'build'], [/ builds the /, 'road'], [/ produces in | takes \d+ silver/, 'silver']];

/** The speaker on the sound button, with waves when it is on and a stroke through it when it is off. */
export const speaker = (on) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5H7.5L12.5 5V19L7.5 14.5H4Z" fill="currentColor"/>${on ? '<path d="M16 9Q18.5 12 16 15M18.8 6.5Q23 12 18.8 17.5"/>' : '<path d="M16.5 9.5L21.5 14.5M21.5 9.5L16.5 14.5"/>'}</svg>`;

let ctx = null, volume = null, heard = null, wasMine = false;
function play(name, at = 0, level = 1) {
  const g = ctx.createGain();
  g.gain.value = level;
  g.connect(volume);
  SOUNDS[name](ctx, g, ctx.currentTime + 0.02 + at);
}
/** Call after each redraw: plays what has happened since the last one. */
export function playSounds(s, you, enabled) {
  const log = s?.log.length ?? null;
  const mine = Boolean(s && s.phase !== 'over' && s.pending?.player === you);
  const fresh = log !== null && heard !== null && log > heard && log - heard < 12 ? s.log.slice(heard) : [];
  const turn = mine && !wasMine && heard !== null;
  heard = log;
  wasMine = mine;
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const names = [...new Set(fresh.map((l) => LINES.find(([re]) => re.test(l.t))).filter(Boolean).map((x) => x[1]))];
  // Other players' moves are quieter than your own.
  names.forEach((n, i) => play(n, i * 0.3, n === 'era' || fresh.some((l) => l.p === you) ? 1 : 0.45));
  if (turn) { play('turn', names.length ? 0.6 : 0); play('dice', names.length ? 1.05 : 0.45); }
}
/** Browsers allow sound only after a tap or a key press. */
export function installSound(enabled) {
  const wake = () => {
    if (!enabled()) return;
    if (!ctx) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.gain.value = 0.55;
      volume.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  for (const e of ['pointerup', 'keydown']) document.addEventListener(e, wake);
}
