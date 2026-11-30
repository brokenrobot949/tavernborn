// The streak (after the Quests tab was tidied): every d20 roll that stands, in any order, adds one. A natural
// 1 ends it; a critical (a natural 20, or a 19 for heroes whose criticals start there) gives a lucky charm,
// which takes the next natural 1 instead of the streak. One charm at a time. A knockout ends it too.
// The tiers (STREAK in js/rules.js) add gold, XP, gear finds, and rare monsters; tasks.js reads them through
// `streakMods`, `streakFinds`, and `streakRare`. Pure logic: no page.
//
// `hero.streak` is { n, best, charm }: the rolls so far, the longest ever, and whether a charm is held.

import { STREAK, pick } from './rules.js';
import { chronicle } from './hero.js';
import { STREAK_TIERS, STREAK_TEXT } from '../data/places.js';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const num = (n) => n.toLocaleString('en-GB');

export const streakOf = (hero) => (hero.streak ??= { n: 0, best: 0, charm: false });
export function streakTier(n) {
  let t = 0;
  while (t < STREAK.tiers.length && n >= STREAK.tiers[t]) t += 1;
  return t;
}
export const tierName = (t) => (t > 0 ? STREAK_TIERS[t - 1] : null);
const tierNow = (hero) => streakTier(hero.streak?.n ?? 0);

// What the streak adds now: { gold, xp } in the same numbers skills use, or null with no tier.
const MODS = STREAK.gold.map((gold, t) => (t ? Object.freeze({ gold, xp: STREAK.xp[t] }) : null));
export const streakMods = (hero) => MODS[tierNow(hero)];
export const streakFinds = (hero) => STREAK.finds[tierNow(hero)];
export const streakRare = (hero) => STREAK.rare[tierNow(hero)];

function say(hero, events, text, data = {}) {
  events.push({ type: 'streak', at: hero.age, text, ...data });
  chronicle(hero, 'streak', text, data.tier ? { tier: data.tier } : {});
}

// A roll stood: `r.outcome` is 'crit', 'hit', 'miss', or 'fumble' (a natural 1 that was not rerolled or overruled).
export function noteRoll(state, hero, r, events) {
  const s = streakOf(hero);
  const before = streakTier(s.n);
  if (r.outcome === 'fumble') {
    if (s.charm) {
      s.charm = false;
      s.n += 1;
      if (s.n - 1 >= STREAK.noteFrom) say(hero, events, fill(STREAK_TEXT.saved, { count: num(s.n - 1) }), { saved: s.n - 1 });
    } else {
      if (s.n >= STREAK.noteFrom) say(hero, events, fill(STREAK_TEXT.ended, { count: num(s.n), name: hero.name, blame: pick(state, STREAK_TEXT.blame) }), { ended: s.n });
      s.n = 0;
    }
  } else {
    s.n += 1;
    if (r.outcome === 'crit') s.charm = true;
  }
  if (s.n > s.best) s.best = s.n;
  if (s.n > (hero.stats.bestStreak ?? 0)) hero.stats.bestStreak = s.n;
  const after = streakTier(s.n);
  // Only the two top tiers are worth a line: the lower ones come and go every hour.
  if (after > before && after >= 3) say(hero, events, fill(STREAK_TEXT.tier, { tier: tierName(after), count: num(s.n) }), { tier: after });
}

// A knockout ends the streak as well.
export function streakKnocked(hero, events) {
  const s = streakOf(hero);
  if (s.n >= STREAK.noteFrom) say(hero, events, fill(STREAK_TEXT.knocked, { count: num(s.n) }), { ended: s.n });
  s.n = 0;
}
