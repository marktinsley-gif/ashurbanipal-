// What travels between devices in an online game. Nothing in this game is
// hidden, so the host shares the whole table, packed small enough for the
// platform's 4 KiB limit on one person's shared state, plus the newest log lines.

import { mergeSettings } from '../engine/settings.js';
import { RULER_BY_HOME } from '../data/rulers.js';

export const PROTOCOL = 18; // 18: goods can be kept back when producing (2026-12-27); 17: the Way stations tile (2026-12-27); 16: goods sell at connected markets, owner's choice (2026-12-26)
export const PRESENCE_LIMIT = 4096;
export const ROOM_PREFIX = 'assyria-';
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 5;
const GOODS = ['C', 'P', 'I', 'T', 'H', 'G'];
const REGION_IDS = ['AS', 'BA', 'EG', 'EL', 'PH', 'UR'];

const encoder = new TextEncoder();
export const byteSize = (v) => encoder.encode(JSON.stringify(v)).length;

/** The levels set in a bit mask (bit n = level n). */
const bits = (m) => (Number.isInteger(m) ? Array.from({ length: 9 }, (_, l) => l).filter((l) => m & (1 << l)) : []);

export function makeCode(randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0]) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt() % CODE_ALPHABET.length];
  return code;
}

export function normalizeCode(text) {
  const code = String(text ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== CODE_LENGTH) return null;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null;
  return code;
}

export const roomName = (code) => ROOM_PREFIX + code.toLowerCase();

/** The state, packed. The log and random generator stay behind. */
export function packState(s) {
  return {
    st: s.settings,
    sp: s.spots.map((b) => (b ? String.fromCharCode(65 + b.owner * 6 + GOODS.indexOf(b.type)) + String(b.level) : '..')).join(''),
    ln: s.links.map((o) => (o === null ? '.' : String(o))).join(''),
    pr: REGION_IDS.map((r) => GOODS.map((g) => s.prices[r][g])),
    sc: s.schedule.map((e) => e.primary + e.secondary).join(''),
    pl: s.players.map((p) => [p.silver, p.points, GOODS.map((g) => p.board[g]), p.rows, p.techs, [p.from.eras, p.from.tolls, p.from.buildings, p.from.route ?? 0, p.from.techs ?? 0, p.from.forge ?? 0], GOODS.map((g) => (p.skipped?.[g] ?? []).reduce((m, l) => m | (1 << l), 0)), (p.rowsDone ?? []).reduce((m, l) => m | (1 << l), 0), p.home ?? '', (p.hand ?? []).join('')]),
    t: [s.era, s.round, s.turn, s.shared, s.acted, s.phase === 'over' ? 1 : 0, (s.order ?? []).join('')],
    d: s.dice.map((d) => d.v * 4 + (d.shared ? 1 : 0) + (d.used ? 2 : 0)),
    up: s.usedPowers,
    ra: s.raidEra ?? {},
    pe: s.pending,
    rs: s.result,
    ...(s.phase === 'over' && s.stats ? { ss: s.stats } : {}), // end-of-game statistics, only then: messages have a size limit; older pages ignore it
  };
}

/** Rebuild a state from `packState`'s output, the seats and the known log. */
export function unpackState(p, seats, log) {
  const settings = mergeSettings(p.st);
  return {
    version: 1,
    settings,
    rng: null,
    players: p.pl.map(([silver, points, board, rows, techs, from, sk, rd, home, hand], i) => ({
      name: seats[i]?.name ?? `Player ${i + 1}`,
      kind: seats[i]?.kind ?? 'human',
      ...(seats[i]?.colour ? { colour: seats[i].colour } : {}),
      level: seats[i]?.level ?? null,
      silver,
      points,
      board: Object.fromEntries(GOODS.map((g, j) => [g, board[j]])),
      rows,
      rowsDone: bits(rd),
      ...(RULER_BY_HOME[home] ? { home, power: RULER_BY_HOME[home].power } : {}),
      skipped: Object.fromEntries(GOODS.map((g, j) => [g, bits(sk?.[j])])),
      developed: [],
      techLog: [],
      hand: typeof hand === 'string' ? [...hand].map(Number).filter((v) => v >= 1 && v <= 6) : [],
      techs: Array.isArray(techs) ? techs.filter((t) => typeof t === 'string') : [],
      from: { eras: from[0], tolls: from[1], buildings: from[2], route: from[3] ?? 0, techs: from[4] ?? 0, forge: from[5] ?? 0 },
    })),
    spots: Array.from({ length: p.sp.length / 2 }, (_, i) => {
      const c = p.sp.slice(i * 2, i * 2 + 2);
      if (c === '..') return null;
      const k = c.charCodeAt(0) - 65;
      return { owner: Math.floor(k / 6), type: GOODS[k % 6], level: Number(c[1]) };
    }),
    links: [...p.ln].map((c) => (c === '.' ? null : Number(c))),
    prices: Object.fromEntries(REGION_IDS.map((r, i) => [r, Object.fromEntries(GOODS.map((g, j) => [g, p.pr[i][j]]))])),
    schedule: Array.from({ length: p.sc.length / 4 }, (_, i) => ({ primary: p.sc.slice(i * 4, i * 4 + 2), secondary: p.sc.slice(i * 4 + 2, i * 4 + 4) })),
    era: p.t[0],
    round: p.t[1],
    turn: p.t[2],
    ...(typeof p.t[6] === 'string' && p.t[6].length === p.pl.length ? { order: [...p.t[6]].map(Number), first: Number(p.t[6][0]) } : { first: 0 }),
    shared: p.t[3],
    acted: p.t[4],
    phase: p.t[5] ? 'over' : 'play',
    dice: p.d.map((n) => ({ v: n >> 2, shared: Boolean(n & 1), used: Boolean(n & 2) })),
    usedPowers: Array.isArray(p.up) ? p.up : [],
    raidEra: p.ra && typeof p.ra === 'object' ? p.ra : {},
    pending: p.pe ?? null,
    result: p.rs ?? null,
    ...(p.ss && typeof p.ss === 'object' && Array.isArray(p.ss.snap) ? { stats: p.ss } : {}),
    log: log.filter((l) => l !== undefined),
    lastScoring: null,
  };
}

/** The newest log lines that fit in `budget` bytes. */
export function logTail(log, budget) {
  let used = 2;
  let from = log.length;
  while (from > 0) {
    const size = byteSize(log[from - 1]) + 1;
    if (used + size > budget) break;
    used += size;
    from--;
  }
  return { from, lines: log.slice(from) };
}

export function mergeLog(known, from, lines) {
  if (!Array.isArray(lines) || !Number.isInteger(from) || from < 0) return known;
  lines.forEach((line, i) => (known[from + i] = line));
  return known;
}

/** Fit the host's message within the limit: everything but the log first, then as much log as fits. */
export function fitMessage(message, log, limit = PRESENCE_LIMIT - 96) {
  const base = structuredClone(message);
  if (base.game) base.game.log = { from: log.length, lines: [] };
  const size = byteSize(base);
  if (size > limit) return null;
  if (base.game) base.game.log = logTail(log, Math.min(limit - size, 1800));
  return base;
}
