// The save: create, load, store, migrate, export, and import.
// `lastSavedAt` is the real-world time (ms) the simulation has been run up to. On load, the gap
// between it and now is handed to `advance` as offline progress.

import { RACES } from '../data/races.js';
import { SKILLS_REWRITTEN } from '../data/chronicle.js';
import { CLASSES } from '../data/classes.js';
import { REGION_BY_ID, START_REGION } from '../data/regions.js';
import { chronicle, ADVENTURE_FIELDS, GROWTH_FIELDS, LEGACY_FIELDS, ROAD_FIELDS, EXPLORE_FIELDS, LATE_FIELDS, WORLD_FIELDS, PARCEL_FIELDS, STATS, abilityPointsBy } from './hero.js';
import { PLACES, PLACE_BY_ID } from '../data/places.js';
import { exploreTotal } from './explore.js';
import { SITE_BY_ID } from '../data/sites.js';
import { BOUNTIES, HAPPENING_BY_ID } from '../data/board.js';
import { CHOICE_BY_ID } from '../data/road.js';
import { DEED_BY_ID } from '../data/deeds.js';
import { BOONS, REST, SMITH, ENCHANTS, GRADE, HOUSE } from './rules.js';
import { startingGear, startingCloak, SLOT_IDS, MAX_TIER } from './loot.js';
import { LEGENDARIES, PARCEL_KINDS } from '../data/loot.js';
import { SKILL_BY_ID, BRANCH_BY_ID, soundSkills } from './skills.js';
import { MAX_LEVEL, PAST_CURVES, LOOT, TAVERN, xpForLevel, legacyFor } from './rules.js';
import { paragonRank, cleanTavernName, signOf } from './tavern.js';
import { newHouse, soundHouse, heroRooms } from './house.js';
import { TROPHIES, RIFT_RULES, WISP_CHOICES } from '../data/tavern.js';
import { REGIONS } from '../data/regions.js';

export const SAVE_VERSION = 9;
const SAVE_KEY = 'tavernborn.save.v1';
const EXPORT_PREFIX = 'TVB1.';

export function newSave(seed = (Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0, now = Date.now()) {
  return {
    version: SAVE_VERSION,
    lastSavedAt: now,
    rngSeed: seed >>> 0,
    tavern: { upgrades: {}, legends: [], legacyBonus: 0, trophies: [], relics: [], merchant: null, name: null, sign: { board: 'oak', ink: 'gold', emblem: 'none', motto: 0 }, emblems: [], house: newHouse() },
    activeHeroId: null,
    heroes: [],
  };
}

// The XP curve has been retuned twice (Phase 3, then Phase 4 when skills arrived). A hero from an
// older save is moved to the same place within their level on the current curve. Levels are
// never taken away.
function rescaleXp(h, old) {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(h.level) || 1));
  h.level = level;
  // At level 20 the XP past the old cap carries over whole, so Paragon ranks stay where they were.
  if (level >= MAX_LEVEL) { h.xp = xpForLevel(MAX_LEVEL) + Math.max(0, (Number(h.xp) || 0) - old[MAX_LEVEL]); return; }
  const from = old[level], to = old[level + 1];
  const part = Math.max(0, Math.min(0.999, ((Number(h.xp) || 0) - from) / (to - from)));
  h.xp = Math.round(xpForLevel(level) + part * (xpForLevel(level + 1) - xpForLevel(level)));
}

// Phase 4 (version 3): skills, the subclass, and ability score increases. A hero from an older
// save gets the ability points their level has already earned, and never fewer skill points than
// their levels and Feats are worth.
// Version 8 rewrote the skill trees (ranks and forks), so an older hero's skills are all handed back
// as points to spend again; the subclass stays. `h.rewritten` notes it for the Chronicle line.
function growthFields(h, version) {
  if (BRANCH_BY_ID[h.subclass]?.cls !== h.class) h.subclass = null;
  if (version < 8) {
    if (Array.isArray(h.skills) && h.skills.length) h.rewritten = true;
    h.skills = [];
  }
  h.skills = soundSkills(h.class, h.skills, h.subclass);
  const fields = GROWTH_FIELDS();
  if (version < 3) h.abilityPoints = abilityPointsBy(h.level);
  for (const [key, value] of Object.entries(fields)) h[key] ??= value;
  const earned = (h.level - 1) + h.feats.length;
  h.skillPoints = Math.max(Number(h.skillPoints) || 0, earned - h.skills.length);
}

// Phase 5 (version 4): gear is real. Before it, every slot held a bare `{ tier: 0 }`; each becomes
// the named piece of the class's starting kit, a hero already past level 5 is handed the cloak
// that level now comes with, and anything unreadable is put back to the starting piece. Nothing
// is taken away: gold, levels, skills, and points are not touched.
function gearFields(h) {
  const start = startingGear(h.class);
  const old = h.gear && typeof h.gear === 'object' ? h.gear : {};
  h.gear = {};
  for (const id of SLOT_IDS) {
    const it = old[id];
    const good = it && typeof it === 'object' && Number.isInteger(it.tier) && it.tier >= 0 && it.tier <= MAX_TIER;
    if (!good) { h.gear[id] = start[id]; continue; }
    const named = typeof it.name === 'string' && it.name;
    h.gear[id] = { tier: it.tier, level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(it.level) || 1)), name: named ? it.name : start[id]?.name ?? 'Unlabelled Piece' };
    if (Number.isInteger(it.grade) && GRADE.weights[it.grade] != null) h.gear[id].grade = it.grade; // quality grades (after the gear round)
    if (LEGENDARIES[it.legend]?.slot === id) h.gear[id].legend = it.legend;
    const forge = Math.min(SMITH.forgeMax, Math.floor(Number(it.forge) || 0)); // the smith's work (after round five)
    if (forge > 0) h.gear[id].forge = forge;
  }
  if (!h.gear.cloak && h.level >= LOOT.cloakLevel) h.gear.cloak = startingCloak();
}

// Phase 6 (version 5): the tavern is real. Upgrades are kept only if they are ranks that exist;
// the trophy wall is filled from every dungeon a hero here has already cleared; the legacy bonus
// is worked out again from the legends in the Hall. A hero already past level 20 has their
// Paragon ranks counted quietly, so the Chronicle does not announce them all at once.
function tavernFields(save) {
  const t = save.tavern && typeof save.tavern === 'object' ? save.tavern : {};
  const upgrades = {};
  for (const [id, rule] of Object.entries(TAVERN)) {
    const r = Math.floor(Number(t.upgrades?.[id]) || 0);
    if (r > 0) upgrades[id] = Math.min(r, rule.price.length);
  }
  const legends = Array.isArray(t.legends) ? t.legends.filter((l) => l && typeof l === 'object' && l.name) : [];
  const trophies = Array.isArray(t.trophies) ? [...new Set(t.trophies)].filter((id) => TROPHIES[id]) : [];
  for (const r of save.version < 5 ? REGIONS : []) {
    if (!trophies.includes(r.id) && save.heroes.some((h) => (h.dungeonClears?.[r.id] ?? 0) > 0)) trophies.push(r.id);
  }
  // The glass case (after Phase 7): one entry per named Legendary at most, each one that exists.
  const relics = (Array.isArray(t.relics) ? t.relics : []).filter((r, i, all) => r && LEGENDARIES[r.legend] && all.findIndex((x) => x?.legend === r.legend) === i)
    .map((r) => ({ legend: r.legend, level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(r.level) || 1)), hero: typeof r.hero === 'string' ? r.hero : '' }));
  // The merchant's visit (version 6): what has been bought today, kept only if readable.
  const m = t.merchant;
  const merchant = m && Number.isInteger(m.day) && Array.isArray(m.bought) ? { day: m.day, bought: m.bought.filter((id) => typeof id === 'string') } : null;
  // The name and the sign (after round four): kept if readable, else the tavern's own.
  const name = typeof t.name === 'string' ? cleanTavernName(t.name) : null;
  const sign = signOf({ tavern: t });
  // The sign's renown emblems (after the Quests tab was tidied): regions, each once.
  const emblems = Array.isArray(t.emblems) ? [...new Set(t.emblems)].filter((id) => REGION_BY_ID[id]) : [];
  // The building fund, furnishings, and rounds (after the two-week curve, no version change): a bare house for an older save.
  const house = soundHouse(t.house);
  save.tavern = { ...t, upgrades, legends, trophies, relics, merchant, name, sign, emblems, house, legacyBonus: legacyFor(legends.length) };
}

// After Phase 7 (version 6): choices on the road, boons, the merchant's potions, festivals, and
// deeds. Anything unreadable is dropped; a hero from an older save starts with none of them and earns
// every deed they have already done on their next task, each with its Chronicle line.
function roadFields(h) {
  for (const [key, value] of Object.entries(ROAD_FIELDS())) h[key] ??= value;
  if (h.choice && (!CHOICE_BY_ID[h.choice.id] || !Number.isFinite(h.choice.until))) h.choice = null;
  h.boons = Array.isArray(h.boons) ? h.boons.filter((b) => b && BOONS[b.id] && Number.isFinite(b.until)) : [];
  h.supplies = { potions: Math.max(0, Math.floor(Number(h.supplies?.potions) || 0)) };
  h.joined = Array.isArray(h.joined) ? h.joined.filter((k) => typeof k === 'string') : [];
  h.deeds = Array.isArray(h.deeds) ? [...new Set(h.deeds)].filter((id) => DEED_BY_ID[id]) : [];
  if (!h.deeds.includes(h.title)) h.title = null;
  // Well Rested (no version change): whole seconds waited, none for an older save.
  h.rested = Math.min(REST.cap * REST.every, Math.max(0, Math.floor(Number(h.rested) || 0)));
}

// Round five (no version change): the lesser delve chosen, bounties, and errands. Anything unreadable
// is dropped; a hero from an older save starts with none. A quest board's errand or regular count that
// cannot be read is cleared, so the board draws afresh.
function exploreFields(h) {
  for (const [key, value] of Object.entries(EXPLORE_FIELDS())) h[key] ??= value;
  if (!SITE_BY_ID[h.site]) h.site = null;
  const clears = {};
  for (const [id, n] of Object.entries(h.siteClears && typeof h.siteClears === 'object' ? h.siteClears : {})) if (SITE_BY_ID[id] && n > 0) clears[id] = Math.floor(n);
  h.siteClears = clears;
  const b = h.bounty;
  h.bounty = b && BOUNTIES[b.kind] && Number.isFinite(b.need) && Number.isFinite(b.have) && typeof b.title === 'string' ? b : null;
  if (!Number.isInteger(h.bountyDay)) h.bountyDay = null;
  h.errands = Array.isArray(h.errands) ? h.errands.filter((k) => typeof k === 'string').slice(-12) : [];
  if (typeof h.seen !== 'string') h.seen = null;
  if (h.delve && h.delve.site && !SITE_BY_ID[h.delve.site]) h.delve = null;
  for (const qp of Object.values(h.questProgress ?? {})) {
    if (!qp || typeof qp !== 'object') continue;
    if (qp.errand && !HAPPENING_BY_ID[qp.errand.id]) { qp.errand = null; qp.started = false; qp.step = 0; }
    if (qp.reg != null) qp.reg = Math.max(0, Math.floor(Number(qp.reg) || 0));
  }
}

// After round five (no version change): the career for the charts, the smith's enchantments, the mentor, the
// best floor under each of the Rifts' rules, and the wisp's colour. Anything unreadable is dropped; a hero from
// an older save starts with an empty career (the charts begin from the day it loads) and none of the rest.
function lateFields(h) {
  for (const [key, value] of Object.entries(LATE_FIELDS())) h[key] ??= value;
  const c = h.career && typeof h.career === 'object' ? h.career : {};
  const days = Array.isArray(c.days) ? c.days.map((d) => (Array.isArray(d) && d.length === 4 && d.every(Number.isFinite) ? d : null)) : [];
  const levelAt = {};
  for (const [l, t] of Object.entries(c.levelAt && typeof c.levelAt === 'object' ? c.levelAt : {})) if (l >= 1 && l <= MAX_LEVEL && Number.isFinite(t)) levelAt[l] = t;
  const ko = {};
  for (const [k, n] of Object.entries(c.ko && typeof c.ko === 'object' ? c.ko : {})) if ((REGION_BY_ID[k] || k === 'rift') && n > 0) ko[k] = Math.floor(n);
  h.career = { days, levelAt, ko };
  const enchants = {};
  const used = new Set();
  for (const id of SLOT_IDS) {
    const e = h.enchants?.[id];
    if (ENCHANTS[e] && !used.has(e)) { enchants[id] = e; used.add(e); }
  }
  h.enchants = enchants;
  if (typeof h.mentor !== 'string') h.mentor = null;
  for (const k of ['mentorDay', 'mentorRescue', 'mealDay']) if (!Number.isInteger(h[k])) h[k] = null;
  const t = h.takings;
  if (!t || ![t.day, t.gold, t.from].every((n) => Number.isFinite(n) && n >= 0) || !(t.last === null || Number.isFinite(t.last))) h.takings = null;
  const bests = {};
  for (const r of RIFT_RULES) if (h.riftBests?.[r.id] > 0) bests[r.id] = Math.floor(h.riftBests[r.id]);
  h.riftBests = bests;
  if (h.rift && !RIFT_RULES.some((r) => r.id === h.rift.rule)) h.rift.rule = 'still';
  if (h.rift && h.rift.from != null && !HOUSE.floors.includes(h.rift.from)) delete h.rift.from;
  if (!WISP_CHOICES.some((w) => w.id === h.wisp && w.color)) h.wisp = null;
  const fired = {};
  for (const [id, n] of Object.entries(h.fired && typeof h.fired === 'object' ? h.fired : {})) if (SKILL_BY_ID[id]?.sig && n > 0) fired[id] = Math.floor(n);
  h.fired = fired;
}

// The streak, exploring, and renown (after the Quests tab was tidied). No version change: anything unreadable
// is dropped, and a hero from an older save starts with no streak, nothing explored, and no renown.
function worldFields(h) {
  for (const [key, value] of Object.entries(WORLD_FIELDS())) h[key] ??= value;
  const s = h.streak && typeof h.streak === 'object' ? h.streak : {};
  const n = Number.isFinite(s.n) && s.n > 0 ? Math.floor(s.n) : 0;
  h.streak = { n, best: Math.max(n, Number.isFinite(s.best) && s.best > 0 ? Math.floor(s.best) : 0), charm: s.charm === true };
  const byRegion = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => REGION_BY_ID[k] && Number.isFinite(v) && v > 0).map(([k, v]) => [k, f(k, v)]));
  h.explore = byRegion(h.explore, (k, v) => Math.min(exploreTotal(k), v));
  h.renown = byRegion(h.renown, (k, v) => Math.floor(v));
  h.found = byRegion(h.found, (k, v) => Math.min(PLACES[k].length, Math.floor(v)));
  const jobs = Array.isArray(h.placeJobs) ? h.placeJobs : [];
  h.placeJobs = [...new Set(jobs)].filter((id) => ['job', 'den'].includes(PLACE_BY_ID[id]?.kind) && PLACES[PLACE_BY_ID[id].region].indexOf(PLACES[PLACE_BY_ID[id].region].find((p) => p.id === id)) < (h.found[PLACE_BY_ID[id].region] ?? 0));
  // A job in progress that no longer exists is dropped from the board.
  for (const qp of Object.values(h.questProgress ?? {})) if (qp?.job?.place && !h.placeJobs.includes(qp.job.place)) { qp.job = null; qp.started = false; qp.step = 0; }
}

// The gear round (no version change): sealed finds and the slots marked new. A parcel or mark that cannot be
// read is dropped; a hero from an older save starts with none.
const cleanItem = (it, slot) => {
  if (!it || typeof it !== 'object' || !Number.isInteger(it.tier) || it.tier < 0 || it.tier > MAX_TIER || typeof it.name !== 'string' || !it.name) return null;
  const out = { tier: it.tier, level: Math.max(1, Math.min(MAX_LEVEL, Math.floor(it.level) || 1)), name: it.name };
  if (Number.isInteger(it.grade) && GRADE.weights[it.grade] != null) out.grade = it.grade;
  if (LEGENDARIES[it.legend]?.slot === slot) out.legend = it.legend;
  const forge = Math.min(SMITH.forgeMax, Math.floor(Number(it.forge) || 0));
  if (forge > 0) out.forge = forge;
  return out;
};
function parcelFields(h) {
  for (const [key, value] of Object.entries(PARCEL_FIELDS())) h[key] ??= value;
  h.parcels = (Array.isArray(h.parcels) ? h.parcels : []).map((p) => {
    const item = p && SLOT_IDS.includes(p.slot) ? cleanItem(p.item, p.slot) : null;
    if (!item || !PARCEL_KINDS[p.kind] || typeof p.source !== 'string' || !Number.isFinite(p.at)) return null;
    return { slot: p.slot, item, kind: p.kind, source: p.source, lucky: p.lucky === true, at: p.at };
  }).filter(Boolean).sort((a, b) => a.at - b.at);
  const marks = {};
  for (const id of Object.keys(h.newGear && typeof h.newGear === 'object' ? h.newGear : {})) {
    if (!SLOT_IDS.includes(id)) continue;
    const was = h.newGear[id];
    if (was === null) marks[id] = null;
    else if (cleanItem(was, id)) marks[id] = cleanItem(was, id);
  }
  h.newGear = marks;
}

// Bring an older or partial save up to the current shape, or throw if it is not a save at all.
export function migrate(save) {
  if (!save || typeof save !== 'object' || !Array.isArray(save.heroes)) throw new Error('That is not a Tavernborn save.');
  if (typeof save.version !== 'number' || save.version > SAVE_VERSION) throw new Error('That save is from a newer version of Tavernborn.');
  for (const h of save.heroes) {
    if (!RACES[h.race] || !CLASSES[h.class] || !h.abilities || !h.appearance) throw new Error('That save has a hero this version cannot read.');
    h.stats = { ...STATS, ...h.stats };
    if (PAST_CURVES[save.version]) rescaleXp(h, PAST_CURVES[save.version]);
    // Phase 3 fields: travel, quests, dungeon runs, grudges, unread chapter cards.
    for (const [key, value] of Object.entries(ADVENTURE_FIELDS())) h[key] ??= value;
    if (!REGION_BY_ID[h.region]) h.region = START_REGION;
    h.feats ??= [];
    growthFields(h, save.version);
    gearFields(h);
    for (const [key, value] of Object.entries(LEGACY_FIELDS())) h[key] ??= value;
    roadFields(h);
    exploreFields(h);
    lateFields(h);
    worldFields(h);
    parcelFields(h);
    if (!['roam', 'quest', 'delve', 'rift'].includes(h.focus) || (h.focus === 'rift' && h.level < MAX_LEVEL)) h.focus = 'roam';
    // XP never sits below the hero's own level, whatever happened to the curve.
    h.xp = Math.max(Number(h.xp) || 0, xpForLevel(Math.min(h.level, MAX_LEVEL)));
    h.chronicle ??= [];
    h.bestiary ??= {};
    h.lines ??= h.chronicle.length;
    h.age ??= 0;
    if (h.rewritten) { delete h.rewritten; chronicle(h, 'growth', SKILLS_REWRITTEN.replace('{points}', h.skillPoints)); }
    if (save.version < 5) h.paragon = paragonRank(h);
  }
  tavernFields(save);
  if (save.heroes.length > heroRooms(save)) throw new Error('That save has more heroes than the roster holds.');
  // A mentor must be a legend in the Hall, and a legend mentors one hero at a time.
  const taken = new Set();
  for (const h of save.heroes) {
    if (h.mentor && (!save.tavern.legends.some((l) => l.id === h.mentor) || taken.has(h.mentor))) h.mentor = null;
    if (h.mentor) taken.add(h.mentor);
  }
  save.rngSeed = (Number(save.rngSeed) || 1) >>> 0;
  if (!Number.isFinite(save.lastSavedAt)) save.lastSavedAt = Date.now();
  if (!save.heroes.some((h) => h.id === save.activeHeroId)) save.activeHeroId = save.heroes[0]?.id ?? null;
  save.version = SAVE_VERSION;
  return save;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch (err) {
    console.warn('Could not read the save', err);
    return null;
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (err) {
    console.warn('Could not write the save', err);
    return false;
  }
}

// The save string: the save as JSON, UTF-8, base64, with a short prefix so it is recognizable.
export function exportSave(save) {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return EXPORT_PREFIX + btoa(bin);
}

export function importSave(text) {
  const trimmed = String(text).replace(/\s+/g, '');
  if (!trimmed.startsWith(EXPORT_PREFIX)) throw new Error('That does not look like a Tavernborn save string.');
  let parsed;
  try {
    const bin = atob(trimmed.slice(EXPORT_PREFIX.length));
    parsed = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    throw new Error('That save string is damaged or incomplete.');
  }
  return migrate(parsed);
}
