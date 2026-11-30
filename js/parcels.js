// Sealed finds (the gear round). Pure logic: no page, and every random number from the save's generator.
//
// `loot()` in js/tasks.js makes a piece and hands it to `deliver`. A piece that beats the one worn in its
// slot is sealed: wrapped in a bundle, a small chest, or a coffer (by where it came from, not by what is
// inside) and kept in `hero.parcels` until it is opened. Anything else is sold on the spot, as it always
// was. The player opens a parcel on the Hero tab (`openParcel`, `openAll`); one left `PARCEL.wait`
// seconds of the hero's own time is opened by the hero (`openDue`, called by `advance` after every
// task), and past `PARCEL.max` waiting the oldest is opened at once. A piece is judged again when it is
// opened, so one that something better has overtaken in the meantime is sold.
//
// `handOver` puts a piece on or sells it and writes the Chronicle line; it is the old body of `loot()`.
// `hero.newGear` keeps, for each slot that has changed since the Stats tab last showed it, the piece
// that was worn before (or null), so the Stats tab can mark the new ones and say what changed.

import { PARCEL_KINDS, PARCEL_TEXT, LOOT_LINES } from '../data/loot.js';
import { PARCEL, sellPrice, pick } from './rules.js';
import { receive, better, describe, rarityName, flavorOf, SLOT_BY_ID, gearScore, compareStats } from './loot.js';
import { chronicle, maxHp } from './hero.js';
import { displayLegend } from './tavern.js';

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '');
const CHEST_SOURCES = new Set(['quest', 'chest', 'keeper']);
export const parcelKind = (source, item) => (item.legend || source === 'boss' ? 'coffer' : CHEST_SOURCES.has(source) ? 'chest' : 'bundle');

// A made piece arrives: sealed if it beats what is worn and what waits for that slot, otherwise judged and
// sold now.
//   made: { slot, item, lucky } from `rollItem` or `legendItem`; opts: { source }
export function deliver(state, hero, events, made, opts) {
  const { slot, item } = made;
  const lucky = !!made.lucky;
  // Judged against what is worn and against anything already waiting for the same slot, so opened oldest
  // first, every parcel is better than the last.
  if (PARCEL.seal && better(item, hero.gear[slot] ?? null)) {
    if ((hero.parcels ?? []).some((p) => p.slot === slot && !better(item, p.item))) return sellAside(state, hero, events, slot, item, opts.source);
    const kind = parcelKind(opts.source, item);
    (hero.parcels ??= []).push({ slot, item, kind, source: opts.source, lucky, at: hero.age });
    const text = fill(pick(state, PARCEL_TEXT.found[kind]), { name: hero.name });
    events.push({ type: 'parcel', at: hero.age, text, kind, source: opts.source });
    chronicle(hero, 'parcel', text, { roll: fill(PARCEL_TEXT.waiting, { name: hero.name, hours: PARCEL.wait / 3600 }) });
    while (hero.parcels.length > PARCEL.max) openParcel(state, hero, 0, events, true);
    return null;
  }
  return handOver(state, hero, events, slot, item, { source: opts.source, lucky });
}

// A piece better than the one worn, but no better than one already put aside for the same slot: sold on the
// spot (a named Legendary goes into the glass case if it has room, as ever).
function sellAside(state, hero, events, slot, item, source) {
  hero.stats.itemsFound += 1;
  const shelved = item.legend ? displayLegend(state, hero, item) : false;
  const gold = shelved ? 0 : sellPrice(item);
  hero.gold += gold;
  hero.stats.soldFor += gold;
  const values = { item: item.name, gold, name: hero.name, flavor: flavorOf(item) };
  const text = shelved ? fill(LOOT_LINES.legendShelved, values) : fill(PARCEL_TEXT.outdone, values);
  events.push({ type: 'loot', at: hero.age, text, slot, tier: item.tier, level: item.level, name: item.name, equipped: false, gold, source, legend: item.legend });
  chronicle(hero, 'sold', text, { roll: `${rarityName(item)}, level ${item.level}.`, gain: gold ? `+${gold} gp` : undefined, tier: item.tier });
  return null;
}

// Put the piece on if it is better and sell whichever loses (a named Legendary goes into the glass case
// instead), then write it down. `how` is 'found' (judged where it was found), 'player' (opened on the
// Hero tab), or 'alone' (opened by the hero). Returns what `receive` returned.
export function handOver(state, hero, events, slot, item, { source, lucky = false, how = 'found', kind = null }) {
  const before = maxHp(hero);
  const got = receive(hero, slot, item);
  // A named Legendary that lost its place goes into the tavern's glass case, unless the case has one
  // as good already: then it is sold like anything else.
  const shelved = got.kept ? displayLegend(state, hero, got.kept) : false;
  if (got.kept && !shelved) { got.gold = sellPrice(got.kept); hero.gold += got.gold; hero.stats.soldFor += got.gold; }
  const gained = maxHp(hero) - before; // a better helm adds its hit points at once
  if (gained > 0 && hero.knockedOutUntil == null) hero.hp += gained;
  if (got.equipped) {
    hero.newGear ??= {};
    if (!(slot in hero.newGear)) hero.newGear[slot] = got.old ? { ...got.old } : null; // the first piece replaced since last seen
  }
  const values = { item: item.name, old: got.old?.name, gold: got.gold, slot: SLOT_BY_ID[slot].name, name: hero.name, flavor: flavorOf(item) };
  const oldShelved = got.equipped && got.old?.legend && shelved;
  let text = item.legend && !got.equipped ? fill(shelved ? LOOT_LINES.legendShelved : LOOT_LINES.legendSpare, values)
    : item.legend ? fill(LOOT_LINES.legend, values) + (got.old ? ' ' + fill(oldShelved ? LOOT_LINES.shelved : LOOT_LINES.legendOver, values) : '')
    : !got.equipped ? fill(pick(state, LOOT_LINES.sold), values)
    : oldShelved ? fill(LOOT_LINES.upgradeShelved, values)
    : got.old ? fill(pick(state, LOOT_LINES.upgrade), values)
    : fill(pick(state, LOOT_LINES.first), values);
  if (how === 'player') text = text.replace(/^Found: /, PARCEL_TEXT.opened + ' ');
  if (how === 'alone') text = fill(PARCEL_TEXT.alone, { name: hero.name, a: PARCEL_KINDS[kind]?.a ?? 'it' }) + ' ' + text.replace(/^Found: /, 'Inside: ');
  const does = describe(slot, item);
  events.push({ type: 'loot', at: hero.age, text, slot, tier: item.tier, level: item.level, name: item.name, equipped: got.equipped, gold: got.gold, source, legend: item.legend, lucky: lucky || undefined, opened: how === 'found' ? undefined : how });
  const luckyNote = lucky ? ' ' + fill(PARCEL_TEXT.lucky, { from: PARCEL_TEXT.from[source] ?? 'it' }) : '';
  chronicle(hero, got.equipped ? 'upgrade' : 'sold', text, { roll: `${rarityName(item)}, level ${item.level}. ${does[0].toUpperCase() + does.slice(1)}${luckyNote}`, gain: got.gold ? `+${got.gold} gp` : undefined, tier: item.tier });
  return got;
}

// Open parcel `index`. `alone` when the hero opens it unasked. Returns what the reveal card shows:
// the parcel, what `receive` returned, the piece worn before, the gear score before and after, and the
// slot's numbers that changed. Null if there is no such parcel.
export function openParcel(state, hero, index, events = [], alone = false) {
  const p = hero.parcels?.[index];
  if (!p) return null;
  hero.parcels.splice(index, 1);
  const was = hero.gear[p.slot] ?? null;
  const before = gearScore(hero);
  const got = handOver(state, hero, events, p.slot, p.item, { source: p.source, lucky: p.lucky, how: alone ? 'alone' : 'player', kind: p.kind });
  return { ...p, equipped: got.equipped, gold: got.gold, kept: got.kept, was, before, after: gearScore(hero), changes: got.equipped ? compareStats(p.slot, was, p.item) : [] };
}

// Every parcel, oldest first, opened by the player. Returns the list of reveals.
export function openAll(state, hero, events = []) {
  const out = [];
  while (hero.parcels?.length) out.push(openParcel(state, hero, 0, events));
  return out;
}

// After every task: a parcel that has waited long enough is opened by the hero.
export function openDue(state, hero, events) {
  while (hero.parcels?.length && hero.age >= hero.parcels[0].at + PARCEL.wait) openParcel(state, hero, 0, events, true);
}

// How long until parcel `p` opens itself, in seconds of the hero's time.
export const parcelLeft = (hero, p) => Math.max(0, p.at + PARCEL.wait - hero.age);
