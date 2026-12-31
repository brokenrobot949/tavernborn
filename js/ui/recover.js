// Two cards about the save itself (js/keep.js), neither of them part of the game's day:
//   `mountRecover`   shown instead of hero creation when there is a save that cannot be read. Nothing is written
//                    over until the player chooses: a backup, a save string, or a new tavern.
//   `showElsewhere`  shown over a page that has stopped because the game was opened in another tab.
// `backupList` is the list of backups, used here and in Settings.

import { importSave } from '../state.js';
import { backups, readBackup } from '../keep.js';
import { el, confirmBtn } from './dom.js';

const when = (ms) => {
  const d = new Date(ms);
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 86400000);
  const day = days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  return `${day}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
};

// Every backup with a button. `use(save)` is given the save in the one chosen.
export function backupList(use) {
  const note = el('p', { className: 'hint', attrs: { role: 'status' } });
  const list = backups();
  if (!list.length) return el('div', {}, el('p', { className: 'hint', textContent: 'No backups on this device yet. One is kept each day the game is opened, for three days.' }));
  return el('div', {},
    el('ul', { className: 'backups' }, ...list.map((b) => el('li', {},
      el('div', {}, el('strong', { textContent: when(b.at) }), el('p', { className: 'hint', textContent: b.who + (b.replaced ? '. Kept when it was last replaced.' : '') })),
      confirmBtn('Go back to this', 'Tap again to go back', () => {
        let save;
        try { save = readBackup(b.slot); } catch { note.textContent = 'That backup cannot be read either. Try an older one.'; return; }
        use(save);
      })))),
    note);
}

// `use(save)` plays a save the player has chosen; `startAfresh()` opens a new tavern.
export function mountRecover(root, { error, raw, use, startAfresh }) {
  const input = el('textarea', { className: 'save-text', rows: 3, placeholder: 'Paste a save string here', attrs: { 'aria-label': 'Save string to load' } });
  const note = el('p', { className: 'hint', attrs: { role: 'status' } });
  const copyNote = el('p', { className: 'hint', attrs: { role: 'status' } });
  root.append(el('main', { className: 'recover' },
    el('h1', { textContent: 'The ledger will not open' }),
    el('section', { className: 'panel' },
      el('p', { textContent: `${error} Nothing has been changed or thrown away.` }),
      el('p', { className: 'hint', textContent: 'If the game was updated today, close it and open it again first. That is often all it needs.' }),
      el('div', { className: 'row' }, el('button', { className: 'btn', type: 'button', textContent: 'Try again', onclick: () => location.reload() }))),
    el('section', { className: 'panel' }, el('h3', { textContent: 'Go back to a backup' }), backupList(use)),
    el('section', { className: 'panel' }, el('h3', { textContent: 'Load a save string' }), input,
      el('div', { className: 'row' }, el('button', { className: 'btn', type: 'button', textContent: 'Load this save', onclick: () => {
        try { use(importSave(input.value)); } catch (err) { note.textContent = err.message; }
      } })), note),
    el('section', { className: 'panel' }, el('h3', { textContent: 'Or start again' }),
      el('p', { className: 'hint', textContent: 'A new tavern takes the old one\'s place. What is left of the old save is kept to one side on this device, and can be copied here in case it can be mended.' }),
      el('div', { className: 'row' },
        el('button', { className: 'btn', type: 'button', textContent: 'Copy what is left', onclick: async () => {
          try { await navigator.clipboard.writeText(raw); copyNote.textContent = 'Copied.'; } catch { copyNote.textContent = 'This device would not allow the copy.'; }
        } }),
        confirmBtn('Start a new tavern', 'Tap again: a new tavern', startAfresh)), copyNote)));
}

export function showElsewhere(root, playHere) {
  root.querySelectorAll('.overlay').forEach((o) => o.remove());
  const b = el('button', { className: 'btn primary', type: 'button', textContent: 'Play here' });
  const overlay = el('div', { className: 'overlay elsewhere', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'elsewhere-title' } },
    el('div', { className: 'panel card' },
      el('h2', { id: 'elsewhere-title', textContent: 'Open in another tab' }),
      el('p', { textContent: 'The game is open somewhere else on this device, and only one of them can keep the ledger. This one has stopped, so nothing is lost.' }),
      b));
  b.onclick = () => { overlay.remove(); playHere(); };
  root.append(overlay);
  b.focus({ preventScroll: true });
}
