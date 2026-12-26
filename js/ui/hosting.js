// The table this device is hosting, kept so that closing or reloading the page doesn't end an online game.
// app.js saves it as `hosted`: { setup, history, table, savedAt }, or without a setup while friends are still joining.
import { HostTable } from '../net/table.js';

const DAY = 24 * 60 * 60 * 1000;
const FLAG = 'assyria-playtest/hosting'; // set in the tab that is hosting, so a reload there reopens the table at once
const GIVE_UP_MS = 100000;

/** The saved table if it can still be reopened: under a day old. app.js forgets it when its game ends. */
export const openable = (hosted) => (hosted?.table?.code && Date.now() - (hosted.savedAt ?? 0) < DAY ? hosted : null);

export function markHosting(on) {
  try {
    if (on) sessionStorage.setItem(FLAG, '1');
    else sessionStorage.removeItem(FLAG);
  } catch {
    // Without it, the start page still offers the table.
  }
}
export function wasHosting() {
  try {
    return sessionStorage.getItem(FLAG) === '1';
  } catch {
    return false;
  }
}

/**
 * Opens the saved table again under its old code. If the page closed suddenly, the connection server can hold on
 * to that code for about a minute, so this keeps trying. Resolves to null if `cancelled()` becomes true.
 */
export async function reopen(hosted, options, cancelled) {
  const until = Date.now() + GIVE_UP_MS;
  const { code, seats } = hosted.table;
  for (;;) {
    try {
      const table = await HostTable.open({ ...options, code, seats: hosted.setup ? seats : undefined });
      if (!cancelled()) return table;
      await table.close();
      return null;
    } catch (e) {
      if (cancelled()) return null;
      if (e.code !== 'limit_reached' || Date.now() > until) throw e;
    }
    await new Promise((r) => setTimeout(r, 3000));
    if (cancelled()) return null;
  }
}

export const reopenNotice = (hosted, h) => `<div class="reopen"><p>${hosted.setup ? 'Your online game isn’t finished.' : 'Your table is still open to friends.'} Table <b>${h.esc(hosted.table.code)}</b></p><button type="button" class="primary" id="reopen">${hosted.setup ? 'Carry on with it' : 'Go back to it'}</button></div>`;
