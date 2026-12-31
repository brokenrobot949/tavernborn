// d20 checks, the XP curve, proficiency, and the seeded random generator.
// Nothing here touches the page. Every random number comes from `state.rngSeed`, which lives in
// the save, so the same save and the same amount of time always give the same result.

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
export const ABILITY_NAMES = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
export const MAX_LEVEL = 20;
export const ABILITY_LEVELS = [4, 8, 12, 16, 19]; // levels that grant an ability score increase
export const ABILITY_POINTS = 2; // each increase is two points: +2 to one score or +1 to two
export const ABILITY_MAX = 20;

// ----- random numbers (mulberry32; the generator's whole state is one 32-bit number) -----
export function random(state) {
  const a = (state.rngSeed + 0x6d2b79f5) | 0;
  state.rngSeed = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (state, min, max) => min + Math.floor(random(state) * (max - min + 1));
export const roll = (state, sides) => randInt(state, 1, sides);
export const pick = (state, list) => list[Math.floor(random(state) * list.length)];
export function pickWeighted(state, list, weightOf) {
  const weights = list.map(weightOf);
  let r = random(state) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    r -= weights[i];
    if (r < 0) return list[i];
  }
  return list[list.length - 1];
}

// ----- numbers every system shares -----
export const mod = (score) => Math.floor((score - 10) / 2);
export const proficiency = (level) => 2 + Math.floor((level - 1) / 4); // +2 at level 1, +6 at 17

// Pacing: hours since creation at which each level should land (design doc, "Leveling and
// pacing"; levels the doc does not list are filled in between).
// Levels 3 to 6 sit later than the doc's first table (40 min, 2 h, 5 h, 10 h): in Rob's play test
// they came too fast to feel earned.
// Levels 12 to 20 were moved earlier after Rob's play test (version 7): the month-long curve spent
// 27 of its 30 days on levels 11 to 20, up to three and a half days a level. Now level 20 lands at
// 21 days and no level takes much more than two (levels 1 to 11 are unchanged).
// Moved again after Rob's play test (version 9): three weeks was still too long to hold interest, so level
// 20 lands at 14 days. Levels 1 to 7 are unchanged; from level 8 each level is a little longer than the one
// before, from 10 hours (level 8) to 33 (level 20), so no late level takes much more than a day.
export const LEVEL_TARGET_HOURS = [0, 0, 1 / 6, 1, 3, 6.5, 11, 18, 28, 42, 60, 82, 106, 131, 157, 184, 212, 241, 271, 303, 336];
// The three-week targets (save versions 7 and 8) and the month-long ones (versions 4 to 6), for the XP
// curves older saves were made on.
const THREE_WEEK_TARGET_HOURS = [0, 0, 1 / 6, 1, 3, 6.5, 11, 18, 30, 48, 72, 105, 141, 180, 222, 266, 312, 359, 407, 455, 504];
const MONTH_TARGET_HOURS = [0, 0, 1 / 6, 1, 3, 6.5, 11, 18, 30, 48, 72, 105, 144, 192, 247, 312, 384, 468, 552, 636, 720];

// XP_RATE[level] is the XP per second a hero is expected to earn while working toward that level,
// so the XP a level costs is its share of the target hours times that rate. A new hero fighting
// at their own level earns about 0.5 a second. From level 7 the rate climbs, because a hero who
// spends their skill points and ability increases earns faster the more of them they have.
// Tuned with the simulator (tools/simulate.html, or `node tools/simulate.mjs`), whose stand-in
// player spends every point: the median simulated hero lands near every target and reaches
// level 20 at about 30 days. Changing a rate moves every saved hero's XP bar; state.js keeps the
// older curves (PAST_CURVES) so an older save keeps its place within its level.
// Phase 5 raised every rate from level 6 by about 6%: gear adds to rolls, to XP, and to what a
// critical pays, so a geared hero earns that much faster.
// Version 9 raised every rate from level 8 by about 7%: with exploring, renown, the streak, and the gear
// round, the simulated hero earned that much more than the rates said and reached each level 6 to 7% early.
export const XP_RATE = [0, 0, 0.5, 0.5, 0.5, 0.5, 0.51, 0.57, 0.635, 0.66, 0.68, 0.715, 0.74, 0.765, 0.765, 0.765, 0.765, 0.765, 0.765, 0.79, 0.79];
// The rates before version 9, for the curves older saves were made on.
const RATE_TO_V8 = [0, 0, 0.5, 0.5, 0.5, 0.5, 0.51, 0.57, 0.595, 0.615, 0.635, 0.67, 0.69, 0.715, 0.715, 0.715, 0.715, 0.715, 0.715, 0.74, 0.74];
export function curve(rates, hours = LEVEL_TARGET_HOURS) {
  const total = [0, 0];
  for (let level = 2; level <= MAX_LEVEL; level++) total[level] = total[level - 1] + 3600 * (hours[level] - hours[level - 1]) * rates[level];
  return total.map(Math.round);
}
const XP_FOR_LEVEL = curve(XP_RATE);
export const xpForLevel = (level) => XP_FOR_LEVEL[Math.min(level, MAX_LEVEL)];
// Curves older saves were made on: [save version, XP rate per level]. Version 1 (Phases 1 and 2)
// priced levels after 6 at 0.48 a second; version 2 (Phase 3) at 0.51.
// Version 3 (Phase 4) is the rate list below. Versions 4 to 6 are the rates before version 9 on the
// month-long targets, versions 7 and 8 the same rates on the three-week targets.
const flat = (late) => RATE_TO_V8.map((_, level) => (level < 2 ? 0 : level <= 6 ? 0.5 : late));
const PHASE_4_RATE = [0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.54, 0.56, 0.58, 0.6, 0.63, 0.65, 0.675, 0.675, 0.675, 0.675, 0.675, 0.675, 0.7, 0.7];
const monthCurve = curve(RATE_TO_V8, MONTH_TARGET_HOURS);
const threeWeekCurve = curve(RATE_TO_V8, THREE_WEEK_TARGET_HOURS);
export const PAST_CURVES = {
  1: curve(flat(0.48), MONTH_TARGET_HOURS), 2: curve(flat(0.51), MONTH_TARGET_HOURS), 3: curve(PHASE_4_RATE, MONTH_TARGET_HOURS),
  4: monthCurve, 5: monthCurve, 6: monthCurve, 7: threeWeekCurve, 8: threeWeekCurve,
};

// One d20 check. `rerollOne` is the Goblin quirk: a natural 1 is rolled again, once.
// `critFrom` is the lowest die that counts as a critical (skills lower it from 20).
// `advantage` rolls two dice and keeps the better; `dropped` is the other one.
export function check(state, bonus, dc, { rerollOne = false, critFrom = 20, advantage = false } = {}) {
  let die = roll(state, 20);
  let dropped = null;
  if (advantage) {
    dropped = roll(state, 20);
    if (dropped > die) [die, dropped] = [dropped, die];
  }
  let rerolled = false;
  if (die === 1 && rerollOne) { die = roll(state, 20); rerolled = true; }
  const total = die + bonus;
  const outcome = die >= critFrom ? 'crit' : die === 1 ? 'fumble' : total >= dc ? 'hit' : 'miss';
  return { die, bonus, total, dc, outcome, rerolled, dropped };
}

// Intelligence: XP added per point of modifier. It was 2% before ability scores could rise; at
// that rate a Wizard with Intelligence 20 ran a tenth ahead of every other class.
export const INT_XP = 0.01;

// What each roll result is worth, as a share of the full reward.
export const REWARD = { crit: 1.5, hit: 1, miss: 0.5, fumble: 0.4 };

// The pacing simulator's "what if monsters hit harder?" switch. The game never changes it.
export const WHAT_IF = { damage: 1 };

// Damage from one task. A natural 20 costs nothing, a success costs a little, a miss the full
// die, and a natural 1 the die plus half again.
export function taskDamage(state, outcome, dmgDie, dodgeChance) {
  if (outcome === 'crit') return 0;
  const base = roll(state, dmgDie);
  let dmg = outcome === 'hit' ? Math.floor(base / 3) : outcome === 'miss' ? base : base + Math.ceil(dmgDie / 2);
  if (dmg > 1 && random(state) < dodgeChance) dmg = Math.ceil(dmg / 2); // Dexterity: dodging hits
  return dmg;
}

// ----- fighting above or below your level -----
// A monster, quest, or dungeon above the hero's level is harder to roll against and hits harder
// for every level of the gap, and pays more XP. One below the hero's level pays a little less.
// Pushing ahead is allowed and rarely worth it; staying behind is safe and slow.
export const OUTMATCHED_DC = 1; // added to the DC per level the hero is short
export const OUTMATCHED_DAMAGE = 0.25; // share added to the damage die per level short
const XP_PER_LEVEL_ABOVE = 0.12;
const XP_PER_LEVEL_BELOW = 0.06;
export function levelGapXp(gap) {
  return gap >= 0 ? 1 + Math.min(5, gap) * XP_PER_LEVEL_ABOVE : Math.max(0.4, 1 + gap * XP_PER_LEVEL_BELOW);
}

// ----- a world that expects the hero to grow (Phase 4) -----
// Ability score increases and skills add to every roll and take the edge off every hit. The DCs
// and damage dice written in data/ were tuned in Phase 3 for a hero with neither, so anything of
// level 4 or more is a little harder to roll against and hits a little harder than its entry
// says, rising with its level. The Chronicle prints the DC actually rolled against.
// Tuned with the simulator; rerun it after touching these.
export const GROWN = { dcFrom: [5, 8, 10, 13, 15, 18], damagePerLevel: 0.02, damageFrom: 3 };
export const grownDc = (level) => GROWN.dcFrom.filter((l) => level >= l).length;
export const grownDamage = (level) => 1 + GROWN.damagePerLevel * Math.max(0, level - GROWN.damageFrom);

// Numbers for tasks that are not one written monster: quest steps and dungeon bosses' purses.
// A hero at the task's level needs about an 8 on the die.
export const baseDc = (level) => 11 + proficiency(level);
export const baseDamage = (level) => Math.round(2 + 1.7 * level);
export const baseGold = (level) => [Math.round(1 + 0.5 * level), Math.round(3 + 1.4 * level)];

// ----- quests -----
export const QUEST_STEP_SECONDS = [240, 300];
export const QUEST_XP_PER_SECOND = 0.5; // a step's XP for a full success, per second it took
export const QUEST_DONE_XP = 150; // bonus for finishing the quest
export const QUEST_DAMAGE = 1.3; // quest steps hit harder than a monster of the same level
export const QUEST_GOLD = 6; // a step pays this many monsters' worth of gold
export const questDoneGold = (level) => 20 * (2 + level);
export const STORY_QUESTS = 6;

// ----- dungeons -----
export const DELVE_XP_PER_SECOND = 0.62; // a room's XP for a full success, per second it took
export const DELVE_GOLD = 1; // multiplier on the dungeon's room gold
export const BOSS_SECONDS = [240, 360];
export const BOSS_XP = 400;
export const BOSS_LOSS_SHARE = 0.25; // XP share for losing to the boss
export const bossGold = (level) => 30 * (2 + level);
export const DUNGEON_POTIONS = 2; // potions the hero carries into one run
export const CONFIDENCE_LIMIT = 3; // knockouts in a row in one dungeon before the hero roams instead
export const GRUDGE_BONUS = 2; // Dwarf quirk: added to rolls against anything that has knocked them out

// ----- travel -----
export const TRAVEL_SECONDS_PER_REGION = 150;
export const RETURN_SECONDS_PER_REGION = 75; // walking back out after a knockout, capped at ten minutes

// ----- healing -----
// After each Roam or Quest task the hero gets back a small share of their maximum plus a share of
// whatever is missing. The second part matters: the more hurt the hero is, the more comes back, so
// harder monsters wear a hero down gradually instead of tipping them over all at once.
export const REST_FLAT = 0.05;
export const REST_MISSING = 0.25;
export const restHeal = (max, hp) => Math.max(1, Math.ceil(max * REST_FLAT + (max - hp) * REST_MISSING));

// Knockout recovery: 15 minutes at level 1 up to 2 hours at level 20, before reductions.
export const recoverySeconds = (level) => Math.round(900 + ((level - 1) * (7200 - 900)) / 19);

// Healing potions are bought and drunk automatically when gold allows.
export const POTION_BELOW = 0.35; // drink when HP is under this share of the maximum
export const POTION_HEAL = 0.5;
export const potionPrice = (level) => 8 + 4 * level;

// The tavern cleric ends a knockout at once for a fee that grows with the time left and the
// hero's level. It costs roughly an hour or two of earnings: handy in a session, pointless overnight.
export const skipFee = (level, secondsLeft) => Math.max(5, Math.ceil((secondsLeft / 60) * (4 + 2 * level)));

// ----- growth -----
// Respec at the tavern: all skill points back and the subclass open again. The price rises with
// level: a few hours of a hero's earnings at that level (450 gp at 3, 3,250 at 10, 11,500 at 20).
export const respecPrice = (level) => 25 * level * (level + 3);

// ----- gear and loot (Phase 5; level weighed more after the visual pass) -----
// A piece's power is its rarity (Common 0 to Legendary 4) plus a seventh of a rarity step for every
// level above 1 (`gearPower`). So seven levels are worth one step: a level 3 Legendary (power 4.3)
// is worn until a Very Rare of level 11 or so, or a Rare of level 18, comes along. Every slot does
// one job, and its number is `at20` (what a Legendary of level 20 gives) in proportion to power.
// The starting kit (Common, level 1) is worth exactly nothing. Along the usual path (rarity about a
// fifth of the level) the numbers match the Phase 5 table; a piece far ahead of its level is worth
// less than it was. `keys` are the same numbers skills change (FX_KEYS in js/skills.js). The weapon
// has two lines: power sets its bonus to rolls (a whole number), level what a critical pays.
export const GEAR_LEVEL_STEP = 1 / 7;
// A piece the smith has reforged (`forge`, 0 to 3) counts each time as one level more.
// Quality grades (after the gear round): every piece found is Worn, Sound, Fine, Superior, or Masterwork
// (`grade` 0 to 4, names in GRADE_NAMES, data/loot.js). Fine counts as the piece's own level; each grade
// above or below is worth `GRADE.step` of a level. A piece with no grade (the starting kit, the named
// Legendaries, anything from before grades) counts as Fine. `weights` are the odds of each grade.
export const GRADE = { mid: 2, step: 0.25, weights: [3, 3, 3, 2, 1] };
export const gradeLevels = (item) => (item?.grade == null ? 0 : (item.grade - GRADE.mid) * GRADE.step);
// A piece's level for its numbers: its level, the smith's work, and its grade.
export const workedLevel = (item) => item.level + (item.forge ?? 0) + gradeLevels(item);
export const gearPower = (item) => (item ? item.tier + Math.max(0, workedLevel(item) - 1) * GEAR_LEVEL_STEP : -1);
export const GEAR_MAX_POWER = 4 + 19 * GEAR_LEVEL_STEP;
export const GEAR_STATS = {
  weapon: { keys: ['roll'], at20: 4, whole: true, also: { keys: ['critReward'], perLevel: 0.02 } },
  offhand: { keys: ['dodge'], at20: 0.07425 },
  head: { keys: ['hp'], at20: 0.099 },
  body: { keys: ['dr'], at20: 0.099 },
  hands: { keys: ['gold'], at20: 0.1485 },
  feet: { keys: ['travel', 'recovery'], at20: 0.2475 },
  cloak: { keys: ['rest', 'potion'], at20: 0.198 },
  trinket: { keys: ['xp'], at20: 0.0495 },
};
export const LOOT = {
  cloakLevel: 5, // the Cloak slot opens, and a Common cloak is handed over
  // Chance of a piece from a monster beaten on the road and from a dungeon room cleared cleanly.
  // Quests and beaten bosses always give one.
  drop: { roam: 0.01, room: 0.1 },
  critDrop: 2, // a natural 20 multiplies the chance
  wisdom: 0.1, // each point of Wisdom modifier adds this share to the chance
  // Rarity: tier = level / 5 + the source's shift + luck (anything up to one tier), rounded down.
  // So each source has a ceiling for its level. A monster on the road never has better than Very
  // Rare on it, and that only near the end; quests run about a tier behind bosses; a boss of level
  // 18 or 20 is where Legendaries come from.
  // With quality grades, monsters on the road and rare monsters were moved closer to the rarity the hero
  // wears (roam -1.6 and rare -1.3 before), so their pieces win more often, and capped at Very Rare (`cap`),
  // so neither ever drops a Legendary.
  shift: { roam: -1.2, odd: -1.1, room: -0.9, quest: -0.8, chest: -0.5, boss: -0.2, rare: -0.6, elusive: -0.8, keeper: -0.6 },
  cap: { roam: 3, rare: 3 },
  luck: 1,
  legend: 0.15, // chance that a beaten boss also gives up its dungeon's named Legendary
  // After the gear round: so that ordinary finds can win too. `aim` is the chance that a piece goes to
  // the slot that needs it most (as a story quest's always does) rather than any slot. `lucky` is the
  // chance that a piece is "a cut above": a rarity step and a level better than its source gives, but
  // never made Legendary by luck (those still come from bosses, quests at the top, and chests).
  aim: 0.4,
  lucky: 0.06,
  luckyTierCap: 3,
};
// Sealed finds (the gear round). A piece better than the one worn arrives sealed, in a bundle, a small
// chest, or a coffer, and waits on the Hero tab to be opened. Anything else is sold on the spot as
// before. If nobody opens it, the hero does after `wait` seconds of their own time; past `max` waiting,
// the oldest is opened at once. `seal` is only switched off by tools/check-sim.mjs, for the older checks
// that watch pieces go on the moment they are found.
export const PARCEL = { wait: 4 * 3600, max: 10, seal: true };
// What a piece sells for: more with its level, doubling with each rarity step.
export const sellPrice = (item) => Math.round((5 + 2 * item.level) * 2 ** item.tier * (1 + 0.1 * (item.grade == null ? 0 : item.grade - GRADE.mid)));

// ----- the tavern and legacy (Phase 6) -----
// Tavern upgrades are bought with the active hero's gold and belong to The Wobbly Griffin, so
// every hero, present and future, has them. Each has a few ranks; `price[r]` buys rank r + 1.
// A first hero holds about 20,000 gp at level 8, 65,000 at 10, 170,000 at 12, 500,000 at 15, and
// 1.5 million at 20, so the last ranks are what a whole career saves up for. Everything together
// costs about 3 million: more than one hero earns.
//   room      knockout recovery, added to the same number boots and skills use (60% off at most)
//   stable    travel, added to the same number boots use (75% off at most, as before)
//   notice    odd jobs: more XP and gold per rank, and their gear a little rarer
//   trophies  hooks for the trophy wall; nothing else
export const TAVERN = {
  room: { price: [2500, 15000, 60000, 200000, 600000], per: 0.08 },
  stable: { price: [2500, 15000, 60000, 200000, 600000], per: 0.08 },
  notice: { price: [2000, 12000, 50000, 175000, 500000], per: 0.1, quality: 0.1 },
  trophies: { price: [5000, 50000, 300000], hooks: [3, 6, 8] },
};
export const MAX_HEROES = 3; // hero slots on the roster (the guest wing adds one); one adventures at a time
// The house (js/house.js; words in data/house.js): the sinks for gold once every upgrade is bought. The
// simulated hero earns about 1.35 million on the way to level 20, and 125,000 a day on the road after it.
//   works        the five projects of the building fund, paid for a little at a time by any hero
//   shares       the parts of everything earned on the road that may be put aside for it
//   meal         what the kitchen gives, once in each of a hero's own days
//   floors       where a run into the Rifts may start, once the deep cellar is built
//   deepPay      what a run that starts there pays on top, in XP and gold, on every floor. A deeper start means a
//                shorter run, so without this it paid less by the day (measured; see CLAUDE.md)
//   furnishings  the price of each place's three pieces; looks only
//   round        a round for the house: the first costs this, and each one after costs this much more
//   gifts        the rounds after which something comes of it (ROUND_GIFTS); 'tankard' is every fifth
export const HOUSE = {
  works: { kitchen: 1000000, gallery: 1500000, cellar: 2500000, guest: 3000000, observatory: 4000000 },
  shares: [0, 0.1, 0.25, 0.5],
  meal: { boon: 'hardy', hours: 4 },
  floors: [1, 5, 10, 15],
  deepPay: { 5: 0.15, 10: 0.35, 15: 0.7 },
  furnishings: [20000, 90000, 350000],
  round: 10000,
  gifts: { known: 1, tankard: 5, motto: 10, goose: 25, title: 50, brass: 100 },
};
export const roundPrice = (bought) => HOUSE.round * (bought + 1);
export const LEGACY = { perLegend: 0.02, cap: 0.1 }; // XP for every future hero, per retired legend
export const legacyFor = (legends) => Math.min(LEGACY.cap, LEGACY.perLegend * legends);

// Staying on their feet: the Guard capstones raise XP by `perHour` for every whole hour since the last knockout,
// up to the capstone's own `steady` number (js/tasks.js, steadyXp).
export const STEADY = { perHour: 0.01 };

// What Delve can turn into after a clear (`hero.then`; null delves again).
export const THENS = ['roam', 'quest', 'onward'];

// The Planar Rifts: after level 20, an endless dungeon one floor at a time. Each floor is one
// roll, harder than the last; hit points come back a little between floors, as on the road. A
// knockout sends the hero home and the next run starts at floor 1 (or at the floor chosen, with the
// deep cellar built). Every tenth floor has a
// Warden, who always leaves a piece of gear and sometimes one of the eight named Legendaries.
//   pay   what every floor pays on top of a dungeon room of the same length. A run ends in a knockout, so without it
//         the Rifts paid about half what any other order does at level 20.
export const RIFT = {
  pay: { xp: 2.6, gold: 2 },
  secs: [90, 150],
  dcEvery: 3, // +1 DC every this many floors
  damagePerFloor: 0.12,
  rewardPerFloor: 0.04, // XP and gold per floor
  wardenEvery: 10,
  legend: 0.05, // chance a Warden also gives up a named Legendary the hero is not wearing
};
// Paragon ranks: titles only. XP earned after level 20 keeps counting, and rank r needs
// `PARAGON_XP * r * (r + 1) / 2` of it: 50,000 for the first, 150,000 for the second, and so on.
export const PARAGON_XP = 50000;
export const paragonXpFor = (rank) => (PARAGON_XP * rank * (rank + 1)) / 2;
export function paragonRankFor(extraXp) {
  const x = Math.max(0, extraXp);
  let r = Math.max(0, Math.floor((Math.sqrt(1 + (8 * x) / PARAGON_XP) - 1) / 2));
  while (paragonXpFor(r + 1) <= x) r += 1; // square roots can land a hair short
  while (r > 0 && paragonXpFor(r) > x) r -= 1;
  return r;
}

// ----- after Phase 7: the road, the merchant, festivals, deeds -----
// Boons: short spells of luck that come from a choice on the road, the travelling merchant, or a
// festival. Each is a handful of the same numbers skills and gear change (FX_KEYS in js/skills.js),
// held on the hero until a time on the hero's own clock (`hero.boons`). The same boon again
// extends the old one rather than stacking on it.
export const BOONS = {
  luck: { roll: 1 },
  scholar: { xp: 0.1 },
  fortune: { gold: 0.15 },
  swift: { travel: 0.3 },
  hardy: { dr: 0.1 },
  keen: { crit: 1 },
  blessed: { roll: 1, rest: 0.3 },
  festive: { xp: 0.1, gold: 0.1 },
  cursed: { roll: -1 },
};
// Well Rested: a hero waiting at the tavern while another is out banks rested time, one second for
// every `every` seconds waited, `cap` seconds at most (an hour banked for every three waited, a full
// day after three days). The bank is kept as whole seconds waited, so it adds up exactly however
// the time is cut up. Out adventuring, the bank runs down second for second on the hero's
// own clock, except while they recover at the tavern, and while any is left every XP earned is
// `xp` larger (50%).
export const REST = { every: 3, cap: 24 * 3600, xp: 0.5 };
// Choices on the road. Now and then, between tasks out in the open, the hero meets something and
// waits for word from the player. If none comes within `wait`, the hero picks on their own.
export const ROAD = {
  first: [3600, 7200], // the first meeting, in seconds of the hero's age
  every: [3 * 3600, 6 * 3600], // and then one every this many seconds
  wait: 4 * 3600,
  fromLevel: 2,
};
// What a choice pays in XP is worth so many minutes of work at the hero's level. Gold, and what the
// merchant charges, is counted in units that grow with level (25 gp at level 1, about 5,000 at 10,
// and 40,000 at 20) because a hero's purse does.
export const workXp = (level, minutes) => Math.round(minutes * 60 * XP_RATE[Math.max(2, Math.min(MAX_LEVEL, level))]);
export const goldUnit = (level) => Math.round(5 * level ** 3 + 20);
// The travelling merchant: in the Vale on about six days in ten (by the device's calendar), four
// wares on each visit, one of each per visit.
export const MERCHANT = { chance: 0.6, wares: 4 };

// ----- round five: rare monsters, mastery, lesser delves, the notice board, happenings -----
// Rare monsters (data/rares.js): each roam task has `chance` of meeting one of the region's two (never
// one more than a level above the hero), and `elusive` of meeting its elusive beast while that beast's
// condition holds (night, dusk, dawn, or the region's weather). A rare one beaten always leaves a
// piece of gear (LOOT.shift.rare and .elusive; .keeper is a lesser delve's keeper after the first time).
export const RARE = { chance: 0.01, elusive: 0.006 };
// Mastery: a monster's defeats earn ranks at these counts (rare ones sooner). Each rank takes a tenth off
// the damage that monster does and adds a twentieth to its gold. It never touches XP.
export const MASTERY = { at: [10, 100, 500], rareAt: [3, 10, 30], dr: 0.1, gold: 0.05 };
export function masteryRank(count, rare) {
  const at = rare ? MASTERY.rareAt : MASTERY.at;
  return at.filter((n) => (count ?? 0) >= n).length;
}
// Lesser delves (data/sites.js): short runs that pay a little under a dungeon's rate, so they are a
// change from the road and not a quicker one.
export const SITE = { xpPerSecond: 0.52, bossXp: 150, bossSeconds: [180, 240] };
// Happenings (data/board.js, js/world.js): what each kind does to its region for the day.
export const HAPPENING = { gold: 0.25, rare: 3, loot: 2, jobsGold: 0.5, jobsQuality: 0.3, errandGold: 1 };
// Regulars: every `every`th odd job in a region is for its regular client, while their story lasts.
export const REGULAR_EVERY = 4;

// ----- after round five: the smith, mentors, the Rifts' rules, and Paragon keepsakes -----
// The smith at the tavern, paid from the hero's purse in gold units (goldUnit above).
//   Reforging a piece makes it count as one level more (`gearPower`), three times at most; the n-th time
//   costs 2n gold units of the piece's own level. The work goes with the piece: when something better
//   comes along and the piece is sold, so is the work.
//   An enchantment belongs to a slot, not a piece, so it stays when the piece in that slot changes. Each
//   of the eight may be on one slot at a time; putting it on another slot moves it. Each costs
//   `enchantUnits` gold units of the hero's level, and the numbers are the same ones skills and gear change.
export const SMITH = { forgeMax: 3, forgeUnits: 2, enchantUnits: 8 };
export const ENCHANTS = {
  keen: { crit: 1 },
  sure: { roll: 1 },
  warding: { dr: 0.05 },
  vigour: { hp: 0.05 },
  thrift: { gold: 0.1 },
  learning: { xp: 0.03 },
  wayfaring: { travel: 0.15, recovery: 0.15 },
  mending: { rest: 0.15, potion: 0.15 },
};
export const forgePrice = (item) => (item && (item.forge ?? 0) < SMITH.forgeMax ? goldUnit(item.level) * SMITH.forgeUnits * ((item.forge ?? 0) + 1) : null);
export const enchantPrice = (level) => goldUnit(level) * SMITH.enchantUnits;
// Mentors: a legend in the Hall may take one hero on the roster in hand. Once in each of that hero's own
// days (24 hours adventuring) the mentor sends word, with a boon of their class's kind for `hours`; and the
// first knockout of each such day is over in `rescue` of the usual time.
export const MENTOR = { hours: 4, rescue: 0.5 };

// ----- after the Quests tab was tidied: the streak, exploring, and renown (js/streak.js, js/explore.js) -----
// The streak counts every d20 roll that stands; a natural 1 ends it, a critical gives a lucky charm that takes
// the next natural 1 instead. Each array is indexed by tier (0 none, 1 Warmed up ... 4 Unstoppable).
export const STREAK = {
  tiers: [10, 25, 50, 100],
  gold: [0, 0.05, 0.1, 0.15, 0.2],
  xp: [0, 0, 0, 0.05, 0.1],
  finds: [1, 1, 1.25, 1.5, 2], // gear drop chances from monsters and rooms
  rare: [1, 1, 1, 1, 2], // rare monsters while roaming
  noteFrom: 25, // a streak this long or longer is worth a Chronicle line when it ends or is saved
};
// Exploring: a roam explores 1 point of a region, a quest step half that. `points` is how many each region
// holds, set from the simulator so that a hero leaving at the usual time has explored about 85% of it (the
// early regions are mostly story quests, so they hold few). Places are found as the share passes each of `at`.
export const EXPLORE = {
  points: { mugwick: 25, mumblewood: 75, saltmarrow: 1600, peaks: 3000, gloamfen: 5000, cinder: 9400, underdeep: 9700, wyrmspire: 7200 },
  roam: 1, quest: 0.5,
  at: [0.05, 0.15, 0.27, 0.4, 0.53, 0.66, 0.8, 0.94],
  lookout: 0.06, // a lookout clears this share of the region's fog at once
  rumour: 2, // the elusive beast, more often where a rumour has been found
  lasting: 0.2, // rests and potions heal this much more
  shortcut: 1, // rooms fewer in every delve
  cacheUnits: 2, boonHours: 4, jobUnits: 1, // a cache's purse and a found job's fee, in gold units
};
// Renown: `top` is what each region's highest rank needs, set from the simulator so that a hero leaving at the
// usual time is at rank 3 and near rank 4 (the top two ask for staying on, or coming back). The ranks are
// those shares of it. What each deed is worth, and what the ranks give.
export const RENOWN = {
  top: { mugwick: 600, mumblewood: 900, saltmarrow: 2800, peaks: 4700, gloamfen: 6700, cinder: 12700, underdeep: 13100, wyrmspire: 9900 },
  ranks: [1 / 15, 3 / 15, 6 / 15, 10 / 15, 1],
  roam: 1, quest: 2, room: 3, questDone: 15, place: 25, cleared: 40,
  merchant: 0.1, rare: 1.5, gold: 0.1,
};
