// The reveal card (the gear round): what came out of one sealed find, or of all of them at once. Each
// piece shows its rarity, level, and what it does, and, if it went on, what it replaced and what changed
// in the slot's numbers, line by line. The gear score before and after sits at the top. A piece that
// something better overtook while it waited says so, and what it sold for.

import { TIERS } from '../../data/items.js';
import { GEAR_SLOTS, PARCEL_KINDS, PARCEL_TEXT } from '../../data/loot.js';
import { describe, flavorOf } from '../loot.js';
import { el, num } from './dom.js';
import { icon } from './icons.js';

const SLOT_NAME = Object.fromEntries(GEAR_SLOTS.map((s) => [s.id, s.name]));
const sentence = (text) => text[0].toUpperCase() + text.slice(1) + (text.endsWith('.') ? '' : '.');

function pieceCard(r, i) {
  const tier = TIERS[r.item.tier];
  const flavor = flavorOf(r.item);
  const kids = [
    el('div', { className: 'reveal-head' },
      el('span', { className: 'slot-icon' }, icon(r.slot)),
      el('div', {},
        el('p', { className: 'reveal-slot', textContent: `${PARCEL_KINDS[r.kind]?.name ?? 'Find'}: ${SLOT_NAME[r.slot]}` }),
        el('p', { className: 'reveal-name', textContent: r.item.name }))),
    el('span', { className: 'rarity-chip', textContent: `${tier.name} · Level ${r.item.level}` }),
    r.lucky ? el('p', { className: 'reveal-lucky' }, icon('clover'), el('span', { textContent: PARCEL_TEXT.lucky.replace('{from}', PARCEL_TEXT.from[r.source] ?? 'it') })) : null,
  ];
  if (r.equipped) {
    kids.push(el('p', { className: 'reveal-was', textContent: r.was ? `Replaces ${r.was.name} (${TIERS[r.was.tier].name}, level ${r.was.level}).` : 'The slot was empty.' }));
    if (r.changes.length) {
      kids.push(el('ul', { className: 'reveal-changes' }, ...r.changes.map((c) => el('li', {},
        el('span', { className: 'rc-label', textContent: c.label }),
        el('span', { className: 'rc-from', textContent: c.from }),
        el('span', { className: 'rc-arrow', textContent: '→' }),
        el('strong', { className: 'rc-to' + (c.up ? '' : ' down'), textContent: c.to })))));
    } else kids.push(el('p', { className: 'slot-does', textContent: sentence(describe(r.slot, r.item)) }));
  } else {
    kids.push(el('p', { className: 'reveal-was', textContent: r.kept ? 'Something better went on while it waited, so it goes into the glass case at The Wobbly Griffin.' : `Something better went on while it waited. Sold for ${num(r.gold)} gp.` }));
  }
  if (flavor) kids.push(el('p', { className: 'slot-flavor', textContent: flavor }));
  const card = el('li', { className: `reveal-piece slot-card t${r.item.tier}${r.item.legend ? ' named' : ''}${r.equipped ? '' : ' passed'}` }, ...kids);
  card.style.setProperty('--tier', tier.color);
  card.style.animationDelay = `${Math.min(i, 8) * 120}ms`;
  return card;
}

// Show the card for a list of reveals (from `openParcel` or `openAll`, js/parcels.js).
export function showReveal(root, reveals) {
  const list = reveals.filter(Boolean);
  if (!list.length) return;
  root.querySelector('.overlay')?.remove();
  const before = list[0].before;
  const after = list.at(-1).after;
  const best = Math.max(...list.map((r) => r.item.tier));
  const close = el('button', { className: 'btn primary', type: 'button', textContent: 'Carry on' });
  const worn = list.filter((r) => r.equipped).length;
  const card = el('div', { className: `panel card reveal t${best}` },
    el('h2', { id: 'reveal-title', textContent: list.length === 1 ? 'Opened' : `Opened ${list.length}` }),
    el('div', { className: 'reveal-score' },
      el('span', { className: 'rs-label', textContent: 'Gear score' }),
      el('span', { className: 'rs-from', textContent: num(before) }),
      el('span', { className: 'rc-arrow', textContent: '→' }),
      el('strong', { className: 'rs-to', textContent: num(after) }),
      after > before ? el('span', { className: 'rs-gain', textContent: `+${num(after - before)}` }) : null),
    list.length > 1 ? el('p', { className: 'hint', textContent: `${worn} of ${list.length} went on.` }) : null,
    el('ul', { className: 'reveal-list' }, ...list.map(pieceCard)),
    close);
  card.style.setProperty('--tier', TIERS[best].color);
  const overlay = el('div', { className: 'overlay reveal-overlay', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'reveal-title' } }, card);
  close.onclick = () => overlay.remove();
  overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.remove(); });
  root.append(overlay);
  close.focus({ preventScroll: true });
}
