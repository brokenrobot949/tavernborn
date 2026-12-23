// Legacy screens (Phase 6): the one-time retirement card at level 20, and Hall of Legends
// portraits. A portrait is redrawn from the look data kept when the hero retired (`portraitOf` in
// js/tavern.js), so it shows the sprite exactly as it was: gear, emblem, wisp, and glow.
// Every way of retiring ends at one more card, which asks whether the purse stays with the tavern (js/house.js).

import { RETIRE_OFFER } from '../../data/tavern.js';
import { heroLook, drawStill } from '../sprite.js';
import { WORKS, WORK_BY_ID } from '../../data/house.js';
import { houseOf, allBuilt, isBuilt, leftToPay } from '../house.js';
import { el, num } from './dom.js';

const fill = (text, hero) => text.replace(/\{name\}/g, hero.name);

export function drawPortrait(canvas, look, scale = 2) {
  return drawStill(canvas, heroLook(look), { facing: 'down', scale }).catch((err) => console.warn('Could not draw a portrait', err));
}

// The last question before a hero retires: does the purse stay? `onRetire(leave)` retires them.
export function showPurseCard(root, state, hero, onRetire) {
  root.querySelector('.overlay.purse-card')?.remove();
  const gold = Math.floor(hero.gold);
  const work = WORK_BY_ID[houseOf(state).now];
  const over = work ? gold - leftToPay(state, work.id) : 0;
  const last = work && WORKS.every((w) => w === work || isBuilt(state, w.id)); // the only thing left to build
  const goes = allBuilt(state) ? 'Everything at the tavern is built, so it buys rounds for the house until it runs out.'
    : work ? `It goes to ${work.name.replace(/^The /, 'the ')}${over > 0 ? `, and the ${num(over)} gp left over ${last ? 'buys rounds for the house' : 'waits in the tin behind the bar'}` : ''}.`
      : 'Nothing is being built at the moment, so it waits in the tin behind the bar for whatever is built next.';
  const close = () => { overlay.remove(); before?.focus?.({ preventScroll: true }); };
  const before = document.activeElement;
  const go = (label, leave, cls) => el('button', { className: cls, type: 'button', textContent: label, onclick: () => { close(); onRetire(leave); } });
  const overlay = el('div', { className: 'overlay purse-card', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'purse-title' } },
    el('div', { className: 'panel card' },
      el('h2', { id: 'purse-title', textContent: `Retire ${hero.name}` }),
      el('p', { textContent: `${hero.name} goes to the Hall of Legends for good. This cannot be undone.` }),
      ...(gold > 0 ? [
        el('p', { textContent: `There is ${num(gold)} gp in the purse. It can stay with the tavern, or go with ${hero.name}.` }),
        el('p', { className: 'hint', textContent: goes }),
        go(`Retire, and leave ${num(gold)} gp`, true, 'btn primary'),
        go('Retire, and take the purse', false, 'btn'),
      ] : [go('Retire to the Hall', false, 'btn primary')]),
      el('button', { className: 'btn', type: 'button', textContent: 'Not yet', onclick: close })));
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  overlay.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  root.append(overlay);
  overlay.querySelector('button').focus();
}

// The card shown once when a hero reaches level 20. `onRetire` goes on to the card above; `onKeep` closes it.
export function showRetireOffer(root, hero, { onRetire, onKeep }) {
  root.querySelector('.overlay.retire-offer')?.remove();
  const portrait = el('canvas', { className: 'portrait', attrs: { 'aria-label': `${hero.name}, as they are now` } });
  const keep = el('button', { className: 'btn', type: 'button', textContent: 'Keep adventuring' });
  const go = el('button', { className: 'btn primary', type: 'button', textContent: 'Retire to the Hall', onclick: () => { overlay.remove(); onRetire?.(); } });
  const overlay = el('div', { className: 'overlay retire-offer', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'retire-title' } },
    el('div', { className: 'panel card chapter-card' },
      el('p', { className: 'chapter-kicker', textContent: 'The Wobbly Griffin' }),
      el('h2', { id: 'retire-title', textContent: `${hero.name}, ${RETIRE_OFFER.title}` }),
      el('div', { className: 'portrait-frame' }, portrait),
      ...RETIRE_OFFER.text.map((p) => el('p', { className: 'chapter-text', textContent: fill(p, hero) })),
      el('div', { className: 'row card-actions' }, keep, go)));
  keep.onclick = () => { overlay.remove(); onKeep?.(); };
  root.append(overlay);
  return portrait;
}
