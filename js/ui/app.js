// The whole screen: start page, online lobby, the game table and the results.
// Everything is redrawn from the current state on each change.

import { RULERS, RULER_BY_HOME } from '../data/rulers.js';
import { BUILDING_NAMES, GOODS, GOOD_NAMES, LINKS, PLACE_BY_ID, REGIONS, REGION_BY_ID, SPOTS } from '../data/map.js';
import { HOLD, LEVELS, canHold, fullGoods, developChoices, developCost, freeRoadTargets, jobText, linkTotal, outputOf, pointsOf, goodOf, marketsFrom, nextPlayer, optionsFor, pairChoices, prevPlayer, previewProduce, sellOptions, turnOrder } from '../engine/game.js';
import { DEFAULT_SETTINGS, PER_LEVEL, mergeSettings } from '../engine/settings.js';
import { TECH_BY_ID } from '../engine/techs.js';
import { randomSeed } from '../engine/rng.js';
import { GOOD_COLOURS, renderBoard } from './board.js';
import { cleanColour, colourOf, colourPicker, colourStyle, pickColour, usualColours } from '../data/colours.js';
import { GameController, SPEEDS } from './controller.js';
import { GuestTable, HostTable, OnlineError, getRoom } from '../net/table.js';
import { normalizeCode } from '../net/wire.js';
import { SETTING_LABELS } from './text.js';
import { iconChip } from './icons.js';
import { cuneiformNumber, discArt, installArt, nameArt, rulerArt, sceneArt, skylineArt } from './art.js';
import { installCards, lastMove, showCards } from './pictures.js';
import { annals, installAnnals } from './annals.js';
import { hasStats, shareStats, statsPage } from './gamestats.js';
import { closeOpening, opening } from './eras.js';
import { maybeTour, startTour, stopTour } from './gametour.js';
import { hall, hallPage, installHall, remember } from './hall.js';
import { feedbackButton, installFeedback } from './feedback.js';
import { exploring, installHome, overview, tour } from './home.js';
import { markHosting, openable, reopen, reopenNotice, wasHosting } from './hosting.js';
import { installButton, installInstall } from './install.js';
import { installLands, landPanel } from './lands.js';
import { installRules, rules } from './rules.js';
import { canShare, copyText, inviteLink, inviteText, invitedTo, markTable, shareText } from './share.js';
import { library } from './library.js';
import { showMotion } from './motion.js';
import { installSound, playSounds, speaker } from './sound.js';
import { installUpdates } from './update.js';
import { countEnd, countStart } from './count.js';
import { installQuickBar, updateQuickBar } from './quickbar.js';
import { emblem, eraTrack, marketTable, newMoves, payoutPanel, playerCards, regionDie, resultBars } from './panels.js';
import { choiceHint, closeEraScene, eraScene, justRolled, moveList, regionCounts, rowRosette, rulerName, stele, victory } from './scenes.js';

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

// Releases that changed the map and some defaults. Games saved before one
// can't be replayed on the new map, and old custom values would hide the new numbers.
const REBALANCED = {
  3: ['roundsPerEra', 'buildingPoints', 'pointsByType', 'recipes'], // 121 spaces
  4: ['buildingPoints', 'pointsByType'], // 92 spaces
  5: ['tyreSilver'], // two more sea lanes
  6: [], // dice rolled at the end of a turn: older games, solo or hosted, can't be replayed
  7: [], // shuffled order of play and Tribute tiles: older games can't be replayed
  8: [], // selling at connected markets: older games can't be replayed
  9: [], // goods can be kept back when producing: older games can't be replayed
  10: ['buildingPoints', 'pointsByType', 'primaryPoints', 'secondaryPoints'], // more points; games in progress keep the numbers they began with
};
const RULES_VERSION = 10;
const REPLAYS_FROM = 9; // games saved under this version or later can still be replayed
function migrate() {
  const old = load();
  const from = old.rules ?? 0;
  if (from >= RULES_VERSION) return;
  const stale = new Set(Object.entries(REBALANCED).flatMap(([v, keys]) => (Number(v) > from ? keys : [])));
  const changes = Object.fromEntries(Object.entries(old.changes ?? {}).filter(([k]) => !stale.has(k)));
  const oldGames = from < REPLAYS_FROM ? { game: null, game2: null, game3: null, game4: null, game5: null, game6: null, game7: null, game8: null, hosted: null } : {};
  store({ rules: RULES_VERSION, changes, ...oldGames });
}
migrate();

const saved = load();
const app = {
  sell: {}, // where your buildings sell, chosen on the selling screen
  screen: invitedTo() ? 'invite' : 'home', // home | invite | reopening | lobby | game
  tab: 'play',
  name: saved.name ?? 'Player 1',
  levels: saved.levels ?? ['normal', 'normal', 'normal'],
  colour: cleanColour(saved.colour), // the colour this player likes, or null until they pick one
  speed: saved.speed ?? 'normal',
  sound: saved.sound ?? true,
  // Only the settings you changed are saved, so new defaults still reach you.
  settings: mergeSettings(saved.changes),
  draftMap: false, // whether the map is unfolded on the ruler draft screen
  zoom: null, // region id the map is zoomed into, or null for the full map
  ctl: null, // GameController or GuestTable
  table: null, // HostTable or GuestTable when online
  online: null, // 'host' | 'guest' | null
  joinCode: invitedTo() ?? '',
  shared: '', // what became of the last invitation: shown under the invite buttons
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

/** The name to offer in the online forms: blank until the player has given one, so nobody joins as "Player 1". */
const onlineName = () => esc(app.name === 'Player 1' ? '' : app.name);
const plural = (n) => `${n} pt${n === 1 ? '' : 's'}`;
const coin = (n) => `<span class="silver">${n}</span>`;
const goodChip = (g) => iconChip(g, GOOD_COLOURS[g], GOOD_NAMES[g]);
const actionIcon = (k) => (GOOD_COLOURS[k] ? goodChip(k) : iconChip(k, '#5d4a36', { connect: 'Connect', produce: 'Produce', income: 'Take silver', develop: 'Develop' }[k]));
/** A ruler's portrait in a medallion rimmed with their region's colour. */
const portrait = (home, cls) => (home ? `<span class="${cls}">${rulerArt(home, REGION_BY_ID[home].colour, esc(RULER_BY_HOME[home].name))}</span>` : '');
const brand = () => `<b class="brand">Ashurbanipal’s world</b>${nameArt()}`;
const pchip = (i, players = viewState()?.players ?? app.table?.seats ?? homeSeats()) => `<i class="pchip" style="background:${colourOf(players, i).hex}"></i>`;
/** The four seats of a game against computers, with this player's colour in the first. */
const homeSeats = () => {
  const usual = usualColours();
  return (app.colour ? pickColour(usual, 0, app.colour, (i) => i === 0) : usual).map((colour) => ({ colour }));
};
/** The colours that other people at an online table have, and their names. */
const takenColours = (t, mine) => Object.fromEntries(t.seats.map((s, i) => (i !== mine && s.kind !== 'bot' ? [colourOf(t.seats, i).id, s.name] : null)).filter(Boolean));

/** The small drawing helpers that panels.js shares. */
const H = { esc: (x) => esc(x), goodChip, pchip, portrait, seatLabel, disc: discArt, emblem: (id, n) => emblem(id, n), actionIcon: (k) => actionIcon(k) };

/** Under a zoomed map: the way back, and the region's picture and story. */
const zoomedIn = (s) => `<div class="zoom-bar"><button class="zoom-out" id="zoom-out">← Full map</button><p>Or tap open land to zoom out</p></div>${landPanel(s, app.zoom, H)}`;

// ------------------------------------------------------------------ home

function renderHome() {
  const tab = (id, label) => `<button role="tab" data-tab="${id}" aria-selected="${app.tab === id}">${label}</button>`;
  const { game9: resume, hosted } = load();
  let body = '';
  if (app.tab === 'play') {
    body = `
      <form id="local-form" class="stack-form">
        <label>Your name <input id="your-name" value="${esc(app.name)}" maxlength="20" autocomplete="off"></label>
        <fieldset><legend>Your colour</legend>${colourPicker(homeSeats()[0].colour, {}, esc)}</fieldset>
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
      <p>Host a table and send your friends the link. It takes them straight to your table. Empty seats are played by the computer, and a computer stands in if a friend drops out.</p>
      ${avail === false ? `<p class="warn">Online play is not available in this view.</p>` : ''}
      <form id="host-form" class="stack-form">
        <label>Your name <input id="host-name" value="${onlineName()}" maxlength="20" autocomplete="off" required></label>
        <button class="primary" type="submit" ${avail && !app.busy ? '' : 'disabled'}>${app.busy ? 'Connecting…' : 'Host a table'}</button>
      </form>
      <p>Been given a code instead of a link?</p>
      <form id="join-form" class="stack-form">
        <label>Your name <input id="join-name" value="${onlineName()}" maxlength="20" autocomplete="off" required></label>
        <label>Table code <input id="join-code" value="${esc(app.joinCode)}" maxlength="7" autocomplete="off" placeholder="e.g. K7QXM" style="text-transform:uppercase"></label>
        <button type="submit" ${avail && !app.busy ? '' : 'disabled'}>Join a table</button>
      </form>`;
  } else if (app.tab === 'hall') {
    body = hallPage(hall(), H);
  } else if (app.tab === 'settings') {
    body = renderSettingsForm();
  } else {
    body = rules(app.settings, H);
  }
  return `
  <header class="hero"><div class="words"><h1>Ashurbanipal’s world</h1><p>Trade, build and connect across six kingdoms, 650&nbsp;BC.</p>${nameArt()}</div>${skylineArt()}</header>
  <main class="home">
    <section class="map-wrap">${renderBoard(null, { zoom: app.zoom })}${exploring(app.zoom) ? zoomedIn(null) : tour(H)}</section>
    <section class="panel">${openable(hosted) ? reopenNotice(hosted, H) : ''}${overview(app.settings)}
      <nav class="tabs home-tabs" role="tablist">${tab('play', 'Play against computers')}${tab('online', 'Play with friends')}${tab('rules', 'Rules')}${installButton()}<span><button type="button" id="to-tour">Map tour</button>${tab('hall', 'Hall of kings')}${tab('settings', 'Test settings')}</span></nav>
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

// ------------------------------------------------------------------ invitation and lobby

/** Where an invitation link leads: a name, and straight to the table. */
function renderInvite() {
  return `
  <header class="hero"><div class="words"><h1>Ashurbanipal’s world</h1><p>You’re invited to table <b>${esc(app.joinCode)}</b>.</p>${nameArt()}</div>${skylineArt()}</header>
  <main class="lobby panel invite">
    ${overview(app.settings)}
    ${app.error ? `<p class="warn">${esc(app.error)}</p>` : ''}
    ${app.roomAvailable === false ? '<p class="warn">Online play is not available in this view.</p>' : ''}
    <form id="join-form" class="stack-form">
      <label>Your name <input id="join-name" value="${onlineName()}" maxlength="20" autocomplete="off" required></label>
      <button class="primary" type="submit" ${app.roomAvailable && !app.busy ? '' : 'disabled'}>${app.busy ? 'Joining…' : 'Join the table'}</button>
    </form>
    <div class="buttons invite-more"><button id="open-rules">Read the rules</button><button id="leave">Go to the start page</button></div>
  </main>`;
}

const lobbyColours = (t, mine) => `<fieldset class="lobby-colours"><legend>Your colour</legend>${colourPicker(colourOf(t.seats, mine).id, takenColours(t, mine), esc)}</fieldset>`;

function renderLobby() {
  const t = app.table;
  if (app.screen === 'reopening') {
    return `
    <header class="top"><h1>Your table</h1><p>Reopening your table…</p></header>
    <main class="lobby panel"><p>This can take a minute or so. Your friends will come back to their seats by themselves, as long as they keep the game open.</p><div class="buttons"><button id="leave">Go to the start page</button></div></main>`;
  }
  if (app.online === 'host') {
    return `
    <header class="top"><h1>Your table</h1><p>Table code: <b class="code">${esc(t.code)}</b></p></header>
    <main class="lobby panel">
      <p>Send your friends the link, then wait here for them to join. They take the computer seats in order. The game runs on your device, so keep this page open. If it closes, come back to it here and carry on.</p>
      <div class="buttons share-row">${canShare() ? '<button class="primary" id="invite">Invite friends</button>' : ''}<button id="copy-invite"${canShare() ? '' : ' class="primary"'}>Copy the invite link</button></div>
      <p role="status">${esc(app.shared)}</p>
      <ol class="seats">${t.seats.map((s, i) => `<li>${pchip(i)} <b>${esc(s.name)}</b> <span class="muted">${s.kind === 'human' ? 'you, the host' : s.kind === 'remote' ? 'friend' : 'computer'}</span></li>`).join('')}</ol>
      ${lobbyColours(t, 0)}
      ${t.connected() ? '' : '<p class="warn">Connecting…</p>'}
      ${t.lastError ? `<p class="warn">${esc(t.lastError)}</p>` : ''}
      <div class="buttons"><button class="primary" id="host-start">Start the game</button><button id="leave">Close the table</button></div>
    </main>`;
  }
  const status = t.status;
  const text = {
    searching: 'Looking for the table…',
    nohost: 'That table isn’t open at the moment. Check that your host still has the game open. We’ll keep looking.',
    lobby: `You're seated at ${esc(t.hostName)}'s table. Waiting for the host to start.`,
    full: 'That table has no free seat right now. If you were playing, keep this page open: you should get your seat back within a minute.',
    gone: 'The host has closed the table.',
  }[status] ?? '';
  return `
  <header class="top"><h1>Table ${esc(t.code)}</h1><p>${text}</p></header>
  <main class="lobby panel">
    ${t.seats.length ? `<ol class="seats">${t.seats.map((s, i) => `<li>${pchip(i)} <b>${esc(s.name)}</b> <span class="muted">${i === t.you ? 'you' : s.kind === 'human' ? 'host' : s.kind === 'remote' ? 'friend' : 'computer'}</span></li>`).join('')}</ol>` : ''}
    ${status === 'lobby' ? lobbyColours(t, t.you) : ''}
    <div class="buttons"><button id="open-rules">Read the rules</button><button id="leave">Leave</button></div>
  </main>`;
}

// ------------------------------------------------------------------ game

const dieFace = (v) => regionDie(v, 48);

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
        <span class="dlab"><span class="dl">${goodChip(goodOf(d.v))}<b>${esc(SHORT[goodOf(d.v)])}</b></span><span class="dl">${esc(REGIONS[d.v - 1].name)}</span></span>
        ${d.shared ? '<span class="tag">shared</span>' : ''}${role ? `<span class="tag role">${role}</span>` : ''}
      </button>`;
    })
    .join('')}</div>`;
}

/** Your dice for your next turn, rolled at the end of your last one, shown while others play. */
function nextHand(s) {
  const i = me();
  const hand = Number.isInteger(i) ? s.players[i]?.hand : null;
  if (!hand?.length) return '';
  const from = s.players[prevPlayer(s, i)];
  return `<div class="next-hand"><h3>Your dice for your next turn</h3><div class="dice${justRolled(s, i) ? ' rolled' : ''}">${hand
    .map((v) => `<div class="die" aria-label="Die showing ${v}">${dieFace(v)}<span class="dlab"><span class="dl">${goodChip(goodOf(v))}<b>${esc(SHORT[goodOf(v)])}</b></span><span class="dl">${esc(REGIONS[v - 1].name)}</span></span></div>`)
    .join('')}</div><p class="muted small">Plus the shared die ${esc(from.name)} passes you.</p></div>`;
}

/** Where each of your buildings sells, or whether you keep its goods, when a region produces and you have a choice (Mark, 2026-12-26 and 27). */
function renderSell(s, p) {
  const rows = [];
  const choices = {};
  s.spots.forEach((b, i) => {
    if (!b || b.owner !== me() || PLACE_BY_ID[SPOTS[i].place].region !== p.region) return;
    const opts = sellOptions(s, i);
    const qty = outputOf(s.settings, b.type, b.level);
    const hold = canHold(s, opts);
    if (!(app.sell[i] === HOLD && hold) && !opts.some((o) => o.region === app.sell[i])) delete app.sell[i]; // left over from another game
    const pick = choices[i] = app.sell[i] ?? opts[0].region;
    rows.push(`<li><span class="sl-what">${goodChip(b.type)} <b>${esc(BUILDING_NAMES[b.type])}</b> in ${esc(PLACE_BY_ID[SPOTS[i].place].name)} <small>sells ${qty} ${esc(GOOD_NAMES[b.type].toLowerCase())}</small></span><span class="sl-opts">${opts
      .map((o) => {
        const tp = o.tolls.reduce((a, t) => a + t.points, 0);
        return `<button class="${o.region === pick ? 'primary' : ''}" data-sell-spot="${i}" data-sell-region="${o.region}" ${opts.length < 2 && !hold ? 'disabled' : ''}>${esc(REGION_BY_ID[o.region].name)} <b>${qty * s.prices[o.region][b.type]}</b>${tp ? ` <small>${tp} pt${tp > 1 ? 's' : ''} to others</small>` : ''}</button>`;
      })
      .join('')}${hold ? `<button class="${pick === HOLD ? 'primary' : ''}" data-sell-spot="${i}" data-sell-region="${HOLD}">Keep back</button>` : ''}</span></li>`);
  });
  const sum = previewProduce(s, p.producer, p.region, choices);
  const gives = new Map(sum.tolls[me()].map((t) => [t.link, t]));
  const by = {};
  for (const t of gives.values()) by[t.owner] = (by[t.owner] ?? 0) + t.points;
  const total = `In all you get <b>${sum.pay[me()]} silver</b>${gives.size ? ` and give ${Object.entries(by).map(([o, n]) => `${pchip(o)} ${esc(s.players[o].name)} <b>${n} pt${n > 1 ? 's' : ''}</b>`).join(', ')}` : ', with no tolls'}.`;
  return `<section class="turn"><h2>${pchip(p.producer)} ${esc(s.players[p.producer].name)} produces in ${esc(REGION_BY_ID[p.region].name)}</h2><p>Choose where each of your buildings sells: silver at today's price, and any tolls.${s.settings.holdBack ? ' Where selling means tolls, you can keep the goods back instead: no silver and no tolls.' : ''} You pay for each connection once, however many goods or buildings use it.</p><ul class="sell-list">${rows.join('')}</ul><p>${total}</p><div class="buttons"><button class="primary" id="do-sell">${Object.values(choices).every((r) => r === HOLD) ? 'Keep everything back' : 'Sell'}</button></div>${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}</section>`;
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
  const goods = buys.reduce((a, b) => a + b.unit * b.qty, 0);
  silver = t.base ? linkTotal(t.base, goods) : silver + goods;
  return { ...t, buys, silver, affordable: silver <= s.players[me()].silver };
}

function renderTurnPanel(s) {
  const mine = myTurn();
  const p = s.pending;
  if (s.phase === 'over') return `<section class="turn"><h2>Game over</h2><button class="primary" id="show-results">Show results</button></section>`;
  const who = s.players[p.player];
  if (!mine && p.type === 'sell') return `<section class="turn"><h2>${pchip(p.producer)} ${esc(s.players[p.producer].name)} produces in ${esc(REGION_BY_ID[p.region].name)}</h2><p class="muted">${pchip(p.player)} ${esc(who.name)} is choosing what to sell and where…</p>${nextHand(s)}</section>`;
  if (mine && p.type === 'sell') return renderSell(s, p);
  if (!mine) {
    const thinking = app.ctl.thinking === p.player;
    const waiting = app.online === 'guest' && app.table?.sent === app.table?.moves;
    return `<section class="turn"><h2 class="herald">${portrait(who.home, 'hr-face')}<span>${pchip(p.player)} ${esc(who.name)}’s turn${who.home ? ` <small>${esc(rulerName(who))}</small>` : ''}</span></h2>${renderDice(s, false)}${lastMove(s, me(), H)}${nextHand(s)}<p class="muted">${waiting ? 'Sending your move…' : thinking ? 'Thinking…' : p.player === me() ? '' : 'Waiting…'}</p></section>`;
  }
  if (p.type === 'tech') {
    return library(s, p.options, p.src === 'ruler' ? 'Babylon’s scribes: choose your starting discount tile.' : 'Row complete: choose one technology tile to keep. There is only one of each.', H);
  }
  if (p.type === 'freeroad') {
    return `<section class="turn"><h2>Stables: a free road</h2>${renderOptions(s)}${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}</section>`;
  }
  if (p.type === 'connect2') {
    return `<section class="turn"><h2>Road gangs: a second connection</h2>${renderOptions(s)}${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}</section>`;
  }
  if (p.type === 'pass') {
    return `<section class="turn"><h2>Pass a die on</h2><p>Choose the die ${esc(s.players[nextPlayer(s, p.player)].name)} gets as their shared die.${s.players[nextPlayer(s, p.player)].hand?.length ? ` Their dice: ${s.players[nextPlayer(s, p.player)].hand.map((v) => regionDie(v, 22)).join('')}` : ''}</p><div class="dice">${s.dice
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
      .map((c, k) => { const hint = choiceHint(s, me(), c); return `<button data-choice="${k}" class="choice${hint.ok ? '' : ' poor'}">${c.kind === 'build' ? goodChip(c.good) : actionIcon(c.kind)}<span><b>${c.kind === 'build' ? `Build ${esc(BUILDING_NAMES[c.good].toLowerCase())}` : KIND_NAMES[c.kind]}</b> in ${esc(REGION_BY_ID[c.region].name)}<small>${hint.text}</small></span>${regionDie(REGIONS.findIndex((r) => r.id === c.region) + 1, 26)}</button>`; })
      .join('')}${renderDevelop(s, sel)}<button id="income" class="choice">${actionIcon('income')}<span>Take ${s.settings.incomeAction} silver instead</span></button></div>`;
  } else {
    step = renderOptions(s);
  }
  return `<section class="turn">
    <h2 class="herald">${portrait(who.home, 'hr-face')}<span>Your turn${who.home ? `, ${esc(rulerName(who))}` : ''} <small>action ${s.acted + 1} of 2</small></span></h2>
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
      const label = t.spot !== undefined ? `${PLACE_BY_ID[t.place].name} <small>${esc(SPOTS[t.spot].types.split('').map((g) => SHORT[g].toLowerCase()).join('/'))} spot · level ${t.level} · ${plural(pointsOf(s.settings, opts.good, t.level))}</small>` : `${PLACE_BY_ID[LINKS[t.link].a].name} – ${PLACE_BY_ID[LINKS[t.link].b].name}${LINKS[t.link].kind !== 'land' ? ` <small>${LINKS[t.link].kind}</small>` : ''}`;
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

function renderBoardPanel(s) {
  const who = app.boardOf ?? me() ?? s.pending?.player ?? 0;
  const p = s.players[who];
  const st = s.settings;
  const tabs = s.players.map((q, i) => `<button class="${i === who ? 'on' : ''}" data-board="${i}">${pchip(i)}${esc(i === me() ? `${q.name} (you)` : q.name)}</button>`).join('');
  const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);
  // A discount tile marks its column and leaves the full cost showing, as the player picks which good to leave out (Mark, 2026-12-27).
  const cut = (g) => p.techs.includes('d' + g) && p.board[g] < LEVELS;
  const head = GOODS.map((g) => `<th>${sceneArt(g)}${goodChip(g)} ${esc(BUILDING_NAMES[g])}<small>${p.board[g]} of ${LEVELS}${p.skipped?.[g]?.length ? ` (${p.skipped[g].length} skipped)` : ''}</small><span class="job">${esc(jobText(st, g))}</span>${cut(g) ? `<span class="cut-tag">−1 good<span class="lg">, you choose</span></span>` : ''}</th>`).join('');
  const rows = levels.map((lvl) => {
    const cells = GOODS.map((g) => {
      const skipped = (p.skipped?.[g] ?? []).includes(lvl);
      const built = p.board[g] >= lvl && !skipped;
      const next = p.board[g] + 1 === lvl;
      const goods = fullGoods(s, g, lvl);
      const off = !built && cut(g);
      const out = outputOf(st, g, lvl);
      const pts = pointsOf(st, g, lvl);
      const perks = [];
      if (g === 'H' && (st.stablesFreeRoad ?? []).includes(lvl)) perks.push('free road');
      if (g === 'P' && (st.copperTech ?? []).includes(lvl)) perks.push('tile');
      if (g === 'C' && st.lumberDoubleFrom && lvl >= st.lumberDoubleFrom) perks.push('counts 2');
      if (skipped) return `<td class="skipped" title="${BUILDING_NAMES[g]} level ${lvl}: skipped by Develop. Nothing on the map: no points, output or perk, but it counts towards the row."><span class="sk">Skipped</span><span class="g"><span class="lg">counts for the row</span></span></td>`;
      return `<td class="${built ? 'built' : next ? 'next' : ''}${off ? ' cut' : ''}" title="${BUILDING_NAMES[g]} level ${lvl}: needs ${goods.map((x) => GOOD_NAMES[x].toLowerCase()).join(', ') || 'no goods'}${off ? ', less one of your choice (discount tile)' : ''}${st.buildSilver[lvl - 1] ? ` and ${st.buildSilver[lvl - 1]} silver` : ''}; produces ${out}; scores ${pts} when built${perks.length ? '; ' + perks.join(', ') : ''}">
        <span class="c">${st.buildSilver[lvl - 1] ? coin(st.buildSilver[lvl - 1]) : ''}${goods.map(goodChip).join('')}</span>
        <span class="g"><span class="lg">makes ${out} · ${pts} pt${pts === 1 ? '' : 's'}</span><span class="sm"><b>×${out}</b> ${pts}pt</span></span>${perks.length ? `<span class="perk">${perks.join(' · ')}</span>` : ''}</td>`;
    }).join('');
    const done = p.rowsDone ? p.rowsDone.includes(lvl) : p.rows >= lvl;
    return `<tr><th class="lv">${cuneiformNumber(lvl)}${lvl}</th>${cells}<td class="rowmark${done ? ' done' : ''}" title="Build level ${lvl} of all six buildings to take a technology tile">${done ? rowRosette() : '<span class="lg">Tile</span>'}</td></tr>`;
  }).join('');
  return `<section class="pboard" style="${colourStyle(colourOf(s.players, who))}">
    <div class="pb-head">${portrait(p.home, 'portrait')}<h2>Player board</h2><div class="ptabs">${tabs}</div><span class="pb-sum">${coin(p.silver)} silver · ${p.points} pts · ${p.rows} row${p.rows === 1 ? '' : 's'} complete</span></div>
    <p class="fit-key muted small">Each space shows the goods it needs, ×how many goods it makes, and its points.</p>
    <div class="scroll"><table><thead><tr><th class="lv">Level</th>${head}<th class="lv">Row</th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="muted small">Each column is built from the top down. A cell shows the goods it needs (bought at market price), the goods it produces and the points it scores when built. Filled cells are built, hatched cells were skipped with Develop, and the outlined cell is next. ${GOODS.some(cut) ? 'A gold column has a discount tile: each building there needs one good fewer than shown, and you choose which. ' : ''}Completing a row (that level of all six buildings) earns a technology tile.</p>
    ${p.techs.length ? `<div class="ptechs">${p.techs.map((t) => `<span>${emblem(t, 40)}<b>${esc(TECH_BY_ID[t].name)}</b>: ${esc(TECH_BY_ID[t].text)}</span>`).join('')}</div>` : ''}
  </section>`;
}

function renderResults(s) {
  const r = s.result;
  if (!r || !app.showResults) return '';
  if (app.showStats && hasStats(s)) {
    return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="res-h"><div class="dialog">${statsPage(s, H)}
    <div class="buttons"><button class="primary" id="share-stats">Share the stats</button><button id="hide-stats">Back to the results</button></div></div></div>`;
  }
  return `<div class="overlay" role="dialog" aria-modal="true" aria-labelledby="res-h"><div class="dialog">
    ${victory(s, H)}
    ${annals(s, H)}${resultBars(s, H)}<table class="results"><thead><tr><th>Player</th><th>Eras</th><th>Tolls</th><th>Buildings</th><th>Longest route</th><th>Tiles</th><th>Forges</th><th>Total</th></tr></thead><tbody>
    ${r.ranking.map((i) => { const p = s.players[i]; return `<tr><th>${pchip(i)} ${esc(p.name)}</th><td>${p.from.eras}</td><td>${p.from.tolls}</td><td>${p.from.buildings}</td><td>${p.from.route ?? 0}</td><td>${p.from.techs ?? 0}</td><td>${p.from.forge ?? 0}</td><td><b>${p.points}</b></td></tr>`; }).join('')}
    </tbody></table>
    <p class="muted small">Buildings built: ${s.players.map((p) => `${esc(p.name)} ${GOODS.reduce((a, g) => a + p.board[g], 0)}`).join(', ')}.</p>
    <div class="buttons"><button class="primary" id="new-game">Back to the start</button>${hasStats(s) ? '<button id="show-stats">Game stats</button>' : ''}${feedbackButton()}<button id="close-results">Look at the board</button></div>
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
  return `<section class="map-wrap${region ? ' focus' : ''}" data-region="${region ?? ''}">${renderBoard(s, { targets, selected, region, zoom: app.zoom, fresh: newMoves(s, me()), regions: regionCounts(s) })}${app.zoom ? zoomedIn(s) : '<p class="zoom-hint">Click or tap a region to zoom in</p>'}${s?.schedule.length ? '<p class="map-key"><span><i class="n">3</i>each player’s buildings, leader first</span><span><i class="gd"></i>scores this era</span></p>' : ''}</section>`;
}

function renderDraft(s) {
  const mine = myTurn();
  const p = s.pending;
  const who = s.players[p.player];
  const title = mine ? (p.type === 'ruler' ? 'Choose your ruler' : 'Choose your starting tile') : `${pchip(p.player)} ${esc(who.name)} is choosing…`;
  const owner = (home) => s.players.findIndex((q) => q.home === home);
  const picks = [...turnOrder(s)].reverse() // the last player in turn order picks first
    .map((i) => ({ q: s.players[i], i }))
    .map(({ q, i }) => `<li class="${i === p.player ? 'now' : ''}">${pchip(i)} <b>${esc(q.name)}</b> <span class="muted small">${seatLabel(s, i)}</span><span class="pick">${q.home ? `${esc(RULER_BY_HOME[q.home].name)} of ${esc(REGION_BY_ID[q.home].name)}` : i === p.player ? 'choosing' : 'to come'}</span></li>`)
    .join('');
  const cards = RULERS.map((r) => {
    const by = owner(r.home);
    const open = mine && p.type === 'ruler' && by < 0;
    return stele(r, { by, s, attrs: open ? `data-ruler="${r.home}"` : 'disabled' }, H);
  }).join('');
  return `
  <header class="bar">
    ${brand()}
    <span>Before the game: choose rulers</span>
    ${renderStatus()}
    <button id="open-rules">Rules</button>
    <button id="sound" aria-pressed="${app.sound}" aria-label="Sound" title="${app.sound ? 'Sound is on' : 'Sound is off'}">${speaker(app.sound)}</button>
    <button id="menu">Leave game</button>
  </header>
  <main class="draft">
    <section class="panel">
      <h2>${title}</h2>
      <p class="muted small">The last player picks first. Your home region scores double majority points for you (except Ashurbanipal), and you get your ruler’s power. The game starts once everyone has a ruler${s.schedule.length ? '' : ', and the scoring order is drawn then'}.</p>
      <ol class="picks">${picks}</ol>
    </section>
    ${mine && p.type === 'tech' ? renderTurnPanel(s) : `<section class="panel"><div class="steles">${cards}</div></section>`}
    ${app.message ? `<p class="warn">${esc(app.message)}</p>` : ''}
    <button id="draft-map" aria-expanded="${app.draftMap}">${app.draftMap ? 'Hide the map' : 'Look at the map'}</button>
    ${app.draftMap ? renderMap(s) : ''}
  </main>`;
}

function renderGame() {
  const s = viewState();
  if (!s) return `<main class="panel"><p>Loading the table…</p></main>`;
  if (drafting(s)) { opening(s, true, H); return renderDraft(s); }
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
    <button id="open-rules">Rules</button>
    <button id="tour" title="A short tour of the game screen">Tour</button>
    <button id="sound" aria-pressed="${app.sound}" aria-label="Sound" title="${app.sound ? 'Sound is on' : 'Sound is off'}">${speaker(app.sound)}</button>
    <button id="menu">Leave game</button>
  </header>
  <main class="game">
    <div class="main-col">
      ${renderMap(s, { targets, selected: sel, region })}
      ${renderTurnPanel(s)}
      ${renderBoardPanel(s)}
    </div>
    <aside class="side">
      ${playerCards(s, H)}
      ${eraTrack(s, H)}
      ${marketTable(s, app.sel.choice?.region ?? null, H)}
      ${payoutPanel(s, me(), H)}
      ${moveList(s, H)}
    </aside>
  </main>
  ${renderResults(s)}${eraScene(s, H)}${opening(s, false, H)}`;
}

// ------------------------------------------------------------------ render and events

let lastScreen = app.screen;
function render() {
  if (app.screen !== lastScreen) app.zoom = null; // a tour of the map doesn't carry over into a game
  lastScreen = app.screen;
  const root = $('#app');
  const now = viewState();
  const starting = Boolean(now && document.querySelector('.draft') && !drafting(now));
  if (starting) app.zoom = null; // the draft is over: show the whole map
  const side = document.querySelector('.side');
  const scroll = side ? side.scrollTop : 0;
  if (app.screen === 'home') root.innerHTML = renderHome();
  else if (app.screen === 'invite') root.innerHTML = renderInvite();
  else if (app.screen === 'lobby' || app.screen === 'reopening') root.innerHTML = renderLobby();
  else root.innerHTML = renderGame();
  const side2 = document.querySelector('.side');
  if (side2) side2.scrollTop = scroll;
  if (starting) window.scrollTo(0, 0);
  if (now?.result) remember(now);
  showMotion(app.screen === 'game' ? now : null);
  playSounds(app.screen === 'game' ? now : null, me(), app.sound);
  updateQuickBar(app.screen === 'game' ? now : null, me());
  showCards(app.screen === 'game' ? now : null, me(), H);
  // The first-game tour, once per device, when it's first your turn (Mark, 2026-12-26).
  if (app.screen !== 'game') stopTour();
  if (app.screen === 'game' && now && !drafting(now)) maybeTour(now.pending?.type === 'turn' && now.pending.player === me() && now.acted === 0, load().tourSeen, () => store({ tourSeen: true }));
}

function onChange() {
  if (app.online === 'host') app.table?.publish();
  if (app.online === 'guest' && app.table?.status === 'game' && app.screen !== 'game') {
    app.ctl = app.table;
    app.screen = 'game';
  }
  if (app.ctl instanceof GameController && !app.online) store({ game9: app.ctl.save() }); // game9: goods can be kept back (2026-12-27)
  if (app.ctl instanceof GameController && app.online === 'host') store({ hosted: app.ctl.isOver ? null : { ...app.ctl.save(), table: app.table.saveData() } });
  if (app.ctl instanceof GameController && app.ctl.isOver && !app.ctl.counted) {
    app.ctl.counted = true;
    countEnd();
  }
  // A choice made before the state moved on no longer applies.
  const s = viewState();
  if (s && app.sel.a !== null && (s.dice[app.sel.a]?.used || (app.sel.r !== null && s.dice[app.sel.r]?.used) || !myTurn())) resetSel();
  render();
}

function startLocal(fromSave) {
  const seats = homeSeats();
  const setup = fromSave?.setup ?? {
    seed: randomSeed(),
    settings: app.settings,
    players: [{ name: app.name || 'Player 1', kind: 'human', level: null, ...seats[0] }, ...BOT_NAMES.map((n, i) => ({ name: n, kind: 'bot', level: app.levels[i], ...seats[i + 1] }))],
  };
  // A game saved before the leaders-score-later rule keeps the scoring order it started with.
  if (fromSave && setup.settings?.leadersScoreLater === undefined) setup.settings = { ...setup.settings, leadersScoreLater: false };
  app.ctl?.stop?.();
  app.ctl = new GameController({ setup, history: fromSave?.history ?? [], speed: app.speed, onChange, onError: (e) => { console.error(e); app.message = 'Something went wrong: ' + e.message; render(); } });
  app.ctl.counted = app.ctl.isOver; // opened again after it ended
  if (!fromSave) countNew(setup);
  app.online = null;
  app.screen = 'game';
  app.showResults = true;
  app.boardOf = null;
  resetSel();
  app.ctl.start();
  onChange();
}

/** Adds a new game to the count of games played. */
function countNew(setup) {
  const computers = setup.players.filter((p) => p.kind === 'bot').length;
  countStart(setup.players.length - computers, computers);
}

/** Runs a game for the friends at this device's table: a new one, or one saved before the page closed. */
function hostGame(setup, history, gameId) {
  app.ctl = new GameController({ setup, history, speed: app.speed, onChange, onError: (err) => console.error(err) });
  app.ctl.counted = app.ctl.isOver;
  if (!history) countNew(setup);
  app.table.attach(app.ctl, gameId);
  app.screen = 'game';
  app.showResults = true;
  app.boardOf = null;
  resetSel();
  app.ctl.start();
  onChange();
}

/** Brings back the table this device was hosting, with its game if one had started. */
async function reopenTable(hosted) {
  const attempt = {};
  app.reopening = attempt;
  app.screen = 'reopening';
  app.error = '';
  render();
  let failed = '';
  try {
    const table = await reopen(hosted, { name: hosted.table.name ?? hosted.table.seats?.[0]?.name ?? app.name, colour: app.colour, botNames: BOT_NAMES, onChange: () => render() }, () => app.reopening !== attempt);
    if (!table) return;
    app.table = table;
    app.online = 'host';
    markHosting(true);
    if (hosted.setup) hostGame(hosted.setup, hosted.history, hosted.table.gameId);
    else app.screen = 'lobby';
  } catch (err) {
    console.warn(err);
    failed = err instanceof OnlineError ? 'Could not reopen your table. Check your connection, and that the game isn’t open in another tab, then try again.' : 'Could not bring your online game back.';
  }
  if (failed) {
    await leave();
    app.error = failed;
  }
  render();
}

async function leave() {
  app.reopening = null;
  markHosting(false);
  if (app.online === 'host' && app.screen === 'lobby') store({ hosted: null }); // closed before the game began
  app.ctl?.stop?.();
  await app.table?.close?.();
  app.ctl = null;
  app.table = null;
  app.online = null;
  app.screen = 'home';
  app.error = '';
  app.shared = '';
  markTable(null);
  render();
  lookForUpdate();
}

function readLocalForm() {
  app.name = $('#your-name').value.trim().slice(0, 20) || 'Player 1';
  app.levels = [0, 1, 2].map((i) => $(`#lvl-${i}`).value);
  app.speed = $('#speed').value;
}

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = e.target.id;
  app.error = '';
  if (id === 'local-form') {
    readLocalForm();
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
    app.busy = true;
    render();
    try {
      app.table = await HostTable.open({ name: app.name, colour: app.colour, botNames: BOT_NAMES, onChange: () => render() });
      app.online = 'host';
      app.screen = 'lobby';
      markHosting(true);
      store({ hosted: { savedAt: Date.now(), table: { code: app.table.code, name: app.name } } });
    } catch (err) {
      app.error = err instanceof OnlineError ? err.message : 'Could not open a table.';
    }
    app.busy = false;
    render();
  } else if (id === 'join-form') {
    app.name = $('#join-name').value.trim().slice(0, 20) || 'Friend';
    store({ name: app.name });
    app.joinCode = $('#join-code')?.value ?? app.joinCode; // an invitation already has its code
    const code = normalizeCode(app.joinCode);
    if (!code) {
      app.error = 'A table code is five letters and digits.';
      render();
      return;
    }
    app.busy = true;
    render();
    try {
      app.table = await GuestTable.join({ code, name: app.name, colour: app.colour, onChange });
      app.online = 'guest';
      app.screen = 'lobby';
      markTable(code);
    } catch (err) {
      app.error = err instanceof OnlineError ? err.message : 'Could not join that table.';
    }
    app.busy = false;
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

/** Sends an invitation, or copies its link, and says what happened. */
async function invite(copyOnly) {
  const { code } = app.table;
  const link = inviteLink(code);
  const how = copyOnly ? ((await copyText(link)) ? 'copied' : 'failed') : await shareText(inviteText(code));
  app.shared = { shared: '', cancelled: '', copied: 'Copied. Paste it into a message to your friends.', failed: `Copy this link and send it: ${link}` }[how];
  if (app.screen === 'lobby') render();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-spot], [data-link], [data-zoom], [data-unzoom]');
  if (!el) return;
  const s = viewState();
  const d = el.dataset;
  if (el.id === 'sound') {
    app.sound = !app.sound;
    store({ sound: app.sound });
    return render();
  }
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
  if (d.colour) {
    if (app.screen === 'home') readLocalForm(); // redrawing would lose what has been typed
    app.colour = d.colour;
    store({ colour: d.colour });
    app.table?.setColour(d.colour);
    render();
    document.querySelector(`[data-colour="${d.colour}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (d.tab) {
    app.tab = d.tab;
    app.error = '';
    render();
    return;
  }
  if (el.id === 'era-ok') {
    closeEraScene();
    render();
    return;
  }
  switch (el.id) {
    case 'invite':
      invite(false);
      return;
    case 'copy-invite':
      invite(true);
      return;
    case 'resume':
      startLocal(load().game9);
      return;
    case 'reset-settings':
      app.settings = mergeSettings(null);
      store({ settings: null, changes: null });
      render();
      return;
    case 'host-start':
      hostGame(app.table.setup(randomSeed(), app.settings));
      return;
    case 'reopen':
      reopenTable(load().hosted);
      return;
    case 'tour':
      startTour(() => store({ tourSeen: true }));
      return;
    case 'leave':
    case 'menu':
    case 'new-game':
      leave();
      return;
    case 'share-stats':
      if (viewState()?.stats) shareStats(viewState());
      return;
    case 'show-stats':
    case 'hide-stats':
      app.showStats = el.id === 'show-stats';
      render();
      document.querySelector('.overlay')?.scrollTo(0, 0);
      document.querySelector('.overlay .dialog')?.scrollTo(0, 0);
      return;
    case 'close-results':
      app.showStats = false;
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
  if (d.sellSpot !== undefined) {
    app.sell = { ...app.sell, [d.sellSpot]: d.sellRegion };
    return render();
  }
  if (el.id === 'do-sell') {
    const choices = { ...app.sell };
    app.sell = {};
    return act({ type: 'sell', choices });
  }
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

installArt();
installQuickBar();
installCards();
installLands(render);
installAnnals(viewState, H);
installHall(hall, H);
installFeedback(viewState, me, H);
installInstall(() => { if (app.screen === 'home') render(); });
installHome((region) => { app.zoom = region; render(); }, () => { app.tab = 'play'; render(); });
document.addEventListener('click', (e) => {
  if (e.target.id === 'eo-ok') { closeOpening(); render(); }
});
installRules(() => viewState()?.settings ?? app.settings, H);
installSound(() => app.sound);
if (wasHosting() && openable(load().hosted)) reopenTable(load().hosted);
else render();
const lookForUpdate = installUpdates(() => ['home', 'invite'].includes(app.screen) && !app.busy);
