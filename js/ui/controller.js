// Runs one game on this device: applies the person's actions, asks computer
// players for theirs, paces the table so people can follow, and records every
// action so a game can be saved, resumed or replayed exactly.

import { applyAction, createGame, IllegalActionError } from '../engine/game.js';
import { createRng } from '../engine/rng.js';
import { chooseBotAction } from '../ai/bot.js';

export const SPEEDS = { slow: 1400, normal: 800, fast: 250 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export class GameController {
  /**
   * @param {{ setup: any, history?: any[], speed?: string, onChange: () => void, onError: (e: Error) => void }} o
   *   setup = { seed, settings, players: [{ name, kind: 'human' | 'bot' | 'remote', level }] }
   *   A 'remote' seat is a friend on another device; while they are away a computer plays for them.
   */
  constructor({ setup, history = [], speed = 'normal', onChange, onError }) {
    this.setup = setup;
    this.onChange = onChange;
    this.onError = onError;
    this.speed = speed;
    this.history = [];
    this.state = createGame(setup);
    for (const a of history) {
      this.state = applyAction(this.state, a);
      this.history.push(a);
    }
    this.you = setup.players.findIndex((p) => p.kind === 'human');
    if (this.you < 0) this.you = null;
    this.thinking = null;
    this.away = new Set();
    this.botRng = createRng(`bots-${setup.seed}-${history.length}`);
    this.stopped = false;
    this.wake = null;
    this.undoStack = []; // states before this person's own actions in the current turn
  }

  get isOver() {
    return this.state.phase === 'over';
  }

  start() {
    this.loop().catch((e) => this.onError(e));
  }

  stop() {
    this.stopped = true;
    this.release();
  }

  save() {
    return { setup: this.setup, history: this.history, savedAt: Date.now() };
  }

  /** The person's action. Returns an error message, or null when it was accepted. */
  act(action) {
    if (this.stopped || this.isOver) return 'The game is over.';
    const p = this.state.pending;
    if (!p || p.player !== this.you) return 'It is not your turn.';
    const before = { state: this.state, n: this.history.length };
    const err = this.apply({ ...action, player: this.you });
    if (err) return err;
    // No taking back a move that revealed something: new dice, or the scoring order.
    const revealed = action.type === 'reroll' || before.state.schedule.length !== this.state.schedule.length;
    if (revealed || this.state.pending?.player !== this.you) this.undoStack = [];
    else this.undoStack.push(before);
    this.release();
    return null;
  }

  get canUndo() {
    return this.undoStack.length > 0 && this.state.pending?.player === this.you;
  }

  undo() {
    const last = this.undoStack.pop();
    if (!last) return;
    this.state = last.state;
    this.history.length = last.n;
    this.state.log.push({ p: this.you, k: 'move', t: `${this.state.players[this.you].name} takes back a move.` });
    this.onChange();
  }

  /** An action from a friend's device. Returns an error message, or null. */
  actFor(seat, action) {
    if (this.stopped || this.isOver) return 'The game is over.';
    if (this.setup.players[seat]?.kind !== 'remote') return 'That seat is not played from another device.';
    if (this.state.pending?.player !== seat) return 'It is not their turn.';
    const err = this.apply({ ...action, player: seat });
    if (!err) this.release();
    return err;
  }

  setAway(seat, away) {
    if (this.away.has(seat) === away) return;
    if (away) this.away.add(seat);
    else this.away.delete(seat);
    this.onChange();
    this.release();
  }

  botPlays(seat) {
    const kind = this.setup.players[seat].kind;
    return kind === 'bot' || (kind === 'remote' && this.away.has(seat));
  }

  apply(action) {
    try {
      this.state = applyAction(this.state, action);
    } catch (e) {
      if (e instanceof IllegalActionError) return e.message;
      throw e;
    }
    this.history.push(action);
    this.onChange();
    return null;
  }

  release() {
    const w = this.wake;
    this.wake = null;
    w?.();
  }

  sleep() {
    return new Promise((r) => (this.wake = r));
  }

  async loop() {
    while (!this.stopped && !this.isOver) {
      const p = this.state.pending;
      if (!p || !this.botPlays(p.player)) {
        await this.sleep();
        continue;
      }
      const seat = p.player;
      this.thinking = seat;
      this.onChange();
      const moves = this.history.length;
      await wait(SPEEDS[this.speed] ?? SPEEDS.normal);
      if (this.stopped) return;
      this.thinking = null;
      if (this.history.length !== moves || !this.botPlays(seat)) {
        this.onChange();
        continue;
      }
      const action = chooseBotAction(this.state, this.setup.players[seat].level ?? 'normal', this.botRng);
      this.apply(action);
    }
    this.thinking = null;
    this.onChange();
  }
}
