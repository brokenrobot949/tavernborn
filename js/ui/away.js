// The "While you were away" card, built from the events `advance` returned for the gap. Three parts: what
// mattered most (four headlines at most, with the XP, gold, and tasks under them), what is waiting for the
// player (each a button that goes there), and the whole list folded away.

import { PLACE_BY_ID, RENOWN_RANKS } from '../../data/places.js';
import { tierName } from '../streak.js';
import { REGION_BY_ID } from '../../data/regions.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { foeName } from '../tasks.js';
import { pending } from '../skills.js';
import { TIERS } from '../../data/items.js';
import { el, num, duration } from './dom.js';
import { icon } from './icons.js';
import { DEED_BY_ID } from '../../data/deeds.js';
import { SITE_BY_ID } from '../../data/sites.js';
import { WORK_BY_ID } from '../../data/house.js';

const many = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`;
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const MOST = 4; // headlines
const BACK_TO = { roam: 'roaming', quest: 'the quest board' };

// What mattered, the most important first: [icon, words, a rarity's colour if it is a piece of gear].
function headlines(s, hero, { places, dungeons, names }) {
  const best = [...s.upgrades].sort((a, b) => b.tier - a.tier)[0];
  const all = [
    s.levels.length ? ['up', `Reached level ${hero.level}${s.levels.length > 1 ? `, ${s.levels.length} levels up` : ''}`] : null,
    s.opened.length ? ['flag', `Cleared ${dungeons(s.clears)} and opened the road to ${places(s.opened)}`]
      : s.clears.length ? ['door', `Cleared ${dungeons(s.clears)}${s.clears.length > 1 ? `, ${many(s.clears.length, 'run')}` : ''}`] : null,
    s.paragon.length ? ['crown', `Reached Paragon rank ${Math.max(...s.paragon)}`] : null,
    s.built.length ? ['hammer', `Paid off ${s.built.map((id) => WORK_BY_ID[id].name.toLowerCase()).join(' and ')} at the tavern`] : null,
    best && best.tier >= 3 ? ['trinket', `Now wearing ${best.name}, ${TIERS[best.tier].name}`, TIERS[best.tier].color] : null,
    s.feats.length ? ['star', `Earned ${s.feats.length === 1 ? 'a Feat' : many(s.feats.length, 'Feat')}, and a skill point with ${s.feats.length === 1 ? 'it' : 'each'}`] : null,
    s.quests.length ? ['scroll', s.quests.length === 1 ? `Finished ${s.quests[0]}` : `Finished ${many(s.quests.length, 'story quest')}`] : null,
    s.renown.length ? ['medal', `${RENOWN_RANKS[s.renown.at(-1).region][s.renown.at(-1).rank - 1]} in ${places([s.renown.at(-1).region])}`] : null,
    s.deeds.length ? ['medal', `A deed done: ${list(s.deeds.map((id) => DEED_BY_ID[id]?.name).filter(Boolean).slice(0, 2))}`] : null,
    s.sites.length ? ['flag', `Cleared ${list([...new Set(s.sites)].map((id) => SITE_BY_ID[id]?.name).filter(Boolean).slice(0, 2))}`] : null,
    s.riftFloors ? ['vortex', `${many(s.riftFloors, 'floor')} of the Planar Rifts cleared`] : null,
    s.arrived.length && !s.opened.length ? ['boots', `Walked to ${places(s.arrived.slice(-1))}`] : null,
    s.rares.length ? ['eye', s.rares.length === 1 ? `Beat a rare one: ${names(s.rares)}` : `Beat ${many(s.rares.length, 'rare monster')}`] : null,
    s.places.length ? ['compass', `Found ${s.places.length === 1 ? PLACE_BY_ID[s.places[0]]?.name : many(s.places.length, 'place')} while exploring`] : null,
    best && best.tier < 3 ? ['trinket', `Now wearing ${best.name}, ${TIERS[best.tier].name}`, TIERS[best.tier].color] : null,
    s.oddJobs ? ['scroll', `Finished ${many(s.oddJobs, 'odd job')}`] : null,
  ].filter(Boolean);
  // Knockouts always have a line, and so does an order that has changed: the hero is not where they were left.
  const news = [
    s.confidence.length ? ['eye', `Beaten three times running in ${dungeons(s.confidence)}, and roaming to recover confidence`]
      : s.order ? ['signpost', `Done delving, and back to ${BACK_TO[s.order]} as ordered`] : null,
    s.knockouts ? ['skull', `Knocked out ${s.knockouts === 1 ? 'once' : s.knockouts === 2 ? 'twice' : `${num(s.knockouts)} times`}, by ${names(s.knockedOutBy.slice(-1))}${s.knockouts > 1 ? ' most recently' : ''}`] : null,
  ].filter(Boolean);
  const top = [...all.slice(0, MOST - news.length), ...news];
  return top.length ? top : [['swords', 'A quiet stretch, with nothing to report but work']];
}

export function showAway(root, { seconds, summary: s, hero, open = () => {}, copyDue = false }) {
  root.querySelector('.overlay')?.remove();
  const SOURCES = { roam: 'the road', quest: 'a quest', delve: 'a dungeon', boss: 'a dungeon boss' };
  const names = (ids) => [...new Set(ids)].map((id) => foeName(id) ?? SOURCES[id] ?? id).join(', ');
  const places = (ids) => [...new Set(ids)].map((id) => REGION_BY_ID[id].name).join(', ');
  const dungeons = (ids) => [...new Set(ids)].map((id) => DUNGEONS[id]?.name ?? SITE_BY_ID[id]?.name).filter(Boolean).join(', ');
  const item = (label, value) => el('li', {}, el('span', { textContent: label }), el('span', { textContent: value }));
  const waiting = pending(hero);
  // Loot: how much turned up, and the best of what went on (the rarest first, three at most).
  const worn = [...s.upgrades].sort((a, b) => b.tier - a.tier);
  const best = worn.slice(0, 3).map((u) => `${u.name} (${TIERS[u.tier].name})`).join(', ') + (worn.length > 3 ? `, and ${worn.length - 3} more` : '');
  const rows = [
    s.levels.length ? item('Levels gained', `${s.levels.length} (now level ${hero.level})`) : item('Level', `${hero.level}, no change`),
    item('Tasks finished', num(s.tasks)),
    item('XP earned', '+' + num(s.xp)),
    item('Gold', (s.gold >= 0 ? '+' : '') + num(s.gold) + ' gp'),
    s.aside ? item('Put aside for the tavern', `${num(s.aside)} gp of it`) : null,
    s.built.length ? item('Built at the tavern', s.built.map((id) => WORK_BY_ID[id].name).join(', ')) : null,
    item('Natural 20s', num(s.natural20s)),
    item('Natural 1s', num(s.natural1s)),
    s.quests.length ? item('Story quests finished', s.quests.length <= 2 ? s.quests.join(', ') : num(s.quests.length)) : null,
    s.oddJobs ? item('Odd jobs done', num(s.oddJobs)) : null,
    s.errands.length ? item('Errands run', s.errands.join(', ')) : null,
    s.feats.length ? item('Feats earned', `${s.feats.length} (a bonus skill point each)`) : null,
    s.clears.length ? item('Dungeons cleared', `${s.clears.length} (${dungeons(s.clears)})`) : null,
    s.chapters.length ? item('Story', `Chapter ${s.chapters.join(' and ')} recovered`) : null,
    s.opened.length ? item('Roads opened', places(s.opened)) : null,
    s.arrived.length ? item('Travelled to', places(s.arrived.slice(-1))) : null,
    item('Knockouts', s.knockouts ? `${s.knockouts} (${names(s.knockedOutBy)})` : 'None'),
    s.runsLost ? item('Dungeon runs lost', num(s.runsLost)) : null,
    s.order ? item('Order carried out', `Done delving; back to ${BACK_TO[s.order]}`) : null,
    s.confidence.length ? item('Change of plan', `Roaming to rebuild confidence after ${dungeons(s.confidence)}`) : null,
    s.found ? item('Gear found', `${num(s.found)} piece${s.found === 1 ? '' : 's'}, ${worn.length} better than what was worn`) : item('Gear found', 'None'),
    worn.length ? item('Now wearing', best) : null,
    s.sealed ? item('Sealed finds', `${num(s.sealed)}${s.openedAlone ? `; ${num(s.openedAlone)} opened by ${hero.name} along the way` : ''}`) : null,
    s.found ? item('Sold', `${num(s.soldFor)} gp for the rest`) : null,
    s.potions ? item('Potions drunk', num(s.potions)) : null,
    s.newMonsters.length ? item('New in the Bestiary', names(s.newMonsters)) : null,
    s.rares.length ? item('Rare monsters beaten', `${s.rares.length} (${names(s.rares)})`) : null,
    s.mastery ? item('Mastery ranks earned', num(s.mastery)) : null,
    s.sites.length ? item('Lesser delves cleared', `${s.sites.length} (${[...new Set(s.sites)].map((id) => SITE_BY_ID[id]?.name).filter(Boolean).join(', ')})`) : null,
    s.bounties ? item('Bounties done', num(s.bounties)) : null,
    s.places.length ? item('Places found exploring', `${s.places.length} (${s.places.map((id) => PLACE_BY_ID[id]?.name).filter(Boolean).join(', ')})`) : null,
    s.mapped.length ? item('Mapped from end to end', s.mapped.map((id) => REGION_BY_ID[id]?.name).filter(Boolean).join(', ')) : null,
    s.placeJobs.length ? item('Found jobs done', s.placeJobs.join(', ')) : null,
    s.renown.length ? item('Renown', s.renown.map((r) => `${RENOWN_RANKS[r.region][r.rank - 1]} (${REGION_BY_ID[r.region].name})`).join(', ')) : null,
    item('Streak', `${num(hero.streak?.n ?? 0)} rolls now${s.streakTop ? `; reached ${tierName(s.streakTop)}` : ''}${s.streakEnded ? `; one of ${num(s.streakEnded)} ended` : ''}`),
    hero.bounty ? item('Bounty in hand', `${hero.bounty.title}, ${Math.min(hero.bounty.have, hero.bounty.need)} of ${hero.bounty.need}`) : null,
    s.riftFloors ? item('Rift floors cleared', `${num(s.riftFloors)} (deepest ever: floor ${hero.stats.riftBest})`) : null,
    s.paragon.length ? item('Paragon', `Rank ${Math.max(...s.paragon)}`) : null,
    s.trophies.length ? item('Trophies won', num(s.trophies.length)) : null,
    s.moves ? item('Signature moves used', num(s.moves)) : null,
    s.choicesAlone ? item('Decided alone on the road', `${num(s.choicesAlone)} time${s.choicesAlone === 1 ? '' : 's'}`) : null,
    s.deeds.length ? item('Deeds done', s.deeds.map((id) => DEED_BY_ID[id]?.name).filter(Boolean).join(', ')) : null,
  ];
  // What needs the player: a button each, that goes straight there.
  const waits = [
    hero.choice ? ['signpost', 'A choice on the road', 'hero'] : null,
    hero.parcels?.length ? ['chest', many(hero.parcels.length, 'find') + ' to open', 'hero'] : null,
    waiting.subclass ? ['crown', 'A subclass to choose', 'skills', 'subclass'] : null,
    waiting.points ? ['book', many(waiting.points, 'skill point') + ' to spend', 'skills', 'tree'] : null,
    waiting.abilities ? ['up', many(waiting.abilities, 'ability point') + ' to place', 'skills', 'abilities'] : null,
    copyDue ? ['scroll', 'A copy of the save to make', 'tavern', 'settings'] : null,
  ].filter(Boolean);
  const card = el('div', { className: 'panel card away' });
  const overlay = el('div', { className: 'overlay', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'away-title' } }, card);
  const close = el('button', { className: 'btn primary', type: 'button', textContent: 'Carry on', onclick: () => overlay.remove() });
  const tile = (value, label) => el('div', { className: 'away-tile' }, el('strong', { textContent: value }), el('span', { textContent: label }));
  card.append(
    el('div', {},
      el('h2', { id: 'away-title', textContent: 'While you were away' }),
      el('p', { className: 'hint', textContent: `${hero.name} carried on without you for ${duration(seconds)}.` })),
    el('ul', { className: 'away-news' }, ...headlines(s, hero, { places, dungeons, names }).map(([glyph, words, color]) => {
      const li = el('li', { className: glyph === 'skull' ? 'bad' : '' }, icon(glyph), el('span', { textContent: words }));
      if (color) li.style.setProperty('--tier', color);
      return li;
    })),
    el('div', { className: 'away-tiles' }, tile('+' + num(s.xp), 'XP'), tile((s.gold >= 0 ? '+' : '') + num(s.gold), 'gold'), tile(num(s.tasks), s.tasks === 1 ? 'task' : 'tasks')),
    ...(waits.length ? [el('div', { className: 'away-waits' }, el('h3', { textContent: 'Waiting for you' }),
      ...waits.map(([glyph, words, tab, section]) => el('button', { className: 'away-wait', type: 'button', onclick: () => { overlay.remove(); open(tab, section); } }, icon(glyph), el('span', { textContent: words }), el('i', { className: 'log-go', attrs: { 'aria-hidden': 'true' } }))))] : []),
    el('details', { className: 'away-all' }, el('summary', { textContent: 'Everything that happened' }), el('ul', { className: 'stats' }, ...rows.filter(Boolean))),
    close);
  root.append(overlay);
  close.focus({ preventScroll: true }); // the card opens at its title, not at its button
}
