// The Wobbly Griffin (Phase 6): upgrades, the trophy wall, the roster of heroes, retirement, the
// Hall of Legends, and Paragon ranks. Pure logic: no page, no clock.
//
// What belongs to the tavern lives in `state.tavern` and is shared by every hero:
//   upgrades   { room, stable, notice, trophies }: the rank bought of each (missing = 0)
//   trophies   region ids, in the order their dungeons were first cleared by any hero here
//   legends    retired heroes, oldest first (see `retire` for the record kept)
//   legacyBonus  XP share every hero gets: 2% per legend, at most 10% (read by `xpBonus` in tasks.js)
//
// The player's tavern choices are the functions below that change the save: `buyUpgrade`,
// `switchHero`, `retire`, and `dismissHero`. Each returns null or false when it cannot be done.
// The simulator calls the same ones.

import { UPGRADES, UPGRADE_BY_ID, TROPHIES, PARAGON_TITLES, RETIRED, LEGEND_LINES, LEGEND_UNBEATEN, RENAMED, SIGN, MENTOR_TEXT, PARAGON_KEEPSAKES, WISP_CHOICES } from '../data/tavern.js';
import { BOON_TEXT } from '../data/market.js';
import { giveBoon } from './boons.js';
import { SLOTS, EMBLEM_LEVEL, WISP_LEVEL, GLOW_LEVEL, WISP_COLOR } from '../data/items.js';
import { MONSTER_BY_ID } from '../data/monsters.js';
import { BOSS_BY_ID } from '../data/dungeons.js';
import { TAVERN, REST, MAX_LEVEL, MENTOR, legacyFor, paragonRankFor, paragonXpFor, xpForLevel, pick } from './rules.js';
import { chronicle, activeHero } from './hero.js';
import { SLOT_IDS, better } from './loot.js';
import { heroRooms, houseOf, leavePurse } from './house.js';
import { LEGENDARIES } from '../data/loot.js';
import { DEED_BY_ID } from '../data/deeds.js';

export const UPGRADE_IDS = UPGRADES.map((u) => u.id);
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');

// ---------- upgrades ----------

export const upgradeRank = (state, id) => state.tavern.upgrades[id] ?? 0;
export const maxRank = (id) => TAVERN[id].price.length;
// The price of the next rank, or null once every rank is bought.
export const upgradePrice = (state, id) => TAVERN[id]?.price[upgradeRank(state, id)] ?? null;

// What the upgrades bought so far do, as shares: { recovery, travel, odd, oddQuality, hooks }.
export function tavernMods(state) {
  const r = (id) => upgradeRank(state, id);
  return {
    recovery: r('room') * TAVERN.room.per,
    travel: r('stable') * TAVERN.stable.per,
    odd: r('notice') * TAVERN.notice.per,
    oddQuality: r('notice') * TAVERN.notice.quality,
    hooks: r('trophies') ? TAVERN.trophies.hooks[r('trophies') - 1] : 0,
  };
}

// The effect of an upgrade at a given rank, in words, for the Tavern tab.
export function upgradeEffect(id, rank) {
  const pct = (v) => `${Math.round(v * 100)}%`;
  if (!rank) return 'Nothing yet.';
  if (id === 'room') return `Knockout recovery ${pct(rank * TAVERN.room.per)} quicker.`;
  if (id === 'stable') return `Travel ${pct(rank * TAVERN.stable.per)} quicker.`;
  if (id === 'notice') return `Odd jobs pay ${pct(rank * TAVERN.notice.per)} more XP and gold, and their gear is a little rarer.`;
  return `Room for ${TAVERN.trophies.hooks[rank - 1]} trophies.`;
}

// Buy the next rank of an upgrade with the hero's gold. Returns the price paid, or null.
export function buyUpgrade(state, hero, id) {
  const u = UPGRADE_BY_ID[id];
  const price = u ? upgradePrice(state, id) : null;
  if (price == null || !hero || hero.gold < price) return null;
  hero.gold -= price;
  const rank = upgradeRank(state, id) + 1;
  state.tavern.upgrades[id] = rank;
  const name = u.ranks[rank - 1];
  chronicle(hero, 'tavern', fill(u.bought, { rank: name[0].toLowerCase() + name.slice(1) }), { gain: `-${price.toLocaleString('en-US')} gp`, upgrade: id, rank });
  return price;
}

// ---------- the name and the sign ----------

export const DEFAULT_TAVERN_NAME = 'The Wobbly Griffin';
export const TAVERN_NAME_MAX = 28;
export const DEFAULT_SIGN = { board: 'oak', ink: 'gold', emblem: 'none', motto: 0 };

// A name as the game keeps it: trimmed, single-spaced, at most 28 characters, or null for the
// tavern's own name (an empty box, or the default typed out).
export function cleanTavernName(name) {
  const n = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, TAVERN_NAME_MAX).trim();
  return n && n !== DEFAULT_TAVERN_NAME ? n : null;
}
export const tavernName = (state) => state.tavern?.name || DEFAULT_TAVERN_NAME;

// Rename the tavern. Writes a Chronicle line for the hero who is out, if there is one. Returns
// true if the name changed.
export function nameTavern(state, name, hero = null) {
  const next = cleanTavernName(name);
  if (next === (state.tavern.name ?? null)) return false;
  state.tavern.name = next;
  if (hero) chronicle(hero, 'tavern', fill(RENAMED, { tavern: tavernName(state) }), {});
  return true;
}

// The sign: board, letters, emblem, and motto, each one of the choices in SIGN.
export function signOf(state) {
  const s = state.tavern?.sign ?? {};
  return {
    board: SIGN.boards.some((b) => b.id === s.board) ? s.board : DEFAULT_SIGN.board,
    ink: SIGN.inks.some((b) => b.id === s.ink) ? s.ink : DEFAULT_SIGN.ink,
    emblem: SIGN.emblems.some((b) => b.id === s.emblem) ? s.emblem : DEFAULT_SIGN.emblem,
    motto: Number.isInteger(s.motto) && s.motto >= 0 && s.motto < SIGN.mottos.length ? s.motto : DEFAULT_SIGN.motto,
  };
}
export function paintSign(state, change) {
  state.tavern.sign = signOf({ tavern: { sign: { ...signOf(state), ...change } } });
  return state.tavern.sign;
}

// ---------- the trophy wall ----------

// A dungeon cleared for the first time by any hero of this tavern earns its trophy. Returns true
// if it is new. Whether it hangs depends on the hooks bought; it waits behind the bar until then.
export function recordTrophy(state, regionId) {
  const list = (state.tavern.trophies ??= []);
  if (!TROPHIES[regionId] || list.includes(regionId)) return false;
  list.push(regionId);
  return true;
}
export function trophyWall(state) {
  const all = state.tavern.trophies ?? [];
  const hooks = tavernMods(state).hooks;
  return { hung: all.slice(0, hooks), waiting: all.slice(hooks), hooks };
}

// ---------- the roster ----------

export const canRecruit = (state) => state.heroes.length < heroRooms(state);

// Make another hero the one adventuring. The one stepping back waits at the tavern exactly as
// they are: nothing happens to an inactive hero, and they pick up where they left off.
export function switchHero(state, id) {
  if (!state.heroes.some((h) => h.id === id)) return false;
  state.activeHeroId = id;
  return true;
}

// ---------- Well Rested ----------

// `hero.rested` is the bank in seconds waited (REST.every of them to a second of rest), a whole
// number. `restedOf` is the rested time it is worth, in seconds; `restedXp` what it adds to XP now.
export const REST_FULL = REST.cap * REST.every;
export const restedOf = (hero) => Math.max(0, Number(hero?.rested) || 0) / REST.every;
export const restedXp = (hero) => (hero?.rested > 0 ? REST.xp : 0);
// Every hero waiting at the tavern banks rest for the time that passed (called by `advance`).
export function restWaiting(state, seconds) {
  for (const h of state.heroes) {
    if (h.id === state.activeHeroId) continue;
    h.rested = Math.min(REST_FULL, (h.rested || 0) + seconds);
  }
}
// The hero out adventuring uses it up, second for second, but not while recovering at the tavern.
export function useRest(hero, task, seconds) {
  if (!hero.rested || task.kind === 'tavern') return;
  hero.rested = Math.max(0, hero.rested - seconds * REST.every);
}

// Send a hero away for good: no legend, no portrait, no bonus. The slot is freed.
export function dismissHero(state, id) {
  const i = state.heroes.findIndex((h) => h.id === id);
  if (i < 0) return false;
  state.heroes.splice(i, 1);
  if (state.activeHeroId === id) state.activeHeroId = state.heroes[0]?.id ?? null;
  return true;
}

// ---------- the look, kept for a portrait ----------

// Everything `heroLook` (js/sprite.js) needs to draw this hero as they are now: appearance, the
// rarity worn in each slot, and the milestones their level has earned. The Hero tab draws from
// it, and a retired hero's portrait keeps a copy, so the portrait redraws exactly.
export function portraitOf(hero) {
  const tiers = Object.fromEntries(SLOTS.map((s) => [s.id, hero.gear[s.id]?.tier ?? null]));
  const fx = hero.level >= WISP_LEVEL ? { wisp: wispColor(hero), glow: hero.level >= GLOW_LEVEL } : null;
  return { race: hero.race, cls: hero.class, ...hero.appearance, tiers, emblem: hero.level >= EMBLEM_LEVEL, fx };
}

// ---------- Paragon ranks ----------

// The highest Paragon rank any hero of the tavern has reached: on the roster or in the Hall.
export const tavernParagon = (state) => Math.max(0, ...state.heroes.map((h) => h.paragon ?? 0), ...state.tavern.legends.map((l) => l.paragon ?? 0));
// Keepsakes (data/tavern.js) unlocked by going from one best rank to another, and whether one is unlocked now.
export const keepsakesBetween = (from, to) => PARAGON_KEEPSAKES.filter((k) => k.rank > from && k.rank <= to);
export const unlockedAt = (state, rank) => tavernParagon(state) >= rank;
// A sign choice (a board, letters, an emblem, or a motto) that waits on a Paragon rank, and whether it is open.
// An emblem from renown (rank 4 in its region, by any hero of the tavern) waits on that instead, and one
// motto on the rounds bought at the bar.
export const signOpen = (state, choice, motto = null) => (choice?.renown ? (state.tavern.emblems ?? []).includes(choice.renown)
  : motto != null ? unlockedAt(state, SIGN.mottoParagon?.[motto] ?? 0) && houseOf(state).rounds >= (SIGN.mottoRounds?.[motto] ?? 0)
  : unlockedAt(state, choice?.paragon ?? 0));

// The wisp's colour: the class's own, or the one chosen once that keepsake is open (rank 3).
export const WISP_RANK = 3;
export const wispColor = (hero) => WISP_CHOICES.find((w) => w.id === hero.wisp && w.color)?.color ?? WISP_COLOR[hero.class];
export function chooseWisp(state, hero, id) {
  if (!unlockedAt(state, WISP_RANK) || !WISP_CHOICES.some((w) => w.id === id)) return false;
  hero.wisp = id === 'class' ? null : id;
  return true;
}

// XP earned past level 20, and the Paragon rank it is worth. Titles only.
export const paragonXp = (hero) => (hero.level >= MAX_LEVEL ? Math.max(0, hero.xp - xpForLevel(MAX_LEVEL)) : 0);
export const paragonRank = (hero) => paragonRankFor(paragonXp(hero));
export const paragonTitle = (rank) => (rank <= 0 ? null : PARAGON_TITLES[rank] ?? `Paragon ${rank}`);
export const nextParagonAt = (hero) => paragonXpFor(paragonRank(hero) + 1);

// ---------- retirement and the Hall of Legends ----------

export const canRetire = (hero) => !!hero && hero.level >= MAX_LEVEL;
const foeName = (id) => MONSTER_BY_ID[id]?.name ?? BOSS_BY_ID[id]?.name ?? null;

// The best piece the hero wears: rarity first, then level, as everywhere else.
export function bestItem(hero) {
  let best = null;
  for (const slot of SLOT_IDS) {
    const it = hero.gear[slot];
    if (it && (!best || better(it, best.item))) best = { slot, item: it };
  }
  return best ? { slot: best.slot, ...best.item } : null;
}

// ---------- the glass case ----------

// A named Legendary that has lost its place (something better went on, or it was found when
// something better was already worn) goes into the glass case in the Hall rather than being sold.
// One of each: the case keeps the higher-level copy, with the name of the hero who brought it.
// Returns true if the piece went in, false if the case already holds one as good (it is sold).
//   state.tavern.relics: [{ legend (region id), level, hero (name) }], in the order they arrived
export function displayLegend(state, hero, item) {
  if (!item?.legend || !LEGENDARIES[item.legend]) return false;
  const relics = (state.tavern.relics ??= []);
  const have = relics.find((r) => r.legend === item.legend);
  if (have && have.level >= item.level) return false;
  if (have) Object.assign(have, { level: item.level, hero: hero.name });
  else relics.push({ legend: item.legend, level: item.level, hero: hero.name });
  return true;
}

// Retire a level 20 hero to the Hall of Legends. The slot is freed, the portrait and record are
// kept, and every hero gets the legacy bonus: 2% XP per legend, 10% at most. If the retiring hero
// was the active one, the next hero on the roster (if any) takes over. With `leave` the hero's gold stays
// with the tavern (`leavePurse`, js/house.js) and the legend remembers it in `gave`; otherwise it goes with
// them. Returns the legend, or null.
export function retire(state, id, { leave = false } = {}) {
  const i = state.heroes.findIndex((h) => h.id === id);
  const hero = state.heroes[i];
  if (!canRetire(hero)) return null;
  const worstId = hero.stats.mostEmbarrassingDefeat;
  const worst = worstId ? foeName(worstId) : null;
  const lines = worst ? LEGEND_LINES : LEGEND_LINES.filter((l) => !l.includes('{worst}'));
  const line = worst || hero.stats.knockouts ? fill(pick(state, lines), { worst: worst ? worst.replace(/^The /, 'the ') : '' }) : LEGEND_UNBEATEN;
  const weapon = hero.gear.weapon?.name ?? 'sword';
  chronicle(hero, 'story', fill(RETIRED, { name: hero.name, weapon }));
  const rank = paragonRank(hero);
  const legend = {
    id: hero.id,
    name: hero.name,
    title: hero.title && DEED_BY_ID[hero.title] ? DEED_BY_ID[hero.title].title : null,
    deeds: (hero.deeds ?? []).length,
    race: hero.race,
    class: hero.class,
    subclass: hero.subclass,
    level: hero.level,
    look: portraitOf(hero),
    line,
    days: hero.age / 86400,
    gold: hero.gold,
    paragon: rank,
    riftBest: hero.stats.riftBest ?? 0,
    best: bestItem(hero),
    worst,
    stats: { ...hero.stats },
    monsters: Object.keys(hero.bestiary).length,
    dungeons: Object.values(hero.dungeonClears).filter((n) => n > 0).length,
    feats: hero.feats.length,
    retiredAt: state.lastSavedAt,
  };
  state.tavern.legends.push(legend);
  state.tavern.legacyBonus = legacyFor(state.tavern.legends.length);
  state.heroes.splice(i, 1);
  if (state.activeHeroId === id) state.activeHeroId = state.heroes[0]?.id ?? null;
  if (leave) legend.gave = leavePurse(state, hero, activeHero(state)).gold;
  return legend;
}

// ---------- mentors ----------

// A legend in the Hall may take one hero on the roster in hand (`hero.mentor`, the legend's id). Once in each of
// the hero's own days (24 hours adventuring) word comes from the mentor with a boon of their class's kind
// (MENTOR_TEXT), and the first knockout of each such day is over in half the time (`mentorRescue`, read by
// knockOut in tasks.js). A legend mentors one hero at a time.
export const legendById = (state, id) => state.tavern.legends.find((l) => l.id === id) ?? null;
export const mentorOf = (state, hero) => (hero?.mentor ? legendById(state, hero.mentor) : null);
export const menteeOf = (state, legendId) => state.heroes.find((h) => h.mentor === legendId) ?? null;
const heroDay = (hero) => Math.floor(hero.age / 86400);

// Put a hero in a legend's hands, or (legendId null) part ways. Returns true if anything changed.
export function chooseMentor(state, hero, legendId) {
  const l = legendId == null ? null : legendById(state, legendId);
  if (!hero || (legendId != null && !l)) return false;
  const other = l ? menteeOf(state, l.id) : null;
  if (other && other !== hero) return false;
  const old = mentorOf(state, hero);
  if ((old?.id ?? null) === (l?.id ?? null)) return false;
  if (old) chronicle(hero, 'mentor', fill(MENTOR_TEXT.parted, { mentor: old.name, name: hero.name }));
  hero.mentor = l ? l.id : null;
  if (l) chronicle(hero, 'mentor', fill(MENTOR_TEXT.chosen, { mentor: l.name, name: hero.name }));
  return true;
}

// The day's word from the mentor, after a task (called by `advance`). Not while the hero is on the good bench.
export function mentorWord(state, hero, events) {
  const l = mentorOf(state, hero);
  if (!l || hero.knockedOutUntil != null) return;
  const day = heroDay(hero);
  if (hero.mentorDay === day) return;
  hero.mentorDay = day;
  const m = MENTOR_TEXT[l.class] ?? MENTOR_TEXT.fighter;
  giveBoon(hero, m.boon, MENTOR.hours);
  hero.stats.mentorWords = (hero.stats.mentorWords ?? 0) + 1;
  const text = fill(pick(state, m.lines), { mentor: l.name, name: hero.name });
  events.push({ type: 'mentor', at: hero.age, text, mentor: l.id, boon: m.boon });
  const b = BOON_TEXT[m.boon];
  chronicle(hero, 'mentor', text, { roll: `${b.title}: ${b.does}, for ${MENTOR.hours} hours` });
}

// The first knockout of the hero's day, with a mentor: returns the mentor (and marks the day), or null.
export function mentorRescue(state, hero) {
  const l = mentorOf(state, hero);
  if (!l || hero.mentorRescue === heroDay(hero)) return null;
  hero.mentorRescue = heroDay(hero);
  return l;
}
