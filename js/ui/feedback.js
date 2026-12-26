// Feedback at the end of a game. The site has no server to send it to, so the player's answers and the result
// become a message, which they pass on to whoever invited them.
import { RULER_BY_HOME } from '../data/rulers.js';
import { canShare, shareText } from './share.js';

const RATINGS = ['Not for me', 'It was OK', 'I liked it', 'I loved it'];
const QUESTIONS = [
  ['best', 'What did you enjoy most?'],
  ['worst', 'What was confusing, slow or annoying?'],
  ['more', 'Anything else?'],
];
let draft = {}; // kept while the page is open, so closing the form loses nothing

export const feedbackButton = () => '<button id="feedback">Give feedback</button>';

/** The message: only the questions that were answered, then the result. */
export function feedbackText(s, answers) {
  const parts = ['My feedback on Ashurbanipal’s world'];
  if (answers.rating) parts.push(`Overall: ${answers.rating}`);
  for (const [k, q] of QUESTIONS) if (answers[k]?.trim()) parts.push(`${q}\n${answers[k].trim()}`);
  const who = (p) => (p.kind === 'bot' ? `${p.name} (computer)` : p.name);
  const lines = s.result.ranking.map((i, k) => `${k + 1}. ${who(s.players[i])}${s.players[i].home ? `, ${RULER_BY_HOME[s.players[i].home].name}` : ''}: ${s.players[i].points}`);
  parts.push(`Result\n${lines.join('\n')}`);
  return parts.join('\n\n');
}

const close = () => document.getElementById('feedback-over')?.remove();
function open(s, h) {
  close();
  document.body.insertAdjacentHTML('beforeend', `<div class="overlay" id="feedback-over"><div class="dialog fb-dialog" role="dialog" aria-modal="true" aria-labelledby="fb-h"><h2 id="fb-h">How was your game?</h2>
    <form id="feedback-form" class="stack-form">
      <fieldset><legend>Overall</legend>${RATINGS.map((r) => `<label><input type="radio" name="rating" value="${r}" ${draft.rating === r ? 'checked' : ''}><span>${r}</span></label>`).join('')}</fieldset>
      ${QUESTIONS.map(([k, q]) => `<label>${q}<textarea name="${k}" rows="2" maxlength="1500">${h.esc(draft[k])}</textarea></label>`).join('')}
      <p class="muted">${canShare() ? 'Choose WhatsApp, or however you like to chat, and send it to whoever invited you.' : 'This copies your feedback, ready to paste into a message to whoever invited you.'} The final scores are added for you.</p>
      <p id="fb-said" role="status"></p>
      <div class="buttons"><button class="primary" type="submit">${canShare() ? 'Send feedback' : 'Copy feedback'}</button><button type="button" id="feedback-close">Close</button></div>
    </form></div></div>`);
  const form = document.getElementById('feedback-form');
  form.addEventListener('input', () => { draft = Object.fromEntries(new FormData(form)); });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = feedbackText(s, draft);
    const how = await shareText(text);
    const said = document.getElementById('fb-said');
    if (!said) return;
    if (how === 'failed') {
      said.innerHTML = 'Copy this message and send it to whoever invited you:<textarea readonly rows="8"></textarea>';
      said.querySelector('textarea').value = text;
      said.querySelector('textarea').select();
    } else said.textContent = { shared: 'Thank you!', copied: 'Copied. Now paste it into a message to whoever invited you.', cancelled: '' }[how];
  });
}

export function installFeedback(state, h) {
  document.addEventListener('click', (e) => {
    const s = state();
    if (e.target.closest('#feedback') && s?.result) open(s, h);
    else if (e.target.id === 'feedback-over' || e.target.id === 'feedback-close') close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}
