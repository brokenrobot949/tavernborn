// The smith's section of the Tavern tab (after round five): the eight slots as a grid, and under it the one chosen,
// with what a reforging would change and the enchantment on the slot. Both are paid from the purse of the hero who
// is out, and both ask for a second tap. Rules in js/smith.js.

import { TIERS } from '../../data/items.js';
import { GEAR_SLOTS } from '../../data/loot.js';
import { SMITH_TEXT, ENCHANT_TEXT } from '../../data/tavern.js';
import { describe, pieceLabel } from '../loot.js';
import { reforge, enchant, reforged, enchantOn, slotOfEnchant, forgePrice, enchantPrice, ENCHANT_IDS, SMITH } from '../smith.js';
import { el, num, confirmBtn } from './dom.js';
import { icon } from './icons.js';
import { sfx } from '../audio.js';

const TIMES = ['Not yet reforged', 'Reforged once', 'Reforged twice', 'Reforged three times'];
let chosen = 'weapon'; // the slot on the anvil

// A key for redrawing: what the section shows, and which prices the purse can meet.
export function smithKey(hero) {
  const ep = enchantPrice(hero.level);
  return JSON.stringify([chosen, hero.id, hero.level, hero.gear, hero.enchants, hero.gold >= ep, GEAR_SLOTS.map((s) => hero.gold >= (forgePrice(hero.gear[s.id]) ?? Infinity))]);
}

// One slot in the grid: its picture in its rarity's colour, a pip for each reforging, and a spark if enchanted.
function slotTile(hero, slot, redraw) {
  const item = hero.gear[slot.id];
  const on = enchantOn(hero, slot.id);
  const b = el('button', { type: 'button', className: 'smith-tile', disabled: !item, onclick: () => { chosen = slot.id; redraw(); } },
    icon(slot.id),
    el('span', { className: 'smith-tile-name', textContent: slot.name }),
    el('span', { className: 'pips', attrs: { 'aria-hidden': 'true' } }, ...Array.from({ length: SMITH.forgeMax }, (_, k) => el('i', { className: k < (item?.forge ?? 0) ? 'on' : '' }))),
    on ? el('span', { className: 'smith-spark', attrs: { 'aria-hidden': 'true' } }, icon('spark')) : null);
  b.setAttribute('aria-pressed', String(slot.id === chosen));
  b.setAttribute('aria-label', item ? `${slot.name}: ${item.name}. ${TIMES[item.forge ?? 0]}. ${on ? ENCHANT_TEXT[on].name : 'No enchantment'}.` : `${slot.name}: nothing worn`);
  if (item) b.style.setProperty('--tier', TIERS[item.tier].color);
  return b;
}

// The slot on the anvil: the piece, its reforging, and its enchantment.
function anvil(state, hero, slot, ep, done) {
  const item = hero.gear[slot.id];
  const price = forgePrice(item);
  const on = enchantOn(hero, slot.id);
  const kids = [
    el('div', { className: 'slot-head' }, el('span', { className: 'slot-icon' }, icon(slot.id)), el('span', { className: 'slot-name', textContent: slot.name })),
    el('p', { className: 'slot-item', textContent: item.name }),
    el('span', { className: 'rarity-chip', textContent: pieceLabel(item) }),
    el('h4', { textContent: 'Reforging' }),
    el('p', { className: 'slot-does', textContent: `${TIMES[item.forge ?? 0]}. Now: ${describe(slot.id, item)}.` }),
  ];
  // Reforging: what it would do, and the price.
  if (price == null) kids.push(el('p', { className: 'hint', textContent: 'Brannoc says any more and it would be a different piece.' }));
  else {
    const after = describe(slot.id, reforged(item));
    kids.push(el('p', { className: 'hint', textContent: after === describe(slot.id, item) ? 'Reforged, it would count as a level more, though the numbers would not show it yet.' : `Reforged: ${after}.` }));
    const b = confirmBtn(`Reforge for ${num(price)} gp`, `Tap again: pay ${num(price)} gp`, () => { if (reforge(state, hero, slot.id) != null) { sfx('coins'); done(); } }, 'btn primary');
    b.disabled = hero.gold < price;
    kids.push(el('div', { className: 'row' }, b));
    if (hero.gold < price) kids.push(el('p', { className: 'hint', textContent: `${num(price - hero.gold)} gp short.` }));
  }
  // The enchantment on the slot, and a choice of another.
  kids.push(el('h4', { textContent: 'Enchantment' }),
    el('p', { className: 'slot-ench' }, icon('spark'), el('span', { textContent: on ? `${ENCHANT_TEXT[on].name}: ${ENCHANT_TEXT[on].does}.` : 'None on this slot.' })));
  const pick = el('select', { className: 'pick', attrs: { 'aria-label': `Enchantment for the ${slot.name.toLowerCase()}` } },
    ...ENCHANT_IDS.filter((id) => id !== on).map((id) => {
      const from = slotOfEnchant(hero, id);
      const where = from ? ` (moves it from the ${GEAR_SLOTS.find((s) => s.id === from).name.toLowerCase()})` : '';
      return el('option', { value: id, textContent: `${ENCHANT_TEXT[id].name}: ${ENCHANT_TEXT[id].does}${where}` });
    }));
  const eb = confirmBtn(`${on ? 'Change' : 'Enchant'} for ${num(ep)} gp`, `Tap again: pay ${num(ep)} gp`, () => { if (enchant(state, hero, slot.id, pick.value) != null) { sfx('coins'); done(); } }, 'btn primary');
  eb.disabled = hero.gold < ep;
  kids.push(pick, el('div', { className: 'row' }, eb));
  if (hero.gold < ep) kids.push(el('p', { className: 'hint', textContent: `${num(ep - hero.gold)} gp short.` }));
  const card = el('div', { className: `slot-card smith-card t${item.tier}` }, ...kids);
  card.style.setProperty('--tier', TIERS[item.tier].color);
  return card;
}

// The section's contents. `done` is called after anything is bought, `redraw` when another slot is chosen.
export function smithPanel(state, hero, { done, redraw }) {
  if (!hero.gear[chosen]) chosen = GEAR_SLOTS.find((s) => hero.gear[s.id]).id;
  const ep = enchantPrice(hero.level);
  const used = Object.keys(hero.enchants ?? {}).length;
  return [
    el('h3', {}, icon('hammer'), el('span', { textContent: `The smith, ${SMITH_TEXT.name}` })),
    el('p', { className: 'hint', textContent: `${SMITH_TEXT.about} Paid from the purse of ${hero.name}. ${used} of ${ENCHANT_IDS.length} enchantments in use.` }),
    el('div', { className: 'smith-tiles' }, ...GEAR_SLOTS.map((slot) => slotTile(hero, slot, redraw))),
    anvil(state, hero, GEAR_SLOTS.find((s) => s.id === chosen), ep, done),
    el('details', { className: 'panel how' }, el('summary', { textContent: 'How the smith works' }),
      el('p', { className: 'hint', textContent: SMITH_TEXT.forge }),
      el('p', { className: 'hint', textContent: `${SMITH_TEXT.enchant} An enchantment costs ${num(ep)} gp at level ${hero.level}.` })),
  ];
}
