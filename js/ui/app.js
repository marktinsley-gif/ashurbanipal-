// The whole screen: start page, online lobby, the game table and the results.
// Everything is redrawn from the current state on each change.

import { RULERS, RULER_BY_HOME } from '../data/rulers.js';
import { BUILDING_NAMES, GOODS, GOOD_NAMES, LINKS, PLACE_BY_ID, REGIONS, REGION_BY_ID, SPOTS } from '../data/map.js';
import { LEVELS, buildingGoods, developChoices, developCost, freeRoadTargets, jobText, outputOf, pointsOf, goodOf, marketsFrom, optionsFor, pairChoices, presence, routeLeaders } from '../engine/game.js';
import { DEFAULT_SETTINGS, PER_LEVEL, mergeSettings } from '../engine/settings.js';
import { TECH_BY_ID, TECH_GROUPS } from '../engine/techs.js';
import { randomSeed } from '../engine/rng.js';
import { GOOD_COLOURS, PLAYER_COLOURS, renderBoard } from './board.js';
import { GameController, SPEEDS } from './controller.js';
import { GuestTable, HostTable, OnlineError, getRoom } from '../net/table.js';
import { normalizeCode } from '../net/wire.js';
import { RULES_HTML, SETTING_LABELS } from './text.js';
import { iconChip } from './icons.js';
import { LOOKS, applyLook, cuneiformNumber, discArt, nameArt, rulerArt, sceneArt, skylineArt } from './art.js';

const KEY = 'assyria-playtest/v2';
const SHORT = { G: 'Farm', T: 'Weaving', I: 'Forge', H: 'Stables', C: 'Lumber', P: 'Copper', connect: 'Connect', produce: 'Produce' };
const KIND_NAMES = { build: 'Build', connect: 'Connect', produce: 'Produce' };
const BOT_NAMES = ['Nabu-zuqup-kenu', 'Adad-shumu-usur', 'Balasi'];
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ------------------------------------------------------------------ saved preferences

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}
function store(patch) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch }));
  } catch {
    // Storage may be unavailable; the app still works.
  }
}

const saved = load();
const app = {
  screen: 'home', // home | lobby | game
  tab: 'play',
  look: LOOKS.some((l) => l.id === saved.look) ? saved.look : 'relief', // which artwork the page wears; see art.js
  name: saved.name ?? 'Player 1',
  levels: saved.levels ?? ['normal', 'normal', 'normal'],
  speed: saved.speed ?? 'normal',
  // Only the settings you changed are saved, so new defaults still reach you.
  settings: mergeSettings(saved.changes),
  draftMap: false, // whether the map is unfolded on the ruler draft screen
  zoom: null, // region id the map is zoomed into, or null for the full map
  ctl: null, // GameController or GuestTable
  table: null, // HostTable or GuestTable when online
  online: null, // 'host' | 'guest' | null
  joinCode: '',
  error: '',
  busy: false,
  roomAvailable: null,
  sel: { a: null, r: null, choice: null, target: null, markets: {}, power: null, picks: [] },
  message: '',
  showResults: true,
  boardOf: null, // whose player board is shown; null means yours (or the active player's)
};

getRoom().then((r) => {
  app.roomAvailable = Boolean(r);
  render();
});

// ------------------------------------------------------------------ helpers

function viewState() {
  return app.ctl?.state ?? null;
}
function me() {
  if (app.online === 'guest') return app.table?.you ?? null;
  return app.ctl?.you ?? null;
}
function myTurn() {
  const s = viewState();
  return s && s.phase !== 'over' && s.pending && s.pending.player === me();
}
function resetSel() {
  app.sel = { a: null, r: null, choice: null, target: null, markets: {}, power: null, picks: [] };
}
function act(action) {
  const err = app.ctl.act(action);
  app.message = err ?? '';
  if (!err) resetSel();
  render();
}

function seatLabel(s, i) {
  const p = s.players[i];
  if (i === me()) return 'you';
  if (p.kind === 'bot') return 'computer';
  if (p.kind === 'remote') return app.ctl?.away?.has(i) ? 'away: computer playing' : 'friend';
  return 'host';
}

const coin = (n) => `<span class="silver">${n}</span>`;
const goodChip = (g) => iconChip(g, GOOD_COLOURS[g], GOOD_NAMES[g]);
const actionIcon = (k) => (GOOD_COLOURS[k] ? goodChip(k) : iconChip(k, '#5d4a36', { connect: 'Connect', produce: 'Produce', income: 'Take silver', develop: 'Develop' }[k]));
const themed = () => app.look !== 'plain';
/** A ruler's portrait in a medallion rimmed with their region's colour, or nothing in the plain look. */
const portrait = (home, cls) => (themed() && home ? `<span class="${cls}">${rulerArt(home, REGION_BY_ID[home].colour, esc(RULER_BY_HOME[home].name))}</span>` : '');
const lookBar = () => `<nav class="lookbar" aria-label="Compare looks"><span>Compare looks:</span>${LOOKS.map((l) => `<button data-look-pick="${l.id}" aria-pressed="${app.look === l.id}" title="${esc(l.text)}">${esc(l.name)}</button>`).join('')}</nav>`;
const brand = () => `<b class="brand">Ashurbanipal’s world</b>${themed() ? nameArt() : ''}`;
const pchip = (i) => `<i class="pchip" style="background:${PLAYER_COLOURS[i]}"></i>`;

// ------------------------------------------------------------------ home

function renderHome() {
  const tabs = [
    ['play', 'Play against computers'],
    ['online', 'Play with friends'],
    ['settings', 'Placeholder numbers'],
    ['rules', 'Rules'],
  ];
  const resume = load().game2;
  let body = '';
  if (app.tab === 'play') {
    body = `
      <form id="local-form" class="stack-form">
        <label>Your name <input id="your-name" value="${esc(app.name)}" maxlength="20" autocomplete="off"></label>
        <fieldset><legend>Computer opponents</legend>
        ${BOT_NAMES.map((n, i) => `<label class="row">${pchip(i + 1)} ${esc(n)}
          <select id="lvl-${i}">${['easy', 'normal'].map((l) => `<option value="${l}" ${app.levels[i] === l ? 'selected' : ''}>${l === 'easy' ? 'Easy' : 'Normal'}</option>`).join('')}</select></label>`).join('')}
        </fieldset>
        <label>Computer speed <select id="speed">${Object.keys(SPEEDS).map((k) => `<option ${app.speed === k ? 'selected' : ''} value="${k}">${k[0].toUpperCase() + k.slice(1)}</option>`).join('')}</select></label>
        <button class="primary" type="submit">Start a 4-player game</button>
        ${resume ? `<button type="button" id="resume">Resume your last game</button>` : ''}
      </form>`;
  } else if (app.tab === 'online') {
    const avail = app.roomAvailable;
    body = `
      <p>Host a table and share its five-letter code. Friends open this app, choose <b>Join a table</b> and type the code. Empty seats are played by the computer, and a computer stands in if a friend drops out.</p>
      ${avail === false ? `<p class="warn">Online play is not available in this view.</p>` : ''}
      <form id="host-form" class="stack-form">
        <label>Your name <input id="host-name" value="${esc(app.name)}" maxlength="20" autocomplete="off"></label>
        <button class="primary" type="submit" ${avail ? '' : 'disabled'}>Host a table</button>
      </form>
      <form id="join-form" class="stack-form">
        <label>Table code <input id="join-code" value="${esc(app.joinCode)}" maxlength="7" autocomplete="off" placeholder="e.g. K7QXM" style="text-transform:uppercase"></label>
        <button type="submit" ${avail ? '' : 'disabled'}>Join a table</button>
      </form>`;
  } else if (app.tab === 'settings') {
    body = renderSettingsForm();
  } else {
    body = `<div class="rules">${RULES_HTML}</div>`;
  }
  return `
  ${themed() ? `<header class="hero"><div class="words"><h1>Ashurbanipal’s world</h1><p>Trade, build and connect across six kingdoms, 650 BC.</p>${nameArt()}</div>${skylineArt()}</header>` : '<header class="top"><h1>Ashurbanipal’s world <small>playtest</small></h1><p>Trade, build and connect across six kingdoms, 650 BC.</p></header>'}
  <main class="home">
    <section class="map-wrap">${renderBoard(null, { art: themed(), zoom: app.zoom })}${app.zoom ? `<button class="zoom-out" id="zoom-out">← Full map</button><p class="zoom-hint">Or tap open land to zoom out</p>` : '<p class="zoom-hint">Click or tap a region to zoom in</p>'}<p class="caption">46 real towns of the period. Squares are build spots, coloured by what may be built there: ${GOODS.map((g) => `${goodChip(g)} ${BUILDING_NAMES[g].toLowerCase()}`).join(', ')}. Diamonds are capitals and markets. Dashed lines are roads, dotted blue lines are sea lanes, and each stretch of river between two river towns is a river route.</p></section>
    <section class="panel">
      <nav class="tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" data-tab="${id}" aria-selected="${app.tab === id}">${label}</button>`).join('')}</nav>
      ${app.error ? `<p class="warn">${esc(app.error)}</p>` : ''}
      ${body}
    </section>
  </main>`;
}

function fmtSetting(v) {
  if (Array.isArray(v) && v.every((x) => typeof x === 'number')) return v.join(', ');
  return JSON.stringify(v);
}

function renderSettingsForm() {
  const rows = Object.keys(DEFAULT_SETTINGS).map((k) => {
    const v = app.settings[k];
    const changed = JSON.stringify(v) !== JSON.stringify(DEFAULT_SETTINGS[k]);
    const input = typeof v === 'number' ? `<input id="set-${k}" type="number" value="${v}" step="1">` : `<input id="set-${k}" value="${esc(fmtSetting(v))}" spellcheck="false">`;
    return `<label class="setting${changed ? ' changed' : ''}"><span>${esc(SETTING_LABELS[k] ?? k)}</span>${input}</label>`;
  });
  return `
    <p>None of these numbers are decided yet. Change any of them before starting a game; they're kept on this device. Online, the host's numbers are used.</p>
    <form id="settings-form" class="settings">${rows.join('')}
      <div class="buttons"><button class="primary" type="submit">Save numbers</button><button type="button" id="reset-settings">Reset to placeholders</button></div>
    </form>`;
}

function readSettingsForm() {
  const out = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    const el = document.getElementById(`set-${k}`);
    if (!el) continue;
    const def = DEFAULT_SETTINGS[k];
    try {
      if (typeof def === 'number') out[k] = Number(el.value);
      else if (Array.isArray(def) && def.every((x) => typeof x === 'number')) out[k] = el.value.split(/[ ,]+/).filter(Boolean).map(Number);
      else out[k] = JSON.parse(el.value);
    } catch {
      throw new Error(`“${SETTING_LABELS[k] ?? k}” isn't in the right form.`);
    }
    if (typeof def === 'number' && !Number.isFinite(out[k])) throw new Error(`“${SETTING_LABELS[k] ?? k}” needs a number.`);
    if (PER_LEVEL.includes(k) && (!Array.isArray(out[k]) || out[k].length !== LEVELS)) throw new Error(`“${SETTING_LABELS[k] ?? k}” needs ${LEVELS} numbers, one per level.`);
  }
  return mergeSettings(out);
}

// ------------------------------------------------------------------ lobby

function renderLobby() {
  const t = app.table;
  if (app.online === 'host') {
    return `
    <header class="top"><h1>Your table</h1><p>Share this code with friends: <b class="code">${esc(t.code)}</b></p></header>
    <main class="lobby panel">
      <p>Friends open this app, choose <b>Play with friends</b>, then <b>Join a table</b>, and type the code. They take the computer seats in order.</p>
      <ol class="seats">${t.seats.map((s, i) => `<li>${pchip(i)} <b>${esc(s.name)}</b> <span class="muted">${s.kind === 'human' ? 'you, the host' : s.kind === 'remote' ? 'friend' : 'computer'}</span></li>`).join('')}</ol>
      ${t.connected() ? '' : '<p class="warn">Connecting…</p>'}
      ${t.lastError ? `<p class="warn">${esc(t.lastError)}</p>` : ''}
      <div class="buttons"><button class="primary" id="host-start">Start the game</button><button id="leave">Close the table</button></div>
    </main>`;
  }
  const status = t.status;
  const text = {
    searching: 'Looking for the table…',
    nohost: 'No table with that code is open. Check the code with your host.',
    lobby: `You're seated at ${esc(t.hostName)}'s table. Waiting for the host to start.`,
    full: 'That table has no free seat.',
    gone: 'The host has closed the table.',
  }[status] ?? '';
  return `
  <header class="top"><h1>Table ${esc(t.code)}</h1><p>${text}</p></header>
  <main class="lobby panel">
    ${t.seats.length ? `<ol class="seats">${t.seats.map((s, i) => `<li>${pchip(i)} <b>${esc(s.name)}</b> <span class="muted">${i === t.you ? 'you' : s.kind === 'human' ? 'host' : s.kind === 'remote' ? 'friend' : 'computer'}</span></li>`).join('')}</ol>` : ''}
    <div class="buttons"><button id="leave">Leave</button></div>
  </main>`;
}

// ------------------------------------------------------------------ game

function dieFace(v) {
  const rim = REGIONS[v - 1]?.colour ?? '#3a2d1e';
  const pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[v] ?? [];
  return `<span class="face" style="border-color:${rim}">${Array.from({ length: 9 }, (_, i) => `<i class="${pips.includes(i + 1) ? 'pip' : ''}"></i>`).join('')}</span>`;
}

function renderDice(s, mine) {
  const sel = app.sel;
  return `<div class="dice">${s.dice
    .map((d, i) => {
      const c = sel.choice;
      const role = c ? (c.r === i ? 'region' : c.a === i ? (c.kind === 'build' ? 'building' : 'any') : '') : sel.a === i || sel.r === i ? 'chosen' : '';
      const picked = sel.picks.includes(i);
      const cls = ['die', d.used ? 'used' : '', d.shared ? 'shared' : '', role, picked ? 'picked' : ''].join(' ');
      return `<button class="${cls}" data-die="${i}" ${mine && !d.used ? '' : 'disabled'} aria-label="Die showing ${d.v}${d.shared ? ', shared' : ''}${role ? `, chosen as ${role}` : ''}">
        ${dieFace(d.v)}
        <span class="dlab"><span class="dl">${goodChip(goodOf(d.v))}<b>${esc(SHORT[goodOf(d.v)])}</b></span><span class="dl"><i class="rsw" style="background:${REGIONS[d.v - 1].colour}"></i>${esc(REGIONS[d.v - 1].name)}</span></span>
        ${d.shared ? '<span class="tag">shared</span>' : ''}${role ? `<span class="tag role">${role}</span>` : ''}
      </button>`;
    })
    .join('')}</div>`;
}

function costLine(t) {
  const parts = [`${coin(t.silver)} silver`];
  if (t.buys?.length) parts.push(t.buys.map((b) => `${b.qty}× ${goodChip(b.good)} ${GOOD_NAMES[b.good].toLowerCase()} @${b.unit} (${REGION_BY_ID[b.region].name})`).join(', '));
  const tolls = (t.tolls ?? []).reduce((a, x) => a + x.points, 0);
  if (tolls) parts.push(`gives ${tolls} pt${tolls > 1 ? 's' : ''} to others`);
  return parts.join(' · ');
}

function currentOptions(s) {
  if (s.pending?.type === 'freeroad' && s.pending.player === me()) return { kind: 'connect', region: null, free: true, targets: freeRoadTargets(s, me()), why: '' };
  if (s.pending?.type === 'connect2' && s.pending.player === me()) return optionsFor(s, me(), 'connect', s.pending.region);
  const sel = app.sel;
  const c = sel.choice;
  if (!c) return null;
  return optionsFor(s, me(), c.kind, c.region, c.good, sel.discount);
}

/** Recompute the chosen target's cost with any market choices the person made. */
function targetWithMarkets(s, opts, t) {
  if (!Object.keys(app.sel.markets).length || !t.buys) return t;
  const place = t.spot !== undefined ? SPOTS[t.spot].place : t.from;
  const markets = marketsFrom(s, me(), place);
  let silver = t.silver - t.buys.reduce((a, b) => a + b.unit * b.qty, 0);
  const buys = t.buys.map((b) => {
    const want = app.sel.markets[b.good];
    const m = markets.find((x) => x.region === want);
    if (!m) return b;
    return { ...b, region: m.region, unit: s.prices[m.region][b.good] };
  });
  silver += buys.reduce((a, b) => a + b.unit * b.qty, 0);
  return { ...t, buys, silver, affordable: silver <= s.players[me()].silver };
}

function renderTurnPanel(s) {
  const mine = myTurn();
  const p = s.pending;
  if (s.phase === 'over') return `<section class="turn"><h2>Game over</h2><button class="primary" id="show-results">Show results</button></section>`;
  const who = s.players[p.player];
  if (!mine) {
    const thinking = app.ctl.thinking === p.player;
    const waiting = app.online === 'guest' && app.table?.sent === app.table?.moves;
    return `<section class="turn"><h2>${pchip(p.player)} ${esc(who.name)}’s turn</h2>${renderDice(s, false)}<p class="muted">${waiting ? 'Sending your move…' : thinking ? 'Thinking…' : p.player === me() ? '' : 'Waiting…'}</p></section>`;
  }
  if (p.type === 'tech') {
    return `<section class="turn"><h2>${p.src === 'ruler' ? 'Babylon’s scribes: choose your starting discount tile' : 'Row complete: choose a technology tile'}</h2>${TECH_GROUPS.map((g) => {
      const ids = p.options.filter((id) => TECH_BY_ID[id].group === g.id);
      return ids.length ? `<h3 class="small">${esc(g.name)}</h3><div class="techs">${ids.map((id) => `<button class="tech" data-tech="${id}"><b>${esc(TECH_BY_ID[id].name)}</b><span>${esc(TECH_BY_ID[id].text)}</span></button>`).join('')}</div>` : '';
    }).join('')}</section>`;
  }
  if (p.type === 'freeroad') {
    return `<section class="turn"><h2>Stables: a free road</h2>${renderOptions(s)}${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}</section>`;
  }
  if (p.type === 'connect2') {
    return `<section class="turn"><h2>Road gangs: a second connection</h2>${renderOptions(s)}${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}</section>`;
  }
  if (p.type === 'pass') {
    return `<section class="turn"><h2>Pass a die on</h2><p>Choose the die ${esc(s.players[(p.player + 1) % s.players.length].name)} gets as their shared die.</p><div class="dice">${s.dice
      .map((d, i) => (d.used ? '' : `<button class="die" data-pass="${i}">${dieFace(d.v)}<span class="dlab"><b>${d.v}</b></span></button>`))
      .join('')}</div></section>`;
  }
  const sel = app.sel;
  const pl = s.players[me()];
  const powers = [];
  if (pl.techs.includes('reroll') && !s.usedPowers.includes('reroll')) powers.push(['reroll', 'Re-roll a die']);
  if (pl.techs.includes('nudge') && !s.usedPowers.includes('nudge')) powers.push(['nudge', 'Turn a die ±1']);
  if (pl.techs.includes('setdie') && !s.usedPowers.includes('setdie')) powers.push(['setdie', 'Set a die']);
  if (pl.power === 'raids' && s.raidEra?.[me()] !== s.era && s.dice[0]?.shared && !s.dice[0].used) powers.push(['raid', 'Elamite raid: set the shared die']);
  let step = '';
  if (sel.power) {
    step = renderPowerStep(s);
  } else if (sel.a === null) {
    step = `<p class="hint">Action ${s.acted + 1} of 2. Pick <b>two dice</b>.</p>`;
  } else if (sel.r === null) {
    step = `<p class="hint">Pick a second die.</p>`;
  } else if (!sel.choice) {
    const choices = pairChoices(s, sel.a, sel.r);
    step = `<p class="hint">What do these two dice do?</p><div class="choices">${choices
      .map((c, k) => `<button data-choice="${k}" class="choice">${c.kind === 'build' ? goodChip(c.good) : actionIcon(c.kind)}<span><b>${c.kind === 'build' ? `Build ${esc(BUILDING_NAMES[c.good].toLowerCase())}` : KIND_NAMES[c.kind]}</b> in ${esc(REGION_BY_ID[c.region].name)}</span></button>`)
      .join('')}${renderDevelop(s, sel)}<button id="income" class="choice">${actionIcon('income')}<span>Take ${s.settings.incomeAction} silver instead</span></button></div>`;
  } else {
    step = renderOptions(s);
  }
  return `<section class="turn">
    <h2>Your turn <small>action ${s.acted + 1} of 2</small></h2>
    ${renderDice(s, !sel.power || sel.power === 'reroll' || ['nudge', 'setdie'].includes(sel.power))}
    ${step}
    ${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}
    <div class="buttons small">
      ${sel.a !== null || sel.r !== null || sel.power ? '<button id="clear">Start over</button>' : ''}
      ${sel.choice ? '<button id="swap">Choose another action</button>' : ''}
      ${!sel.power ? powers.map(([id, label]) => `<button data-power="${id}">${label}</button>`).join('') : ''}
      ${app.ctl.canUndo ? '<button id="undo">Undo last action</button>' : ''}
    </div>
  </section>`;
}

/** Develop choices for the two chosen dice: skip levels without building, for 1 iron each. */
function renderDevelop(s, sel) {
  if (!s.settings.develop) return '';
  const p = s.players[me()];
  return developChoices(s.dice[sel.a].v, s.dice[sel.r].v)
    .map((steps, k) => {
      const c = developCost(s, me(), steps);
      const what = Object.entries(steps).map(([g, n]) => `${n === 2 ? '2 levels of ' : ''}${esc(BUILDING_NAMES[g].toLowerCase())} (to level ${p.board[g] + n})`).join(' and ');
      const iron = Object.values(steps).reduce((a, b) => a + b, 0);
      const why = !c ? 'column full or no market' : !c.affordable ? `need ${c.silver} silver` : `${iron} iron, ${c.silver} silver${c.tp ? `, +${c.tp} pts to others` : ''}`;
      return `<button data-develop="${k}" class="choice develop" ${c?.affordable ? '' : 'aria-disabled="true" disabled'}>${actionIcon('develop')}<span><b>Develop</b> ${what} <small class="muted">${why}</small></span></button>`;
    })
    .join('');
}

function renderPowerStep(s) {
  const sel = app.sel;
  if (sel.power === 'raid') return `<p class="hint">Elamite raid (once this era): set the shared ${s.dice[0].v} to:</p><div class="buttons">${[1, 2, 3, 4, 5, 6].filter((v) => v !== s.dice[0].v).map((v) => `<button data-setv="${v}">${v}</button>`).join('')}</div>`;
  if (sel.picks.length !== 1) return `<p class="hint">Tap the die to ${sel.power === 'reroll' ? 're-roll' : 'change'}.</p>`;
  if (sel.power === 'reroll') return `<p class="hint">Re-roll the ${s.dice[sel.picks[0]].v}?</p><div class="buttons"><button class="primary" id="do-reroll">Re-roll it</button></div>`;
  const d = s.dice[sel.picks[0]];
  if (sel.power === 'nudge') return `<p class="hint">Turn the ${d.v} to:</p><div class="buttons"><button class="primary" data-nudge="-1">${((d.v + 4) % 6) + 1}</button><button class="primary" data-nudge="1">${(d.v % 6) + 1}</button></div>`;
  return `<p class="hint">Set the ${d.v} to:</p><div class="buttons">${[1, 2, 3, 4, 5, 6].map((v) => `<button data-setv="${v}">${v}</button>`).join('')}</div>`;
}

function renderOptions(s) {
  const opts = currentOptions(s);
  const title = opts.free ? '<b>Free road</b> anywhere you can connect (normal rules, no cost)' : `<b>${opts.kind === 'build' ? `Build ${esc(BUILDING_NAMES[opts.good].toLowerCase())}` : KIND_NAMES[opts.kind]}</b> in <b>${esc(REGION_BY_ID[opts.region].name)}</b>`;
  const income = s.pending.type === 'freeroad' ? '<button id="skipfree">Skip the free road</button>' : s.pending.type === 'connect2' ? '<button id="skip2">Skip the second connection</button>' : `<button id="income">Take ${s.settings.incomeAction} silver instead</button>`;
  if (opts.kind === 'produce') {
    const t = opts.targets[0];
    const any = t.pay.some((n) => n > 0);
    return `<p class="hint">${title}: every building there produces and its owner sells at today's price.</p>
      <ul class="pay">${t.pay.map((n, i) => (n ? `<li>${pchip(i)} ${esc(s.players[i].name)} gets ${coin(n)}</li>` : '')).join('') || '<li class="muted">Nobody has buildings there yet.</li>'}</ul>
      ${any ? `<p class="muted small">Then prices fall: ${Object.entries(t.drops).map(([g, d]) => `${GOOD_NAMES[g].toLowerCase()} −${d}`).join(', ')}.</p>` : ''}
      <div class="buttons"><button class="primary" id="confirm">Produce</button>${income}</div>`;
  }
  if (!opts.targets.length) return `<p class="hint">${title}: ${esc(opts.why)}</p><div class="buttons">${income}</div>`;
  const sel = app.sel;
  const list = opts.targets
    .slice()
    .sort((a, b) => a.silver - b.silver)
    .map((t) => {
      const key = t.spot !== undefined ? `s${t.spot}` : `l${t.link}`;
      const label = t.spot !== undefined ? `${PLACE_BY_ID[t.place].name} <small>${esc(SPOTS[t.spot].types.split('').map((g) => SHORT[g].toLowerCase()).join('/'))} spot · level ${t.level}</small>` : `${PLACE_BY_ID[LINKS[t.link].a].name} – ${PLACE_BY_ID[LINKS[t.link].b].name}${LINKS[t.link].kind !== 'land' ? ` <small>${LINKS[t.link].kind}</small>` : ''}`;
      return `<li><button class="opt${sel.target === key ? ' on' : ''}" data-target="${key}" ${t.affordable ? '' : 'aria-disabled="true"'}><span>${label}</span><span class="cost">${coin(t.silver)}</span></button></li>`;
    })
    .join('');
  let detail = '';
  if (sel.target) {
    const raw = opts.targets.find((t) => (t.spot !== undefined ? `s${t.spot}` : `l${t.link}`) === sel.target);
    if (raw) {
      const t = targetWithMarkets(s, opts, raw);
      const place = t.spot !== undefined ? SPOTS[t.spot].place : t.from;
      const markets = marketsFrom(s, me(), place);
      const pickers = (t.buys ?? [])
        .map((b) => `<label class="row small">${goodChip(b.good)} Buy ${GOOD_NAMES[b.good].toLowerCase()} in <select data-market="${b.good}">${markets
          .map((m) => `<option value="${m.region}" ${m.region === b.region ? 'selected' : ''}>${esc(REGION_BY_ID[m.region].name)} @${s.prices[m.region][b.good]}${m.tolls.length ? ` (+${m.tolls.reduce((a, x) => a + x.points, 0)} pts to others)` : ''}</option>`)
          .join('')}</select></label>`)
        .join('');
      const discount = t.discounts?.length
        ? `<div class="row small discount">Discount tile, leave out one: ${t.discounts.map((g) => `<button class="disc${t.discount === g ? ' on' : ''}" data-discount="${g}" aria-pressed="${t.discount === g}">${goodChip(g)} ${esc(GOOD_NAMES[g].toLowerCase())}</button>`).join('')}</div>`
        : '';
      detail = `<div class="detail"><p>${costLine(t)}</p>${discount}${pickers}<div class="buttons"><button class="primary" id="confirm" ${t.affordable ? '' : 'disabled'}>${t.affordable ? 'Confirm' : `Need ${t.silver} silver`}</button></div></div>`;
    }
  }
  return `<p class="hint">${title}. Choose on the map or the list.</p><ul class="opts">${list}</ul>${detail}<div class="buttons">${income}</div>`;
}

function renderPlayers(s) {
  const route = routeLeaders(s);
  return `<section class="players">${s.players
    .map((p, i) => {
      const lead = route.leaders.includes(i);
      const active = s.pending?.player === i;
      const cols = GOODS.map((g) => `<div class="col" title="${BUILDING_NAMES[g]}: ${p.board[g]} of ${LEVELS} built">${goodChip(g)}<b>${p.board[g]}</b></div>`).join('');
      return `<article class="pl${active ? ' active' : ''}" style="--pc:${PLAYER_COLOURS[i]}">
        <header>${pchip(i)} <b>${esc(p.name)}</b> <span class="muted small">${seatLabel(s, i)}</span><span class="score">${p.points}<small>pts</small></span></header>
        <div class="stats"><span>${coin(p.silver)} silver</span><span>${p.rows} row${p.rows === 1 ? '' : 's'}</span><span class="${lead ? 'lead' : ''}" title="Longest route of your own connections: worth ${route.points[i]} points if the game ended now">Route ${route.lengths[i]}${lead ? ' ★' : ''}</span></div>
        ${portrait(p.home, 'who')}${p.home ? `<div class="ruler" title="${esc(RULER_BY_HOME[p.home].text)}"><b>${esc(RULER_BY_HOME[p.home].name)}</b> of ${esc(REGION_BY_ID[p.home].name)} <span class="muted small">(double majority points there). ${esc(RULER_BY_HOME[p.home].text)}</span></div>` : ''}
        <div class="cols">${cols}</div>
        ${p.techs.length ? `<div class="ptechs">${p.techs.map((t) => `<span title="${esc(TECH_BY_ID[t].text)}">${esc(TECH_BY_ID[t].name)}</span>`).join('')}</div>` : ''}
      </article>`;
    })
    .join('')}</section>`;
}

function renderBoardPanel(s) {
  const who = app.boardOf ?? me() ?? s.pending?.player ?? 0;
  const p = s.players[who];
  const st = s.settings;
  const tabs = s.players.map((q, i) => `<button class="${i === who ? 'on' : ''}" data-board="${i}">${pchip(i)}${esc(i === me() ? `${q.name} (you)` : q.name)}</button>`).join('');
  const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);
  const head = GOODS.map((g) => `<th>${themed() ? sceneArt(g) : ''}${goodChip(g)} ${esc(BUILDING_NAMES[g])}<small>${p.board[g]} of ${LEVELS}${p.skipped?.[g]?.length ? ` (${p.skipped[g].length} skipped)` : ''}</small><span class="job">${esc(jobText(st, g))}</span></th>`).join('');
  const rows = levels.map((lvl) => {
    const cells = GOODS.map((g) => {
      const skipped = (p.skipped?.[g] ?? []).includes(lvl);
      const built = p.board[g] >= lvl && !skipped;
      const next = p.board[g] + 1 === lvl;
      const goods = buildingGoods(s, who, g, lvl);
      const out = outputOf(st, g, lvl);
      const pts = pointsOf(st, g, lvl);
      const perks = [];
      if (g === 'H' && (st.stablesFreeRoad ?? []).includes(lvl)) perks.push('free road');
      if (g === 'P' && (st.copperTech ?? []).includes(lvl)) perks.push('tile');
      if (g === 'C' && st.lumberDoubleFrom && lvl >= st.lumberDoubleFrom) perks.push('counts 2');
      if (skipped) return `<td class="skipped" title="${BUILDING_NAMES[g]} level ${lvl}: skipped by Develop. Nothing on the map: no points, output or perk, but it counts towards the row."><span class="sk">Skipped</span><span class="g">counts for the row</span></td>`;
      return `<td class="${built ? 'built' : next ? 'next' : ''}" title="${BUILDING_NAMES[g]} level ${lvl}: needs ${goods.map((x) => GOOD_NAMES[x].toLowerCase()).join(', ') || 'no goods'}${st.buildSilver[lvl - 1] ? ` and ${st.buildSilver[lvl - 1]} silver` : ''}; produces ${out}; worth ${pts} at the end${perks.length ? '; ' + perks.join(', ') : ''}">
        <span class="c">${st.buildSilver[lvl - 1] ? coin(st.buildSilver[lvl - 1]) : ''}${goods.map(goodChip).join('')}</span>
        <span class="g">makes ${out} · ${pts} pt${pts === 1 ? '' : 's'}</span>${perks.length ? `<span class="perk">${perks.join(' · ')}</span>` : ''}</td>`;
    }).join('');
    const done = p.rowsDone ? p.rowsDone.includes(lvl) : p.rows >= lvl;
    return `<tr><th class="lv">${themed() ? cuneiformNumber(lvl) : ''}${lvl}</th>${cells}<td class="rowmark${done ? ' done' : ''}" title="Build level ${lvl} of all six buildings to take a technology tile">${done ? '✓ tile' : 'Tile'}</td></tr>`;
  }).join('');
  return `<section class="pboard" style="--pc:${PLAYER_COLOURS[who]};--pt:${who === 3 ? '#212121' : '#fff'}">
    <div class="pb-head">${portrait(p.home, 'portrait')}<h2>Player board</h2><div class="ptabs">${tabs}</div><span class="pb-sum">${coin(p.silver)} silver · ${p.points} pts · ${p.rows} row${p.rows === 1 ? '' : 's'} complete</span></div>
    <div class="scroll"><table><thead><tr><th class="lv">Level</th>${head}<th class="lv">Row</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted small">Each column is built from the top down. A cell shows the goods it needs (bought at market price), the goods it produces and its end-game points. Filled cells are built, hatched cells were skipped with Develop, and the outlined cell is next. Completing a row (that level of all six buildings) earns a technology tile.</p>
    ${p.techs.length ? `<div class="ptechs">${p.techs.map((t) => `<span><b>${esc(TECH_BY_ID[t].name)}</b>: ${esc(TECH_BY_ID[t].text)}</span>`).join('')}</div>` : ''}
  </section>`;
}

function renderMarket(s) {
  const hl = app.sel.choice?.region ?? null;
  return `<section class="market"><h2>Markets <small>price in silver</small></h2><table><thead><tr><th>Region</th>${GOODS.map((g) => `<th title="${GOOD_NAMES[g]}">${goodChip(g)}</th>`).join('')}</tr></thead><tbody>${REGIONS.map(
    (r, i) => `<tr class="${hl === r.id ? 'hl' : ''}"><th><span class="dnum" style="background:${r.colour}">${i + 1}</span> ${esc(r.name)}</th>${GOODS.map((g) => `<td>${s.prices[r.id][g]}</td>`).join('')}</tr>`,
  ).join('')}</tbody></table></section>`;
}

function renderSchedule(s) {
  return `<section class="schedule"><h2>Era scoring${themed() ? discArt() : ''}</h2><ol>${s.schedule
    .map((e, i) => {
      const now = i === s.era && s.phase !== 'over';
      const cur = now
        ? `<div class="maj">${[e.primary, e.secondary]
            .map((rid) => {
              const pres = presence(s, rid);
              return `<div><b>${esc(REGION_BY_ID[rid].name)}</b> ${pres.map((r, j) => (r.buildings ? `${pchip(j)}${r.buildings}` : '')).join(' ') || '<span class="muted">empty</span>'}</div>`;
            })
            .join('')}</div>`
        : '';
      return `<li class="${now ? 'now' : i < s.era || s.phase === 'over' ? 'done' : ''}"><span class="era">Era ${i + 1}</span> <span>${esc(REGION_BY_ID[e.primary].name)} <small>(${s.settings.primaryPoints.slice(0, 3).join('/')})</small>, ${esc(REGION_BY_ID[e.secondary].name)} <small>(${s.settings.secondaryPoints.slice(0, 2).join('/')})</small></span>${cur}</li>`;
    })
    .join('')}</ol></section>`;
}

function renderLog(s) {
  const lines = s.log.slice(-60).reverse();
  return `<section class="log"><h2>What happened</h2><ol>${lines.map((l) => `<li class="${l.k}">${l.p !== null && l.p !== undefined ? pchip(l.p) : ''}${esc(l.t)}</li>`).join('')}</ol></section>`;
}

function renderResults(s) {
  const r = s.result;
  if (!r || !app.showResults) return '';
  return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="res-h"><div class="dialog">
    <div class="crown">${portrait(s.players[r.ranking[0]].home, 'portrait')}<h2 id="res-h">${esc(s.players[r.ranking[0]].name)} wins</h2></div>
    <table class="results"><thead><tr><th>Player</th><th>Eras</th><th>Tolls</th><th>Buildings</th><th>Longest route</th><th>Tiles</th><th>Forges</th><th>Total</th></tr></thead><tbody>
    ${r.ranking.map((i) => { const p = s.players[i]; return `<tr><th>${pchip(i)} ${esc(p.name)}</th><td>${p.from.eras}</td><td>${p.from.tolls}</td><td>${p.from.buildings}</td><td>${p.from.route ?? 0}</td><td>${p.from.techs ?? 0}</td><td>${p.from.forge ?? 0}</td><td><b>${p.points}</b></td></tr>`; }).join('')}
    </tbody></table>
    <p class="muted small">Buildings built: ${s.players.map((p) => `${esc(p.name)} ${GOODS.reduce((a, g) => a + p.board[g], 0)}`).join(', ')}.</p>
    <div class="buttons"><button class="primary" id="new-game">Back to the start</button><button id="close-results">Look at the board</button></div>
  </div></div>`;
}

/** Rulers are drafted before play, on their own screen; Babylon's starting tile is part of it. */
const drafting = (s) => s.phase !== 'over' && (s.pending?.type === 'ruler' || s.pending?.src === 'ruler');

function renderStatus() {
  return app.online
    ? `<span class="net ${app.table?.connected() ? 'ok' : 'bad'}">Table ${esc(app.table.code)} · ${app.table?.connected() ? 'online' : 'reconnecting'}</span>`
    : '';
}

function renderMap(s, { targets = { spots: new Set(), links: new Set() }, selected = null, region = null } = {}) {
  return `<section class="map-wrap${region ? ' focus' : ''}" data-region="${region ?? ''}">${renderBoard(s, { art: themed(), targets, selected, region, zoom: app.zoom })}${app.zoom ? `<button class="zoom-out" id="zoom-out">← Full map</button><p class="zoom-hint">Or tap open land to zoom out</p>` : '<p class="zoom-hint">Click or tap a region to zoom in</p>'}</section>`;
}

function renderDraft(s) {
  const mine = myTurn();
  const p = s.pending;
  const who = s.players[p.player];
  const title = mine ? (p.type === 'ruler' ? 'Choose your ruler' : 'Choose your starting tile') : `${pchip(p.player)} ${esc(who.name)} is choosing…`;
  const owner = (home) => s.players.findIndex((q) => q.home === home);
  const picks = s.players
    .map((q, i) => ({ q, i }))
    .reverse()
    .map(({ q, i }) => `<li class="${i === p.player ? 'now' : ''}">${pchip(i)} <b>${esc(q.name)}</b> <span class="muted small">${seatLabel(s, i)}</span><span class="pick">${q.home ? `${esc(RULER_BY_HOME[q.home].name)} of ${esc(REGION_BY_ID[q.home].name)}` : i === p.player ? 'choosing' : 'to come'}</span></li>`)
    .join('');
  const cards = RULERS.map((r) => {
    const by = owner(r.home);
    const open = mine && p.type === 'ruler' && by < 0;
    return `<button class="tech${by >= 0 ? ' taken' : ''}${themed() ? ' with-art' : ''}" ${open ? `data-ruler="${r.home}"` : 'disabled'}>${portrait(r.home, 'face-art')}<b><i class="rsw" style="background:${REGION_BY_ID[r.home].colour}"></i> ${esc(r.name)} of ${esc(REGION_BY_ID[r.home].name)}</b><span><i>${esc(r.title)}.</i> ${esc(r.text)}</span>${by >= 0 ? `<small>${pchip(by)} ${esc(s.players[by].name)}</small>` : ''}</button>`;
  }).join('');
  return `
  <header class="bar">
    ${brand()}
    <span>Before the game: choose rulers</span>
    ${renderStatus()}
    <button id="menu">Leave game</button>
  </header>
  <main class="draft">
    <section class="panel">
      <h2>${title}</h2>
      <p class="muted small">The last player picks first. Your home region scores double majority points for you, and you get your ruler’s power. The game starts once everyone has a ruler${s.schedule.length ? '' : ', and the scoring order is drawn then'}.</p>
      <ol class="picks">${picks}</ol>
    </section>
    ${mine && p.type === 'tech' ? renderTurnPanel(s) : `<section class="panel"><div class="techs">${cards}</div></section>`}
    ${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}
    <button id="draft-map" aria-expanded="${app.draftMap}">${app.draftMap ? 'Hide the map' : 'Look at the map'}</button>
    ${app.draftMap ? renderMap(s) : ''}
  </main>`;
}

function renderGame() {
  const s = viewState();
  if (!s) return `<main class="panel"><p>Loading the table…</p></main>`;
  if (drafting(s)) return renderDraft(s);
  const targets = { spots: new Set(), links: new Set() };
  let region = null;
  if (myTurn() && ((s.pending.type === 'turn' && app.sel.choice && !app.sel.power) || s.pending.type === 'connect2' || s.pending.type === 'freeroad')) {
    const opts = currentOptions(s);
    region = opts.region;
    for (const t of opts.targets) {
      if (t.spot !== undefined) targets.spots.add(t.spot);
      if (t.link !== undefined) targets.links.add(t.link);
    }
  }
  const sel = app.sel.target;
  return `
  <header class="bar">
    ${brand()}
    <span>${s.phase === 'over' ? 'Game over' : `Era ${s.era + 1} of ${s.settings.eras} · round ${s.round + 1} of ${s.settings.roundsPerEra}`}</span>
    ${renderStatus()}
    <button id="menu">Leave game</button>
  </header>
  <main class="game">
    <div class="main-col">
      ${renderMap(s, { targets, selected: sel, region })}
      ${renderTurnPanel(s)}
      ${renderBoardPanel(s)}
    </div>
    <aside class="side">
      ${renderPlayers(s)}
      ${renderMarket(s)}
      ${renderSchedule(s)}
      ${renderLog(s)}
    </aside>
  </main>
  ${renderResults(s)}`;
}

// ------------------------------------------------------------------ render and events

function render() {
  const root = $('#app');
  const now = viewState();
  const starting = Boolean(now && document.querySelector('.draft') && !drafting(now));
  if (starting) app.zoom = null; // the draft is over: show the whole map
  const side = document.querySelector('.side');
  const scroll = side ? side.scrollTop : 0;
  if (app.screen === 'home') root.innerHTML = renderHome();
  else if (app.screen === 'lobby') root.innerHTML = renderLobby();
  else root.innerHTML = renderGame();
  root.insertAdjacentHTML('afterbegin', lookBar());
  const side2 = document.querySelector('.side');
  if (side2) side2.scrollTop = scroll;
  if (starting) window.scrollTo(0, 0);
}

function onChange() {
  if (app.online === 'host') app.table?.publish();
  if (app.online === 'guest' && app.table?.status === 'game' && app.screen !== 'game') {
    app.ctl = app.table;
    app.screen = 'game';
  }
  if (app.ctl instanceof GameController && !app.online) store({ game: null, game2: app.ctl.save() }); // game2: saved under the west-to-east dice (2026-12-23)
  if (app.ctl instanceof GameController && app.online === 'host') store({ hosted: { ...app.ctl.save(), table: app.table.saveData() } });
  // A choice made before the state moved on no longer applies.
  const s = viewState();
  if (s && app.sel.a !== null && (s.dice[app.sel.a]?.used || (app.sel.r !== null && s.dice[app.sel.r]?.used) || !myTurn())) resetSel();
  render();
}

function startLocal(fromSave) {
  const setup = fromSave?.setup ?? {
    seed: randomSeed(),
    settings: app.settings,
    players: [{ name: app.name || 'Player 1', kind: 'human', level: null }, ...BOT_NAMES.map((n, i) => ({ name: n, kind: 'bot', level: app.levels[i] }))],
  };
  // A game saved before the leaders-score-later rule keeps the scoring order it started with.
  if (fromSave && setup.settings?.leadersScoreLater === undefined) setup.settings = { ...setup.settings, leadersScoreLater: false };
  app.ctl?.stop?.();
  app.ctl = new GameController({ setup, history: fromSave?.history ?? [], speed: app.speed, onChange, onError: (e) => { console.error(e); app.message = 'Something went wrong: ' + e.message; render(); } });
  app.online = null;
  app.screen = 'game';
  app.showResults = true;
  app.boardOf = null;
  resetSel();
  app.ctl.start();
  onChange();
}

async function leave() {
  app.ctl?.stop?.();
  await app.table?.close?.();
  app.ctl = null;
  app.table = null;
  app.online = null;
  app.screen = 'home';
  app.error = '';
  render();
}

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = e.target.id;
  app.error = '';
  if (id === 'local-form') {
    app.name = $('#your-name').value.trim().slice(0, 20) || 'Player 1';
    app.levels = [0, 1, 2].map((i) => $(`#lvl-${i}`).value);
    app.speed = $('#speed').value;
    store({ name: app.name, levels: app.levels, speed: app.speed });
    startLocal(null);
  } else if (id === 'settings-form') {
    try {
      app.settings = readSettingsForm();
      store({ settings: null, changes: Object.fromEntries(Object.entries(app.settings).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(DEFAULT_SETTINGS[k]))) });
      app.error = '';
      app.tab = 'settings';
    } catch (err) {
      app.error = err.message;
    }
    render();
  } else if (id === 'host-form') {
    app.name = $('#host-name').value.trim().slice(0, 20) || 'Host';
    store({ name: app.name });
    try {
      app.table = await HostTable.open({ name: app.name, botNames: BOT_NAMES, onChange: () => render() });
      app.online = 'host';
      app.screen = 'lobby';
    } catch (err) {
      app.error = err instanceof OnlineError ? err.message : 'Could not open a table.';
    }
    render();
  } else if (id === 'join-form') {
    const code = normalizeCode($('#join-code').value);
    app.joinCode = $('#join-code').value;
    if (!code) {
      app.error = 'A table code is five letters and digits.';
      render();
      return;
    }
    try {
      app.table = await GuestTable.join({ code, name: app.name || 'Friend', onChange });
      app.online = 'guest';
      app.screen = 'lobby';
    } catch (err) {
      app.error = err instanceof OnlineError ? err.message : 'Could not join that table.';
    }
    render();
  }
});

document.addEventListener('change', (e) => {
  const m = e.target.closest?.('[data-market]');
  if (m) {
    app.sel.markets = { ...app.sel.markets, [m.dataset.market]: m.value };
    render();
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-spot], [data-link], [data-zoom], [data-unzoom]');
  if (!el) return;
  if (el.dataset.lookPick) {
    app.look = el.dataset.lookPick;
    store({ look: app.look });
    applyLook(app.look);
    render();
    return;
  }
  const s = viewState();
  const d = el.dataset;
  if (el.id === 'zoom-out' || d.unzoom) {
    app.zoom = null;
    render();
    return;
  }
  if (d.zoom && d.spot === undefined && d.link === undefined) {
    app.zoom = d.zoom;
    render();
    return;
  }
  if (d.tab) {
    app.tab = d.tab;
    app.error = '';
    render();
    return;
  }
  switch (el.id) {
    case 'resume':
      startLocal(load().game2);
      return;
    case 'reset-settings':
      app.settings = mergeSettings(null);
      store({ settings: null, changes: null });
      render();
      return;
    case 'host-start': {
      const setup = app.table.setup(randomSeed(), app.settings);
      app.ctl = new GameController({ setup, speed: app.speed, onChange, onError: (err) => console.error(err) });
      app.table.ctl = app.ctl;
      app.table.attach(app.ctl);
      app.screen = 'game';
      app.ctl.start();
      onChange();
      return;
    }
    case 'leave':
    case 'menu':
    case 'new-game':
      leave();
      return;
    case 'close-results':
      app.showResults = false;
      render();
      return;
    case 'draft-map':
      app.draftMap = !app.draftMap;
      app.zoom = null;
      render();
      return;
    case 'show-results':
      app.showResults = true;
      render();
      return;
    case 'clear':
      resetSel();
      app.message = '';
      render();
      return;
    case 'swap':
      app.sel = { ...app.sel, choice: null, target: null, markets: {}, discount: null };
      render();
      return;
    case 'undo':
      app.ctl.undo();
      resetSel();
      render();
      return;
    case 'income':
      act({ type: 'income', a: app.sel.a, r: app.sel.r });
      return;
    case 'do-reroll':
      act({ type: 'reroll', die: app.sel.picks[0] });
      return;
    case 'skipfree':
      act({ type: 'freeroad' });
      return;
    case 'skip2':
      act({ type: 'connect2' });
      return;
    case 'confirm': {
      const t = app.sel.target;
      if (s?.pending?.type === 'freeroad') {
        act({ type: 'freeroad', link: Number(t.slice(1)) });
        return;
      }
      if (s?.pending?.type === 'connect2') {
        const a2 = { type: 'connect2', link: Number(t.slice(1)) };
        if (Object.keys(app.sel.markets).length) a2.markets = app.sel.markets;
        act(a2);
        return;
      }
      const c = app.sel.choice;
      const a = { type: 'act', do: c.kind, a: c.a, r: c.r };
      if (t?.[0] === 's') a.spot = Number(t.slice(1));
      if (t?.[0] === 'l') a.link = Number(t.slice(1));
      if (Object.keys(app.sel.markets).length) a.markets = app.sel.markets;
      if (c.kind === 'build') {
        const chosen = currentOptions(s)?.targets.find((x) => x.spot === a.spot);
        if (chosen?.discount) a.discount = chosen.discount;
      }
      act(a);
      return;
    }
  }
  if (d.board !== undefined) {
    app.boardOf = Number(d.board);
    render();
    return;
  }
  if (!s || !myTurn()) return;
  if (d.ruler) return act({ type: 'ruler', home: d.ruler });
  if (d.tech) return act({ type: 'tech', tech: d.tech });
  if (d.pass !== undefined) return act({ type: 'pass', die: Number(d.pass) });
  if (d.develop !== undefined) {
    const steps = developChoices(s.dice[app.sel.a].v, s.dice[app.sel.r].v)[Number(d.develop)];
    if (steps) return act({ type: 'act', do: 'develop', a: app.sel.a, r: app.sel.r, steps });
    return;
  }
  if (d.choice !== undefined) {
    app.sel.choice = pairChoices(s, app.sel.a, app.sel.r)[Number(d.choice)] ?? null;
    app.sel.target = null;
    app.sel.markets = {};
    app.sel.discount = null;
    render();
    return;
  }
  if (d.power) {
    app.sel = { a: null, r: null, choice: null, target: null, markets: {}, power: d.power, picks: d.power === 'raid' ? [0] : [] };
    render();
    return;
  }
  if (d.discount) {
    app.sel.discount = d.discount;
    render();
    return;
  }
  if (d.nudge) return act({ type: 'nudge', die: app.sel.picks[0], delta: Number(d.nudge) });
  if (d.setv && app.sel.power === 'raid') return act({ type: 'raid', value: Number(d.setv) });
  if (d.setv) return act({ type: 'setdie', die: app.sel.picks[0], value: Number(d.setv) });
  if (d.die !== undefined) {
    const i = Number(d.die);
    const sel = app.sel;
    if (sel.power) {
      sel.picks = [i];
    } else if (sel.a === i) {
      sel.a = sel.r;
      sel.r = null;
    } else if (sel.r === i) {
      sel.r = null;
    } else if (sel.a === null) {
      sel.a = i;
    } else {
      sel.r = i;
    }
    sel.choice = null;
    sel.target = null;
    sel.markets = {};
    app.message = '';
    render();
    return;
  }
  if (d.target || d.spot !== undefined || d.link !== undefined) {
    const key = d.target ?? (d.spot !== undefined ? `s${d.spot}` : `l${d.link}`);
    const opts = currentOptions(s);
    if (!opts) return;
    const ok = opts.targets.some((t) => (t.spot !== undefined ? `s${t.spot}` : `l${t.link}`) === key);
    if (!ok) return;
    app.sel.target = key;
    app.sel.markets = {};
    app.sel.discount = null;
    render();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && app.zoom) {
    app.zoom = null;
    render();
    return;
  }
  if (e.key === 'Escape' && app.screen === 'game') {
    resetSel();
    render();
  }
});

// For automated tests only: open the page with #debug to reach the app state.
if (location.hash === '#debug') window.__debug = { app, render };

applyLook(app.look);
render();
