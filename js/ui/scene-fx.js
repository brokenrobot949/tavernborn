// What happens on top of the Hero tab's scene besides the hero: which kind of foe they are fighting
// (drawn in js/ui/foes.js), dice that rise when a roll lands, the level-up burst, the banner on
// arriving in a region, and the weather. All drawn in code; nothing to download.

import { el } from './dom.js';
import { icon } from './icons.js';
export { weatherFor } from '../world.js';

// Which shape a foe takes, from its name.
const SHAPE_RULES = [
  [/dragon|drake|vexaldrith|salamander/i, 'dragon'], [/spider|scorpion/i, 'spider'], [/eyes|voice/i, 'eye'],
  [/\bhen\b|heron|\bowl\b/i, 'bird'], [/badger|stag/i, 'beast'], [/leaf-fall/i, 'tree'], [/grubb/i, 'small'],
  [/wisp|elemental|dust devil/i, 'flame'], [/ooze|bog|leech|mimic/i, 'blob'],
  [/oak|scarecrow|bramble|stalactite|toadstool|myconid/i, 'tree'],
  [/owlbear|boar|wolf|mule|goat|camel|sphinx/i, 'beast'], [/goose|gull|harpy/i, 'bird'], [/\brat\b|crab/i, 'critter'],
  [/ogre|giant|troll|guardian|tide-reeve|seneschal|hekmet/i, 'big'], [/goblin|sprite/i, 'small'],
];
export function shapeFor(name) {
  for (const [re, shape] of SHAPE_RULES) if (re.test(name)) return shape;
  return 'humanoid';
}
// A steady pick from a list for a piece of text (a quest step has no named foe).
export const pickBy = (text, list) => list[[...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length];

// A roll rising from the fight: the die, coloured by how it went, and what it paid or cost.
export function popRoll(layer, e, delay = 0) {
  const r = e.roll;
  const gains = [];
  if (e.xp) gains.push(el('span', { className: 'pop-xp', textContent: `+${Math.round(e.xp)} XP` }));
  if (e.gold) gains.push(el('span', { className: 'pop-gold', textContent: `+${Math.round(e.gold)} gp` }));
  if (e.damage) gains.push(el('span', { className: 'pop-hurt', textContent: `-${Math.round(e.damage)} HP` }));
  const pop = el('div', { className: `pop o-${r.outcome}` },
    el('span', { className: 'pop-die' }, icon('d20'), el('strong', { textContent: String(r.die) })),
    r.outcome === 'crit' ? el('span', { className: 'pop-word', textContent: 'Natural 20' }) : r.outcome === 'fumble' ? el('span', { className: 'pop-word', textContent: 'Natural 1' }) : null,
    gains.length ? el('span', { className: 'pop-gains' }, ...gains) : null);
  pop.style.animationDelay = `${delay}ms`;
  layer.append(pop);
  setTimeout(() => pop.remove(), 2200 + delay);
}

// A signature move fired, seen live: its name on a small ribbon over the hero, in its branch's colour
// (`kind`: might, guard, fortune), rising and fading like the dice.
export function movePop(layer, name, kind, delay = 0) {
  const pop = el('div', { className: `move-pop k-${kind}` }, icon('spark'), el('strong', { textContent: name }));
  pop.style.animationDelay = `${delay}ms`;
  layer.append(pop);
  setTimeout(() => pop.remove(), 2400 + delay);
}

// The level-up burst: gold rays on `back` (a layer behind the hero) and a banner on `layer`.
export function burst(layer, back, title, sub) {
  layer.querySelector('.burst')?.remove();
  back.querySelector('.burst')?.remove();
  const rays = el('div', { className: 'burst' }, el('div', { className: 'rays' }));
  const b = el('div', { className: 'burst' },
    el('div', { className: 'burst-banner' }, el('strong', { textContent: title }), sub ? el('span', { textContent: sub }) : null));
  back.append(rays);
  layer.append(b);
  setTimeout(() => { b.remove(); rays.remove(); }, 3200);
}

// The banner on arriving in a region.
export function arrival(layer, name, sub) {
  layer.querySelector('.arrival')?.remove();
  const b = el('div', { className: 'arrival' }, el('small', { textContent: 'Arriving in' }), el('strong', { textContent: name }), el('span', { textContent: sub }));
  layer.append(b);
  setTimeout(() => b.remove(), 4200);
}

// (The weather itself, `weatherFor`, is in js/world.js: the rules read it too, for the elusive beasts.)

// A rare monster turning up, seen live: its name in a banner.
export function rareBanner(layer, name, elusive) {
  layer.querySelector('.rare-banner')?.remove();
  const b = el('div', { className: 'arrival rare-banner' }, el('small', { textContent: elusive ? 'An elusive beast' : 'A rare one' }), el('strong', { textContent: name }), el('span', { textContent: 'is on the road' }));
  layer.append(b);
  setTimeout(() => b.remove(), 3600);
}

// ----- after Phase 7: bosses, loot arriving, healing, and a foe going down -----

// A boss arriving: its name in a banner, as a region's is on arrival.
export function bossEntrance(layer, name) {
  layer.querySelector('.boss-banner')?.remove();
  const b = el('div', { className: 'arrival boss-banner' }, el('small', { textContent: 'At the bottom of the dungeon' }), el('strong', { textContent: name }), el('span', { textContent: 'stirs' }));
  layer.append(b);
  setTimeout(() => b.remove(), 3600);
}

// Gear found: a chest by the foe springs open and the piece, in its rarity's colour, flies to the
// hero. Very Rare and Legendary come down in a beam of light first. `back` is behind the hero. A sealed
// find (`sealed`, with the icon of its wrapping) is gold whatever is inside.
const TIER_COLORS = ['#b8b0a0', '#4caf50', '#3d8bff', '#b05cff', '#ff8000'];
export function lootDrop(layer, back, e, delay = 0) {
  const color = e.sealed ? '#e0b040' : TIER_COLORS[e.tier] ?? TIER_COLORS[0];
  const node = el('div', { className: 'loot-drop ' + (e.sealed ? 'sealed' : 't' + e.tier) },
    el('span', { className: 'chest' }, el('i', { className: 'lid' })),
    el('span', { className: 'piece' }, icon(e.icon ?? e.slot)));
  node.style.setProperty('--tier', color);
  node.style.animationDelay = `${delay}ms`;
  for (const k of node.querySelectorAll('.lid, .piece')) k.style.animationDelay = `${delay}ms`;
  layer.append(node);
  let beam = null;
  if (e.tier >= 3) {
    beam = el('div', { className: 'loot-beam' + (e.tier >= 4 ? ' legend' : '') });
    beam.style.setProperty('--tier', color);
    beam.style.animationDelay = `${delay}ms`;
    back.append(beam);
  }
  setTimeout(() => { node.remove(); beam?.remove(); }, 2600 + delay);
}

// Hit points coming back: a soft glow rising round the hero, gold for a Cleric and green otherwise.
export function healGlow(layer, cls) {
  layer.querySelector('.heal-glow')?.remove();
  const g = el('div', { className: 'heal-glow' + (cls === 'cleric' ? ' holy' : '') }, el('i'), el('i'), el('i'), el('i'));
  layer.append(g);
  setTimeout(() => g.remove(), 1800);
}

// A foe beaten, seen live: a copy of it, with an empty bar, sinks and fades where it stood while the
// scene moves on. `foe` is the scene's foe box; nothing is shown if it is empty.
export function defeatGhost(scene, foe, bar) {
  const src = foe.querySelector('canvas');
  if (!src) return;
  bar.style.width = '0%';
  const copy = document.createElement('canvas');
  copy.width = src.width;
  copy.height = src.height;
  copy.className = src.className;
  copy.style.width = src.style.width;
  copy.getContext('2d').drawImage(src, 0, 0);
  const ghost = el('div', { className: foe.className.replace(/\b(flinch|here)\b/g, '') + ' gone' }, copy);
  scene.append(ghost);
  setTimeout(() => ghost.remove(), 900);
}
