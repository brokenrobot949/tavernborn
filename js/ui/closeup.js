// A region close up, on the Quests tab: its own ground, the road through it, the dungeon and the two lesser
// delves, and the fog, which lifts in thirty patches from where the road comes in as the hero explores
// (js/explore.js). The places found sit where the fog lifted when each was found. Drawn in code from a
// seed per region, so every region has its own lie of the land and nothing is downloaded.

import { REGIONS, REGION_INDEX } from '../../data/regions.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { SITES } from '../../data/sites.js';
import { PLACES } from '../../data/places.js';
import { EXPLORE } from '../rules.js';
import { exploredShare, foundCount } from '../explore.js';
import { ICONS } from './icons.js';

export const CU_W = 340;
export const CU_H = 260;
const PATCHES = 30;
export const PLACE_ICON = { job: 'scroll', den: 'skull', blessing: 'spark', cache: 'coin', rumour: 'eye', lookout: 'compass', lasting: 'potion', shortcut: 'signpost' };

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}, ...kids) => {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids.filter(Boolean));
  return node;
};
// A steady sequence of numbers in [0, 1) for a seed.
function seeded(seed) {
  let s = (seed * 2654435761) % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Each region's ground (two colours, top and bottom), the ink of its marks, and what is scattered on it.
const LOOK = {
  mugwick: { top: '#e3e6b4', bottom: '#c8d48c', ink: '#6b7a3a', motif: 'field', count: 26 },
  mumblewood: { top: '#c6d6a2', bottom: '#93b072', ink: '#2f5a30', motif: 'trees', count: 40 },
  saltmarrow: { top: '#e9dcb0', bottom: '#d9c690', ink: '#3d6f86', motif: 'waves', count: 22, sea: true },
  peaks: { top: '#e6e6e2', bottom: '#b9b8ae', ink: '#5d6470', motif: 'peaks', count: 22 },
  gloamfen: { top: '#c3cdb2', bottom: '#8fa48e', ink: '#3e5b4c', motif: 'reeds', count: 34 },
  cinder: { top: '#f1d79f', bottom: '#e0b872', ink: '#a3763c', motif: 'dunes', count: 22 },
  underdeep: { top: '#8d8299', bottom: '#5d5470', ink: '#2f2838', motif: 'caves', count: 30 },
  wyrmspire: { top: '#a78c7c', bottom: '#6f5a50', ink: '#ff8a2a', motif: 'lava', count: 18 },
};
const MOTIF = {
  field: (x, y) => `M${x - 9} ${y}q4.5 -4 9 0t9 0`,
  trees: (x, y) => `M${x - 5} ${y}l5 -12l5 12z`,
  waves: (x, y) => `M${x - 8} ${y}q4 -4 8 0t8 0`,
  peaks: (x, y) => `M${x - 9} ${y}l9 -15l9 15 M${x - 3.6} ${y - 9}l3.6 2l3.6 -2`,
  reeds: (x, y) => `M${x} ${y}v-10 M${x + 3} ${y}v-13 M${x + 6} ${y}v-9`,
  dunes: (x, y) => `M${x - 10} ${y}q10 -9 20 0`,
  caves: (x, y) => `M${x - 6} ${y}l3 9l3 -9l3 7l3 -7`,
  lava: (x, y) => `M${x} ${y}l6 4l-2 6l7 3`,
};

// The road: a curve from the bottom left, where it comes in from the last region, to the top right.
function roadOf(i) {
  const r = seeded(101 + i * 7);
  return { p0: [12, 250], p1: [110 + r() * 50, 238 - r() * 40], p2: [190 + r() * 50, 70 + r() * 40], p3: [330, 62] };
}
const at = (c, t) => [0, 1].map((k) => (1 - t) ** 3 * c.p0[k] + 3 * (1 - t) ** 2 * t * c.p1[k] + 3 * (1 - t) * t ** 2 * c.p2[k] + t ** 3 * c.p3[k]);
const roadD = (c) => `M${c.p0} C${c.p1} ${c.p2} ${c.p3}`;

// The fog's patches, nearest the road's way in first, with a little scatter so no two regions lift alike.
const patchCache = {};
export function patches(region) {
  if (patchCache[region]) return patchCache[region];
  const r = seeded(31 + REGION_INDEX[region] * 13);
  const out = [];
  for (const y of [62, 105, 148, 191, 234]) for (const x of [28, 84, 140, 196, 252, 310]) { // below the close-up's top bar
    const px = x + (r() - 0.5) * 18;
    const py = y + (r() - 0.5) * 16;
    out.push({ x: px, y: py, d: Math.hypot(px - 12, py - 250) + r() * 70 });
  }
  return (patchCache[region] = out.sort((a, b) => a.d - b.d));
}
// The patch each place is found under: the last one lifted when the share explored reached its mark.
export const placePatch = (i) => Math.max(0, Math.floor(EXPLORE.at[i] * PATCHES) - 1);
export const liftedOf = (hero, region) => Math.min(PATCHES, Math.floor(exploredShare(hero, region) * PATCHES));
// Where the hero stands in a close-up of their own region: at the edge of what they have explored.
export function frontier(hero, region) {
  const p = patches(region)[Math.max(0, liftedOf(hero, region) - 1)];
  return { x: p.x, y: p.y };
}
// Where the dungeon and the delves sit: the dungeon at the road's end, the delves beside it a third and two
// thirds of the way along.
export function landmarks(region) {
  const c = roadOf(REGION_INDEX[region]);
  const [a, b] = SITES[region];
  const s1 = at(c, 0.34);
  const s2 = at(c, 0.68);
  return [
    { kind: 'dungeon', place: DUNGEONS[region], x: 298, y: 72 },
    { kind: 'site', place: a, x: s1[0] + 26, y: s1[1] + 6 },
    { kind: 'site', place: b, x: s2[0] - 26, y: s2[1] - 4 },
  ];
}

// Where each found place is drawn: on its patch, nudged clear of the landmarks and of each other.
const spotCache = {};
const NUDGES = [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24], [24, 24], [-24, -24], [24, -24], [-24, 24], [44, 0], [-44, 0], [0, 44]];
export function placeSpots(region) {
  if (spotCache[region]) return spotCache[region];
  const taken = landmarks(region).map((l) => [l.x, l.y]);
  const out = PLACES[region].map((_, k) => {
    const p = patches(region)[placePatch(k)];
    for (const [dx, dy] of NUDGES) {
      const x = Math.min(322, Math.max(18, p.x + 6 + dx));
      const y = Math.min(244, Math.max(56, p.y - 4 + dy));
      if (taken.every(([tx, ty]) => Math.hypot(x - tx, y - ty) >= 28)) { taken.push([x, y]); return { x, y }; }
    }
    taken.push([p.x, p.y]);
    return { x: p.x, y: p.y };
  });
  return (spotCache[region] = out);
}

function iconG(name, size) {
  const g = svg('g', { transform: `translate(${-size / 2} ${-size / 2}) scale(${size / 24})`, class: 'cu-glyph' });
  for (const d of ICONS[name]) g.append(svg('path', d[0] === '*' ? { d: d.slice(1), class: 'fill' } : { d }));
  return g;
}

// The close-up of `region` for `hero`. `picked` is a place id, 'dungeon', or a site id; `onPick(what)` is
// called with one of those when a place or a landmark is tapped.
export function drawCloseup(hero, region, picked, onPick) {
  const i = REGION_INDEX[region];
  const look = LOOK[region];
  const id = (s) => `cu-${s}-${region}`;
  const map = svg('svg', { viewBox: `0 0 ${CU_W} ${CU_H}`, class: `closeup cu-${region}`, role: 'group', 'aria-label': `${REGIONS[i].name} close up, ${Math.floor(exploredShare(hero, region) * 100)}% explored` });
  const lifted = liftedOf(hero, region);
  const mask = svg('mask', { id: id('seen') }, svg('rect', { width: CU_W, height: CU_H, fill: '#fff' }));
  for (const p of patches(region).slice(0, lifted)) mask.append(svg('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 40, fill: '#000', filter: `url(#${id('soft')})` }));
  map.append(svg('defs', {},
    svg('linearGradient', { id: id('ground'), x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': look.top }), svg('stop', { offset: 1, 'stop-color': look.bottom })),
    svg('pattern', { id: id('hatch'), width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }, svg('line', { x1: 0, y1: 0, x2: 0, y2: 7, class: 'cu-hatch' })),
    svg('filter', { id: id('soft'), x: '-50%', y: '-50%', width: '200%', height: '200%' }, svg('feGaussianBlur', { stdDeviation: 9 })),
    mask));
  map.append(svg('rect', { width: CU_W, height: CU_H, fill: `url(#${id('ground')})` }));
  if (look.sea) map.append(svg('path', { class: 'cu-sea', d: 'M340 0 V260 H250 C 270 210 236 170 262 130 C 286 92 252 50 276 0 Z' }));
  // The scattered marks of the land.
  const r = seeded(57 + i * 11);
  let marks = '';
  for (let k = 0; k < look.count; k++) marks += MOTIF[look.motif](8 + r() * (CU_W - 16), 14 + r() * (CU_H - 20)) + ' ';
  map.append(svg('path', { class: `cu-marks m-${look.motif}`, d: marks, style: `--ink: ${look.ink}` }));
  const c = roadOf(i);
  map.append(svg('path', { class: 'cu-road-bed', d: roadD(c) }), svg('path', { class: 'cu-road', d: roadD(c) }));
  // The fog, over the land but under what is on the map.
  map.append(svg('g', { mask: `url(#${id('seen')})` }, svg('rect', { class: 'cu-fog', width: CU_W, height: CU_H }), svg('rect', { width: CU_W, height: CU_H, fill: `url(#${id('hatch')})`, opacity: 0.7 })));
  // The dungeon and the delves, always shown: the map has them from the start.
  for (const l of landmarks(region)) {
    const what = l.kind === 'dungeon' ? 'dungeon' : l.place.id;
    const g = svg('g', { class: `cu-land ${l.kind}${picked === what ? ' picked' : ''}`, transform: `translate(${l.x.toFixed(1)} ${l.y.toFixed(1)})`, role: 'button', tabindex: 0, 'aria-label': l.place.name },
      svg('circle', { r: 20, class: 'hit' }), svg('circle', { r: 12, class: 'disc' }), iconG(l.kind === 'dungeon' ? 'door' : 'flag', 14));
    hook(g, () => onPick(what));
    map.append(g);
  }
  // The places found.
  const n = foundCount(hero, region);
  PLACES[region].slice(0, n).forEach((p, k) => {
    const at2 = placeSpots(region)[k];
    const g = svg('g', { class: `cu-place k-${p.kind}${picked === p.id ? ' picked' : ''}`, transform: `translate(${at2.x.toFixed(1)} ${at2.y.toFixed(1)})`, role: 'button', tabindex: 0, 'aria-label': p.name },
      svg('circle', { r: 18, class: 'hit' }), svg('circle', { r: 12, class: 'disc' }), iconG(PLACE_ICON[p.kind], 14));
    hook(g, () => onPick(p.id));
    map.append(g);
  });
  map.append(svg('rect', { x: 2, y: 2, width: CU_W - 4, height: CU_H - 4, rx: 8, class: 'cu-edge' }));
  return map;
}

function hook(node, act) {
  node.addEventListener('click', act);
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
}
