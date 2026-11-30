// Item generation, auto-equip, auto-sell. Pure logic: no page, no clock, and every random number
// from the seeded generator in the save.
//
// A piece of gear is { tier (0 Common to 4 Legendary), level, name } and, for a dungeon's named
// Legendary, `legend` (the region id; its flavour text is in data/loot.js). The slot is the key it
// sits under in `hero.gear`. Nothing is ever kept in a bag: a piece that is better than the one
// worn goes on at once and the old one is sold, and anything else is sold on the spot.
//
// "Better" is more power: rarity plus a seventh of a step per level (`gearPower`, js/rules.js). So a
// newer piece of a lower rarity can replace an old Legendary, and the sprite can step back a look.
// A named Legendary that loses its place is never sold: it goes into the glass case at the tavern
// (`displayLegend`, js/tavern.js). What a piece does is in GEAR_STATS: one job per slot.
//
// tasks.js decides when something drops and writes the Chronicle line; this file makes the piece
// (`rollItem`, `legendItem`), judges it (`better`), and hands it over (`receive`). `gearMods`
// is the one door from gear into the rules, as `skillMods` is for skills.

import { TIERS } from '../data/items.js';
import {
  GEAR_SLOTS, NOUNS, TRINKETS, STARTING_NAMES, STARTING_CLOAK, ADVERBS, ADJECTIVES, DEGREES, QUALITIES, WHICH, WHAT, LEGENDARIES, GRADE_NAMES,
} from '../data/loot.js';
import { DUNGEONS } from '../data/dungeons.js';
import { GEAR_STATS, GEAR_MAX_POWER, LOOT, ENCHANTS, MAX_LEVEL, GRADE, sellPrice, mod, pick, pickWeighted, random, gearPower, workedLevel } from './rules.js';

export const SLOT_IDS = GEAR_SLOTS.map((s) => s.id);
export const SLOT_BY_ID = Object.fromEntries(GEAR_SLOTS.map((s) => [s.id, s]));
export const MAX_TIER = TIERS.length - 1;
export { sellPrice };

// ---------- what a hero starts with ----------

export function startingGear(cls) {
  const names = STARTING_NAMES[cls];
  const gear = {};
  for (const id of SLOT_IDS) gear[id] = names[id] ? { tier: 0, level: 1, name: names[id] } : null;
  return gear;
}
export const startingCloak = () => ({ tier: 0, level: LOOT.cloakLevel, name: STARTING_CLOAK });
export const slotOpen = (hero, slot) => slot !== 'cloak' || hero.level >= LOOT.cloakLevel;

// ---------- what a piece does ----------

const amount = (rule, item) => {
  if (rule.perLevel != null) return Math.max(0, workedLevel(item) - 1) * rule.perLevel; // the smith's work and the grade count as levels
  const v = (Math.max(0, gearPower(item)) / GEAR_MAX_POWER) * rule.at20;
  return rule.whole ? Math.round(v) : v;
};

// The numbers one piece adds, keyed like FX_KEYS: { roll: 2, critReward: 0.16 } for a weapon.
export function itemStats(slot, item) {
  const out = {};
  if (!item) return out;
  for (let rule = GEAR_STATS[slot]; rule; rule = rule.also) {
    const value = amount(rule, item);
    for (const key of rule.keys) out[key] = value;
  }
  return out;
}

const pct = (v) => {
  const p = v * 100;
  return (p >= 10 || Number.isInteger(+p.toFixed(1)) ? p.toFixed(0) : p.toFixed(1)) + '%';
};
const WORDS = {
  roll: (v) => `+${v} to every roll`,
  crit: (v) => `criticals on a ${20 - v} or better`,
  critReward: (v) => `criticals pay ${pct(v / 1.5)} more`,
  dodge: (v) => `+${pct(v)} chance to halve a hit`,
  hp: (v) => `+${pct(v)} hit points`,
  dr: (v) => `${pct(v)} less damage taken`,
  gold: (v) => `+${pct(v)} gold`,
  travel: (v) => `travel and knockout recovery ${pct(v)} quicker`,
  rest: (v) => `rests and potions heal ${pct(v)} more`,
  xp: (v) => `+${pct(v)} XP`,
};
// "+2 to every roll, criticals pay 11% more". A piece that does nothing yet says so.
export function describe(slot, item) {
  const stats = itemStats(slot, item);
  const parts = Object.keys(WORDS).filter((k) => stats[k] > 0).map((k) => WORDS[k](stats[k]));
  return parts.length ? parts.join(', ') : 'No bonus. It is, at least, paid for.';
}
export const rarityName = (item) => TIERS[item.tier].name;
export const flavorOf = (item) => (item?.legend ? LEGENDARIES[item.legend]?.flavor ?? null : null);

// Everything the hero is wearing, added up, with the smith's enchantments (js/smith.js), which belong to
// the slots. Cached until a slot's piece or the enchantments change (both are replaced, never edited).
const cache = new WeakMap();
export function gearMods(hero) {
  const hit = cache.get(hero);
  if (hit && hit.enchants === hero.enchants && SLOT_IDS.every((id, i) => hit.items[i] === hero.gear[id])) return hit.mods;
  const mods = {};
  for (const id of SLOT_IDS) {
    for (const [k, v] of Object.entries(itemStats(id, hero.gear[id]))) mods[k] = (mods[k] ?? 0) + v;
  }
  for (const e of Object.values(hero.enchants ?? {})) {
    for (const [k, v] of Object.entries(ENCHANTS[e] ?? {})) mods[k] = (mods[k] ?? 0) + v;
  }
  cache.set(hero, { items: SLOT_IDS.map((id) => hero.gear[id]), enchants: hero.enchants, mods });
  return mods;
}
// The same totals in words, for the Gear tab.
export function describeAll(hero) {
  const mods = gearMods(hero);
  return Object.keys(WORDS).filter((k) => mods[k] > 0).map((k) => WORDS[k](mods[k]));
}

// ---------- judging ----------

// Rarity first, then level. An empty slot loses to anything.
export const better = (item, worn) => !worn || gearPower(item) > gearPower(worn) + 1e-9 || (Math.abs(gearPower(item) - gearPower(worn)) < 1e-9 && item.tier > worn.tier);

// The open slot most in need of something: empty first, then lowest rarity, then lowest level.
export function weakestSlot(hero) {
  let worst = null;
  for (const id of SLOT_IDS) {
    if (!slotOpen(hero, id)) continue;
    const it = hero.gear[id];
    const rank = gearPower(it);
    if (!worst || rank < worst.rank) worst = { id, rank };
  }
  return worst.id;
}

// ---------- making a piece ----------

function nameFor(state, cls, slot, tier) {
  const [noun, kind] = slot === 'trinket' ? pick(state, TRINKETS[tier]) : NOUNS[cls][slot][tier];
  const way = Math.floor(random(state) * 3);
  if (way === 0) return `${pick(state, ADVERBS[tier])} ${pick(state, ADJECTIVES[kind])} ${noun}`;
  if (way === 1) return `${noun} of ${pick(state, DEGREES[tier])} ${pick(state, QUALITIES)}`;
  return `${noun} of the ${pick(state, WHICH)} ${pick(state, WHAT)}`;
}

// The rarity of something found: its level, where it came from, any skill that sharpens the eye,
// and luck. Monsters on the road and rare monsters never give better than Very Rare (`LOOT.cap`).
export function rollTier(state, level, source, quality = 0) {
  const t = Math.floor(level / 5 + (LOOT.shift[source] ?? 0) + quality + random(state) * LOOT.luck);
  return Math.max(0, Math.min(LOOT.cap[source] ?? MAX_TIER, t));
}

// One generated piece: { slot, item, lucky }. `slot` may be given (a story quest pays into the slot
// that needs it most); otherwise, `LOOT.aim` of the time, the slot that needs it most, and any open
// slot the rest. `LOOT.lucky` of the time the piece is a cut above its source: a rarity step (never
// to Legendary) and a level better.
export function rollItem(state, hero, { level, source, slot = null, quality = 0 }) {
  const open = SLOT_IDS.filter((id) => slotOpen(hero, id));
  const where = slot && open.includes(slot) ? slot : random(state) < LOOT.aim ? weakestSlot(hero) : pick(state, open);
  let tier = rollTier(state, level, source, quality);
  const lucky = random(state) < LOOT.lucky;
  if (lucky) { tier = Math.max(tier, Math.min(tier + 1, LOOT.luckyTierCap)); level = Math.min(MAX_LEVEL, level + 1); }
  const grade = pickWeighted(state, GRADE.weights.map((_, i) => i), (i) => GRADE.weights[i]);
  return { slot: where, item: { tier, level, name: nameFor(state, hero.class, where, tier), grade }, lucky };
}
// "Superior", or null for a piece with no grade (the starting kit, the named Legendaries, older finds).
export const gradeName = (item) => (item?.grade == null ? null : GRADE_NAMES[item.grade] ?? null);
// "Rare, Superior, level 12": a piece's rarity, grade, and level, for chips and the Chronicle.
export const pieceLabel = (item, sep = ' · ') => [TIERS[item.tier].name, gradeName(item), `Level ${item.level}`].filter(Boolean).join(sep);
// The same in a sentence: "Rare, Superior, level 12".
export const pieceText = (item) => [TIERS[item.tier].name, gradeName(item), `level ${item.level}`].filter(Boolean).join(', ');

// ---------- the gear score, and what a new piece changed ----------

// One number for everything worn: a hundred for each rarity step across the eight slots, plus a little for
// level, grade, and the smith's work (a level is about 14, a grade 4). The starting kit is 0; a full
// Legendary kit of level 20 is 5,371.
export const gearScore = (hero) => Math.round(100 * SLOT_IDS.reduce((n, id) => n + Math.max(0, gearPower(hero.gear[id])), 0));

// What putting `item` on in place of `old` does to the slot's numbers, line by line, in words:
// [{ label: 'Rolls', from: '+1', to: '+2' }]. A line that does not change is left out. Percentages keep one
// decimal here, so a grade's small step shows (14.7% to 15.3%, where the slot card says 15%).
const pct1 = (v) => `${+(v * 100).toFixed(1)}%`;
const CHANGE = {
  roll: ['Every roll', (v) => `+${v}`],
  critReward: ['Criticals pay', (v) => `${pct1(v / 1.5)} more`],
  dodge: ['Chance to halve a hit', (v) => pct1(v)],
  hp: ['Hit points', (v) => `+${pct1(v)}`],
  dr: ['Damage taken', (v) => `-${pct1(v)}`],
  gold: ['Gold', (v) => `+${pct1(v)}`],
  travel: ['Travel and recovery', (v) => `${pct1(v)} quicker`],
  rest: ['Rests and potions heal', (v) => `${pct1(v)} more`],
  xp: ['XP', (v) => `+${pct1(v)}`],
};
export function compareStats(slot, old, item) {
  const a = itemStats(slot, old);
  const b = itemStats(slot, item);
  const keys = Object.keys(CHANGE).filter((k) => (a[k] ?? 0) > 0 || (b[k] ?? 0) > 0);
  return keys.map((k) => ({ label: CHANGE[k][0], from: (a[k] ?? 0) > 0 ? CHANGE[k][1](a[k]) : 'nothing', to: (b[k] ?? 0) > 0 ? CHANGE[k][1](b[k]) : 'nothing', up: (b[k] ?? 0) > (a[k] ?? 0), same: Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-9 }))
    .filter((c) => !c.same && c.from !== c.to);
}

// A dungeon's named Legendary, at the dungeon's level (or `level`: a Warden of the Planar Rifts
// hands one over at level 20).
export function legendItem(regionId, level = DUNGEONS[regionId].level) {
  const l = LEGENDARIES[regionId];
  return { slot: l.slot, item: { tier: MAX_TIER, level, name: l.name, legend: regionId } };
}
export const wearsLegend = (hero, regionId) => hero.gear[LEGENDARIES[regionId].slot]?.legend === regionId;

// Chance of a piece from a won fight or a cleared room. Wisdom spots more; a natural 20 finds more.
export function dropChance(hero, source, crit) {
  return LOOT.drop[source] * (1 + LOOT.wisdom * Math.max(0, mod(hero.abilities.wis))) * (crit ? LOOT.critDrop : 1);
}

// ---------- handing it over ----------

// Equip the piece if it is better than what is worn and sell whichever one loses, unless it is a
// named Legendary: that is handed back as `kept`, unsold, for the tavern's glass case.
// Returns { equipped, old (the piece worn before, or null), gold (what the sale paid), kept }.
export function receive(hero, slot, item) {
  const old = hero.gear[slot] ?? null;
  const equipped = better(item, old);
  const loser = equipped ? old : item;
  const kept = loser?.legend ? loser : null;
  const gold = loser && !kept ? sellPrice(loser) : 0;
  if (equipped) hero.gear[slot] = item;
  hero.gold += gold;
  hero.stats.itemsFound += 1;
  if (equipped) hero.stats.upgrades += 1;
  hero.stats.soldFor += gold;
  return { equipped, old, gold, kept };
}
