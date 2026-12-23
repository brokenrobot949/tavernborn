// The common room at the top of the Tavern tab: the tavern backdrop, a pixel-art hearth with a fire
// that burns, the trophy plaques and the glass case of Legendaries on the wall, and every hero on
// the roster walking about the room: over to the fire, to the window, to the bar, standing a while,
// and off again. Behind the bar stands the barkeep, a dwarf in a vest, who wanders up and down it
// now and then to polish something. Drawn in code at two screen pixels to a sprite pixel; nothing
// to download. While a festival runs, the room is dressed for it.
//
// Since the building fund (js/house.js) the room is wide enough to swipe along: each project started adds
// a room on the end, a building site until it is paid for. The furnishings chosen stand in the common room
// itself, and what comes of buying rounds: tankards over the bar, a brass top, and in time the goose.

import { el, named } from './dom.js';
import { SpriteView, heroLook, drawStill } from '../sprite.js';
import { LEGENDARIES } from '../../data/loot.js';
import { TROPHIES, TROPHY_COLORS } from '../../data/tavern.js';
import { trophyWall, portraitOf } from '../tavern.js';
import { WORK_BY_ID, SPOTS as PLACES } from '../../data/house.js';
import { houseOf, paidInto, workCost, statueOf, hasGift } from '../house.js';
import { ROOMS, FURNISH, WW, WH, drawSite, drawGoose, drawMug, drawToast, inStone } from './house-art.js';
import { dayOf } from '../world.js';
import { icon } from './icons.js';
import { REGION_COLORS } from './map.js';

const PX = 2; // screen pixels to a sprite pixel in the room
const WALK = 34; // screen pixels a second, a stroll
const BAY = WW * PX; // a new room's width in screen pixels
const ART_MS = 110; // how often the rooms and furnishings are drawn again
const HEARTH_MS = 50; // the fire, a little quicker
const CHEER_MS = 2600; // how long a round is drunk to
const still = matchMedia('(prefers-reduced-motion: reduce)');
// The barkeep: one of the game's own LPC looks, with nothing in the hands.
const BARKEEP = { race: 'dwarf', build: 'muscular', skin: 'light', hairStyle: 'balding', hairColor: 'gray', beard: true, cls: 'rogue', tiers: { body: 0, feet: 0 } };
const BAR_FROM = 0.1, BAR_TO = 0.3; // where along the room the barkeep keeps to, as shares of its width
// Places a regular heads for, as a share of the room's width, and which way they face on arrival.
const SPOTS = [
  { x: 0.84, face: 'up', why: 'the fire' },
  { x: 0.73, face: 'up', why: 'the window' },
  { x: 0.25, face: 'up', why: 'the bar' },
  { x: 0.45, face: 'down', why: 'the middle of the room' },
  { x: 0.12, face: 'down', why: 'the door' },
];

// ----- the hearth: a stone surround, logs, and a fire drawn fresh every frame -----
const HW = 34, HH = 32; // in sprite pixels
function drawHearth(g, t) {
  g.clearRect(0, 0, HW, HH);
  // stone surround, with a darker course of mortar every few rows
  for (let y = 0; y < HH; y++) {
    for (let x = 0; x < HW; x++) {
      const inOpening = x >= 7 && x < HW - 7 && y >= 11 && (y >= 17 || (x - HW / 2) ** 2 / 100 + (y - 17) ** 2 / 36 <= 1);
      if (inOpening) continue;
      const course = Math.floor(y / 4);
      const brick = Math.floor((x + (course % 2) * 3) / 6);
      const mortar = y % 4 === 0 || (x + (course % 2) * 3) % 6 === 0;
      const shade = ((brick * 7 + course * 13) % 5) * 6;
      g.fillStyle = mortar ? '#4a4048' : `rgb(${120 + shade}, ${112 + shade}, ${118 + shade})`;
      g.fillRect(x, y, 1, 1);
    }
  }
  // mantel
  g.fillStyle = '#5a3e26'; g.fillRect(0, 0, HW, 3);
  g.fillStyle = '#7a5636'; g.fillRect(0, 0, HW, 1);
  // the opening: soot, then the fire
  g.fillStyle = '#1a1214';
  for (let y = 11; y < HH; y++) for (let x = 7; x < HW - 7; x++) {
    if (y >= 17 || (x - HW / 2) ** 2 / 100 + (y - 17) ** 2 / 36 <= 1) g.fillRect(x, y, 1, 1);
  }
  const base = HH - 4;
  for (let x = 9; x < HW - 9; x++) {
    const mid = 1 - Math.abs(x - HW / 2) / (HW / 2 - 9);
    const flick = Math.sin(t / 90 + x * 1.7) + Math.sin(t / 150 + x * 0.9) * 0.6 + Math.sin(t / 55 + x * 3.1) * 0.4;
    const h = Math.max(1, Math.round(3 + mid * 9 + flick * 1.6));
    for (let k = 0; k < h; k++) {
      const f = k / h;
      g.fillStyle = f > 0.8 ? '#c8401e' : f > 0.55 ? '#f07a2a' : f > 0.3 ? '#ffb43a' : '#fff0a0';
      g.fillRect(x, base - k, 1, 1);
    }
  }
  // logs and embers
  g.fillStyle = '#5a3420'; g.fillRect(9, base, HW - 18, 2);
  g.fillStyle = '#7a4a2a'; g.fillRect(11, base - 1, 5, 1); g.fillRect(HW - 16, base - 1, 5, 1);
  g.fillStyle = '#ff6a2a';
  for (let i = 0; i < 4; i++) if (Math.sin(t / 200 + i * 2.1) > 0.2) g.fillRect(10 + i * 4, base + 1, 1, 1);
  // hearthstone
  g.fillStyle = '#6a6068'; g.fillRect(3, HH - 2, HW - 6, 2);
}

// A canvas of art pixels shown at PX (or `scale`) screen pixels each.
function artCanvas(cls, w, h, scale = PX) {
  const c = el('canvas', { className: cls });
  c.width = w; c.height = h;
  c.style.width = `${w * scale}px`; c.style.height = `${h * scale}px`;
  return c;
}

export function mountCommonRoom() {
  const hearth = el('canvas', { className: 'hearth' });
  hearth.width = HW; hearth.height = HH;
  hearth.style.width = `${HW * 3}px`; // a size larger than the regulars' pixels: it is nearer the eye
  const hg = hearth.getContext('2d');
  const glow = el('div', { className: 'hearth-glow' });
  const plaques = el('div', { className: 'trophy-wall' });
  const relics = el('div', { className: 'relic-case', attrs: { title: 'The glass case' } });
  const floor = el('div', { className: 'room-floor' });
  const festive = el('div', { className: 'festive' });
  const keepCanvas = el('canvas', { className: 'regular' });
  const keepNode = el('div', { className: 'barkeep' }, keepCanvas);
  const keepView = new SpriteView(keepCanvas, { stageW: 64, stageH: 64, ground: 1 });
  keepView.set({ look: heroLook(BARKEEP), anim: 'walk', facing: 'down', still: true });
  const keep = { x: 0, target: 0.18, wait: 0, standing: true, placed: false };
  const counter = el('div', { className: 'bar-counter' });
  const tankards = artCanvas('tankards', 62, 8);
  const pieces = Object.fromEntries(PLACES.map((s) => [s.id, artCanvas('furniture at-' + s.id, FURNISH[s.id].w, FURNISH[s.id].h)]));
  const main = el('div', { className: 'scene mini common-room', attrs: { 'data-bg': 'tavern' } },
    el('div', { className: 'bd' }), el('div', { className: 'tavern-window' }), pieces.window, festive, plaques, relics, tankards, pieces.wall,
    glow, hearth, pieces.fireside, pieces.floor, keepNode, counter);
  // the long room: the common room, the new rooms after it, the floor everybody walks on, and what stands in front
  const wings = el('div', { className: 'wings' });
  const front = el('div', { className: 'room-front' }, pieces.cat, pieces.ceiling);
  const long = el('div', { className: 'room-long', attrs: { 'aria-hidden': 'true' } }, main, wings, floor, front);
  const strip = el('div', { className: 'room-view', tabIndex: 0, attrs: { role: 'group', 'aria-label': 'The common room. Swipe or scroll sideways to see the new rooms.' } }, long);
  const arrow = (side, label) => el('button', { type: 'button', className: 'room-go ' + side, attrs: { 'aria-label': label } }, icon('back'));
  const back = arrow('left', 'Back along the room');
  const on = arrow('right', 'Further along the room');
  const banner = el('p', { className: 'room-banner', hidden: true, attrs: { role: 'status' } });
  const room = el('div', { className: 'room-frame' }, strip, back, on, banner);
  const go = (left) => strip.scrollTo({ left, behavior: still.matches ? 'auto' : 'smooth' });
  back.onclick = () => go(strip.scrollLeft - strip.clientWidth * 0.7);
  on.onclick = () => go(strip.scrollLeft + strip.clientWidth * 0.7);
  const arrows = () => { back.hidden = strip.scrollLeft < 8; on.hidden = strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 8; };
  strip.addEventListener('scroll', arrows, { passive: true });
  new ResizeObserver(() => { for (const w of walkers) if (w.x > long.clientWidth - 40) w.x = main.clientWidth / 2; arrows(); }).observe(strip);

  let bays = []; // { id, canvas, tag, node, share }: the new rooms, in the order they were started
  let shown = {}; // place in the room -> the piece there (or being tried)
  let gallery = { statue: null, faces: [] };
  let galleryKey = '';
  let goose = null; // { canvas, node, x, to, wait, step, left }
  let cheerUntil = 0;
  let bannerUntil = 0;
  let artAt = 0;
  let hearthAt = 0;

  let walkers = []; // { id, view, node, x, target, wait, face }
  let key = '';
  let last = 0;
  let frame = 0;

  function plan(w, now) {
    // Mostly the common room; now and then a finished room, for a look round.
    const open = bays.filter((b) => b.share >= 1);
    w.bay = open.length && Math.random() < 0.35 ? open[Math.floor(Math.random() * open.length)] : null;
    const spot = SPOTS[Math.floor(Math.random() * SPOTS.length)];
    w.target = w.bay ? 0.35 + Math.random() * 0.35 : spot.x + (Math.random() - 0.5) * 0.1; // not all on the same floorboard
    w.face = w.bay ? 'up' : spot.face;
    w.wait = 0;
    w.until = now;
  }

  function step(now) {
    frame = requestAnimationFrame(step);
    if (room.offsetParent === null) { last = now; return; } // the Tavern tab is not showing
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (bannerUntil && now > bannerUntil) { banner.hidden = true; bannerUntil = 0; }
    const cheering = now < cheerUntil;
    if (room.classList.contains('cheering') !== cheering) room.classList.toggle('cheering', cheering);
    if (still.matches) { if (!keep.placed) stepBarkeep(now, 0, main.clientWidth); return; } // a still room, for phones set to reduce motion: `update` has drawn it
    if (now - hearthAt > HEARTH_MS) { hearthAt = now; drawHearth(hg, now); }
    drawArt(now);
    const width = main.clientWidth;
    stepGoose(now, dt, cheering);
    if (cheering) return; // everybody has stopped to raise a tankard
    stepBarkeep(now, dt, width);
    for (const w of walkers) {
      if (w.wait > now) continue;
      if (w.bay && !bays.includes(w.bay)) plan(w, now);
      const goal = w.bay ? width + (bays.indexOf(w.bay) + w.target) * BAY : Math.max(52, Math.min(width - 52, w.target * width)); // keep the whole sprite in the room
      const dx = goal - w.x;
      if (Math.abs(dx) < 2) {
        // arrived: stand a while facing what they came for, then set off somewhere else
        if (!w.standing) { w.standing = true; w.view.set({ anim: 'walk', facing: w.face, still: true }); w.wait = now + 3000 + Math.random() * 6000; continue; }
        w.standing = false;
        plan(w, now);
        continue;
      }
      const facing = dx < 0 ? 'left' : 'right';
      if (w.walkingFacing !== facing || w.view.still) { w.walkingFacing = facing; w.view.set({ anim: 'walk', facing, still: false }); }
      w.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK * dt);
      w.node.style.transform = `translateX(${Math.round((w.x - 64) / PX) * PX}px)`; // x is the middle of the sprite
    }
  }

  // The barkeep: stands behind the bar facing the room, and every so often walks a little way along
  // it, polishes, and comes back.
  function stepBarkeep(now, dt, width) {
    if (!keep.placed && width) { keep.x = keep.target * width; keep.placed = true; keep.wait = now + 4000; keepNode.style.transform = `translateX(${Math.round((keep.x - 64) / PX) * PX}px)`; }
    if (keep.wait > now) return;
    const goal = keep.target * width;
    const dx = goal - keep.x;
    if (Math.abs(dx) < 2) {
      if (!keep.standing) { keep.standing = true; keepView.set({ anim: 'walk', facing: 'down', still: true }); keep.wait = now + 5000 + Math.random() * 9000; return; }
      keep.standing = false;
      keep.target = BAR_FROM + Math.random() * (BAR_TO - BAR_FROM);
      return;
    }
    const facing = dx < 0 ? 'left' : 'right';
    if (keep.facing !== facing || keepView.still) { keep.facing = facing; keepView.set({ anim: 'walk', facing, still: false }); }
    keep.x += Math.sign(dx) * Math.min(Math.abs(dx), WALK * 0.7 * dt);
    keepNode.style.transform = `translateX(${Math.round((keep.x - 64) / PX) * PX}px)`;
  }

  // The furnishings and the new rooms: a chandelier's candles, the range, the stars.
  function drawArt(now, all = false) {
    if (!all && now - artAt < ART_MS) return;
    artAt = now;
    for (const s of PLACES) {
      if (shown[s.id] == null) continue;
      const g = pieces[s.id].getContext('2d');
      g.clearRect(0, 0, FURNISH[s.id].w, FURNISH[s.id].h);
      FURNISH[s.id].draw[shown[s.id]](g, now);
    }
    const from = strip.scrollLeft - BAY, to = strip.scrollLeft + strip.clientWidth;
    bays.forEach((b, i) => {
      const x = main.clientWidth + i * BAY;
      if (!all && (x < from || x > to)) return; // out of sight along the room
      const g = b.canvas.getContext('2d');
      if (b.share >= 1) ROOMS[b.id](g, now, gallery); else drawSite(g, now, b.share);
    });
  }

  // The goose has the run of the place, and does not stop for anybody.
  function stepGoose(now, dt, cheering) {
    if (!goose) return;
    if (now > goose.wait) {
      goose.to ??= 40 + Math.random() * Math.max(40, long.clientWidth - 80);
      const dx = goose.to - goose.x;
      goose.left = dx < 0;
      if (Math.abs(dx) < 2) { goose.to = null; goose.step = 0; goose.wait = now + 1500 + Math.random() * 5000; }
      else { goose.x += Math.sign(dx) * Math.min(Math.abs(dx), 50 * dt); goose.step = Math.floor(now / 140); }
    }
    drawTheGoose(cheering && Math.floor(now / 200) % 2 === 1);
  }
  function drawTheGoose(honk = false) {
    drawGoose(goose.canvas.getContext('2d'), goose.step, honk);
    goose.canvas.style.transform = goose.left ? 'scaleX(-1)' : '';
    goose.node.style.transform = `translateX(${Math.round((goose.x - 26) / PX) * PX}px)`;
  }

  // The gallery's statue, and two of the other legends in oils: which two changes from day to day.
  async function hangGallery(state) {
    const chosen = statueOf(state);
    const others = state.tavern.legends.filter((l) => l !== chosen && l.look);
    const from = others.length > 2 ? dayOf(new Date()) % others.length : 0;
    const oils = others.length > 2 ? [others[from], others[(from + 1) % others.length]] : others;
    const next = JSON.stringify([chosen?.id, oils.map((l) => l.id)]);
    if (next === galleryKey) return;
    galleryKey = next;
    const picture = async (l) => { const c = document.createElement('canvas'); await drawStill(c, { ...heroLook(l.look), fx: null }, { facing: 'down', scale: 1 }); return c; };
    try {
      const [statue, ...faces] = await Promise.all([chosen?.look ? picture(chosen) : null, ...oils.map(picture)]);
      if (next !== galleryKey) return; // somebody else is on the plinth by now
      gallery = { statue: statue && inStone(statue), faces };
      drawArt(performance.now(), true);
    } catch (err) { console.warn('Could not hang the gallery', err); }
  }

  // The house: furnishings (one of them perhaps only being tried), the new rooms, and what rounds have brought.
  let houseKey = '';
  function updateHouse(state, trying) {
    const h = houseOf(state);
    hangGallery(state);
    const next = JSON.stringify([h.out, trying, h.order, h.paid, h.rounds]);
    if (next === houseKey) return;
    houseKey = next;
    shown = {};
    for (const s of PLACES) {
      shown[s.id] = trying?.spot === s.id ? trying.pick : h.out[s.id] ?? null;
      pieces[s.id].hidden = shown[s.id] == null;
      pieces[s.id].classList.toggle('trying', trying?.spot === s.id);
    }
    if (h.order.join() !== bays.map((b) => b.id).join()) {
      bays = h.order.map((id) => {
        const canvas = artCanvas('wing', WW, WH);
        const tag = el('span', { className: 'wing-tag' });
        return { id, canvas, tag, node: el('div', { className: 'bay' }, canvas, tag), share: 0 };
      });
      wings.replaceChildren(...bays.map((b) => b.node));
    }
    for (const b of bays) {
      b.share = paidInto(state, b.id) / workCost(b.id);
      b.tag.textContent = WORK_BY_ID[b.id].name + (b.share >= 1 ? '' : `, ${Math.floor(b.share * 100)}%`);
    }
    main.classList.toggle('peek', bays.length > 0); // so the next room shows at the edge
    // one tankard for every fifth round, six on the rail, then gold ones in their place
    const n = Math.floor(h.rounds / 5);
    const g = tankards.getContext('2d');
    g.clearRect(0, 0, 62, 8);
    for (let i = 0; i < Math.min(6, n); i++) drawMug(g, i * 10, 0, n >= 7 + i);
    tankards.hidden = !n;
    counter.classList.toggle('brass', hasGift(state, 'brass'));
    if (hasGift(state, 'goose') && !goose) {
      const canvas = artCanvas('', 26, 24);
      goose = { canvas, node: el('div', { className: 'goose' }, canvas), x: (main.clientWidth || 340) * 0.5, to: null, wait: 0, step: 0, left: false };
      floor.append(goose.node);
      drawTheGoose();
    }
    drawArt(performance.now(), true);
    arrows();
  }

  // Redraw the plaques, the case, the house, and the regulars when one of them changes. `trying` is a
  // furnishing being looked at before it is bought: { spot, pick }, or null.
  function update(state, trying = null) {
    updateHouse(state, trying);
    const hung = trophyWall(state).hung;
    const cased = state.tavern.relics ?? [];
    const looks = state.heroes.map((h) => portraitOf(h));
    const next = JSON.stringify([hung, cased, looks, state.heroes.map((h) => h.id)]);
    if (next === key) return;
    key = next;
    if (still.matches) drawHearth(hg, 0);
    plaques.replaceChildren(...hung.map((id) => { const i = el('i', { title: TROPHIES[id] }); i.style.setProperty('--trophy', TROPHY_COLORS[id]); return i; }));
    relics.replaceChildren(...cased.map((r) => { const i = el('i', { title: LEGENDARIES[r.legend]?.name ?? '' }); i.style.setProperty('--gem', REGION_COLORS[r.legend] ?? '#ff8000'); return i; }));
    relics.hidden = !cased.length;
    // The regulars: keep anyone already in the room where they are, add and remove the rest.
    const width = main.clientWidth || 340;
    const kept = [];
    for (const [n, h] of state.heroes.entries()) {
      let w = walkers.find((x) => x.id === h.id);
      if (!w) {
        const canvas = el('canvas', { className: 'regular' });
        const mug = artCanvas('toast', 12, 13);
        drawToast(mug.getContext('2d'));
        const node = el('div', { className: 'walker' }, canvas, mug);
        const view = new SpriteView(canvas, { stageW: 64, stageH: 64, ground: 1 });
        w = { id: h.id, view, node, x: width * (0.3 + 0.2 * n), target: 0.5, wait: 0, face: 'down', standing: still.matches };
        floor.append(node);
        node.style.transform = `translateX(${Math.round((w.x - 64) / PX) * PX}px)`;
        plan(w, performance.now());
        w.wait = performance.now() + 800 * n;
      }
      w.view.set({ look: heroLook(looks[n]), anim: 'walk', facing: w.walkingFacing ?? 'down', still: !!w.standing });
      kept.push(w);
    }
    for (const w of walkers) if (!kept.includes(w)) { cancelAnimationFrame(w.view.frameReq); w.node.remove(); }
    walkers = kept;
    if (!frame) frame = requestAnimationFrame(step);
  }

  return {
    room, update,
    setTime(time) { main.dataset.time = time; },
    setFestival(deco) { festive.dataset.deco = deco ?? ''; },
    // A line across the room for a few seconds: a room opening, or what a round has brought.
    say(text) { banner.textContent = named(text); banner.hidden = false; bannerUntil = performance.now() + 4200; },
    // Everybody at the tavern stops where they are and raises a tankard.
    cheer() {
      cheerUntil = performance.now() + CHEER_MS;
      const width = main.clientWidth;
      walkers.forEach((w, i) => {
        // whoever is off along the new rooms comes back to the bar for it
        if (w.x > width - 40) { w.x = width * (0.3 + (0.45 * (i + 0.5)) / walkers.length); w.node.style.transform = `translateX(${Math.round((w.x - 64) / PX) * PX}px)`; }
        w.bay = null;
        w.view.set({ anim: 'walk', facing: 'down', still: true });
        w.standing = true;
        w.wait = cheerUntil + Math.random() * 1500;
      });
      keep.standing = true; keepView.set({ anim: 'walk', facing: 'down', still: true }); keep.wait = cheerUntil + 1000;
      go(0);
    },
    // Along to a project's room, or back to the bar.
    look(id) { const i = bays.findIndex((b) => b.id === id); go(i < 0 ? 0 : main.clientWidth + i * BAY + BAY / 2 - strip.clientWidth / 2); },
    home() { go(0); },
  };
}
