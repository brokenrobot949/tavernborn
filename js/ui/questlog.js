// The Quests tab's sheet: the quest log and the notice board, sliding up from the two buttons at the top
// of the tab. The log is everything the hero has on, grouped into "Here" and "Elsewhere": the story quest
// in hand or the next one waiting, the regular's next job, today's errands, the bounty in hand, the
// dungeon that opens the road on, the lesser delves not yet cleared, and at level 20 the Rifts. Nothing
// in it is new: it gathers what the region cards and the Hero tab's chips already say. Tapping an entry
// with a place closes the sheet and opens that region's card at the part that matters. The notice board
// is the day's three bounties, one of which may be taken a day.

import { REGIONS, REGION_BY_ID } from '../../data/regions.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { QUESTS } from '../../data/quests.js';
import { SITES } from '../../data/sites.js';
import { REGULARS } from '../../data/board.js';
import { regionOpen } from '../hero.js';
import { currentQuest, storyReady, storyOpensAt } from '../tasks.js';
import { happeningsOn, dayOf } from '../world.js';
import { postingsOn, canTake, takeBounty, bountyReward } from '../board.js';
import { STORY_QUESTS, MAX_LEVEL } from '../rules.js';
import { riftRuleOn, RIFT_RULE_BY_ID } from '../rifts.js';
import { regularBeat } from '../explore.js';
import { PLACE_BY_ID } from '../../data/places.js';
import { el, num, confirmBtn } from './dom.js';
import { icon } from './icons.js';
import { REGION_COLORS } from './map.js';

// A thin bar, filled to a share.
export function bar(have, need) {
  const fill = el('i');
  fill.style.width = `${Math.min(100, (100 * have) / need)}%`;
  return el('div', { className: 'bar thin' }, fill);
}

// One entry, in the log or on a region's quest board: an icon, a kind, a title, a line under it, a bar
// if there is a count, and on the right either a button (`action`) or an arrow when the whole entry is
// a button (`onOpen`). `region` sets the colour.
export function logCard({ glyph, kind, title, note, have, need, region, done, today, action, onOpen }) {
  const kids = [
    el('span', { className: 'log-icon' }, icon(glyph)),
    el('div', { className: 'log-body' },
      el('p', { className: 'log-kind', textContent: kind }),
      el('p', { className: 'log-title', textContent: title }),
      note ? el('p', { className: 'hint', textContent: note }) : null,
      need ? bar(have, need) : null),
    action ?? (onOpen ? el('span', { className: 'log-go', attrs: { 'aria-hidden': 'true' } }) : null),
  ];
  const cls = 'log-entry' + (done ? ' done' : '') + (today && !done ? ' today' : '') + (action || onOpen ? ' with-end' : '');
  const node = onOpen
    ? el('button', { type: 'button', className: cls, onclick: onOpen, attrs: { 'aria-label': `${title}. Open ${REGION_BY_ID[region].name} on the map` } }, ...kids)
    : el('div', { className: cls }, ...kids);
  if (region) node.style.setProperty('--region', REGION_COLORS[region]);
  return node;
}

// Everything on the log, most pressing first. `part` is the part of the region's card that shows it.
export function questEntries(state, hero, now = new Date()) {
  const out = [];
  const here = hero.region;
  const open = REGIONS.filter((r) => regionOpen(hero, r.id));

  // The story: the quest in hand here, then any story quest waiting elsewhere.
  const qp = hero.questProgress[here];
  const q = hero.focus === 'quest' && qp?.started ? currentQuest(hero) : null;
  if (q?.story) out.push({ glyph: 'scroll', kind: 'Story quest, in hand', title: q.title, note: `Step ${Math.min(qp.step + 1, q.steps)} of ${q.steps}.`, have: qp.step, need: q.steps, region: here, part: 'board' });
  for (const r of open) {
    const p = hero.questProgress[r.id];
    const done = p?.done ?? 0;
    if (done >= STORY_QUESTS || (q?.story && r.id === here)) continue;
    const title = QUESTS[r.id][done].title;
    if (storyReady(hero, r.id)) out.push({ glyph: 'scroll', kind: 'Story quest, ready', title, note: `Story quest ${done + 1} of ${STORY_QUESTS}. ${r.id === here ? 'Order Quest to take it.' : `Travel to ${r.name} and order Quest.`}`, have: done, need: STORY_QUESTS, region: r.id, part: 'board' });
    else if (r.id === here || done > 0) out.push({ glyph: 'lock', kind: 'Story quest, waiting', title, note: `Opens at level ${storyOpensAt(r.id, done)}. Odd jobs until then.`, have: done, need: STORY_QUESTS, region: r.id, part: 'board' });
  }
  // Errands: today's happenings in open regions, each once a day.
  const news = happeningsOn(now, state);
  for (const r of open) {
    const h = news[r.id];
    if (!h) continue;
    const ran = (hero.errands ?? []).includes(`${h.id}-${h.day}`);
    const inHand = q?.errand && r.id === here;
    out.push({ glyph: 'star', kind: ran ? 'Errand, done today' : inHand ? 'Errand, in hand' : 'Errand, today only', title: h.errand.title, note: ran ? null : `${h.name}. First on the quest board there; set at ${hero.name}'s own level and pays a piece of gear.`, region: r.id, part: 'board', done: ran, today: true });
  }
  // The bounty in hand.
  const b = hero.bounty;
  if (b) out.push({ glyph: 'board', kind: 'Bounty', title: b.title, note: `${Math.min(b.have, b.need)} of ${b.need}. ${b.about}`, have: b.have, need: b.need });
  // Jobs found while exploring, wherever they wait.
  for (const id of hero.placeJobs ?? []) {
    const p = PLACE_BY_ID[id];
    // One left behind in a region the hero has outgrown pays for that region's level: its own board still has it.
    if (!p || (p.region !== here && REGION_BY_ID[p.region].levels[1] < hero.level - 3)) continue;
    const inHand = p.region === here && qp?.started && qp?.job?.place === id;
    out.push({ glyph: p.kind === 'den' ? 'skull' : 'scroll', kind: inHand ? 'Found job, in hand' : 'Found while exploring', title: p.job.title, note: `${p.name}. ${p.region === here ? 'Next on the quest board here.' : `On the quest board in ${REGION_BY_ID[p.region].name}.`} Pays a piece of gear and a purse.`, region: p.region, part: 'board' });
  }
  // The regular here: the first, or the second once renown brings them.
  const rb = regularBeat(hero, here, qp?.reg ?? 0);
  if (rb) out.push({ glyph: 'heart', kind: rb.who === REGULARS[here] ? 'A regular' : 'A second regular', title: `${rb.who.name}: job ${rb.index + 1} of ${rb.who.beats.length}`, note: 'Every fourth odd job on the board here is theirs. After the last, they send a piece of gear.', have: rb.index, need: rb.who.beats.length, region: here, part: 'board' });
  // The dungeon that opens the road on.
  const next = REGIONS.find((r) => !(hero.dungeonClears[r.id] > 0));
  if (next && regionOpen(hero, next.id)) {
    const d = DUNGEONS[next.id];
    const after = REGIONS[REGIONS.indexOf(next) + 1];
    out.push({ glyph: 'door', kind: 'The road on', title: `Clear ${d.name}`, note: `Built for level ${d.level}${hero.level < d.level ? `; ${hero.name} is level ${hero.level}` : ''}. ${after ? `It opens ${after.name}.` : 'It is the last dungeon of the road.'}`, region: next.id, part: 'places' });
  }
  // Lesser delves not yet cleared, up to the hero's level.
  for (const r of open) {
    for (const s of SITES[r.id]) {
      if (hero.siteClears?.[s.id] || s.level > hero.level) continue;
      out.push({ glyph: 'flag', kind: 'Lesser delve, not cleared', title: s.name, note: `Built for level ${s.level}. Its keeper gives a good piece of gear the first time.`, region: r.id, part: 'places' });
    }
  }
  // The Rifts, from level 20: today's rule and the best floor under it.
  if (hero.level >= MAX_LEVEL) {
    const rule = hero.rift?.rule ? RIFT_RULE_BY_ID[hero.rift.rule] : riftRuleOn(now, state);
    const best = hero.riftBests?.[rule.id] ?? 0;
    out.push({ glyph: 'vortex', kind: hero.rift ? `The Rifts, floor ${hero.rift.floor}` : 'The Rifts today', title: rule.name, note: `${rule.does} Deepest under this rule: ${best ? `floor ${num(best)}` : 'not yet tried'}. Deepest of all: floor ${num(hero.stats.riftBest ?? 0)}.` });
  }
  return out;
}

// A key for redrawing: changes whenever something the log shows changes.
export function questLogKey(state, hero, now = new Date()) {
  return JSON.stringify(questEntries(state, hero, now).map((e) => [e.kind, e.title, e.have, e.need, e.done]));
}

// How many things on the log are live (not done today).
export const liveCount = (state, hero, now = new Date()) => questEntries(state, hero, now).filter((e) => !e.done).length;

// The sheet itself. `goTo(region, part)` opens a region's card. Returns the two nodes to keep in the tab
// (the dimmed page behind and the sheet), and open, close, and refresh.
export function mountQuestSheet(app, goTo) {
  let which = 'log';
  let isOpen = false;
  let key = '';
  let last = null; // [state, hero]
  let hideTimer = 0;

  const title = el('h3', { id: 'quest-sheet-title' });
  const tab = (id, label) => el('button', { type: 'button', className: 'sheet-tab', textContent: label, attrs: { role: 'tab' }, onclick: () => { which = id; key = ''; draw(); } });
  const tabs = { log: tab('log', 'Quest log'), board: tab('board', 'Notice board') };
  const body = el('div', { className: 'sheet-body' });
  const closeBtn = el('button', { type: 'button', className: 'btn quiet', textContent: 'Close', onclick: () => close() });
  const scrim = el('div', { className: 'sheet-scrim', hidden: true, onclick: () => close() });
  const panel = el('section', { className: 'sheet', hidden: true, attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'quest-sheet-title' } },
    el('div', { className: 'sheet-top' },
      el('div', { className: 'sheet-grip', attrs: { 'aria-hidden': 'true' } }),
      el('div', { className: 'sheet-head' }, title, closeBtn),
      el('div', { className: 'sheet-tabs', attrs: { role: 'tablist' } }, tabs.log, tabs.board)),
    body);
  document.addEventListener('keydown', (e) => { if (isOpen && e.key === 'Escape') close(); });

  function logPage(state, hero) {
    const items = questEntries(state, hero);
    if (!items.length) return [el('p', { className: 'hint', textContent: `Nothing in hand. ${REGION_BY_ID[hero.region].name} is quiet today.` })];
    const card = (e) => el('li', {}, logCard({ ...e, onOpen: e.region ? () => goTo(e.region, e.part) : null }));
    const here = items.filter((e) => !e.region || e.region === hero.region);
    const away = items.filter((e) => e.region && e.region !== hero.region);
    const group = (head, list) => (list.length ? el('div', { className: 'log-group' }, el('h4', { textContent: head }), el('ul', { className: 'log' }, ...list.map(card))) : null);
    return [group(`Here, in ${REGION_BY_ID[hero.region].name.replace(/^The /, 'the ')}`, here), group('Elsewhere', away)];
  }

  function boardPage(state, hero) {
    const now = new Date();
    const free = canTake(hero, now);
    const b = hero.bounty;
    const pay = (kind, level) => {
      const p = bountyReward(kind, level);
      return el('div', { className: 'bounty-pay' }, el('span', { textContent: `${num(p.gold)} gp` }), el('span', { textContent: `${num(p.xp)} XP` }), p.piece ? el('span', { textContent: 'a piece of gear' }) : null);
    };
    const kids = [];
    if (b) {
      kids.push(el('div', { className: 'bounty mine' },
        el('p', { className: 'bounty-title', textContent: `In hand: ${b.title}` }),
        el('p', { className: 'hint', textContent: `${Math.min(b.have, b.need)} of ${b.need}. ${b.about}` }),
        bar(b.have, b.need),
        pay(b.kind, b.level)));
    }
    kids.push(el('p', { className: 'hint', textContent: free
      ? `Three bounties are posted each day. ${hero.name} may take one${b ? ', in place of the one in hand' : ''}; it keeps until it is done.`
      : 'One bounty a day, and today\'s is taken. The board changes at midnight.' }));
    postingsOn(now, hero, state).forEach((p, i) => {
      const take = () => { if (takeBounty(state, hero, i, new Date())) { key = ''; app.changed(); } };
      kids.push(el('div', { className: 'bounty' + (free ? '' : ' shut') },
        el('p', { className: 'bounty-title', textContent: p.title }),
        el('p', { className: 'hint', textContent: p.about }),
        pay(p.kind, hero.level),
        free ? (b ? confirmBtn('Take this one instead', 'Tap again: drop the old one', take, 'btn') : el('button', { className: 'btn primary', type: 'button', textContent: 'Take this bounty', onclick: take })) : null));
    });
    return kids;
  }

  function draw() {
    if (!last) return;
    const [state, hero] = last;
    const now = new Date();
    const next = JSON.stringify([which, hero.id, which === 'log' ? questLogKey(state, hero, now) : [dayOf(now), hero.bountyDay, hero.bounty?.title, hero.bounty?.have, hero.level, hero.region]]);
    if (next === key) return;
    key = next;
    title.textContent = which === 'log' ? 'Quest log' : 'Notice board';
    for (const [id, b] of Object.entries(tabs)) b.setAttribute('aria-selected', String(id === which));
    body.replaceChildren(...(which === 'log' ? logPage(state, hero) : boardPage(state, hero)).filter(Boolean));
  }

  function open(page) {
    which = page;
    key = '';
    draw();
    clearTimeout(hideTimer);
    isOpen = true;
    scrim.hidden = false;
    panel.hidden = false;
    body.scrollTop = 0;
    requestAnimationFrame(() => { scrim.classList.add('on'); panel.classList.add('on'); closeBtn.focus({ preventScroll: true }); });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    scrim.classList.remove('on');
    panel.classList.remove('on');
    hideTimer = setTimeout(() => { scrim.hidden = true; panel.hidden = true; }, 260);
  }
  return {
    nodes: [scrim, panel],
    open, close,
    refresh(state, hero) { last = [state, hero]; if (isOpen) draw(); },
  };
}
