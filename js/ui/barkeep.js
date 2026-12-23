// The barkeep's word, at the top of the Quests tab: one thing worth doing now, with a button that gives
// the order. It only reads the save and says what other screens already show; the button calls the
// same order functions as the rest of the tab. Nothing is said while the hero is on the road, knocked
// out, or part-way through a dungeon or the Rifts, since any new order would pull them out of it.
//
// A suggestion is { id, text, act }, where `act` is { kind, label, icon } and, by kind:
// 'quest' (order Quest here), 'delve' (with `site`, an id or null for the dungeon), 'travel' (with
// `region`), 'rift' (order the Rifts), or 'board' (open the notice board). `id` changes whenever the
// advice does, so "Not now" can put one suggestion aside for the day without silencing the next.

import { REGIONS, REGION_INDEX } from '../../data/regions.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { QUESTS } from '../../data/quests.js';
import { SITES } from '../../data/sites.js';
import { regionOpen } from '../hero.js';
import { delveTarget, storyReady, storyOpensAt } from '../tasks.js';
import { happeningsOn, dayOf } from '../world.js';
import { canTake } from '../board.js';
import { nextPlaceJob } from '../explore.js';
import { STORY_QUESTS, MAX_LEVEL } from '../rules.js';

const mid = (name) => name.replace(/^The /, 'the ');
const STALE_STORY = 3; // levels past a story quest's own level after which the barkeep stops mentioning it

export function barkeepWord(state, hero, now = new Date()) {
  const t = hero.currentTask;
  if (hero.knockedOutUntil != null || hero.travelTo || hero.returning || hero.delve || hero.rift
    || t?.kind === 'travel' || t?.kind === 'return' || t?.kind === 'tavern') return null;
  const i = REGION_INDEX[hero.region];
  const r = REGIONS[i];
  const news = happeningsOn(now, state);
  const ranToday = (h) => (hero.errands ?? []).includes(`${h.id}-${h.day}`);
  const delvingAt = (place) => hero.focus === 'delve' && delveTarget(hero) === place;
  const say = (what, text, act) => ({ id: `${hero.id}:${r.id}:${what}`, text, act });
  const quest = { kind: 'quest', label: 'Quest here', icon: 'scroll' };

  // Here: today's errand, then the next story quest.
  const h = news[r.id];
  if (h && !ranToday(h) && hero.focus !== 'quest') {
    return say(`errand:${h.id}`, `${h.name}. ${h.errand.title} is on the quest board here today, and it pays a piece of gear.`, quest);
  }
  const found = nextPlaceJob(hero);
  if (found && hero.focus !== 'quest') {
    return say(`found:${found.id}`, `${found.name}, found while exploring, has a job going: ${found.job.title}. It pays a piece of gear and a purse.`, quest);
  }
  const done = hero.questProgress[r.id]?.done ?? 0;
  if (storyReady(hero, r.id) && hero.focus !== 'quest') {
    return say(`story:${done}`, `The next story quest here, ${QUESTS[r.id][done].title}, is open to ${hero.name}. Six of them in a region earn a Feat.`, quest);
  }

  // Here: the dungeon, once the hero is its level, then a lesser delve not yet cleared.
  const d = DUNGEONS[r.id];
  const next = REGIONS[i + 1];
  if (!(hero.dungeonClears[r.id] > 0) && hero.level >= d.level && !delvingAt(d)) {
    return say('dungeon', `${hero.name} is ready for ${mid(d.name)}. ${next ? `Clearing it opens the road to ${next.name}.` : 'It is the last dungeon of the road.'}`,
      { kind: 'delve', site: null, label: 'Delve there', icon: 'door' });
  }
  const site = SITES[r.id].find((s) => !hero.siteClears?.[s.id] && s.level <= hero.level);
  if (site && !delvingAt(site)) {
    return say(`site:${site.id}`, `${hero.name} has not cleared ${mid(site.name)} yet. Its keeper gives a good piece of gear the first time.`,
      { kind: 'delve', site: site.id, label: 'Delve there', icon: 'flag' });
  }

  // On down the road, once the way is open and the hero is up to it.
  if (next && regionOpen(hero, next.id) && hero.level >= next.levels[0]) {
    return say(`onward:${next.id}`, `${next.name} is open, and ${hero.name} is the level for it.`,
      { kind: 'travel', region: next.id, label: 'Travel there', icon: 'boots' });
  }

  // Elsewhere: a story quest left behind while it is still near the hero's level (an old one pays for its
  // own level, so it is not worth the walk), then an errand on another board today.
  const behind = REGIONS.find((o) => o.id !== r.id && regionOpen(hero, o.id) && storyReady(hero, o.id)
    && hero.level - storyOpensAt(o.id, hero.questProgress[o.id]?.done ?? 0) <= STALE_STORY);
  if (behind) {
    const n = hero.questProgress[behind.id]?.done ?? 0;
    return say(`behind:${behind.id}:${n}`, `${QUESTS[behind.id][n].title} is still waiting on the board in ${behind.name}, story quest ${n + 1} of ${STORY_QUESTS}.`,
      { kind: 'travel', region: behind.id, label: 'Travel there', icon: 'boots' });
  }
  const away = REGIONS.find((o) => o.id !== r.id && regionOpen(hero, o.id) && news[o.id] && !ranToday(news[o.id]));
  if (away) {
    const a = news[away.id];
    return say(`away:${a.id}`, `${a.name} in ${away.name}. ${a.errand.title} is on the board there today, and it pays a piece of gear.`,
      { kind: 'travel', region: away.id, label: 'Travel there', icon: 'boots' });
  }

  // At the end of the road, the Rifts under the tavern.
  if (hero.level >= MAX_LEVEL && hero.focus !== 'rift') {
    return say('rifts', `The Planar Rifts are open to ${hero.name}. Each floor down pays better than the last.`,
      { kind: 'rift', label: 'Go down', icon: 'vortex' });
  }

  // Nothing pressing: the notice board.
  if (!hero.bounty && canTake(hero, now)) {
    return say(`board:${dayOf(now)}`, 'Three bounties are up on the notice board today. One may be taken a day.',
      { kind: 'board', label: 'See the board', icon: 'board' });
  }
  return null;
}

// "Not now": one suggestion put aside until the day changes, remembered on the device, not the save.
const NOT_NOW = 'tavernborn.barkeep.notnow';
export function setAside(id, now = new Date()) {
  try { localStorage.setItem(NOT_NOW, `${dayOf(now)}|${id}`); } catch { /* not remembered, which is fine */ }
}
export function isSetAside(id, now = new Date()) {
  try { return localStorage.getItem(NOT_NOW) === `${dayOf(now)}|${id}`; } catch { return false; }
}
