// The house (after the two-week curve): the building fund, furnishings, and rounds at the bar. The place
// late gold goes once the upgrades are bought. Pure logic: no page, no clock. Words in data/house.js, numbers in
// HOUSE (js/rules.js), drawings in js/ui/house-art.js.
//
// Everything here belongs to the tavern and is kept in `state.tavern.house`:
//   paid     { work id: gp }: paid into each project so far; it stays there whatever is built next
//   order    project ids in the order they were started: the new rooms stand along the common room in it
//   now      the project in hand, or null
//   share    the part of everything heroes earn on the road that is put aside for it (0 to 0.5)
//   tin      gp waiting behind the bar: put aside or left with nothing being built, or left over
//   start    the floor Rift runs start at, once the deep cellar is built
//   statue   which legend in the Hall stands in the gallery (an index into `legends`)
//   changes  [{ day, what }]: days whose news, board, or Rift rule the observatory changed
//   owned    { place in the room: [pieces bought] }, and `out` { place: the piece in the room }
//   rounds   rounds bought so far, and `slate` [{ name, n }]: by whom
//
// Gold is never lost between these: a payment is capped at what a project still needs, anything over
// waits in the tin, and with everything built the tin comes off the price of the next round.
//
// `advance` (js/sim.js) calls `putAside` and `hotMeal` after every task; the rest are the player's choices.

import { WORKS, WORK_BY_ID, HOUSE_TEXT, SPOTS, SPOT_BY_ID, ROUND_GIFTS, ROUND_TOASTS, DISHES } from '../data/house.js';
import { BOON_TEXT } from '../data/market.js';
import { HOUSE, MAX_HEROES, roundPrice } from './rules.js';
import { giveBoon } from './boons.js';
import { chronicle } from './hero.js';
import { dayOf, worldDate } from './world.js';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const mid = (name) => name.replace(/^The /, 'the ');
const gp = (n) => Math.round(n).toLocaleString('en-US');

export const newHouse = () => ({ paid: {}, order: [], now: null, share: 0, tin: 0, start: 1, statue: 0, changes: [], owned: {}, out: {}, rounds: 0, slate: [] });
export const houseOf = (state) => (state.tavern.house ??= newHouse());

// ---------- the building fund ----------

export const workCost = (id) => HOUSE.works[id];
export const paidInto = (state, id) => houseOf(state).paid[id] ?? 0;
export const leftToPay = (state, id) => workCost(id) - paidInto(state, id);
export const isBuilt = (state, id) => leftToPay(state, id) <= 0;
export const allBuilt = (state) => WORKS.every((w) => isBuilt(state, w.id));
// What every project still needs between them, less what is in the tin.
export const fundLeft = (state) => WORKS.reduce((n, w) => n + leftToPay(state, w.id), 0) - houseOf(state).tin;
// Which of its four stages a project is at.
export const stageOf = (state, id) => WORK_BY_ID[id].stages[Math.min(3, Math.floor((paidInto(state, id) / workCost(id)) * 4))];

// Write a line in the Chronicle of `hero`, if there is one to write in (the last hero may just have retired).
const note = (hero, kind, text, extra = {}) => { if (hero) chronicle(hero, kind, text, extra); };

// Put gold into the project in hand, opening it if that finishes it. Returns what it could not use.
function pour(state, hero, gold, events) {
  const h = houseOf(state);
  if (!h.now || !(gold > 0)) return gold;
  const id = h.now;
  const use = Math.min(gold, leftToPay(state, id));
  h.paid[id] = paidInto(state, id) + use;
  if (isBuilt(state, id)) {
    h.now = null;
    const w = WORK_BY_ID[id];
    events.push({ type: 'built', at: hero?.age ?? 0, text: w.done, work: id });
    note(hero, 'built', w.done, { roll: w.does });
  }
  return gold - use;
}

// Start on a project, or go back to one. Anything in the tin goes to it at once. Returns true if work began.
export function beginWork(state, hero, id, events = []) {
  const h = houseOf(state);
  if (!WORK_BY_ID[id] || isBuilt(state, id) || h.now === id) return false;
  h.now = id;
  if (!h.order.includes(id)) {
    h.order.push(id);
    note(hero, 'tavern', fill(HOUSE_TEXT.begun, { work: mid(WORK_BY_ID[id].name) }));
  }
  const tin = h.tin;
  h.tin = 0;
  h.tin = pour(state, hero, tin, events);
  return true;
}

// Pay into the project in hand from a hero's purse. Never more than the purse holds or the project needs.
// Returns what was paid.
export function payIn(state, hero, gold, events = []) {
  const h = houseOf(state);
  if (!h.now) return 0;
  const use = Math.floor(Math.min(Number(gold) || 0, hero.gold, leftToPay(state, h.now)));
  if (!(use > 0)) return 0;
  hero.gold -= use;
  pour(state, hero, use, events);
  return use;
}

// The share of everything earned on the road that is put aside.
export function setShare(state, share) {
  if (!HOUSE.shares.includes(share)) return false;
  houseOf(state).share = share;
  return true;
}

// After a task that brought in `earned` gold: the share goes to the project in hand, or into the tin while
// nothing is being built. It stops once every project is paid for. Returns what was put aside.
export function putAside(state, hero, earned, events) {
  const h = houseOf(state);
  if (!(h.share > 0) || !(earned > 0)) return 0;
  const use = Math.min(Math.floor(earned * h.share), hero.gold, h.now ? leftToPay(state, h.now) : fundLeft(state));
  if (!(use > 0)) return 0;
  hero.gold -= use;
  events.push({ type: 'aside', at: hero.age, aside: use });
  if (h.now) pour(state, hero, use, events);
  else h.tin += use;
  return use;
}

// What a hero brings in from the road, task by task, for the fund's "about so many days": the hero's day, the
// gold so far in it, the hero's age when the counting began, and what the day before came to (whole, or null).
const DAY = 86400;
const LEAST = 7200; // two hours' takings before a guess is worth making
export function noteTakings(hero, earned) {
  const day = Math.floor(hero.age / DAY);
  const t = (hero.takings ??= { day, gold: 0, from: hero.age, last: null });
  if (t.day !== day) {
    const counted = (t.day + 1) * DAY - t.from;
    t.last = day === t.day + 1 && counted >= LEAST ? Math.round((t.gold * DAY) / counted) : null;
    t.day = day; t.gold = 0; t.from = day * DAY;
  }
  if (earned > 0) t.gold += earned;
}
// Gold a day, going by the last day or so; null when it is too soon to say.
export function takingsPerDay(hero) {
  const t = hero.takings;
  if (!t) return null;
  const counted = hero.age - t.from;
  if (t.last != null) return Math.round(t.last * Math.max(0, 1 - counted / DAY) + t.gold) || null;
  return counted >= LEAST ? Math.round((t.gold * DAY) / counted) || null : null;
}

// A retiring hero leaves their purse to the tavern: to the project in hand, the rest to the tin; and once
// everything is built it buys rounds until it runs out. `heir` is the hero whose Chronicle takes it down, if any.
// Returns { gold, rounds }.
export function leavePurse(state, hero, heir, events = []) {
  const h = houseOf(state);
  const gold = Math.floor(hero.gold);
  if (!(gold > 0)) return { gold: 0, rounds: 0 };
  hero.gold -= gold;
  note(heir, 'built', fill(HOUSE_TEXT.left, { name: hero.name, gold: gp(gold) }));
  h.tin += pour(state, heir, gold, events);
  let rounds = 0;
  if (allBuilt(state)) while (h.tin >= roundPrice(h.rounds)) { h.tin -= roundPrice(h.rounds); chalkUp(state, hero.name, heir, events); rounds += 1; }
  if (rounds) note(heir, 'tavern', fill(HOUSE_TEXT.evening, { name: hero.name, count: rounds === 1 ? 'one round' : `${rounds} rounds` }));
  return { gold, rounds };
}

// ---------- what the rooms do ----------

// Hero slots on the roster: a fourth once the guest wing is built.
export const heroRooms = (state) => MAX_HEROES + (isBuilt(state, 'guest') ? 1 : 0);

// The deep cellar: the floor a run into the Rifts starts at.
export const riftStart = (state) => (isBuilt(state, 'cellar') ? houseOf(state).start : 1);
// What a run that started at `floor` pays on top, as a share of each floor's XP and gold.
export const deepPay = (floor) => HOUSE.deepPay[floor] ?? 0;
export function setRiftStart(state, floor) {
  if (!isBuilt(state, 'cellar') || !HOUSE.floors.includes(floor)) return false;
  houseOf(state).start = floor;
  return true;
}

// The gallery: the legend on the plinth.
export const statueOf = (state) => state.tavern.legends[houseOf(state).statue] ?? state.tavern.legends[0] ?? null;
export function setStatue(state, index) {
  if (!isBuilt(state, 'gallery') || !state.tavern.legends[index]) return false;
  houseOf(state).statue = index;
  return true;
}

// The kitchen: once in each of the hero's own days, a hot meal, after a task. Not while on the good bench.
export const dishOn = (date) => DISHES[dayOf(date) % DISHES.length];
export function hotMeal(state, hero, events) {
  if (hero.knockedOutUntil != null) return;
  const day = Math.floor(hero.age / 86400);
  if (hero.mealDay === day || !isBuilt(state, 'kitchen')) return;
  hero.mealDay = day;
  const { boon, hours } = HOUSE.meal;
  giveBoon(hero, boon, hours);
  const text = fill(HOUSE_TEXT.meal, { dish: dishOn(worldDate(state)) });
  events.push({ type: 'meal', at: hero.age, text });
  chronicle(hero, 'tavern', text, { roll: `${BOON_TEXT[boon].title}: ${BOON_TEXT[boon].does}, for ${hours} hours` });
}

// The observatory: change one thing about tomorrow, once a day. `what` is 'news' (the happenings), 'board'
// (the bounties), or 'rift' (the Rifts' rule). The change is kept by day number, and whatever draws that
// day asks `shiftOn` (js/world.js) about it.
export const CHANGEABLE = ['news', 'board', 'rift'];
export const changedTomorrow = (state, today) => houseOf(state).changes.find((c) => c.day === dayOf(today) + 1)?.what ?? null;
export function changeTomorrow(state, hero, what, today) {
  const h = houseOf(state);
  if (!isBuilt(state, 'observatory') || !CHANGEABLE.includes(what) || changedTomorrow(state, today)) return false;
  // Yesterday's changes are done with, but the world's clock may not have caught up with the last day or two.
  h.changes = h.changes.filter((c) => c.day >= dayOf(today) - 2);
  h.changes.push({ day: dayOf(today) + 1, what });
  note(hero, 'tavern', fill(HOUSE_TEXT.changed, { what: HOUSE_TEXT.what[what] }));
  return true;
}

// ---------- furnishings ----------

export const pieceCost = (pick) => HOUSE.furnishings[pick];
export const ownsPiece = (state, spot, pick) => (houseOf(state).owned[spot] ?? []).includes(pick);
export const piecesOwned = (state) => SPOTS.reduce((n, s) => n + (houseOf(state).owned[s.id]?.length ?? 0), 0);

// Buy a piece and put it in the room. Returns the price paid, or null.
export function buyPiece(state, hero, spot, pick) {
  const h = houseOf(state);
  const p = SPOT_BY_ID[spot]?.picks[pick];
  if (!p || ownsPiece(state, spot, pick) || hero.gold < pieceCost(pick)) return null;
  hero.gold -= pieceCost(pick);
  h.owned[spot] = [...(h.owned[spot] ?? []), pick].sort();
  h.out[spot] = pick;
  chronicle(hero, 'tavern', `${p.name} ${SPOT_BY_ID[spot].put}. ${p.about}`, { gain: `-${gp(pieceCost(pick))} gp` });
  return pieceCost(pick);
}
// Put a piece already bought back in the room, or (null) put away what is there.
export function placePiece(state, spot, pick) {
  const h = houseOf(state);
  if (!SPOT_BY_ID[spot] || (pick != null && !ownsPiece(state, spot, pick))) return false;
  if (pick == null) delete h.out[spot]; else h.out[spot] = pick;
  return true;
}

// ---------- rounds ----------

export const giftAt = (gift) => HOUSE.gifts[gift.id];
export const hasGift = (state, id) => houseOf(state).rounds >= HOUSE.gifts[id];
export const nextGift = (state) => ROUND_GIFTS.find((g) => giftAt(g) > houseOf(state).rounds) ?? null;
// What the next round costs the hero: with nothing left to build, whatever is in the tin comes off it.
export const tinOff = (state) => (allBuilt(state) ? Math.min(houseOf(state).tin, roundPrice(houseOf(state).rounds)) : 0);
export const roundCost = (state) => roundPrice(houseOf(state).rounds) - tinOff(state);

// One more on the slate, under a name, and whatever comes of it.
function chalkUp(state, name, hero, events) {
  const h = houseOf(state);
  h.rounds += 1;
  const row = h.slate.find((r) => r.name === name);
  if (row) row.n += 1; else h.slate.push({ name, n: 1 });
  const gift = ROUND_GIFTS.find((g) => giftAt(g) === h.rounds);
  if (gift) {
    events.push({ type: 'gift', at: hero?.age ?? 0, text: gift.name, gift: gift.id });
    note(hero, 'built', `${gift.name}. ${gift.does}`, { roll: `Round ${h.rounds} for the house` });
  }
}

// Buy a round for the house. Returns { price, toast }, or null when the purse is short.
export function buyRound(state, hero, events = []) {
  const h = houseOf(state);
  const price = roundCost(state);
  if (hero.gold < price) return null;
  h.tin -= tinOff(state);
  hero.gold -= price;
  const toast = fill(ROUND_TOASTS[h.rounds % ROUND_TOASTS.length], { name: hero.name });
  chronicle(hero, 'tavern', toast, { gain: price ? `-${gp(price)} gp` : undefined });
  chalkUp(state, hero.name, hero, events);
  return { price, toast };
}

// ---------- the save ----------

// The house from a save, with anything unreadable dropped. An older save starts with a bare one.
export function soundHouse(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const whole = (v, max = Number.MAX_SAFE_INTEGER) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : 0);
  const entries = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : []);
  const out = newHouse();
  for (const [id, n] of entries(src.paid)) if (WORK_BY_ID[id] && whole(n) > 0) out.paid[id] = whole(n, workCost(id));
  out.order = [...new Set([...(Array.isArray(src.order) ? src.order : []), ...Object.keys(out.paid)])].filter((id) => WORK_BY_ID[id]);
  const built = (id) => (out.paid[id] ?? 0) >= workCost(id);
  if (WORK_BY_ID[src.now] && !built(src.now)) { out.now = src.now; if (!out.order.includes(src.now)) out.order.push(src.now); }
  if (HOUSE.shares.includes(src.share)) out.share = src.share;
  out.tin = whole(src.tin);
  if (built('cellar') && HOUSE.floors.includes(src.start)) out.start = src.start;
  out.statue = whole(src.statue);
  out.changes = (Array.isArray(src.changes) ? src.changes : []).filter((c) => c && Number.isInteger(c.day) && CHANGEABLE.includes(c.what)).map((c) => ({ day: c.day, what: c.what }));
  for (const [id, list] of entries(src.owned)) {
    const picks = Array.isArray(list) ? [...new Set(list)].filter((i) => SPOT_BY_ID[id]?.picks[i] && Number.isInteger(i)).sort() : [];
    if (picks.length) out.owned[id] = picks;
  }
  for (const [id, pick] of entries(src.out)) if (out.owned[id]?.includes(pick)) out.out[id] = pick;
  out.rounds = whole(src.rounds);
  out.slate = (Array.isArray(src.slate) ? src.slate : []).filter((r) => r && typeof r.name === 'string' && whole(r.n) > 0).map((r) => ({ name: r.name, n: whole(r.n) }));
  return out;
}
