// Passing words and links on to friends: the phone's own share sheet where there is one, otherwise the clipboard.
import { normalizeCode } from '../net/wire.js';

/** The table code in this page's address, when it was opened from an invitation. */
export const invitedTo = () => normalizeCode(new URLSearchParams(location.search).get('table'));

/** Puts a table's code in the address, so that reloading the page offers the same seat again, or takes it out (null). */
export function markTable(code) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('table', code);
  else url.searchParams.delete('table');
  history.replaceState(null, '', url);
}

export function inviteLink(code) {
  const url = new URL(location.href);
  url.searchParams.set('table', code);
  url.hash = '';
  return url.href;
}

/** Whether this device offers a share sheet. */
export const canShare = () => typeof navigator.share === 'function';

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Shares text. Resolves to 'shared', 'copied', 'cancelled' or 'failed'. */
export async function shareText(text) {
  if (canShare()) {
    try {
      await navigator.share({ text });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export const inviteText = (code) => `Come and play Ashurbanipal’s world with me. This link takes you straight to my table: ${inviteLink(code)}\n\nIf it asks for a table code, it’s ${code}.`;
