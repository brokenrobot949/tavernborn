// Exploring a region and renown there (after the Quests tab was tidied). Pure logic: no page.
//
// Exploring: every roam in a region explores a point of it, a quest step half a point, and each region holds
// as many points as a hero who stays the usual time earns, and a little more (EXPLORE in js/rules.js), so they
// find most of it and the last place or two asks for staying on. Eight places (data/places.js) are found in order as the share explored passes each mark. A
// place does its thing once when found (a job on the board, a boon, a purse, more of the map), or for good
// while the hero is in the region (a rumour, a place to rest, a shortcut).
//
// Renown: everything done in a region earns it (RENOWN in js/rules.js), toward five ranks sized to the
// region's usual stay. Rank 1 makes the travelling merchant cheaper while the hero is there, 2 brings rare
// monsters on more often, 3 a second regular, 4 an emblem for the tavern sign (kept by the tavern), and 5 a
// title (a deed in data/deeds.js) and more gold there for good.
//
// On the hero: `explore` and `renown` are points by region, `found` the places found by region (a count,
// in PLACES order), `placeJobs` the found jobs not yet done (place ids). `afterWork` is called by `advance`
// after every task; tasks.js asks `regionMods`, `rareBoost`, `elusiveBoost`, `nextPlaceJob`, and `regularBeat`.

import { REGION_BY_ID } from '../data/regions.js';
import { REGULARS } from '../data/board.js';
import { RARES } from '../data/rares.js';
import { PLACES, PLACE_BY_ID, PLACE_GIVES, PLACE_KIND_NAME, RENOWN_RANKS, RENOWN_GIVES, SECOND_REGULARS, RENOWN_EMBLEMS, RENOWN_TEXT } from '../data/places.js';
import { BOON_TEXT } from '../data/market.js';
import { EXPLORE, RENOWN, LEVEL_TARGET_HOURS, goldUnit } from './rules.js';
import { chronicle } from './hero.js';
import { giveBoon } from './boons.js';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const midSentence = (name) => name.replace(/^The /, 'the ');

// ---------- how big a region is ----------

// A region's usual stay in hours: from the level it opens at to the level it is built up to.
export const stayHours = (region) => {
  const [lo, hi] = REGION_BY_ID[region].levels;
  return LEVEL_TARGET_HOURS[hi] - LEVEL_TARGET_HOURS[lo];
};
// These are asked after every task, so each is worked out once per region.
const memo = (f) => { const seen = {}; return (region) => (seen[region] ??= f(region)); };
export const exploreTotal = (region) => EXPLORE.points[region];
export const renownTotal = (region) => RENOWN.top[region];
// The renown each rank needs in a region, lowest first.
export const renownAt = memo((region) => RENOWN.ranks.map((f) => Math.round(f * renownTotal(region))));
// Where each kind of place comes in a region's order, so "has the hero found one" is a comparison.
const KIND_AT = Object.fromEntries(Object.entries(PLACES).map(([region, list]) => [region, Object.fromEntries(list.map((p, i) => [p.kind, i]))]));

// ---------- reading a hero ----------

export const explorePoints = (hero, region) => hero.explore?.[region] ?? 0;
export const exploredShare = (hero, region) => Math.min(1, explorePoints(hero, region) / exploreTotal(region));
export const foundCount = (hero, region) => Math.min(PLACES[region].length, hero.found?.[region] ?? 0);
export const placesFound = (hero, region) => PLACES[region].slice(0, foundCount(hero, region));
const hasPlace = (hero, region, kind) => KIND_AT[region]?.[kind] != null && (hero.found?.[region] ?? 0) > KIND_AT[region][kind];
export const renownPoints = (hero, region) => hero.renown?.[region] ?? 0;
export function renownRank(hero, region) {
  const have = hero.renown?.[region];
  if (!have || !REGION_BY_ID[region]) return 0;
  const at = renownAt(region);
  let rank = 0;
  while (rank < at.length && have >= at[rank]) rank += 1;
  return rank;
}
export const rankName = (region, rank) => (rank > 0 ? RENOWN_RANKS[region][rank - 1] : null);

// What a place gives, in a sentence for its card and its Chronicle line.
export function placeGives(p, region, heroName = 'the hero') {
  const boon = p.boon ? BOON_TEXT[p.boon] : null;
  return fill(PLACE_GIVES[p.kind], { boon: boon?.title, does: boon?.does, hours: EXPLORE.boonHours, beast: RARES[region][2].name, name: heroName });
}
export const placeKindName = (p) => PLACE_KIND_NAME[p.kind];
// What a renown rank gives in a region (rank 1 to 5).
export function rankGives(region, rank, heroName = 'the hero') {
  return fill(RENOWN_GIVES[rank - 1], { name: heroName, place: midSentence(REGION_BY_ID[region].name), regular: SECOND_REGULARS[region].name, emblem: RENOWN_EMBLEMS[region].name.toLowerCase() });
}

// ---------- what they change, read by tasks.js and the merchant ----------

// The numbers exploring and renown add where the hero stands: { rest, potion, rooms, gold }, or null.
export function regionMods(hero) {
  const region = hero.region;
  let out = null;
  if (hasPlace(hero, region, 'lasting')) { out ??= {}; out.rest = EXPLORE.lasting; out.potion = EXPLORE.lasting; }
  if (hasPlace(hero, region, 'shortcut')) { out ??= {}; out.rooms = EXPLORE.shortcut; }
  if (renownRank(hero, region) >= 5) { out ??= {}; out.gold = RENOWN.gold; }
  return out;
}
// Rare monsters while roaming: renown rank 2 brings them on more often; a rumour brings the elusive one.
export const rareBoost = (hero) => (renownRank(hero, hero.region) >= 2 ? RENOWN.rare : 1);
export const elusiveBoost = (hero) => rareBoost(hero) * (hasPlace(hero, hero.region, 'rumour') ? EXPLORE.rumour : 1);
// The travelling merchant's prices, while the hero is somewhere they have renown.
export const merchantShare = (hero) => (renownRank(hero, hero.region) >= 1 ? 1 - RENOWN.merchant : 1);

// The next job found while exploring in the hero's region, or null.
export function nextPlaceJob(hero) {
  const id = (hero.placeJobs ?? []).find((pid) => PLACE_BY_ID[pid]?.region === hero.region);
  return id ? PLACE_BY_ID[id] : null;
}
export function placeJobDone(hero, id) {
  hero.placeJobs = (hero.placeJobs ?? []).filter((pid) => pid !== id);
  hero.stats.placeJobs = (hero.stats.placeJobs ?? 0) + 1;
}

// The regulars of a region in order: the first, and from renown rank 3 a second. `n` is how many of their
// jobs are done in all (`questProgress.reg`). Returns { who, beat, index, last } or null when all are done.
export function regularChain(hero, region) {
  return renownRank(hero, region) >= 3 ? [REGULARS[region], SECOND_REGULARS[region]] : [REGULARS[region]];
}
export function regularBeat(hero, region, n = 0) {
  let i = n;
  for (const who of regularChain(hero, region)) {
    if (i < who.beats.length) return { who, beat: who.beats[i], index: i, last: i === who.beats.length - 1 };
    i -= who.beats.length;
  }
  return null;
}

// ---------- after every task ----------

// `from` is where this task's events start in `events`, so finished quests and clears can be counted.
export function afterWork(state, hero, task, events, from) {
  if (task.kind === 'travel' || task.kind === 'return' || task.kind === 'tavern' || task.kind === 'camp' || task.kind === 'rift') return;
  const region = hero.region;
  let renown = task.kind === 'roam' ? RENOWN.roam : task.kind === 'quest' ? RENOWN.quest : task.kind === 'delve' ? RENOWN.room : 0;
  for (let i = from; i < events.length; i++) {
    const t = events[i].type;
    if (t === 'questdone') renown += RENOWN.questDone;
    else if (t === 'cleared' || t === 'sitecleared') renown += RENOWN.cleared;
  }
  const explore = task.kind === 'roam' ? EXPLORE.roam : task.kind === 'quest' ? EXPLORE.quest : 0;
  if (explore) addExplore(state, hero, region, explore, events);
  if (renown) addRenown(state, hero, region, renown, events);
}

export function addExplore(state, hero, region, points, events) {
  const total = exploreTotal(region);
  const before = explorePoints(hero, region);
  if (before >= total) return;
  hero.explore = { ...hero.explore, [region]: Math.min(total, before + points) };
  const list = PLACES[region];
  while (foundCount(hero, region) < list.length && explorePoints(hero, region) >= EXPLORE.at[foundCount(hero, region)] * total) {
    findPlace(state, hero, region, list[foundCount(hero, region)], events);
  }
  if (before < total && explorePoints(hero, region) >= total) {
    const text = fill(RENOWN_TEXT.explored, { place: midSentence(REGION_BY_ID[region].name), name: hero.name });
    events.push({ type: 'mapped', at: hero.age, text, region });
    chronicle(hero, 'place', text);
  }
}

function findPlace(state, hero, region, p, events) {
  hero.found = { ...hero.found, [region]: foundCount(hero, region) + 1 };
  hero.stats.places = (hero.stats.places ?? 0) + 1;
  const gold = p.kind === 'cache' ? Math.round(goldUnit(hero.level) * EXPLORE.cacheUnits) : 0;
  hero.gold += gold;
  const text = fill(p.found, { name: hero.name });
  events.push({ type: 'place', at: hero.age, text, place: p.id, region, ...(gold ? { gold } : {}) });
  chronicle(hero, 'place', text, { roll: `${placeKindName(p)}. ${placeGives(p, region, hero.name)}`, ...(gold ? { gain: `+${gold} gp` } : {}) });
  if (p.kind === 'job' || p.kind === 'den') hero.placeJobs = [...(hero.placeJobs ?? []), p.id];
  else if (p.kind === 'blessing') giveBoon(hero, p.boon, EXPLORE.boonHours);
  addRenown(state, hero, region, RENOWN.place, events);
  // A lookout clears more of the map, which may turn up the next place at once (addExplore loops on).
  if (p.kind === 'lookout') hero.explore = { ...hero.explore, [region]: Math.min(exploreTotal(region), explorePoints(hero, region) + EXPLORE.lookout * exploreTotal(region)) };
}

export function addRenown(state, hero, region, points, events) {
  const before = renownRank(hero, region);
  hero.renown = { ...hero.renown, [region]: renownPoints(hero, region) + points };
  const after = renownRank(hero, region);
  for (let rank = before + 1; rank <= after; rank++) {
    const text = fill(RENOWN_TEXT.rank, { place: midSentence(REGION_BY_ID[region].name), rank: rankName(region, rank), gives: rankGives(region, rank, hero.name) });
    events.push({ type: 'renown', at: hero.age, text, region, rank });
    chronicle(hero, 'renown', text, { rank });
    // The sign's emblem belongs to the tavern, so it stays when the hero retires.
    if (rank === 4) {
      const emblems = (state.tavern.emblems ??= []);
      if (!emblems.includes(region)) emblems.push(region);
    }
  }
}
