// Quests tab (it was the Map tab), from the top: two buttons that slide up the quest log and the notice
// board (js/ui/questlog.js), the barkeep's word (js/ui/barkeep.js), the world map (drawn in code, nothing
// to download), the standing order (Roam, Quest, Delve, and from level 20 the Planar Rifts) as buttons
// and one line saying what the hero does next, and the card of the region tapped, in three parts:
// Overview (progress, today's happening, travel), Places (the dungeon and the two lesser delves), and
// Quest board (the errand, the story, the regular).
// Tapping an open region opens its close-up (js/ui/closeup.js): its fog, the places found while exploring,
// and the dungeon and delves; "The road" goes back. The card shows renown there, and the orders a streak meter.
// The hero is always on the map, in their own gear: standing beside the region they are in, walking the
// road while they travel, and at the tavern's door while they recover there.
//
// The page is rebuilt only when something it shows has changed, so a tap is never lost to the
// once-a-second redraw.

import { REGIONS, REGION_INDEX } from '../../data/regions.js';
import { MONSTERS } from '../../data/monsters.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { CHAPTERS } from '../../data/story.js';
import { regionOpen } from '../hero.js';
import { currentQuest, setFocus, setThen, orderTravel, orderDelve, delveTarget, storyReady, storyOpensAt } from '../tasks.js';
import { RARES } from '../../data/rares.js';
import { SITES } from '../../data/sites.js';
import { QUESTS } from '../../data/quests.js';
import { REGULARS, HAPPENING_EFFECT } from '../../data/board.js';
import { happeningsOn, dayOf } from '../world.js';
import { canTake } from '../board.js';
import { STORY_QUESTS, TRAVEL_SECONDS_PER_REGION, MAX_LEVEL, RIFT } from '../rules.js';
import { RIFT_NAME, RIFT_TEXT } from '../../data/tavern.js';
import { el, num } from './dom.js';
import { showChapter } from './story.js';
import { icon, ICONS } from './icons.js';
import { SpriteView, heroLook } from '../sprite.js';
import { portraitOf } from '../tavern.js';
import { questLogKey, liveCount, logCard, bar, mountQuestSheet } from './questlog.js';
import { barkeepWord, barkeepCard, takeWord, isSetAside } from './barkeep.js';
import { riftRuleOn, RIFT_RULE_BY_ID } from '../rifts.js';
import { riftStart } from '../house.js';
import { drawCloseup, frontier, CU_W, CU_H, PLACE_ICON } from './closeup.js';
import { exploredShare, foundCount, renownRank, renownPoints, renownAt, rankName, rankGives, placeGives, placeKindName, regularBeat, nextPlaceJob } from '../explore.js';
import { PLACES, PLACE_BY_ID } from '../../data/places.js';
import { streakTier, tierName } from '../streak.js';
import { STREAK } from '../rules.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids.filter(Boolean));
  return node;
};

// Where each region sits on the parchment (viewBox 340 x 400), in road order from the tavern at
// the bottom left to the volcano at the top, and a small doodle for each.
const SPOTS = [
  { x: 62, y: 348, doodle: 'M-46 -4h14v-9l-7 -6l-7 6z M-41 -4v-5h4v5 M-35 -17v-4' }, // the tavern
  { x: 188, y: 326, doodle: 'M26 4l6 -14l6 14z M36 6l7 -17l7 17z M30 12v-8 M43 14v-8' }, // trees
  { x: 284, y: 262, doodle: 'M-44 20q5 -6 10 0t10 0t10 0 M-40 28q5 -6 10 0t10 0' }, // waves
  { x: 176, y: 214, doodle: 'M26 8l10 -20l7 10l6 -8l9 18z' }, // peaks
  { x: 58, y: 178, doodle: 'M26 10v-14 M31 10v-18 M36 10v-12 M22 12h20 M26 -4l-3 -3 M31 -8l3 -3' }, // reeds
  { x: 150, y: 112, doodle: 'M-46 12q10 -12 20 0 M-34 16q8 -9 16 0 M-40 -6a4 4 0 1 0 0.1 0' }, // dunes and a sun
  { x: 268, y: 122, doodle: 'M26 -12l4 12l4 -12z M36 -12l3 9l3 -9z M26 10l5 -8l5 8z' }, // stalactites
  { x: 236, y: 44, doodle: 'M-52 14l14 -26h8l14 26z M-36 -14q-2 -6 2 -9t0 -9' }, // the volcano
];

// Each region's colour on the map and on its card, in road order.
export const REGION_COLORS = { mugwick: '#6f9a4a', mumblewood: '#2f6b3a', saltmarrow: '#2f7fa0', peaks: '#737c8a', gloamfen: '#4f7a6a', cinder: '#c9802f', underdeep: '#6a4f9a', wyrmspire: '#b0402a' };

// A smooth road through the eight spots: a Catmull-Rom curve written as cubic segments, so the
// road passes through every spot. `roadLeg(i)` is the stretch from spot i to spot i + 1.
function roadLeg(i) {
  const at = (j) => SPOTS[Math.max(0, Math.min(SPOTS.length - 1, j))];
  const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
  const c1 = [p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6];
  const c2 = [p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6];
  return `M${p1.x} ${p1.y} C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2.x} ${p2.y}`;
}
// The tavern's door, by the little house drawn beside Mugwick Vale: where a knocked-out hero recovers.
const TAVERN_DOOR = { x: 40, y: 352 };
const roadPath = () => SPOTS.slice(1).map((_, i) => roadLeg(i)).join(' ');

// The land under the road: a sea down the east side, sand, a swamp, a cave mouth, the volcano's
// glow, and scorched edges on the parchment.
function terrain() {
  const stop = (offset, color, opacity) => svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacity });
  return svg('g', { class: 'terrain' },
    svg('defs', {},
      svg('filter', { id: 'fog', x: '-50%', y: '-50%', width: '200%', height: '200%' }, svg('feGaussianBlur', { stdDeviation: 7 })),
      svg('filter', { id: 'soft', x: '-50%', y: '-50%', width: '200%', height: '200%' }, svg('feGaussianBlur', { stdDeviation: 4 })),
      svg('radialGradient', { id: 'lava' }, stop('0', '#ff8a2a', '0.75'), stop('1', '#ff8a2a', '0')),
      svg('radialGradient', { id: 'burn', r: '72%' }, stop('0.72', '#8a6a3a', '0'), stop('1', '#5a3c18', '0.5'))),
    svg('path', { class: 'sea', d: 'M340 150 C 318 176 300 206 312 236 C 324 266 296 292 312 318 C 324 338 332 352 340 360 Z' }),
    svg('path', { class: 'waves', d: 'M318 196q4 -4 8 0t8 0 M314 242q4 -4 8 0t8 0 M320 300q4 -4 8 0t8 0' }),
    svg('ellipse', { class: 'sand', cx: 132, cy: 104, rx: 70, ry: 34, filter: 'url(#soft)' }),
    svg('ellipse', { class: 'swamp', cx: 52, cy: 186, rx: 40, ry: 30, filter: 'url(#soft)' }),
    svg('ellipse', { class: 'cave', cx: 276, cy: 124, rx: 30, ry: 22, filter: 'url(#soft)' }),
    svg('ellipse', { cx: 236, cy: 40, rx: 52, ry: 36, fill: 'url(#lava)' }),
    svg('path', { class: 'hills', d: 'M132 244l10 -14l10 14 M146 248l12 -18l12 18 M210 236l9 -12l9 12' }),
    svg('path', { class: 'trees', d: 'M150 356l5 -10l5 10z M160 362l5 -10l5 10z M222 350l5 -10l5 10z M232 344l5 -10l5 10z M112 300l5 -10l5 10z' }),
    svg('rect', { x: 0, y: 0, width: 340, height: 400, fill: 'url(#burn)' }));
}

// A compass rose in the corner.
const compass = () => svg('g', { class: 'compass', transform: 'translate(306 366)' },
  svg('circle', { r: 15 }),
  svg('path', { class: 'needle', d: 'M0 -13l4 13l-4 13l-4 -13z' }),
  svg('path', { class: 'needle-n', d: 'M0 -13l4 13h-8z' }),
  svg('text', { y: -18, class: 'compass-n' }, 'N'));

// An icon inside the map's SVG (the same drawing as `icon`, as a group).
function mapIcon(name, transform) {
  const g = svg('g', { transform, class: 'map-icon' });
  for (const d of ICONS[name]) g.append(svg('path', d[0] === '*' ? { d: d.slice(1), class: 'fill' } : { d }));
  return g;
}

// The save as last shown. The calendar is read through it, since the tavern's observatory can change a day.
let world = null;
const newsToday = () => happeningsOn(new Date(), world);
const ruleToday = () => riftRuleOn(new Date(), world);

// Today's rule in the Rifts, or the rule of the run in progress.
function riftRuleNote(hero) {
  const r = hero.rift ? RIFT_RULE_BY_ID[hero.rift.rule] ?? ruleToday() : ruleToday();
  const best = hero.riftBests?.[r.id];
  return `${hero.rift ? 'This run' : 'Today'}: ${r.name}. ${r.does}${best ? ` Deepest under it: floor ${best}.` : ''}`;
}

const FOCUS_LABEL = { roam: 'Roam', quest: 'Quest', delve: 'Delve', rift: 'Rifts' };
const FOCUS_ICON = { roam: 'swords', quest: 'scroll', delve: 'door', rift: 'vortex' };
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

const mid = (name) => name.replace(/^The /, 'the ');

// One line of a region's progress: an icon, a label, a count, and a bar.
function ledgerLine(glyph, label, value, done, of) {
  return el('div', { className: 'ledger-line' + (done >= of ? ' full' : '') },
    el('div', { className: 'ledger-top' }, icon(glyph), el('span', { textContent: label }), el('strong', { textContent: value })),
    bar(done, of));
}

// The picture strip at the top of a region card: the region's own backdrop, standing still.
function regionStrip(r, i, tag) {
  const strip = el('div', { className: 'scene mini', attrs: { 'data-bg': r.id, 'aria-hidden': 'true' } }, el('div', { className: 'bd' }));
  return el('div', { className: 'region-banner' }, strip,
    el('div', { className: 'region-title' },
      el('span', { className: 'region-num', textContent: String(i + 1) }),
      el('div', { className: 'region-name' }, el('h3', { textContent: r.name }), el('span', { textContent: `Levels ${r.levels[0]} to ${r.levels[1]}` })),
      el('span', { className: 'tag', textContent: tag })));
}

// What each standing order means, for the fold under the buttons.
function orderHelp(hero) {
  const lines = [
    ['Roam', 'fights the region\'s monsters one at a time. Low risk, steady XP, and it fills the Bestiary.'],
    ['Quest', `takes jobs from the quest board, 5 to 8 steps each. Better gold, and every finished quest pays a piece of gear; a story quest's is picked for the slot that needs it most. Today's errand comes first, then the next story quest once it opens, then odd jobs, every fourth of them for the region's regular. All ${STORY_QUESTS} story quests in a region earn a Feat, worth one bonus skill point.`],
    ['Delve', 'runs the dungeon or a lesser delve, chosen under Places on the region\'s card. Hit points do not come back between rooms, and a knockout loses the run and nothing else. A dungeon\'s first clear opens the next region; a lesser delve is short, opens no road, and its keeper gives a good piece of gear the first time. "After a clear" says what comes next: the same again, or one clear and then other work.'],
  ];
  if (hero.level >= MAX_LEVEL) lines.push(['Rifts', `goes down ${mid(RIFT_NAME)}, one floor at a time, from wherever the hero stands. ${RIFT_TEXT.about} It is the best XP there is at level ${MAX_LEVEL}, and the most knockouts; the quest board pays better in gold. Hit points come back a little between floors, but only the potions carried in can be drunk. A Warden on every ${RIFT.wardenEvery}th floor leaves gear, and sometimes one of the eight named Legendaries. A knockout ends the run; the next starts at floor ${world ? riftStart(world) : 1}. Each day the Rifts follow a rule, and a run keeps the rule it began under.`]);
  return el('details', { className: 'order-help' },
    el('summary', { textContent: 'How orders work' }),
    ...lines.map(([name, text]) => el('p', {}, el('strong', { textContent: name }), ` ${text}`)),
    el('p', { textContent: 'A new order takes effect when the current task ends.' }));
}

// One line on what the hero does next under the standing order, as [the order, what comes of it].
function orderLine(hero) {
  const r = REGIONS[REGION_INDEX[hero.region]];
  const t = hero.currentTask;
  if (t?.kind === 'tavern') return ['Recovering at the tavern.', `${FOCUS_LABEL[hero.focus]} resumes after.`];
  if (t?.kind === 'travel') return [`On the road to ${REGIONS[REGION_INDEX[t.to]].name}.`, `${FOCUS_LABEL[hero.focus]} resumes there.`];
  if (t?.kind === 'return' || hero.returning) return [`Walking back to ${r.name}.`, `${FOCUS_LABEL[hero.focus]} resumes there.`];
  if (hero.travelTo) return [`Setting off for ${REGIONS[REGION_INDEX[hero.travelTo]].name}.`, 'When the current task ends.'];
  if (hero.focus === 'rift') return [`Going down ${mid(RIFT_NAME)}.`, `${hero.rift ? `Floor ${hero.rift.floor}. ` : ''}${riftRuleNote(hero)}`];
  if (hero.focus === 'roam') return [`Roaming ${mid(r.name)}.`, 'Steady XP, low risk, and it fills the Bestiary.'];
  if (hero.focus === 'delve') {
    const d = delveTarget(hero);
    const run = hero.delve;
    return [`Delving ${mid(d.name)}.`, run
      ? (run.room >= run.rooms ? `Every room done; ${d.boss.name} is next.` : `Room ${run.room + 1} of ${run.rooms}.`)
      : `Built for level ${d.level}${hero.level < d.level ? `; ${hero.name} is level ${hero.level}` : ''}. Choose where under Places.`];
  }
  // Quest: the job in hand, or what the board will give next.
  const qp = hero.questProgress[r.id];
  const q = qp?.started ? currentQuest(hero) : null;
  if (q) return [`Questing in ${mid(r.name)}.`, `On the board now: ${q.title}, step ${Math.min(qp.step + 1, q.steps)} of ${q.steps}.`];
  const h = newsToday()[r.id];
  if (h && !(hero.errands ?? []).includes(`${h.id}-${h.day}`)) return [`Questing in ${mid(r.name)}.`, `Next on the board: ${h.errand.title}, today only.`];
  const done = qp?.done ?? 0;
  if (storyReady(hero)) return [`Questing in ${mid(r.name)}.`, `Next on the board: ${QUESTS[r.id][done].title}, story quest ${done + 1} of ${STORY_QUESTS}.`];
  const found = nextPlaceJob(hero);
  if (found) return [`Questing in ${mid(r.name)}.`, `Next on the board: ${found.job.title}, found while exploring.`];
  const reg = regularBeat(hero, r.id, qp?.reg ?? 0);
  const forReg = reg && ((qp?.odd ?? 0) + 1) % 4 === 0;
  return [`Questing in ${mid(r.name)}.`, `Next on the board: an odd job${forReg ? `, for ${reg.who.name}` : ''}.${done < STORY_QUESTS ? ` Story quest ${done + 1} opens at level ${storyOpensAt(r.id, done)}.` : ''}`];
}

export function mountMap(root, app) {
  let selected = null; // region id whose details are showing; follows the hero until tapped
  let followed = null;
  let part = 'overview'; // the part of the region card on show: overview, places, or board
  let view = null; // a region id while its close-up is on show, null for the whole road
  let picked = null; // in a close-up: a place id, 'dungeon', or a lesser delve's id
  let key = '';
  // The hero on the map: a small sprite beside their region, or walking the road by how far the journey has got.
  const walkCanvas = el('canvas', {});
  const walker = el('div', { className: 'map-walker', hidden: true }, walkCanvas);
  const walkView = new SpriteView(walkCanvas, { stageW: 64, stageH: 64, ground: 1 });
  let walkLook = '';
  let walkPose = '';
  let svgNow = null; // the map drawn last, for measuring the road
  let frameNow = null;
  let legs = []; // the road's legs as path elements, for measuring
  let cardNow = null; // the region card drawn last
  let scrollToCard = false; // set when the quest log opens a region, so the card is brought into view
  let scrollToMap = false; // set when a found place is tapped on the card, so its close-up is in view
  const moreOpen = new Set(); // places whose "About this place" is folded open, kept across redraws
  const sheet = mountQuestSheet(app, goTo);

  function draw(hero) {
    const here = REGION_INDEX[hero.region];
    const news = newsToday();
    const map = svg('svg', { viewBox: '0 0 340 400', class: 'worldmap', role: 'group', 'aria-label': 'World map: eight regions along the road from The Wobbly Griffin' });
    // Open regions glow in their colour; the rest are under fog. The road is solid as far as it is open.
    const openUpTo = REGIONS.reduce((n, r, i) => (regionOpen(hero, r.id) ? i : n), 0);
    map.append(terrain());
    REGIONS.forEach((r, i) => {
      const s = SPOTS[i];
      map.append(regionOpen(hero, r.id)
        ? svg('circle', { cx: s.x, cy: s.y, r: 40, class: 'zone', fill: REGION_COLORS[r.id], filter: 'url(#fog)' })
        : svg('circle', { cx: s.x, cy: s.y, r: 38, class: 'fog', filter: 'url(#fog)' }));
    });
    map.append(
      svg('rect', { x: 3, y: 3, width: 334, height: 394, rx: 10, class: 'map-edge' }),
      svg('path', { d: roadPath(), class: 'road-bed' }),
      svg('path', { d: roadPath(), class: 'road' }),
      svg('path', { d: SPOTS.slice(1, openUpTo + 1).map((_, i) => roadLeg(i)).join(' '), class: 'road-done' }),
      compass());
    // The road leg by leg, unseen, so the walker can be placed along it.
    legs = SPOTS.slice(1).map((_, i) => svg('path', { d: roadLeg(i), fill: 'none', stroke: 'none' }));
    map.append(svg('g', { class: 'legs', 'aria-hidden': 'true' }, ...legs));
    REGIONS.forEach((r, i) => {
      const s = SPOTS[i];
      const open = regionOpen(hero, r.id);
      const state = i === here ? 'here' : open ? 'open' : 'locked';
      const words = r.name.replace(/^The /, '').split(' ');
      const label = svg('text', { x: 0, y: 34, class: 'map-name' });
      label.textContent = words.length > 2 ? words.slice(0, 2).join(' ') : words.join(' ');
      const number = svg('text', { x: 0, y: 5, class: 'map-num' });
      number.textContent = String(i + 1);
      const node = svg('g', {
        transform: `translate(${s.x} ${s.y})`, class: `spot ${state}${r.id === selected ? ' picked' : ''}${hero.travelTo === r.id ? ' bound' : ''}`,
        role: 'button', tabindex: 0, 'aria-pressed': String(r.id === selected),
        'aria-label': `${r.name}, levels ${r.levels[0]} to ${r.levels[1]}, ${state === 'here' ? 'you are here' : state}`,
        style: `--region: ${REGION_COLORS[r.id]}`,
      },
        svg('path', { d: s.doodle, class: 'doodle' }),
        svg('circle', { r: 24, class: 'hit' }),
        state === 'here' ? svg('circle', { r: 15, class: 'pulse' }) : null,
        svg('circle', { r: 15, class: 'dot' }),
        r.id === selected ? svg('circle', { r: 20, class: 'ring' }) : null,
        state === 'locked' ? mapIcon('lock', 'translate(-7 -8) scale(0.58)') : number,
        open && news[r.id] ? svg('g', { class: 'news', transform: 'translate(-15 -15)' }, svg('circle', { r: 7.5 }), mapIcon('star', 'translate(-5.4 -5.4) scale(0.45)')) : null,
        label,
        open ? svg('text', { x: 0, y: 46, class: 'map-pct' }, `${Math.floor(exploredShare(hero, r.id) * 100)}% explored`) : null);
      const pickIt = () => { if (selected !== r.id) part = 'overview'; selected = r.id; if (open) { view = r.id; picked = null; } app.changed(); };
      node.addEventListener('click', pickIt);
      node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickIt(); } });
      map.append(node);
    });
    return map;
  }

  // The top of the tab: the title and the two buttons that slide up the sheet.
  function head(state, hero) {
    const now = new Date();
    const live = liveCount(state, hero, now);
    const b = hero.bounty;
    const posted = !b && canTake(hero, now);
    const chip = (glyph, label, sub, count, page) => el('button', { type: 'button', className: 'sheet-chip', onclick: () => sheet.open(page) },
      icon(glyph),
      el('span', { className: 'chip-text' }, el('strong', { textContent: label }), el('small', { textContent: sub })),
      count ? el('span', { className: 'chip-count', textContent: String(count) }) : null);
    return [
      el('h2', { className: 'view-title', textContent: 'Quests' }),
      el('div', { className: 'sheet-chips' },
        chip('scroll', 'Quest log', live ? `${live} on, everywhere` : 'Quiet today', live, 'log'),
        chip('board', 'Notice board', b ? `In hand: ${Math.min(b.have, b.need)} of ${b.need}` : posted ? '3 posted today' : 'Changes at midnight', posted ? 3 : 0, 'board')),
    ];
  }

  // The barkeep's word: one thing worth doing now, a button to order it, and "Not now".
  function barkeep(state, hero) {
    const w = barkeepWord(state, hero);
    if (!w || isSetAside(w.id)) return null;
    return barkeepCard(w, (a) => {
      if (a.kind === 'board') { sheet.open('board'); return; }
      if (a.kind === 'skills') { app.open('skills', a.section); return; }
      takeWord(hero, a);
      if (a.kind === 'travel') { selected = a.region; part = 'overview'; }
      app.changed();
    }, () => app.changed());
  }

  function orders(hero) {
    const focuses = Object.entries(FOCUS_LABEL).filter(([id]) => id !== 'rift' || hero.level >= MAX_LEVEL);
    const [lead, rest] = orderLine(hero);
    return el('section', { className: 'orders', attrs: { 'aria-label': 'Standing order' } },
      el('div', { className: 'order-btns' }, ...focuses.map(([id, label]) => {
        const b = el('button', { type: 'button', className: 'order-btn o-' + id, onclick: () => { setFocus(hero, id); app.changed(); } }, icon(FOCUS_ICON[id]), el('span', { textContent: label }));
        b.setAttribute('aria-pressed', String(hero.focus === id));
        return b;
      })),
      el('p', { className: 'order-line' }, el('strong', { textContent: lead }), ` ${rest}`),
      hero.focus === 'delve' ? thenRow(hero) : null,
      streakMeter(hero),
      orderHelp(hero));
  }

  // What Delve turns into once the place is cleared (`setThen`). Without it the hero goes back in until told otherwise.
  function thenRow(hero) {
    const next = REGIONS[REGION_INDEX[hero.region] + 1];
    const options = [[null, 'Delve again', 'repeat'], ['roam', 'Roam', 'swords'], ['quest', 'Quest', 'scroll'], next ? ['onward', 'Travel on', 'boots'] : null].filter(Boolean);
    const now = options.some(([id]) => id === hero.then) ? hero.then : hero.then === 'onward' ? 'quest' : null;
    const says = {
      again: `${hero.name} goes back in after every clear, until told otherwise. Three defeats running end in roaming.`,
      roam: 'One clear, and then back to roaming here.',
      quest: 'One clear, and then to the quest board here.',
      onward: next ? `One clear, and then on to ${next.name} to quest, if the road is open and ${hero.name} is level ${next.levels[0]} by then. If not, to the quest board here.` : '',
    };
    return el('div', { className: 'then', attrs: { role: 'group', 'aria-label': 'After a clear' } },
      el('p', { className: 'then-head', textContent: 'After a clear' }),
      el('div', { className: 'then-btns' }, ...options.map(([id, label, glyph]) => {
        const b = el('button', { type: 'button', className: 'then-btn', onclick: () => { setThen(hero, id); app.changed(); } }, icon(glyph), el('span', { textContent: label }));
        b.setAttribute('aria-pressed', String(now === id));
        return b;
      })),
      el('p', { className: 'hint', textContent: says[now ?? 'again'] }));
  }

  // The streak (js/streak.js): rolls since the last natural 1, its tier and what that gives, and the charm.
  function streakMeter(hero) {
    const s = hero.streak ?? { n: 0, best: 0, charm: false };
    const t = streakTier(s.n);
    const top = STREAK.tiers[STREAK.tiers.length - 1];
    const pos = (v) => `${Math.min(100, (Math.log(1 + v) / Math.log(1 + top)) * 100)}%`;
    const fill = el('i');
    fill.style.width = pos(s.n);
    const perks = (k) => [STREAK.gold[k] && `+${Math.round(STREAK.gold[k] * 100)}% gold`, STREAK.finds[k] > 1 && `gear finds x${STREAK.finds[k]}`, STREAK.xp[k] && `+${Math.round(STREAK.xp[k] * 100)}% XP`, STREAK.rare[k] > 1 && `rare monsters x${STREAK.rare[k]}`].filter(Boolean);
    const box = el('div', { className: 'streak' + (t ? '' : ' cold') },
      el('div', { className: 'streak-top' },
        el('span', { className: 'streak-flame' }, icon('flame')),
        el('div', { className: 'streak-name' }, el('strong', { textContent: tierName(t) ?? 'No streak yet' }), el('span', { textContent: `Rolls since the last natural 1. Best: ${num(s.best)}` })),
        el('span', { className: 'streak-count', textContent: num(s.n) })),
      el('div', { className: 'streak-track', attrs: { role: 'img', 'aria-label': `Streak ${s.n}; tiers at ${STREAK.tiers.join(', ')}` } }, fill,
        ...STREAK.tiers.map((x) => { const tick = el('span', { className: 'tick' + (s.n >= x ? ' hit' : '') }, el('span', { textContent: String(x) })); tick.style.left = pos(x); return tick; })),
      el('div', { className: 'streak-perks' },
        ...(t ? perks(t).map((p) => el('span', { className: 'perk', textContent: p })) : [el('span', { className: 'perk off', textContent: 'Nothing yet' })]),
        t < STREAK.tiers.length ? el('span', { className: 'perk off', textContent: `At ${STREAK.tiers[t]}: ${perks(t + 1).at(-1)}` }) : null,
        el('span', { className: 'charm' + (s.charm ? ' held' : '') }, icon('clover'), el('span', { textContent: s.charm ? 'Charm held' : 'No charm' }))),
      el('p', { className: 'streak-rule', textContent: 'Every roll counts, in any order. A natural 1 ends the streak; a natural 20 gives a lucky charm that takes the next natural 1 instead.' }));
    box.style.setProperty('--heat', String(t / STREAK.tiers.length));
    return box;
  }

  // How many things can be done now in each part of a region's card, for the numbers on its pills.
  function partCounts(hero, r) {
    const here = r.id === hero.region;
    const places = here ? [DUNGEONS[r.id], ...SITES[r.id]].filter((p) => !(p.site ? hero.siteClears?.[p.id] : hero.dungeonClears[r.id] > 0) && p.level <= hero.level).length : 0;
    const h = newsToday()[r.id];
    const board = (h && !(hero.errands ?? []).includes(`${h.id}-${h.day}`) ? 1 : 0) + (storyReady(hero, r.id) ? 1 : 0)
      + (hero.placeJobs ?? []).filter((id) => PLACE_BY_ID[id]?.region === r.id).length;
    return { overview: 0, places, board };
  }

  function details(state, hero) {
    const i = REGION_INDEX[selected];
    const r = REGIONS[i];
    const here = r.id === hero.region;
    const open = regionOpen(hero, r.id);
    const bound = hero.travelTo === r.id;
    const banner = regionStrip(r, i, here ? 'You are here' : bound ? 'On the way' : open ? 'Open' : 'Locked');
    const card = (...kids) => {
      const c = el('section', { className: 'panel region' + (open ? '' : ' locked') }, banner, ...kids);
      c.style.setProperty('--region', REGION_COLORS[r.id]);
      return c;
    };
    const flavor = el('p', { className: 'region-levels', textContent: r.flavor });
    if (!open) {
      const before = REGIONS[i - 1];
      return card(el('div', { className: 'region-body' }, flavor,
        el('p', { className: 'hint', textContent: `A sketch on the map and nothing more. The road opens when ${DUNGEONS[before.id].name}, in ${before.name}, has been cleared.` })));
    }
    const counts = partCounts(hero, r);
    const parts = [['overview', 'Overview'], ['places', 'Places'], ['board', 'Quest board']];
    const pills = el('div', { className: 'region-parts', attrs: { role: 'tablist', 'aria-label': `${r.name}, in parts` } }, ...parts.map(([id, label]) =>
      el('button', { type: 'button', className: 'region-part', attrs: { role: 'tab', 'aria-selected': String(part === id) }, onclick: () => { part = id; app.changed(); } },
        el('span', { textContent: label }),
        counts[id] ? el('span', { className: 'part-count', textContent: String(counts[id]) }) : null)));
    const body = { overview: overviewPart, places: placesPart, board: boardPart }[part](state, hero, r, i, here);
    return card(pills, el('div', { className: 'region-body' }, flavor, ...body));
  }

  // Overview: what is done here, today's happening, travel, and the chapter once the dungeon is cleared.
  function overviewPart(state, hero, r, i, here) {
    const kids = [];
    if (hero.level < r.levels[0]) kids.push(el('p', { className: 'region-warn' }, icon('skull'), el('span', { textContent: `Above ${hero.name}'s level (${hero.level}). Fights here pay more XP and end in the tavern far more often.` })));
    const all = MONSTERS[r.id];
    const met = all.filter((m) => hero.bestiary[m.id]).length;
    const rareMet = RARES[r.id].filter((m) => hero.bestiary[m.id]).length;
    const sitesDone = SITES[r.id].filter((s) => hero.siteClears?.[s.id]).length;
    const qp = hero.questProgress[r.id];
    const story = qp?.done ?? 0;
    const clears = hero.dungeonClears[r.id] ?? 0;
    const rb = regularBeat(hero, r.id, qp?.reg ?? 0);
    const found = foundCount(hero, r.id);
    const share = exploredShare(hero, r.id);
    kids.push(el('div', { className: 'ledger' },
      ledgerLine('compass', 'Explored', `${Math.floor(share * 100)}%`, share, 1),
      ledgerLine('pin', 'Places found', `${found} of ${PLACES[r.id].length}`, found, PLACES[r.id].length),
      ledgerLine('eye', 'Monsters met', `${met} of ${all.length}`, met, all.length),
      ledgerLine('star', 'Rare ones', `${rareMet} of ${RARES[r.id].length}`, rareMet, RARES[r.id].length),
      ledgerLine('scroll', 'Story quests', `${story} of ${STORY_QUESTS}`, story, STORY_QUESTS),
      ledgerLine('flag', 'Lesser delves', `${sitesDone} of ${SITES[r.id].length}`, sitesDone, SITES[r.id].length),
      ledgerLine('door', 'Dungeon', clears ? `Cleared ${times(clears)}` : 'Not cleared', clears ? 1 : 0, 1),
      rb ? ledgerLine('heart', 'The regular', `${rb.index} of ${rb.who.beats.length} jobs`, rb.index, rb.who.beats.length) : ledgerLine('heart', 'The regular', 'Done', 1, 1)));
    kids.push(renownBox(hero, r));
    const news = newsToday()[r.id];
    if (news) {
      kids.push(el('div', { className: 'news-box' },
        el('p', { className: 'news-name' }, icon('star'), el('span', { textContent: `Today: ${news.name}` })),
        el('p', { className: 'news-effect', textContent: HAPPENING_EFFECT[news.kind] }),
        el('p', { className: 'hint', textContent: news.text })));
    }
    const buttons = [];
    if (!here) {
      buttons.push(hero.travelTo === r.id
        ? el('button', { className: 'btn', type: 'button', textContent: 'Cancel the journey', onclick: () => { orderTravel(hero, hero.region); app.changed(); } })
        : el('button', { className: 'btn primary', type: 'button', onclick: () => { orderTravel(hero, r.id); app.changed(); } }, icon('boots'), el('span', { textContent: 'Travel here' })));
    }
    if (clears) {
      const c = CHAPTERS[r.id];
      buttons.push(el('button', { className: 'btn', type: 'button', onclick: () => showChapter(document.getElementById('game'), r.id, hero) }, icon('book'), el('span', { textContent: `Chapter ${c.n}: ${c.title}` })));
    }
    if (buttons.length) kids.push(el('div', { className: 'row region-actions' }, ...buttons));
    if (!here) {
      const hops = Math.max(1, Math.abs(i - REGION_INDEX[hero.region]));
      const minutes = Math.round((hops * TRAVEL_SECONDS_PER_REGION) / 60 * 10) / 10;
      kids.push(el('p', { className: 'hint', textContent: hero.travelTo === r.id
        ? `${hero.name} sets off when the current task ends.`
        : `About ${minutes} minutes on the road. ${hero.name} sets off when the current task ends.${hero.delve ? ' Leaving abandons the dungeon run in progress.' : ''}` }));
    }
    return kids;
  }

  // Renown here: the rank, the way to the next, and what all five give.
  function renownBox(hero, r) {
    const rank = renownRank(hero, r.id);
    const have = renownPoints(hero, r.id);
    const at = renownAt(r.id);
    const from = rank ? at[rank - 1] : 0;
    const fill = el('i');
    fill.style.width = `${rank >= at.length ? 100 : Math.min(100, (100 * (have - from)) / (at[rank] - from))}%`;
    const list = el('ol', { className: 'renown-ranks' }, ...at.map((need, k) => el('li', { className: k < rank ? 'got' : k === rank ? 'next' : 'later' },
      el('span', { className: 'renown-pip' }, k < rank ? icon('check') : String(k + 1)),
      el('div', {}, el('strong', { textContent: rankName(r.id, k + 1) }), el('p', { textContent: rankGives(r.id, k + 1, hero.name) }), k >= rank ? el('span', { className: 'renown-need', textContent: `At ${num(need)}` }) : null))));
    const more = el('details', { className: 'renown-more' }, el('summary', { textContent: 'What renown brings' }), list,
      el('p', { className: 'hint', textContent: 'Earned here: a monster beaten 1, a quest step 2, a dungeon room 3, a quest finished 15, a place found 25, a dungeon or delve cleared 40.' }));
    more.open = moreOpen.has('renown');
    more.addEventListener('toggle', () => { if (more.open) moreOpen.add('renown'); else moreOpen.delete('renown'); });
    return el('div', { className: 'renown-box' },
      el('span', { className: 'renown-seal', textContent: String(rank) }),
      el('div', { className: 'renown-now' },
        el('p', { className: 'renown-kind', textContent: 'Renown' }),
        el('strong', { textContent: rankName(r.id, rank) ?? 'A stranger here' }),
        el('div', { className: 'bar thin' }, fill),
        el('p', { className: 'hint', textContent: rank < at.length ? `${num(at[rank] - have)} more to ${rankName(r.id, rank + 1)}: ${rankGives(r.id, rank + 1, hero.name)}` : 'The highest rank here.' })),
      more);
  }

  // Places: the dungeon and the two lesser delves, one row each, with what each is about folded away.
  function placesPart(state, hero, r, i, here) {
    const target = here ? delveTarget(hero) : null;
    const run = here && hero.delve ? hero.delve : null;
    const after = REGIONS[i + 1];
    const row = (place) => {
      const isSite = !!place.site;
      const clears = isSite ? hero.siteClears?.[place.id] ?? 0 : hero.dungeonClears[r.id] ?? 0;
      const on = here && hero.focus === 'delve' && target === place;
      const inRun = run && (run.site ?? null) === (isSite ? place.id : null);
      const meta = el('p', { className: 'place-meta' },
        el('span', { textContent: isSite ? 'Lesser delve' : 'Dungeon' }),
        el('span', { textContent: `Level ${place.level}` }),
        clears ? el('span', { className: 'meta-done' }, icon('check'), el('span', { textContent: `Cleared ${times(clears)}` })) : el('span', { textContent: 'Not cleared' }),
        !clears && hero.level < place.level ? el('span', { className: 'meta-high', textContent: `Above ${hero.name}'s level` }) : null);
      const runLine = inRun ? el('p', { className: 'place-run', textContent: run.room >= run.rooms ? `Run in progress: every room done, ${place.boss.name} is next.` : `Run in progress: room ${run.room + 1} of ${run.rooms}.` }) : null;
      let btn = null;
      if (here) {
        btn = el('button', { className: 'btn delve-here', type: 'button', textContent: on ? 'Delving' : 'Delve here', onclick: () => { orderDelve(hero, isSite ? place.id : null); app.changed(); } });
        btn.setAttribute('aria-pressed', String(on));
      }
      const about = isSite
        ? `${place.about} Its keeper, ${place.boss.name}, gives a good piece of gear the first time. A lesser delve opens no road.`
        : `${place.about} At the end: ${place.boss.name}. ${after ? (clears ? `Its first clear opened ${after.name}.` : `The first clear opens ${after.name}.`) : 'It is the last dungeon of the road.'}`;
      const more = el('details', { className: 'place-more' }, el('summary', { textContent: 'About this place' }), el('p', { textContent: about }));
      more.open = moreOpen.has(place.name);
      more.addEventListener('toggle', () => { if (more.open) moreOpen.add(place.name); else moreOpen.delete(place.name); });
      return el('div', { className: 'delve-place' + (isSite ? '' : ' dungeon') + (clears ? ' done' : '') },
        el('div', { className: 'place-row' },
          el('span', { className: 'place-icon' }, icon(isSite ? 'flag' : 'door')),
          el('div', { className: 'place-text' }, el('p', { className: 'place-name', textContent: place.name }), meta, runLine),
          btn),
        more);
    };
    const kids = [row(DUNGEONS[r.id]), ...SITES[r.id].map(row)];
    if (!here) kids.push(el('p', { className: 'hint', textContent: `Travel to ${mid(r.name)} to delve here.` }));
    const n = foundCount(hero, r.id);
    kids.push(el('div', { className: 'found-head' }, el('strong', { textContent: 'Found while exploring' }), el('span', { textContent: `${n} of ${PLACES[r.id].length}, ${Math.floor(exploredShare(hero, r.id) * 100)}% explored` })),
      el('div', { className: 'found-grid' }, ...PLACES[r.id].map((p, k) => (k < n
        ? el('button', { type: 'button', className: 'found-place', attrs: { 'aria-label': p.name, title: p.name }, onclick: () => { view = r.id; picked = p.id; scrollToMap = true; app.changed(); } }, icon(PLACE_ICON[p.kind]))
        : el('span', { className: 'found-place unknown', textContent: '?', attrs: { 'aria-label': 'Not found yet' } })))),
      el('p', { className: 'hint', textContent: 'Roaming here explores the region; quest steps explore half as much. Tap a place to see it on the map.' }));
    return kids;
  }

  // Quest board: today's errand, the quest in hand, the story, the regular.
  function boardPart(state, hero, r, i, here) {
    const kids = [];
    const qp = hero.questProgress[r.id];
    const questing = here && hero.focus === 'quest';
    const inHand = questing && qp?.started ? currentQuest(hero) : null;
    const questBtn = (label) => el('button', { className: 'btn primary', type: 'button', textContent: label, onclick: () => { setFocus(hero, 'quest'); app.changed(); } });
    const news = newsToday()[r.id];
    if (news) {
      const ran = (hero.errands ?? []).includes(`${news.id}-${news.day}`);
      kids.push(logCard({ glyph: 'star', region: r.id, today: true, done: ran,
        kind: ran ? 'Errand, done today' : inHand?.errand ? 'Errand, in hand' : 'Errand, today only',
        title: news.errand.title,
        note: ran ? null : `${news.name}. First on the board, set at ${hero.name}'s own level, and pays a piece of gear.`,
        action: here && !ran && !questing ? questBtn('Take it') : null }));
    }
    if (inHand && !inHand.errand) {
      kids.push(logCard({ glyph: 'scroll', region: r.id, kind: inHand.story ? 'Story quest, in hand' : inHand.regular ? `For ${REGULARS[r.id].name}` : 'Odd job, in hand',
        title: inHand.title, note: `Step ${Math.min(qp.step + 1, inHand.steps)} of ${inHand.steps}.`, have: qp.step, need: inHand.steps }));
    }
    const story = qp?.done ?? 0;
    if (story >= STORY_QUESTS) {
      kids.push(logCard({ glyph: 'check', region: r.id, kind: 'Story', title: `All ${STORY_QUESTS} story quests done`, note: hero.feats.includes(r.id) ? 'Feat earned: one bonus skill point.' : null }));
    } else if (!(inHand?.story)) {
      const ready = storyReady(hero, r.id);
      kids.push(logCard({ glyph: ready ? 'scroll' : 'lock', region: r.id,
        kind: ready ? 'Story quest, ready' : `Story quest ${story + 1} of ${STORY_QUESTS}`,
        title: QUESTS[r.id][story].title,
        note: ready ? (here ? (questing ? 'Next on the board.' : 'Order Quest to take it.') : `Travel to ${mid(r.name)} and order Quest.`) : `Opens at level ${storyOpensAt(r.id, story)}. Odd jobs until then.`,
        have: story, need: STORY_QUESTS,
        action: ready && here && !questing ? questBtn('Quest here') : null }));
    }
    for (const id of hero.placeJobs ?? []) {
      const p = PLACE_BY_ID[id];
      if (p?.region !== r.id || inHand?.place === id) continue;
      kids.push(logCard({ glyph: PLACE_ICON[p.kind], region: r.id, kind: p.kind === 'den' ? 'Found while exploring: a den' : 'Found while exploring',
        title: p.job.title, note: `${p.job.notice} Pays a piece of gear and a purse.`, action: here && !questing ? questBtn('Take it') : null }));
    }
    const rb = regularBeat(hero, r.id, qp?.reg ?? 0);
    const second = renownRank(hero, r.id) < 3 ? ' A second regular comes with renown rank 3.' : '';
    kids.push(rb
      ? logCard({ glyph: 'heart', region: r.id, kind: rb.who === REGULARS[r.id] ? 'A regular' : 'A second regular', title: `${rb.who.name}: job ${rb.index + 1} of ${rb.who.beats.length}`, note: 'Every fourth odd job on the board here is theirs. After the last, they send a piece of gear.', have: rb.index, need: rb.who.beats.length })
      : logCard({ glyph: 'heart', region: r.id, kind: 'The regulars', title: 'Every regular\'s jobs done', note: `They sent gear by way of thanks.${second}`, done: true }));
    if (qp?.odd) kids.push(el('p', { className: 'hint', textContent: `Odd jobs done here: ${qp.odd}.` }));
    return kids;
  }

  function update(state, hero) {
    world = state;
    if (followed !== hero.id + hero.region) { followed = hero.id + hero.region; selected = hero.region; part = 'overview'; }
    if (!REGION_INDEX[selected] && selected !== REGIONS[0].id) selected = hero.region;
    const qp = hero.questProgress[selected];
    const word = barkeepWord(state, hero);
    if (view && !regionOpen(hero, view)) view = null;
    const next = JSON.stringify([questLogKey(state, hero), ruleToday().id, riftStart(state), part, word && !isSetAside(word.id) ? word.id : null, view, picked,
      hero.streak?.n, hero.streak?.charm, hero.streak?.best, hero.explore, hero.found, hero.renown, hero.placeJobs,
      hero.id, hero.name, hero.level, hero.region, hero.travelTo, hero.returning, hero.focus, hero.then, selected, hero.dungeonClears, hero.feats.length,
      qp?.done, qp?.step, qp?.odd, qp?.started, qp?.job?.title, qp?.errand?.id, hero.delve?.room, hero.delve?.rooms, hero.rift?.floor, hero.stats.riftBest,
      hero.currentTask?.kind, hero.currentTask?.to, hero.knockedOutUntil != null,
      MONSTERS[selected].filter((m) => hero.bestiary[m.id]).length,
      RARES[selected].filter((m) => hero.bestiary[m.id]).length, hero.site, hero.siteClears, hero.delve?.site, qp?.reg, hero.errands?.length,
      dayOf(new Date()), hero.bountyDay, hero.bounty?.title, hero.bounty?.have,
    ]);
    if (next === key) return;
    key = next;
    const road = draw(hero); // drawn always: the walker measures its road
    walker.classList.remove('placed');
    if (view) {
      svgNow = drawCloseup(hero, view, picked, (what) => { picked = picked === what ? null : what; app.changed(); });
      const share = exploredShare(hero, view);
      const meter = el('i');
      meter.style.width = `${Math.floor(share * 100)}%`;
      frameNow = el('div', { className: 'map-frame closeup-frame' }, svgNow, walker,
        el('div', { className: 'cu-bar' },
          el('button', { type: 'button', className: 'cu-back', onclick: () => { view = null; picked = null; app.changed(); } }, icon('back'), el('span', { textContent: 'The road' })),
          el('div', { className: 'cu-title' }, el('strong', { textContent: REGIONS[REGION_INDEX[view]].name }), el('span', { textContent: `${foundCount(hero, view)} of ${PLACES[view].length} places found` })),
          el('div', { className: 'cu-explored' }, el('span', { textContent: `${Math.floor(share * 100)}% explored` }), el('div', { className: 'cu-meter' }, meter))));
    } else {
      svgNow = road;
      frameNow = el('div', { className: 'map-frame' }, svgNow, walker, el('span', { className: 'map-hint', textContent: 'Tap a region to see it close up' }));
    }
    cardNow = details(state, hero);
    root.replaceChildren(...[
      ...head(state, hero),
      barkeep(state, hero),
      frameNow,
      view ? placeCard(state, hero) : null,
      orders(hero),
      cardNow,
      ...sheet.nodes].filter(Boolean));
    if (scrollToCard) { scrollToCard = false; requestAnimationFrame(() => cardNow?.scrollIntoView({ block: 'start', behavior: 'smooth' })); }
    if (scrollToMap) { scrollToMap = false; requestAnimationFrame(() => frameNow?.scrollIntoView({ block: 'start', behavior: 'smooth' })); }
  }

  // Under a close-up: the place or landmark picked on it.
  function placeCard(state, hero) {
    if (!picked) return null;
    const region = view;
    const here = region === hero.region;
    const p = PLACE_BY_ID[picked];
    if (p) {
      const waiting = (hero.placeJobs ?? []).includes(p.id);
      const done = (p.kind === 'job' || p.kind === 'den') && !waiting;
      const kids = [
        el('span', { className: 'pc-badge' }, icon(PLACE_ICON[p.kind])),
        el('p', { className: 'pc-kind', textContent: `Found: ${placeKindName(p).toLowerCase()}` }),
        el('h3', { textContent: p.name }),
        el('p', { className: 'pc-text', textContent: p.seen }),
        el('p', { className: 'pc-gives' }, icon('star'), el('span', { textContent: done ? `${p.job.title}: done.` : placeGives(p, region, hero.name) })),
      ];
      if (waiting && here && hero.focus !== 'quest') kids.push(el('div', { className: 'pc-acts' }, el('button', { type: 'button', className: 'btn primary', textContent: 'Take the job', onclick: () => { setFocus(hero, 'quest'); app.changed(); } })));
      else if (waiting) kids.push(el('p', { className: 'hint pc-note', textContent: here ? 'Next on the quest board.' : `Waiting on the quest board in ${REGIONS[REGION_INDEX[region]].name}.` }));
      const c = el('section', { className: 'place-card' }, ...kids);
      c.style.setProperty('--region', REGION_COLORS[region]);
      return c;
    }
    const d = picked === 'dungeon' ? DUNGEONS[region] : SITES[region].find((s) => s.id === picked);
    if (!d) return null;
    const c = el('section', { className: 'place-card' },
      el('span', { className: 'pc-badge' }, icon(d.site ? 'flag' : 'door')),
      el('p', { className: 'pc-kind', textContent: d.site ? `Lesser delve, level ${d.level}` : `Dungeon, level ${d.level}` }),
      el('h3', { textContent: d.name }),
      el('p', { className: 'pc-text', textContent: d.about }),
      el('div', { className: 'pc-acts' }, el('button', { type: 'button', className: 'btn', textContent: 'See it under Places', onclick: () => { selected = region; part = 'places'; scrollToCard = true; app.changed(); } })));
    c.style.setProperty('--region', REGION_COLORS[region]);
    return c;
  }

  // The quest log opens a region's card on the map, at the part that shows the entry.
  function goTo(regionId, at = 'overview') {
    selected = regionId;
    part = at ?? 'overview';
    scrollToCard = true;
    sheet.close();
    app.changed();
  }

  // Where the hero is on the map. On the road: from one spot to another, a share of the way there,
  // walking. Recovering from a knockout: by the tavern's door. Anywhere else: standing just right of the
  // region's dot, so its number still shows.
  function placeWalker(hero) {
    const t = hero.currentTask;
    const travelling = t && (t.kind === 'travel' || t.kind === 'return' || t.kind === 'tavern');
    walker.hidden = !svgNow || root.hidden || (view && (view !== hero.region || travelling));
    if (walker.hidden) return;
    let pt;
    let [w, h] = [340, 400];
    if (view) { pt = frontier(hero, view); [w, h] = [CU_W, CU_H]; }
    let facing = 'down';
    let still = true;
    if (pt) { /* placed on the close-up above */ } else if (t && (t.kind === 'travel' || t.kind === 'return')) {
      const from = t.kind === 'return' ? REGION_INDEX[hero.region] : hero.returning ? 0 : REGION_INDEX[hero.region];
      const to = t.kind === 'return' ? 0 : REGION_INDEX[t.to];
      const share = Math.min(1, (t.elapsed + 1) / t.duration); // a second ahead; the CSS eases the rest
      const step = to >= from ? 1 : -1;
      const lens = [];
      for (let i = from; i !== to; i += step) lens.push(legs[Math.min(i, i + step)].getTotalLength());
      let d = share * lens.reduce((a, b) => a + b, 0);
      pt = SPOTS[from];
      for (let k = 0, i = from; i !== to; k++, i += step) {
        const leg = legs[Math.min(i, i + step)];
        if (d <= lens[k] || i + step === to) {
          const along = Math.min(d, lens[k]);
          pt = leg.getPointAtLength(step > 0 ? along : lens[k] - along);
          facing = SPOTS[i + step].x < SPOTS[i].x ? 'left' : 'right'; // the way this stretch of road goes
          break;
        }
        d -= lens[k];
      }
      still = false;
    } else if (t?.kind === 'tavern') {
      pt = TAVERN_DOOR;
    } else {
      const s = SPOTS[REGION_INDEX[hero.region]];
      pt = { x: s.x + 20, y: s.y + 12 };
    }
    // From the map's own units (340 by 400) to pixels in the frame.
    const box = svgNow.getBoundingClientRect();
    const frame = frameNow.getBoundingClientRect();
    if (!box.width) return;
    walker.style.left = `${box.left - frame.left + (pt.x / w) * box.width}px`;
    walker.style.top = `${box.top - frame.top + (pt.y / h) * box.height}px`;
    walker.classList.toggle('walking', !still);
    // The first placing after the map is drawn jumps straight there; after that it eases.
    if (!walker.classList.contains('placed')) requestAnimationFrame(() => walker.classList.add('placed'));
    const look = JSON.stringify(portraitOf(hero));
    const pose = look + facing + still;
    if (pose !== walkPose) {
      walkPose = pose;
      walkView.set({ look: heroLook(portraitOf(hero)), anim: 'walk', facing, still });
    }
  }

  function updateAll(state, hero) {
    update(state, hero);
    placeWalker(hero);
    sheet.refresh(state, hero);
  }
  // Another screen may ask for the notice board, which slides up over the map.
  return { update: updateAll, open: (what) => { if (what === 'board') sheet.open('board'); } };
}
