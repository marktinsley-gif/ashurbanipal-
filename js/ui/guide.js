// A one-page picture guide to a turn, for new players. Opens over the game from the title bar.
import { REGIONS } from '../data/map.js';
import { sceneArt } from './art.js';
import { regionDie } from './panels.js';

const step = (n, title, body) => `<section class="gd-step"><span class="gd-n">${n}</span><div><h3>${title}</h3>${body}</div></section>`;
const act = (art, name, text) => `<li>${sceneArt(art)}<b>${name}</b><span>${text}</span></li>`;
const pair = (a, good, b, region, art) => `<div class="gd-pair">${regionDie(a, 40)}${regionDie(b, 40)}<span>${good}<small>in ${region}</small></span>${sceneArt(art)}</div>`;
const NAMES = REGIONS.map((r) => r.name);

export const guide = (st) => `<div class="overlay gd-over" id="guide"><div class="dialog guide" role="dialog" aria-modal="true" aria-label="How a turn works">
  <h2>How a turn works</h2>
  ${step(1, 'Roll your dice', `<p>You roll ${st.dice} dice and add the shared die from the player before you.</p><div class="gd-dice">${[3, 5, 1, 6].slice(0, st.dice).map((v) => regionDie(v, 40)).join('')}<i>+</i><span class="gd-shared">${regionDie(2, 40)}</span></div>`)}
  ${step(2, 'Pair them up', `<p>Every number is both a building and a region, so two dice can be read two ways.</p><div class="gd-pairs">${pair(3, 'Farm', 5, NAMES[4], 'G')}<em>or</em>${pair(5, 'Copper mine', 3, NAMES[2], 'P')}</div>`)}
  ${step(3, 'Take two actions, with two dice each', `<ul class="gd-acts">${[
    act('I', 'Build', 'your next level of that building, in that region'),
    act('road', 'Connect', 'a road or route touching that region'),
    act('produce', 'Produce', 'everyone’s buildings there sell their goods'),
    act('develop', 'Develop', 'skip a level of each building, for iron'),
    act('income', 'Take silver', `${st.incomeAction} silver, with any two dice`),
  ].join('')}</ul>`)}
  ${step(4, 'Hand one die on', '<p>Choose one unused die. It becomes the next player’s shared die.</p>')}
  <h3 class="gd-score">Where points come from</h3>
  <ul class="gd-points"><li><b>Majorities</b><span>Have the most buildings in the two regions that score at the end of each era.</span></li><li><b>Buildings</b><span>Each one scores as soon as you build it.</span></li><li><b>Tolls</b><span>Other players give you points when they use your roads and routes.</span></li><li><b>Longest route</b><span>Scores once, at the end of the game.</span></li><li><b>Tiles</b><span>Complete a row of all six buildings to take a technology tile. Some give points.</span></li></ul>
  <button class="primary" id="guide-close">Close</button></div></div>`;
export const closeGuide = () => document.getElementById('guide')?.remove();
/** The guide sits outside the part of the page that is redrawn, so other players' moves don't close it. */
export function openGuide(st) {
  closeGuide();
  document.body.insertAdjacentHTML('beforeend', guide(st));
  document.getElementById('guide-close').focus();
}
export function installGuide(settings) {
  document.addEventListener('click', (e) => {
    if (e.target.closest('#open-guide')) openGuide(settings());
    else if (e.target.id === 'guide' || e.target.id === 'guide-close') closeGuide();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeGuide(); });
}
