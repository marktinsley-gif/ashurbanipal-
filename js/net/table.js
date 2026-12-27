// Playing on several devices at one table.
//
// One device hosts: it runs the real game, its computer players and every
// rule check. Friends join from their own devices with the table's code. The
// devices meet in a named room of the platform's `room` capability and talk
// only through each one's shared state ("presence"):
//   - the host shares the seats and, during a game, the whole table, packed;
//   - a friend shares their name and their latest move.
// Nothing a friend sends is trusted: the host checks every move with the
// rules engine and only takes moves for that friend's own seat.

import { cleanColour, pickColour, usualColours } from '../data/colours.js';
import { peerLobby } from './peer-room.js';
import { makeCode, mergeLog, packState, unpackState, PROTOCOL, roomName, fitMessage } from './wire.js';

export class OnlineError extends Error {}

let roomPromise = null;

/** The platform's room, or null where this view cannot connect. */
export function getRoom() {
  if (!roomPromise) {
    roomPromise = (async () => {
      const claude = /** @type {any} */ (globalThis).claude;
      if (typeof claude?.use === 'function') {
        try {
          const room = await claude.use('room');
          if (room) return room;
        } catch {
          // Fall through to direct connections.
        }
      }
      // On an ordinary website: direct browser-to-browser connections (PeerJS).
      const Peer = /** @type {any} */ (globalThis).Peer;
      return typeof Peer === 'function' ? peerLobby(Peer) : null;
    })();
  }
  return roomPromise;
}

async function joinRoom(code, role) {
  const lobby = await getRoom();
  if (!lobby) throw new OnlineError('Online play is not available here.');
  try {
    return await lobby.join(roomName(code), role);
  } catch (e) {
    if (e?.code === 'limit_reached') throw Object.assign(new OnlineError('That table code is already in use. Try hosting again for a new code.'), { code: e.code });
    if (['not_permitted', 'not_granted', 'revoked'].includes(e?.code)) throw new OnlineError('Online play is not available here.');
    throw new OnlineError('Could not reach the table. Check your connection and try again.');
  }
}

export function cleanName(value, fallback) {
  const text = typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, 20) : '';
  return text || fallback;
}

const int = (v) => Number.isInteger(v) && v >= 0 && v < 400;

/** A move from another device, reduced to the fields the engine reads. */
export function cleanAction(a) {
  if (!a || typeof a !== 'object') return null;
  switch (a.type) {
    case 'act': {
      if (!['build', 'connect', 'produce', 'develop'].includes(a.do)) return null;
      const out = { type: 'act', do: a.do, a: a.a, r: a.r };
      if (!int(a.a) || !int(a.r)) return null;
      if (a.do === 'develop') {
        if (!a.steps || typeof a.steps !== 'object') return null;
        out.steps = {};
        for (const g of ['G', 'T', 'I', 'H', 'C', 'P']) if (a.steps[g] === 1 || a.steps[g] === 2) out.steps[g] = a.steps[g];
        return out;
      }
      if (a.spot !== undefined) {
        if (!int(a.spot)) return null;
        out.spot = a.spot;
      }
      if (a.link !== undefined) {
        if (!int(a.link)) return null;
        out.link = a.link;
      }
      if (a.markets && typeof a.markets === 'object') {
        out.markets = {};
        for (const g of ['G', 'T', 'I', 'H', 'C', 'P']) if (typeof a.markets[g] === 'string' && /^[A-Z]{2}$/.test(a.markets[g])) out.markets[g] = a.markets[g];
      }
      if (['G', 'T', 'I', 'H', 'C', 'P'].includes(a.discount)) out.discount = a.discount;
      return out;
    }
    case 'income':
      return int(a.a) && int(a.r) ? { type: 'income', a: a.a, r: a.r } : null;
    case 'reroll':
      return int(a.die) ? { type: 'reroll', die: a.die } : null;
    case 'freeroad':
      return int(a.link) ? { type: 'freeroad', link: a.link } : { type: 'freeroad' };
    case 'connect2': {
      const out = { type: 'connect2' };
      if (int(a.link)) out.link = a.link;
      if (a.markets && typeof a.markets === 'object') {
        out.markets = {};
        for (const g of ['G', 'T', 'I', 'H', 'C', 'P']) if (typeof a.markets[g] === 'string' && /^[A-Z]{2}$/.test(a.markets[g])) out.markets[g] = a.markets[g];
      }
      return out;
    }
    case 'sell': {
      const out = { type: 'sell', choices: {} };
      for (const [spot, region] of Object.entries(a.choices && typeof a.choices === 'object' ? a.choices : {})) {
        if (/^\d{1,3}$/.test(spot) && typeof region === 'string' && /^([A-Z]{2}|none)$/.test(region)) out.choices[spot] = region;
      }
      return out;
    }
    case 'nudge':
      return int(a.die) && (a.delta === 1 || a.delta === -1) ? { type: 'nudge', die: a.die, delta: a.delta } : null;
    case 'setdie':
      return int(a.die) && Number.isInteger(a.value) ? { type: 'setdie', die: a.die, value: a.value } : null;
    case 'ruler':
      return ['AS', 'BA', 'EG', 'EL', 'PH', 'UR'].includes(a.home) ? { type: 'ruler', home: a.home } : null;
    case 'raid':
      return Number.isInteger(a.value) && a.value >= 1 && a.value <= 6 ? { type: 'raid', value: a.value } : null;
    case 'pass':
      return int(a.die) ? { type: 'pass', die: a.die } : null;
    case 'tech':
      return typeof a.tech === 'string' && a.tech.length < 20 ? { type: 'tech', tech: a.tech } : null;
    default:
      return null;
  }
}

const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('');

export const AWAY_AFTER_MS = 15000;
const REOPENED_AWAY_MS = 45000; // friends need longer to notice that a table has come back

// ------------------------------------------------------------------ host

export class HostTable {
  static async open({ code = makeCode(), name, colour, botNames, onChange, seats }) {
    const room = await joinRoom(code, 'host');
    const t = new HostTable(room, code, onChange);
    t.name = name;
    t.botNames = botNames;
    const usual = usualColours();
    t.seats = seats ? seats.map((s) => ({ ...s, peer: null })) : [{ kind: 'human', name, level: null, colour: usual[0] }, ...[0, 1, 2].map((i) => ({ kind: 'bot', name: botNames[i], level: 'normal', colour: usual[i + 1] }))];
    t.started = Boolean(seats);
    if (colour) t.giveColour(0, colour);
    t.listen();
    t.publish();
    return t;
  }

  constructor(room, code, onChange) {
    this.room = room;
    this.code = code;
    this.onChange = onChange;
    this.seats = [];
    this.botNames = [];
    this.name = '';
    this.started = false;
    this.ctl = null;
    this.gameId = null;
    this.awayTimers = new Map();
    this.closed = false;
    this.busy = false;
    this.dirty = false;
    this.unsubscribe = [];
    this.lastError = '';
    this.rejected = null;
  }

  guests() {
    return this.room.peers().filter((p) => !p.isMe && p.presence?.tm === PROTOCOL && p.presence.role === 'guest' && p.presence.code === this.code);
  }

  listen() {
    this.unsubscribe.push(this.room.onPeers(() => this.reconcile(), (e) => this.fail(e)));
    this.unsubscribe.push(this.room.onConnection(() => this.onChange()));
  }

  fail(e) {
    this.lastError = e?.message ?? 'The connection to the table was lost.';
    this.onChange();
  }

  /** Gives a seat the colour its player wants, before the game starts, unless another person has it. */
  giveColour(seat, want) {
    if (this.started || !cleanColour(want) || this.seats[seat].colour === want) return false;
    const colours = pickColour(this.seats.map((s) => s.colour), seat, want, (i) => this.seats[i].kind !== 'bot');
    colours?.forEach((c, i) => { this.seats[i].colour = c; });
    return Boolean(colours);
  }

  setColour(want) {
    if (this.giveColour(0, want)) this.publish();
  }

  reconcile() {
    if (this.closed) return;
    const guests = this.guests();
    const byPeer = new Map(guests.map((g) => [g.peer, g]));
    let changed = false;
    this.seats.forEach((seat, i) => {
      if (seat.kind !== 'remote') return;
      const here = seat.peer ? byPeer.get(seat.peer) : null;
      if (here) {
        const name = cleanName(here.presence.name, seat.name);
        if (!this.started && name !== seat.name) {
          seat.name = name;
          changed = true;
        }
        if (this.giveColour(i, here.presence.colour)) changed = true;
        this.clearAway(i);
        return;
      }
      if (!this.started) {
        this.seats[i] = { kind: 'bot', name: this.botNames[i - 1] ?? `Player ${i + 1}`, level: 'normal', colour: seat.colour };
        changed = true;
      } else if (seat.peer) {
        seat.peer = null;
        changed = true;
        this.startAway(i);
      }
    });
    const seated = new Set(this.seats.map((s) => s.peer).filter(Boolean));
    // Friends the table recognises sit down before anyone it doesn't.
    const known = this.started ? guests.filter((g) => this.ownSeat(g) >= 0) : [];
    for (const g of new Set([...known, ...guests])) {
      if (seated.has(g.peer)) continue;
      const i = this.started ? this.returningSeat(g) : this.seats.findIndex((s, j) => j > 0 && s.kind === 'bot');
      if (i < 0) continue;
      const old = this.seats[i];
      this.seats[i] = {
        kind: 'remote',
        name: this.started ? old.name : cleanName(g.presence.name, 'Friend'),
        level: 'normal',
        colour: old.colour,
        peer: g.peer,
        by: g.by ?? null,
        tok: typeof g.presence.tok === 'string' ? g.presence.tok.slice(0, 40) : null,
      };
      this.giveColour(i, g.presence.colour);
      seated.add(g.peer);
      this.clearAway(i);
      changed = true;
    }
    this.takeMoves(byPeer);
    if (changed) {
      this.onChange();
      this.publish();
    }
  }

  ownSeat(g) {
    const tok = typeof g.presence.tok === 'string' ? g.presence.tok : null;
    return this.seats.findIndex((s) => s.kind === 'remote' && !s.peer && ((g.by && s.by && g.by === s.by) || (tok && s.tok === tok)));
  }

  returningSeat(g) {
    const own = this.ownSeat(g);
    if (own >= 0) return own;
    // A friend coming back from another browser or phone (an app's own browser, a cleared cache) can't be
    // recognised, so they take the first friend's seat the computer is playing (Mark, 2026-12-26: a friend
    // couldn't get back in). Not one that has only just emptied: after the host reloads, every seat is empty
    // for a moment, and friends still at the table must get their own back first.
    return this.seats.findIndex((s, i) => s.kind === 'remote' && !s.peer && Boolean(this.ctl?.away.has(i)));
  }

  startAway(seat, after = AWAY_AFTER_MS) {
    if (this.awayTimers.has(seat)) return;
    this.awayTimers.set(
      seat,
      setTimeout(() => {
        this.awayTimers.delete(seat);
        if (this.seats[seat].peer) return;
        this.ctl?.setAway(seat, true);
        this.reconcile(); // someone may be waiting for the seat
      }, after),
    );
  }

  clearAway(seat) {
    clearTimeout(this.awayTimers.get(seat));
    this.awayTimers.delete(seat);
    this.ctl?.setAway(seat, false);
  }

  takeMoves(byPeer) {
    const ctl = this.ctl;
    if (!ctl || ctl.isOver || !this.gameId) return;
    const p = ctl.state.pending;
    if (!p) return;
    const seat = this.seats[p.player];
    if (seat?.kind !== 'remote' || !seat.peer) return;
    const move = byPeer.get(seat.peer)?.presence?.act;
    if (!move || move.g !== this.gameId || move.n !== ctl.history.length) return;
    const action = cleanAction(move.a);
    if (!action) return;
    const err = ctl.actFor(p.player, action);
    if (err) {
      this.rejected = { seat: p.player, n: move.n, why: err };
      this.publish();
    }
  }

  setup(seed, settings) {
    return { seed, settings, players: this.seats.map((s) => ({ name: s.name, kind: s.kind, level: s.kind === 'human' ? null : s.level, colour: s.colour })) };
  }

  attach(ctl, gameId = randomId()) {
    this.ctl = ctl;
    this.gameId = gameId;
    this.started = true;
    this.rejected = null;
    this.seats.forEach((s, i) => {
      if (s.kind === 'remote' && !s.peer) this.startAway(i, REOPENED_AWAY_MS);
    });
    this.publish();
  }

  saveData() {
    return { code: this.code, gameId: this.gameId, seats: this.seats.map(({ kind, name, level, colour, by, tok }) => ({ kind, name, level, colour, by: by ?? null, tok: tok ?? null })) };
  }

  connected() {
    return this.room.connected();
  }

  publish() {
    if (this.closed) return;
    if (this.busy) {
      this.dirty = true;
      return;
    }
    this.busy = true;
    Promise.resolve()
      .then(() => {
        const msg = this.buildMessage();
        if (msg && !this.closed) return this.room.presence(msg);
      })
      .catch((e) => console.warn('Could not share the table', e))
      .finally(() => {
        this.busy = false;
        if (this.dirty) {
          this.dirty = false;
          this.publish();
        }
      });
  }

  buildMessage() {
    const seats = this.seats.map((s) => ({ n: s.name, k: s.kind, l: s.level, c: s.colour, p: s.kind === 'human' ? null : (s.peer ?? null) }));
    const msg = { tm: PROTOCOL, role: 'host', code: this.code, name: this.name, seats, game: null };
    const ctl = this.ctl;
    if (ctl && this.gameId) {
      msg.game = { g: this.gameId, n: ctl.history.length, v: packState(ctl.state), th: ctl.thinking, aw: [...ctl.away], rj: this.rejected };
    }
    const fitted = fitMessage(msg, ctl && this.gameId ? ctl.state.log : []);
    if (!fitted) throw new OnlineError('The table is too large to share.');
    return fitted;
  }

  async close() {
    this.closed = true;
    this.awayTimers.forEach((t) => clearTimeout(t));
    this.unsubscribe.forEach((u) => u());
    try {
      await this.room.leave();
    } catch {
      // best effort
    }
  }
}

// ------------------------------------------------------------------ guest

export class GuestTable {
  static async join({ code, name, colour, onChange }) {
    const room = await joinRoom(code, 'guest');
    const t = new GuestTable(room, code, name, onChange);
    t.listen();
    await room.presence({ tm: PROTOCOL, role: 'guest', code, name, colour: colour ?? null, tok: t.tok, act: null });
    t.joinedAt = Date.now();
    setTimeout(() => onChange(), 9000);
    return t;
  }

  constructor(room, code, name, onChange) {
    this.room = room;
    this.code = code;
    this.name = name;
    this.onChange = onChange;
    this.tok = GuestTable.token(code);
    this.joinedAt = Date.now();
    this.hostPeer = null;
    this.seats = [];
    this.hostName = '';
    this.you = null;
    this.gameId = null;
    this.knownLog = [];
    this.view = null;
    this.moves = 0;
    this.thinking = null;
    this.away = new Set();
    this.sent = null;
    this.rejected = null;
    this.closed = false;
    this.hostGone = false;
    this.unsubscribe = [];
    this.lastError = '';
  }

  static token(code) {
    const key = `assyria-playtest/table/${code}`;
    try {
      const saved = localStorage.getItem(key);
      if (saved) return saved;
      const tok = randomId() + randomId();
      localStorage.setItem(key, tok);
      return tok;
    } catch {
      return randomId() + randomId();
    }
  }

  listen() {
    this.unsubscribe.push(
      this.room.onPeers(
        () => this.reconcile(),
        (e) => {
          this.lastError = e?.message ?? 'The connection to the table was lost.';
          this.onChange();
        },
      ),
    );
    this.unsubscribe.push(this.room.onConnection(() => this.onChange()));
  }

  connected() {
    return this.room.connected();
  }

  findHost() {
    const me = this.room.peers().find((p) => p.isMe && p.sameTab)?.peer ?? this.room.peers().find((p) => p.isMe)?.peer;
    const hosts = this.room.peers().filter((p) => !p.isMe && p.presence?.tm === PROTOCOL && p.presence.role === 'host' && p.presence.code === this.code && Array.isArray(p.presence.seats));
    return { me, host: hosts.find((h) => h.presence.seats.some((s) => s?.p === me)) ?? hosts.find((h) => h.peer === this.hostPeer) ?? hosts[0] ?? null };
  }

  get status() {
    if (this.gameId && this.view) return 'game';
    if (this.hostPeer) return this.you === null ? (this.hostGone ? 'gone' : 'full') : 'lobby';
    return Date.now() - this.joinedAt > 8000 ? 'nohost' : 'searching';
  }

  reconcile() {
    if (this.closed) return;
    const { me, host } = this.findHost();
    if (!host) {
      if (this.hostPeer) {
        this.hostGone = true;
        this.onChange();
      }
      return;
    }
    this.hostPeer = host.peer;
    this.hostGone = false;
    const m = host.presence;
    this.hostName = cleanName(m.name, 'The host');
    this.seats = m.seats.slice(0, 4).map((s, i) => ({ name: cleanName(s?.n, `Player ${i + 1}`), kind: ['human', 'bot', 'remote'].includes(s?.k) ? s.k : 'bot', level: typeof s?.l === 'string' ? s.l : null, colour: cleanColour(s?.c), peer: s?.p ?? null }));
    const seat = this.seats.findIndex((s) => s.kind === 'remote' && s.peer === me);
    this.you = seat < 0 ? null : seat;
    const game = m.game;
    if (!game || seat < 0 || typeof game.g !== 'string' || !Number.isInteger(game.n)) {
      this.onChange();
      return;
    }
    if (game.g === this.gameId && game.n < this.moves) return;
    if (game.g !== this.gameId) {
      this.gameId = game.g;
      this.knownLog = [];
      this.sent = null;
    }
    if (game.log) mergeLog(this.knownLog, game.log.from, game.log.lines);
    try {
      this.view = unpackState(game.v, this.seats, this.knownLog);
    } catch (e) {
      console.warn('Could not read the table', e);
      return;
    }
    this.moves = game.n;
    this.thinking = Number.isInteger(game.th) ? game.th : null;
    this.away = new Set(Array.isArray(game.aw) ? game.aw.filter(Number.isInteger) : []);
    if (this.sent !== null && this.sent !== game.n) this.sent = null;
    this.rejected = game.rj && game.rj.seat === seat && game.rj.n === this.sent ? String(game.rj.why ?? 'That move was not accepted.').slice(0, 120) : null;
    this.onChange();
  }

  get state() {
    return this.view;
  }

  get isOver() {
    return this.view?.phase === 'over';
  }

  get history() {
    return { length: this.moves };
  }

  get canUndo() {
    return false;
  }

  /** Asks the host for a colour. The host gives it unless another person has it. */
  setColour(want) {
    this.room.presence({ colour: want }).catch((e) => console.warn('Could not ask for a colour', e));
  }

  /** Send a move. Returns an error message, or null when it was sent. */
  act(action) {
    const s = this.view;
    if (!s || this.isOver) return 'The game is over.';
    if (s.pending?.player !== this.you) return 'It is not your turn.';
    if (this.sent === this.moves) return 'Waiting for the host…';
    this.sent = this.moves;
    this.rejected = null;
    this.room.presence({ act: { g: this.gameId, n: this.moves, a: action } }).catch(() => {
      this.lastError = 'Could not send your move.';
      this.sent = null;
      this.onChange();
    });
    this.onChange();
    return null;
  }

  async close() {
    this.closed = true;
    this.unsubscribe.forEach((u) => u());
    try {
      await this.room.leave();
    } catch {
      // best effort
    }
  }
}
