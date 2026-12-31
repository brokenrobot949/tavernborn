// The simulation. `advance(state, seconds)` is the only way game time moves.
//
// It never touches the page, the clock, or Math.random: everything it needs is in `state`, and
// every random number comes from the seeded generator in the save. The same save advanced by the
// same number of seconds always ends up the same. It updates `state` in place and returns the
// list of things that happened; the Chronicle and "While you were away" are built from that list.
//
// The live game calls it once a second. On load it is called once with the seconds since
// `lastSavedAt`. Time moves task by task, not second by second, so a month away costs about as
// much work as the number of tasks in it.

import { activeHero, noteCareer } from './hero.js';
import { nextTask, resolveTask } from './tasks.js';
import { afterTask } from './road.js';
import { checkDeeds } from './deeds.js';
import { restWaiting, useRest, mentorWord } from './tavern.js';
import { noteBounty } from './board.js';
import { afterWork } from './explore.js';
import { openDue } from './parcels.js';
import { putAside, hotMeal, noteTakings } from './house.js';

export function advance(state, seconds) {
  const events = [];
  const hero = activeHero(state);
  if (!hero) return events;
  if (!hero.currentTask) hero.currentTask = nextTask(state, hero, events);
  let left = Math.max(0, Math.floor(seconds));
  restWaiting(state, left); // the heroes waiting at the tavern bank Well Rested time
  while (left > 0) {
    const task = hero.currentTask;
    const step = Math.min(left, task.duration - task.elapsed);
    task.elapsed += step;
    hero.age += step;
    state.lastSavedAt += step * 1000; // the world's clock (js/world.js) moves with the hero's
    left -= step;
    // A task finished while any rest was left counts as rested, so the rest is used up after it.
    if (task.elapsed >= task.duration) {
      const from = events.length;
      const purse = hero.gold;
      resolveTask(state, hero, task, events);
      noteBounty(state, hero, events, from); // the bounty taken from the notice board, if any
      afterWork(state, hero, task, events, from); // exploring the region and renown there
      afterTask(state, hero, task, events); // choices on the road, and boons running out
      mentorWord(state, hero, events); // once a day of the hero's own, word from a mentor in the Hall
      hotMeal(state, hero, events); // and once a day, with the kitchen built, a hot meal
      openDue(state, hero, events); // a sealed find left long enough is opened by the hero
      noteTakings(hero, hero.gold - purse);
      putAside(state, hero, hero.gold - purse, events); // the building fund's share of what all that brought in
      checkDeeds(hero, events, state);
      noteCareer(hero); // how the day stands, for the Stats tab's charts
      useRest(hero, task, step);
      hero.currentTask = nextTask(state, hero, events);
    } else useRest(hero, task, step);
  }
  return events;
}

// Boil a list of events down to the numbers the "While you were away" card shows.
export function summarize(events) {
  const s = {
    tasks: 0, xp: 0, gold: 0, natural20s: 0, natural1s: 0, knockouts: 0, potions: 0, levels: [], newMonsters: [], knockedOutBy: [],
    quests: [], oddJobs: 0, feats: [], clears: [], chapters: [], opened: [], arrived: [], runsLost: 0, confidence: [], moves: 0,
    found: 0, upgrades: [], soldFor: 0, sealed: 0, openedAlone: 0, trophies: [], paragon: [], riftFloors: 0, choicesAlone: 0, deeds: [],
    rares: [], sites: [], bounties: 0, mastery: 0, errands: [],
    places: [], placeJobs: [], renown: [], mapped: [], streakTop: 0, streakEnded: 0, aside: 0, built: [], order: null,
  };
  for (const e of events) {
    if (e.xp) s.xp += e.xp;
    if (e.gold) s.gold += e.gold;
    if (e.type === 'task') {
      s.tasks += 1;
      if (e.source === 'rift') s.riftFloors += 1;
      if (e.outcome === 'crit') s.natural20s += 1;
      if (e.outcome === 'fumble') s.natural1s += 1;
      if (e.rare && (e.outcome === 'hit' || e.outcome === 'crit')) s.rares.push(e.monster);
    } else if (e.type === 'levelup') s.levels.push(e.level);
    else if (e.type === 'knockout') { s.knockouts += 1; if (e.source === 'rift') s.riftFloors -= 1; s.knockedOutBy.push(e.monster ?? e.source); if (e.lost === 'run') s.runsLost += 1; }
    else if (e.type === 'potion') { s.potions += 1; s.gold -= e.cost; }
    else if (e.type === 'bestiary') s.newMonsters.push(e.monster);
    else if (e.type === 'questdone') { if (e.story) s.quests.push(e.quest); else if (e.errand) s.errands.push(e.quest); else if (e.place) s.placeJobs.push(e.quest); else s.oddJobs += 1; }
    else if (e.type === 'place') s.places.push(e.place);
    else if (e.type === 'renown') s.renown.push({ region: e.region, rank: e.rank });
    else if (e.type === 'mapped') s.mapped.push(e.region);
    else if (e.type === 'streak') { if (e.tier) s.streakTop = Math.max(s.streakTop, e.tier); if (e.ended) s.streakEnded = Math.max(s.streakEnded, e.ended); }
    else if (e.type === 'aside') s.aside += e.aside;
    else if (e.type === 'order') s.order = e.focus;
    else if (e.type === 'built') s.built.push(e.work);
    else if (e.type === 'feat') s.feats.push(e.region);
    else if (e.type === 'cleared') s.clears.push(e.region);
    else if (e.type === 'chapter') s.chapters.push(e.chapter);
    else if (e.type === 'unlock') s.opened.push(e.region);
    else if (e.type === 'arrive') s.arrived.push(e.region);
    else if (e.type === 'confidence') s.confidence.push(e.site ?? e.region);
    else if (e.type === 'skill') s.moves += 1;
    else if (e.type === 'trophy') s.trophies.push(e.region);
    else if (e.type === 'paragon') s.paragon.push(e.rank);
    else if (e.type === 'choice' && e.alone) s.choicesAlone += 1;
    else if (e.type === 'deed') s.deeds.push(e.deed);
    else if (e.type === 'sitecleared') s.sites.push(e.site);
    else if (e.type === 'bounty') s.bounties += 1;
    else if (e.type === 'mastery') s.mastery += 1;
    else if (e.type === 'parcel') s.sealed += 1;
    else if (e.type === 'loot') { if (e.opened === 'alone') s.openedAlone += 1; s.found += 1; s.soldFor += e.gold; if (e.equipped) s.upgrades.push({ slot: e.slot, tier: e.tier, name: e.name }); }
  }
  return s;
}
