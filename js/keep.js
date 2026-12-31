// Keeping the save safe on this device (the twelve fixes). The game's own save code is js/state.js; this is
// the only file that reads and writes it in the browser's storage. It does three things:
//
//   One page in charge. Two tabs open on the same save would each write their own version over the other's.
//     Every page has an id of its own, and the last one opened (or told "Play here") writes it down (`claim`).
//     A page that finds another's id there stops playing and never writes again until it is told to.
//   Backups. The save as it was the first time it was opened or kept each day, three days of them, so there is
//     something to go back to (`backUp`, `backups`, `readBackup`). Replacing the whole tavern keeps one more, in a
//     place of its own so it never pushes out a day's.
//   Damage. A save that cannot be read is never written over: `readSave` says what is wrong, js/ui/recover.js
//     asks the player what to do, and what is left of the old save is put aside (`setAsideDamaged`).
//
// It also remembers when the save was last copied off this device, for the reminder. All of this belongs to the
// device and none of it is in the save.

import { SAVE_KEY, migrate } from './state.js';
import { dayOf } from './world.js';

const OWNER_KEY = 'tavernborn.incharge';
const BACKUP_KEY = 'tavernborn.backup.'; // + 0, 1, 2 for the days, and 3 for the tavern last replaced
const BACKUPS = 3;
const REPLACED = 3;
const DAMAGED_KEY = 'tavernborn.damaged';
const COPIED_KEY = 'tavernborn.copied';
export const COPY_AFTER_DAYS = 7; // how long without a copy elsewhere before the game mentions it

const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key, value) => { try { localStorage.setItem(key, value); return true; } catch { return false; } };
const drop = (key) => { try { localStorage.removeItem(key); } catch { /* storage blocked: nothing there to drop */ } };

// ---------- one page in charge ----------

const me = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export function claim() { if (!set(OWNER_KEY, me)) drop(OWNER_KEY); } // too full to write: then nobody else holds it either
// (With storage blocked there is nothing to fight over, so the page is always in charge.)
export function inCharge() { const now = get(OWNER_KEY); return now === null || now === me; }
export function onTaken(tell) {
  addEventListener('storage', (e) => { if (e.key === OWNER_KEY && !inCharge()) tell(); });
}

// ---------- the save ----------

// What is on this device: { save } if it can be read, { save: null } if there is nothing, or
// { save: null, error, raw } if there is something that cannot be read.
export function readSave() {
  const raw = get(SAVE_KEY);
  if (!raw) return { save: null };
  try {
    const save = migrate(JSON.parse(raw));
    backUp(save, raw);
    return { save };
  } catch (err) {
    console.warn('Could not read the save', err);
    return { save: null, raw, error: err instanceof SyntaxError ? 'The save on this device is damaged.' : err.message };
  }
}

// Write the save, if this page is the one in charge. Returns false if it was not written.
export function writeSave(save) {
  if (!inCharge()) return false;
  const raw = JSON.stringify(save);
  backUp(save, raw);
  if (set(SAVE_KEY, raw)) return true;
  // Out of room: the oldest backup is worth less than today's progress.
  const oldest = backups().at(-1);
  if (oldest) { drop(BACKUP_KEY + oldest.slot); known = null; return set(SAVE_KEY, raw); }
  return false;
}

// ---------- backups ----------

const label = (save) => {
  const h = save.heroes.find((x) => x.id === save.activeHeroId) ?? save.heroes[0];
  const others = save.heroes.length - 1;
  return h ? `${h.name}, level ${h.level}${others > 0 ? `, and ${others} more` : ''}` : `${save.tavern.legends.length} in the Hall`;
};

// The backups on this device, newest first: [{ slot, at, day, who, replaced }]. Read once, and again after any change.
let known = null;
export function backups() {
  if (known) return known;
  const list = [];
  for (let slot = 0; slot <= REPLACED; slot++) {
    try {
      const b = JSON.parse(get(BACKUP_KEY + slot));
      if (b && Number.isFinite(b.at) && typeof b.raw === 'string') list.push({ slot, at: b.at, day: b.day, who: String(b.who ?? ''), replaced: slot === REPLACED });
    } catch { /* a backup that cannot be read is no backup; its slot is used next */ }
  }
  return (known = list.sort((a, b) => b.at - a.at));
}

// Keep a backup, once a day; or with `replaced`, now, because the whole tavern is about to be replaced.
let keptDay = null;
export function backUp(save, raw = JSON.stringify(save), { replaced = false, now = new Date() } = {}) {
  const day = dayOf(now);
  if (!replaced && keptDay === day) return false;
  if (!save.heroes.length && !save.tavern?.legends?.length) return false; // nothing worth keeping yet
  let slot = REPLACED;
  if (!replaced) {
    keptDay = day; // a device too full for a backup is not asked again until tomorrow
    const days = backups().filter((b) => b.slot !== REPLACED);
    if (days.some((b) => b.day === day)) return false;
    slot = Array.from({ length: BACKUPS }, (_, i) => i).find((i) => !days.some((b) => b.slot === i)) ?? days.at(-1).slot;
  }
  known = null;
  return set(BACKUP_KEY + slot, JSON.stringify({ at: now.getTime(), day, who: label(save), raw }));
}

// The save in a backup, ready to play. Throws if it cannot be read.
export function readBackup(slot) {
  return migrate(JSON.parse(JSON.parse(get(BACKUP_KEY + slot)).raw));
}

// What is left of a save that could not be read, put where nothing writes over it.
export const setAsideDamaged = (raw) => set(DAMAGED_KEY, raw);

// ---------- the reminder to copy the save somewhere else ----------

// { at: when the save was last copied (or the game first played here), copied: whether it ever was, told: the day last mentioned }
function copyNote() {
  try { const n = JSON.parse(get(COPIED_KEY)); if (Number.isFinite(n?.at)) return n; } catch { /* start a new note */ }
  const n = { at: Date.now(), copied: false, told: null };
  set(COPIED_KEY, JSON.stringify(n));
  return n;
}
export function noteCopied(now = Date.now()) { set(COPIED_KEY, JSON.stringify({ at: now, copied: true, told: null })); }
export function copyAge(now = Date.now()) {
  const n = copyNote();
  const days = Math.max(0, Math.floor((now - n.at) / 86400000));
  return { days, copied: !!n.copied, due: days >= COPY_AFTER_DAYS };
}
// True at most once a day while a copy is due, so the away card mentions it without nagging.
export function mentionCopy(now = new Date()) {
  const n = copyNote();
  if (!copyAge(now.getTime()).due || n.told === dayOf(now)) return false;
  set(COPIED_KEY, JSON.stringify({ ...n, told: dayOf(now) }));
  return true;
}
