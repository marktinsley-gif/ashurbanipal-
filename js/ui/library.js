// The technology tiles as clay tablets on the shelves of Ashurbanipal's library.
import { TECHS, TECH_BY_ID, TECH_GROUPS } from '../engine/techs.js';
import { emblem } from './panels.js';

/** Every tablet you may take, and a gap with the owner's mark where one has gone. */
export function library(s, options, title, h) {
  const owner = (id) => s.players.findIndex((p) => p.techs.includes(id));
  const shelves = TECH_GROUPS.filter((g) => options.some((id) => TECH_BY_ID[id].group === g.id)).map((g) => {
    const tablets = TECHS.filter((t) => t.group === g.id).map((t) => {
      if (options.includes(t.id)) return `<button class="tablet" data-tech="${t.id}">${emblem(t.id)}<b>${t.name}</b><span>${t.text}</span></button>`;
      const i = owner(t.id);
      return `<div class="tablet gone"><b>${t.name}</b>${i < 0 ? '' : `<span>${h.pchip(i)} ${h.esc(s.players[i].name)}</span>`}</div>`;
    }).join('');
    return `<h3>${h.esc(g.name)}</h3><div class="shelf n${TECHS.filter((t) => t.group === g.id).length}">${tablets}</div>`;
  }).join('');
  return `<section class="turn library"><h2>The library of Ashurbanipal</h2><p class="muted">${title}</p>${shelves}</section>`;
}
