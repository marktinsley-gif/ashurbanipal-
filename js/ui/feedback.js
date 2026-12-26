// Feedback at the end of a game. The site has no server, so a form service (Web3Forms) emails each form to the
// game's designer. Without a key, or if sending fails, the player can pass the same words on as a message instead.
import { RULER_BY_HOME } from '../data/rulers.js';
import { canShare, shareText } from './share.js';

// Web3Forms' access key. It is meant to be public: it can only send to the address it was made for.
const KEY = '857057ac-5125-4287-8ffb-9378960816f7';
const SERVICE = 'https://api.web3forms.com/submit';
const emailed = () => Boolean(KEY);

const RATINGS = ['Not for me', 'It was OK', 'I liked it', 'I loved it'];
const QUESTIONS = [
  ['best', 'What did you enjoy most?'],
  ['worst', 'What was confusing, slow or annoying?'],
  ['more', 'Anything else?'],
];
let draft = {}; // kept while the page is open, so closing the form loses nothing
let sentFor = null; // what the last emailed feedback was about, so it isn't sent twice

/** What a form is about: a finished game's result, or the game in general when there is none (s is null). */
const about = (s) => s?.result ?? 'general';

export const feedbackButton = () => '<button id="feedback">Give feedback</button>';

/** The final scores. In an email from someone who gave no name, nobody's name is included. */
function scores(s, me, named) {
  const kind = (p, i) => (i === me ? 'This player' : p.kind === 'bot' ? 'Computer' : 'Friend');
  const who = (p, i) => (named ? `${p.name}${p.kind === 'bot' ? ' (computer)' : ''}` : kind(p, i));
  return s.result.ranking.map((i, k) => {
    const p = s.players[i];
    return `${k + 1}. ${who(p, i)}${p.home ? `, ${RULER_BY_HOME[p.home].name}` : ''}: ${p.points}`;
  }).join('\n');
}
/** The questions that were answered, as [question, answer] pairs. */
const answered = (a) => [['Overall', a.rating], ...QUESTIONS.map(([k, q]) => [q, a[k]?.trim()])].filter(([, v]) => v);

/** The feedback as one message, to share or copy. */
export function feedbackText(s, me, a) {
  return ['My feedback on Ashurbanipal’s world', ...answered(a).map(([q, v]) => (q === 'Overall' ? `${q}: ${v}` : `${q}\n${v}`)), ...(s ? [`Result\n${scores(s, me, true)}`] : [])].join('\n\n');
}
/** The feedback as the fields of an email. */
export function feedbackEmail(s, me, a) {
  const name = a.name?.trim();
  return { subject: `Game feedback${a.rating ? `: ${a.rating}` : ''}`, From: name || 'No name given', ...Object.fromEntries(answered(a)), ...(s ? { Result: scores(s, me, Boolean(name)) } : {}) };
}

async function email(fields) {
  try {
    const r = await fetch(SERVICE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: KEY, ...fields }),
      signal: AbortSignal.timeout(20000),
    });
    return r.ok && (await r.json()).success === true;
  } catch {
    return false;
  }
}

const close = () => document.getElementById('feedback-over')?.remove();
const passOn = () => (canShare() ? 'Send it as a message' : 'Copy it');
function open(s, me, h) {
  close();
  const sent = sentFor === about(s);
  const note = emailed()
    ? `Your answers ${s ? 'and the final scores ' : ''}are emailed to the game’s designer by Web3Forms, which keeps a copy and may record your IP address.`
    : `${canShare() ? 'Choose WhatsApp, or however you like to chat, and send it to whoever invited you.' : 'This copies your feedback, ready to paste into a message to whoever invited you.'}${s ? ' The final scores are added for you.' : ''}`;
  const label = emailed() ? 'Send feedback' : canShare() ? 'Send feedback' : 'Copy feedback';
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="feedback-over"><div class="dialog fb-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-h"><h2 id="fb-h">${s ? 'How was your game?' : 'What do you think of the game?'}</h2>
    ${sent ? '<p>Your feedback has been sent. Thank you!</p><div class="buttons"><button class="primary" id="feedback-close">Close</button></div>' : `<form id="feedback-form" class="stack-form">
      <fieldset><legend>Overall</legend>${RATINGS.map((r) => `<label><input type="radio" name="rating" value="${r}" ${draft.rating === r ? 'checked' : ''}><span>${r}</span></label>`).join('')}</fieldset>
      ${QUESTIONS.map(([k, q]) => `<label>${q}<textarea name="${k}" rows="2" maxlength="1500">${h.esc(draft[k])}</textarea></label>`).join('')}
      ${emailed() ? `<label>Your name, if you’d like to give it<input name="name" value="${h.esc(draft.name)}" maxlength="40" autocomplete="off"></label>` : ''}
      <p class="muted small">${note}</p>
      <div id="fb-said" role="status"></div>
      <div class="buttons"><button class="primary" type="submit">${label}</button><button type="button" id="feedback-close">Close</button></div>
    </form>`}</div></div>`);
  const form = document.getElementById('feedback-form');
  if (!form) return;
  const said = document.getElementById('fb-said');
  const pass = async () => {
    const text = feedbackText(s, me, draft);
    const how = await shareText(text);
    if (how === 'failed') {
      said.innerHTML = 'Copy this message and send it to whoever invited you:<textarea readonly rows="8"></textarea>';
      said.querySelector('textarea').value = text;
      said.querySelector('textarea').select();
    } else said.textContent = { shared: 'Thank you!', copied: 'Copied. Now paste it into a message to whoever invited you.', cancelled: '' }[how];
  };
  form.addEventListener('input', () => { draft = Object.fromEntries(new FormData(form)); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!emailed()) return pass();
    if (!answered(draft).length) {
      said.textContent = 'Answer at least one question first.';
      return;
    }
    const button = form.querySelector('[type=submit]');
    button.disabled = true;
    button.textContent = 'Sending…';
    said.textContent = '';
    if (await email(feedbackEmail(s, me, draft))) {
      sentFor = about(s);
      draft = {};
      if (form.isConnected) open(s, me, h);
      return;
    }
    button.disabled = false;
    button.textContent = 'Try again';
    said.innerHTML = `It couldn’t be sent. Check your connection and try again, or pass it on to whoever invited you. <button type="button" id="fb-pass">${passOn()}</button>`;
    document.getElementById('fb-pass')?.addEventListener('click', pass);
  });
}

/**
 * `state()` is the game on screen, and `me()` is this player's seat in it.
 * Opening the page with ?feedback in its address shows the form at once, for anyone who hasn't finished a game.
 */
export function installFeedback(state, me, h) {
  document.addEventListener('click', (e) => {
    const s = state();
    if (e.target.closest('#feedback') && s?.result) open(s, me(), h);
    else if (e.target.id === 'feedback-over' || e.target.id === 'feedback-close') close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  if (new URLSearchParams(location.search).has('feedback')) open(null, null, h);
}
