// The House section of the Tavern tab, and the bar under the common room: the building fund, the furnishings,
// and rounds for the house. The rules are in js/house.js and the words in data/house.js; the rooms and the
// furniture are shown by the common room (js/ui/common-room.js).
//
// Each box is rebuilt only when something it shows changes, and never while one of its buttons is waiting for a
// second tap, so a payment is not lost to a task ending at the wrong moment.

import { WORKS, WORK_BY_ID, SPOTS, SPOT_BY_ID, SPOT_EMPTY, CAT_HIDING, ROUND_GIFTS } from '../../data/house.js';
import { REGION_BY_ID } from '../../data/regions.js';
import { SIGN } from '../../data/tavern.js';
import { HOUSE } from '../rules.js';
import {
  houseOf, workCost, paidInto, leftToPay, isBuilt, allBuilt, stageOf, beginWork, payIn, setShare, takingsPerDay, heroRooms,
  setRiftStart, deepPay, statueOf, setStatue, dishOn, CHANGEABLE, changedTomorrow, changeTomorrow,
  pieceCost, ownsPiece, piecesOwned, buyPiece, placePiece, giftAt, nextGift, tinOff, roundCost, buyRound,
} from '../house.js';
import { happeningsOn, dayOf } from '../world.js';
import { postingsOn } from '../board.js';
import { riftRuleOn } from '../rifts.js';
import { signOf, paintSign, canRecruit, upgradePrice } from '../tavern.js';
import { UPGRADES } from '../../data/tavern.js';
import { checkDeeds, wearTitle } from '../deeds.js';
import { FURNISH } from './house-art.js';
import { el, num, named, pressBtn, confirmBtn } from './dom.js';
import { icon } from './icons.js';
import { sfx } from '../audio.js';

const mid = (name) => name.replace(/^(The|A) /, (w) => w.toLowerCase());
const gp = (n) => `${num(n)} gp`;
const AMOUNTS = [10_000, 100_000, 500_000]; // what one tap pays in
const SHARES = { 0: 'Nothing', 0.1: 'A tenth', 0.25: 'A quarter', 0.5: 'Half' };
const TALLY_MAX = 100; // chalk marks drawn for one name; the number beside them says the rest
const MANY_LEGENDS = 6; // more than this and the plinth is chosen from a list
const TOAST_SECONDS = 20;
const HOUSE_MOTTO = Number(Object.keys(SIGN.mottoRounds)[0]);
const TOMORROW = {
  news: { name: 'Happenings', icon: 'star' },
  board: { name: 'The notice board', icon: 'board' },
  rift: { name: 'The Rifts', icon: 'vortex' },
};
const tomorrowOf = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 12);

const btn = (label, onclick, cls = 'btn', more = {}) => el('button', { type: 'button', className: cls, textContent: label, onclick, ...more });
const heading = (text) => el('h4', { textContent: text });
const head = (w, end) => el('div', { className: 'upgrade-head' },
  el('span', { className: 'upgrade-icon' }, icon(w.icon)), el('span', { className: 'upgrade-name', textContent: w.name }), end);
// A row of choices with one of them pressed: [[value, label], ...].
const picks = (label, list, now, act) => el('div', { className: 'fund-picks', attrs: { role: 'group', 'aria-label': label } },
  ...list.map(([v, text]) => pressBtn(text, v === now, () => act(v))));

// `upgrades` is the panel body of the tavern's older upgrades (js/ui/tavern.js), which stands above the projects
// until every rank is bought and folds away below them after that.
export function mountHouse({ app, commonRoom, upgrades }) {
  let current = null; // { state, hero } as of the last update
  let part = 'build';
  let spot = SPOTS[0].id;
  let trying = null; // { spot, pick }: a furnishing being looked at before it is bought
  let slateOpen = false;
  let toast = null; // { text, until }: the last round's line, at the bar
  let builtNow = null; // projects built as of the last update, to notice one opening

  // A box that is rebuilt when its key changes.
  const boxes = [];
  const box = (tag = 'div', cls = '') => { const b = { node: el(tag, { className: cls }), key: null }; boxes.push(b); return b; };
  function fill(b, key, make) {
    const k = JSON.stringify(key);
    if (k === b.key || b.node.querySelector('.btn.danger')) return;
    b.key = k;
    const kids = make();
    const controls = () => [...b.node.querySelectorAll('button, select')];
    const at = controls().indexOf(document.activeElement); // whoever is using a keyboard keeps their place
    b.node.hidden = !kids;
    b.node.replaceChildren(...(kids ?? []).flat().filter(Boolean));
    if (at >= 0) controls()[at]?.focus({ preventScroll: true });
  }
  const redraw = () => { for (const b of boxes) b.key = null; app.changed(); };

  // Do something that may cost gold: the sound, any deed it finishes, and a redraw.
  function act(what) {
    if (!current) return null;
    const events = [];
    const r = what(current.state, current.hero, events);
    if (!r) return null;
    checkDeeds(current.hero, events, current.state);
    if (r !== 'free') sfx(events.some((e) => e.type === 'built' || e.type === 'gift') ? 'clear' : 'coins');
    redraw();
    return { r, events };
  }

  // ---------- the building fund ----------

  const purse = el('p', { className: 'house-purse' });
  const hand = box();
  const open = el('section', { className: 'panel' }, el('h3', { textContent: 'Upgrades' }));
  const tin = box();
  const projects = box();
  const built = box();
  const folded = el('details', { className: 'fold' }, el('summary', { textContent: 'Upgrades: all finished' }));
  const foldedPanel = el('section', { className: 'panel' }, folded);
  const building = el('div', { className: 'house-part' }, hand.node, open, tin.node, projects.node, built.node, foldedPanel);

  const fundBar = (share) => el('div', { className: 'bar fund', attrs: { role: 'progressbar', 'aria-label': 'Paid so far', 'aria-valuenow': String(Math.floor(share * 100)), 'aria-valuemin': '0', 'aria-valuemax': '100' } },
    el('i', { style: `width:${share * 100}%` }), el('b'), el('b'), el('b'));

  function drawHand(state, hero, upgraded) {
    const h = houseOf(state);
    const w = WORK_BY_ID[h.now];
    if (!w) {
      return fill(hand, ['none', upgraded, allBuilt(state)], () => (upgraded && !allBuilt(state) ? [el('section', { className: 'panel in-hand' },
        el('h3', { textContent: 'Nothing is being built' }),
        el('p', { textContent: 'Pick a project below. Any hero can pay in, a little at a time, and what is built belongs to the tavern for good.' }))] : null));
    }
    const cost = workCost(w.id);
    const paid = paidInto(state, w.id);
    const rest = leftToPay(state, w.id);
    const all = Math.min(Math.floor(hero.gold), rest);
    const daily = takingsPerDay(hero);
    const days = daily && h.share ? Math.ceil(rest / (daily * h.share)) : null;
    return fill(hand, [w.id, paid, all, h.share, days, hero.id, hero.name], () => {
      const share = paid / cost;
      const pay = (gold) => act((s, who, events) => payIn(s, who, gold, events));
      const begun = AMOUNTS.filter((a) => a < rest);
      return [el('section', { className: 'panel in-hand' },
        head(w, el('span', { className: 'tag-now', textContent: 'Being built' })),
        el('p', { className: 'works-stage', textContent: stageOf(state, w.id) }),
        fundBar(share),
        el('div', { className: 'stat-head' }, el('span', { textContent: `${num(paid)} of ${gp(cost)}` }), el('span', { textContent: `${Math.floor(share * 100)}%` })),
        el('p', { className: 'upgrade-now', textContent: w.does }),
        heading(`Pay in from the purse of ${hero.name}`),
        el('div', { className: 'pay-in' },
          ...begun.map((a) => btn(num(a), () => pay(a), 'btn', { disabled: hero.gold < a, ariaLabel: `Pay in ${gp(a)}` })),
          all > 0 ? confirmBtn(hero.gold >= rest ? `Pay the rest: ${num(rest)}` : `The whole purse: ${num(all)}`, `Tap again: pay ${gp(all)}`, () => pay(all), 'btn primary wide') : null),
        heading('Put aside from everything heroes earn'),
        picks('Put aside', HOUSE.shares.map((s) => [s, SHARES[s]]), h.share, (s) => act((st) => setShare(st, s) && 'free')),
        el('p', { className: 'hint', textContent: !h.share ? 'Choose a share and it is paid in by itself, day and night, open or closed.'
          : days ? `Paid in by itself, open or closed. About ${num(days)} more ${days === 1 ? 'day' : 'days'} at the rate ${hero.name} is earning.`
            : 'Paid in by itself after every task, open or closed.' }))];
    });
  }

  function drawProjects(state) {
    const h = houseOf(state);
    const waiting = WORKS.filter((w) => w.id !== h.now && !isBuilt(state, w.id));
    fill(projects, [h.now, waiting.map((w) => [w.id, paidInto(state, w.id)])], () => (waiting.length ? [el('section', { className: 'panel' },
      el('h3', { textContent: h.now ? 'Other projects' : 'Building projects' }),
      h.now ? null : el('p', { className: 'hint', textContent: 'Large works, paid for a little at a time by any hero of the tavern. Each adds a room beside the common room, for good.' }),
      ...waiting.map((w) => el('div', { className: 'upgrade' },
        head(w, el('span', { className: 'price', textContent: gp(workCost(w.id)) })),
        el('p', { className: 'upgrade-does', textContent: w.does }),
        paidInto(state, w.id) > 0 ? el('p', { className: 'hint', textContent: `${gp(paidInto(state, w.id))} paid in so far. It stays paid.` }) : null,
        el('div', { className: 'row' }, btn(h.now ? 'Build this instead' : 'Build this', () => {
          if (act((s, hero, events) => beginWork(s, hero, w.id, events) && 'free')) commonRoom.look(w.id);
        }, h.now ? 'btn' : 'btn primary')))))] : null));
  }

  // What each finished room offers, on its card.
  const rooms = {
    kitchen: (state, hero, now) => [el('p', { className: 'hint', textContent: `On today: ${dishOn(now)}.` })],
    gallery: (state) => {
      const legends = state.tavern.legends;
      if (!legends.length) return [el('p', { className: 'hint', textContent: 'The plinth is empty. The first hero to retire will be stood on it.' })];
      const at = legends.indexOf(statueOf(state));
      const put = (i) => { if (act((s) => setStatue(s, i) && 'free')) commonRoom.look('gallery'); };
      const list = legends.map((l, i) => [i, l.name]);
      const select = legends.length > MANY_LEGENDS ? el('select', { className: 'pick', attrs: { 'aria-label': 'On the plinth' }, onchange: () => put(Number(select.value)) },
        ...list.map(([i, name]) => el('option', { value: String(i), textContent: name, selected: i === at }))) : null;
      return [heading('On the plinth'), select ?? picks('On the plinth', list, at, put)];
    },
    cellar: (state) => {
      const start = houseOf(state).start;
      return [heading('Rift runs start at floor'),
        picks('Rift runs start at floor', HOUSE.floors.map((f) => [f, String(f)]), start, (f) => act((s) => setRiftStart(s, f) && 'free')),
        el('p', { className: 'hint', textContent: start > 1 ? `Every floor of a run that starts here pays ${Math.round(deepPay(start) * 100)}% more XP and gold. Runs are shorter, and knockouts more frequent.${start === 10 ? ' The first floor is always a Warden\'s.' : ''}` : 'From the top, as before. A deeper start pays more on every floor, and is over sooner.' })];
    },
    guest: (state) => [
      el('p', { className: 'hint', textContent: `${state.heroes.length} of ${heroRooms(state)} rooms taken.` }),
      canRecruit(state) ? el('div', { className: 'row' }, btn('Recruit a new hero', () => app.recruit())) : null],
    observatory: (state, hero, now) => {
      const next = tomorrowOf(now);
      const changed = changedTomorrow(state, now);
      const says = {
        news: Object.entries(happeningsOn(next, state)).map(([region, h]) => `${REGION_BY_ID[region].name}: ${h.name}`),
        board: postingsOn(next, hero, state).map((p) => p.title),
        rift: [riftRuleOn(next, state).name],
      };
      return [heading('Tomorrow, as seen from the dome'),
        el('ul', { className: 'tomorrow' }, ...CHANGEABLE.map((what) => el('li', {}, icon(TOMORROW[what].icon),
          el('div', {}, el('small', { textContent: TOMORROW[what].name + (changed === what ? ', changed' : '') }), ...says[what].map((text) => el('p', { textContent: text }))),
          changed ? null : btn('Change', () => act((s, who) => changeTomorrow(s, who, what, new Date()) && 'free'), 'btn', { ariaLabel: `Change tomorrow: ${TOMORROW[what].name}` })))),
        el('p', { className: 'hint', textContent: changed ? 'One change a day, and that was it.' : 'One of the three may be changed each day.' })];
    },
  };

  function drawBuilt(state, hero) {
    const h = houseOf(state);
    const now = new Date();
    const done = h.order.filter((id) => isBuilt(state, id));
    fill(built, [done, dayOf(now), h.statue, h.start, h.changes, hero.id, hero.level, state.heroes.length, state.tavern.legends.map((l) => l.id)], () => (done.length ? [el('section', { className: 'panel' },
      el('h3', { textContent: 'Built' }),
      ...done.map((id) => el('div', { className: 'upgrade done' },
        head(WORK_BY_ID[id], btn('Show me', () => { commonRoom.look(id); commonRoom.room.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 'btn', { ariaLabel: `Show me ${mid(WORK_BY_ID[id].name)}` })),
        el('p', { className: 'upgrade-now', textContent: WORK_BY_ID[id].does }),
        ...rooms[id](state, hero, now).filter(Boolean))))] : null));
  }

  function drawTin(state) {
    const gold = houseOf(state).tin;
    fill(tin, [gold, allBuilt(state)], () => (gold > 0 ? [el('p', { className: 'tin' }, icon('coin'),
      el('span', { textContent: `${gp(gold)} ${allBuilt(state) ? 'is left in the tin behind the bar. It comes off the price of the next round.' : 'waits in the tin behind the bar, for whatever is built next.'}` }))] : null));
  }

  // ---------- furnishings ----------

  const furnishing = box('div', 'house-part');
  function thumb(id, i) {
    const f = FURNISH[id];
    const k = Math.min(92 / f.w, 62 / f.h);
    const c = el('canvas', { width: f.w, height: f.h, style: `width:${f.w * k}px;height:${f.h * k}px`, attrs: { 'aria-hidden': 'true' } });
    f.draw[i](c.getContext('2d'), 400);
    return c;
  }
  function drawFurnishing(state, hero) {
    const h = houseOf(state);
    const out = h.out[spot] ?? null;
    const at = trying ? trying.pick : out;
    const owned = piecesOwned(state);
    const short = at == null || ownsPiece(state, spot, at) ? 0 : Math.max(0, Math.ceil(pieceCost(at) - hero.gold));
    fill(furnishing, [spot, out, at, h.owned, short], () => {
      const s = SPOT_BY_ID[spot];
      const p = at == null ? null : s.picks[at];
      const own = at != null && ownsPiece(state, spot, at);
      const look = (pick) => { trying = pick === out ? null : { spot, pick }; redraw(); commonRoom.home(); };
      const settle = (what) => act((st, who) => { const r = what(st, who); if (r) trying = null; return r; });
      return [el('section', { className: 'panel' },
        el('h3', { className: 'house-title' }, el('span', { textContent: 'Furnishings' }), el('span', { className: 'price', textContent: `${owned} of ${SPOTS.length * HOUSE.furnishings.length}` })),
        el('p', { className: 'hint', textContent: 'For looks only. Tap a piece to try it in the room; nothing is paid until you buy it. What you buy is kept, and can be swapped back at any time. The heroes step out while you move things about.' }),
        el('div', { className: 'spots', attrs: { role: 'tablist', 'aria-label': 'Where in the room' } }, ...SPOTS.map((x) => {
          const b = el('button', { type: 'button', className: 'btn', onclick: () => { spot = x.id; trying = null; redraw(); commonRoom.home(); }, attrs: { role: 'tab', 'aria-selected': String(x.id === spot) } }, icon(x.icon), el('span', { textContent: x.name }));
          return b;
        })),
        el('div', { className: 'pieces' }, ...s.picks.map((q, i) => el('button', { type: 'button', className: 'piece-card', onclick: () => look(i), attrs: { 'aria-pressed': String(i === at) } },
          el('span', { className: 'thumb' }, thumb(spot, i)),
          el('span', { className: 'piece-name', textContent: q.name }),
          el('span', { className: 'piece-cost', textContent: i === out ? 'In the room' : ownsPiece(state, spot, i) ? 'Yours' : gp(pieceCost(i)) })))),
        p ? el('div', { className: 'piece-info' },
          el('p', { className: 'upgrade-now', textContent: p.about }),
          el('div', { className: 'row' },
            !own ? btn(`Buy for ${gp(pieceCost(at))}`, () => settle((st, who) => buyPiece(st, who, spot, at)), 'btn primary', { disabled: short > 0 })
              : at !== out ? btn('Put it in the room', () => settle((st) => placePiece(st, spot, at) && 'free'), 'btn primary') : null,
            trying ? btn('Leave it as it was', () => { trying = null; redraw(); }) : btn('Put it away', () => settle((st) => placePiece(st, spot, null) && 'free'))),
          short ? el('p', { className: 'hint', textContent: `${hero.name} is ${gp(short)} short.` }) : null)
          : el('p', { className: 'hint', textContent: spot === 'cat' ? CAT_HIDING : SPOT_EMPTY }))];
    });
  }

  // ---------- the two parts ----------

  const partBtns = {};
  for (const [id, label] of [['build', 'Building'], ['furnish', 'Furnishings']]) {
    partBtns[id] = el('button', { type: 'button', className: 'sheet-tab', textContent: label, onclick: () => showPart(id), attrs: { role: 'tab' } });
  }
  function showPart(id) {
    part = id;
    trying = null;
    redraw();
    if (id === 'furnish') commonRoom.home();
  }
  const node = el('div', { className: 'house' }, purse, el('div', { className: 'sheet-tabs', attrs: { role: 'tablist', 'aria-label': 'House' } }, partBtns.build, partBtns.furnish), building, furnishing.node);

  // ---------- the bar: rounds, and the slate ----------

  const bar = box('section', 'bar-box');
  bar.node.setAttribute('aria-label', 'At the bar');
  function round() {
    const done = act((state, hero, events) => buyRound(state, hero, events));
    if (!done) return;
    toast = { text: done.r.toast, until: Date.now() + TOAST_SECONDS * 1000 };
    const gift = done.events.find((e) => e.type === 'gift');
    if (gift) commonRoom.say(gift.text);
    app.changed(); // the toast, at the bar
    commonRoom.cheer();
  }
  // Chalk marks in fives.
  const gates = (n) => el('span', { className: 'gates', attrs: { 'aria-hidden': 'true' } },
    ...Array.from({ length: Math.ceil(Math.min(n, TALLY_MAX) / 5) }, (_, i) => el('i', { className: 'g' + Math.min(5, n - i * 5) })));

  function drawBar(state, hero) {
    const h = houseOf(state);
    const price = roundCost(state);
    const off = tinOff(state);
    const short = Math.max(0, Math.ceil(price - hero.gold));
    const motto = signOf(state).motto === HOUSE_MOTTO;
    const friend = (hero.deeds ?? []).includes('friend');
    const wearing = hero.title === 'friend';
    fill(bar, [h.rounds, price, off, short, hero.id, hero.name, slateOpen, h.slate, motto, friend, wearing], () => {
      const next = nextGift(state);
      const left = next ? giftAt(next) - h.rounds : 0;
      const got = (g) => h.rounds >= giftAt(g);
      const extra = (g) => {
        if (!got(g)) return null;
        if (g.id === 'motto') return btn(motto ? 'Take down' : 'Put it up', () => act((s) => paintSign(s, { motto: motto ? 0 : HOUSE_MOTTO }) && 'free'));
        if (g.id === 'title' && friend) return btn(wearing ? 'Take it off' : 'Wear it', () => act((s, who) => wearTitle(who, wearing ? null : 'friend') && 'free'), 'btn', { ariaLabel: `${wearing ? 'Take off' : 'Wear'} the title, ${hero.name}` });
        return icon('check');
      };
      return [
        el('div', { className: 'bar-acts' },
          btn(price ? `Buy a round: ${gp(price)}` : 'Buy a round from the tin', round, 'btn buy-round', { disabled: short > 0 }),
          el('button', { type: 'button', className: 'btn slate-btn', textContent: 'The slate', onclick: () => { slateOpen = !slateOpen; redraw(); }, attrs: { 'aria-expanded': String(slateOpen) } })),
        el('p', { className: 'bar-next', textContent: short ? `${hero.name} is ${gp(short)} short of a round.`
          : next ? `${off ? `The tin pays ${gp(off)} of it. ` : ''}${h.rounds ? `${num(h.rounds)} bought so far. ` : ''}${num(left)} more ${left === 1 ? 'round' : 'rounds'}: ${mid(next.name)}.`
            : `${off ? `The tin pays ${gp(off)} of it. ` : ''}${num(h.rounds)} rounds bought. The slate has room for more.` }),
        slateOpen ? el('div', { className: 'slate' },
          heading(h.rounds ? 'Rounds bought' : 'A clean slate'),
          h.rounds ? el('ul', { className: 'tally' }, ...h.slate.slice().sort((a, b) => b.n - a.n).map((r) => el('li', {}, el('span', { textContent: r.name }), el('b', { textContent: num(r.n) }), gates(r.n))))
            : el('p', { textContent: `Every round is chalked up here under the name of the hero who bought it, and stays after they retire. Each costs ${gp(HOUSE.round)} more than the last.` }),
          heading('What comes of it'),
          el('ul', { className: 'gifts' }, ...ROUND_GIFTS.map((g) => el('li', { className: got(g) ? 'got' : '' },
            el('span', { className: 'gift-at', textContent: String(giftAt(g)) }),
            el('span', {}, el('b', { textContent: g.name }), el('span', { textContent: g.does })), extra(g))))) : null,
      ];
    });
  }

  // ---------- every second ----------

  let folding = null; // whether the old upgrades are folded away
  function update(state, hero) {
    current = { state, hero };
    const upgraded = UPGRADES.every((u) => upgradePrice(state, u.id) == null);
    if (folding !== upgraded) { folding = upgraded; (upgraded ? folded : open).append(upgrades); }
    open.hidden = upgraded;
    foldedPanel.hidden = !upgraded;
    const line = named(`The purse of ${hero.name}: ${gp(Math.floor(hero.gold))}`);
    if (purse.textContent !== line) purse.textContent = line;
    building.hidden = part !== 'build';
    furnishing.node.hidden = part !== 'furnish';
    for (const [id, b] of Object.entries(partBtns)) b.setAttribute('aria-selected', String(id === part));
    if (part === 'build') { drawHand(state, hero, upgraded); drawTin(state); drawProjects(state); drawBuilt(state, hero); } else drawFurnishing(state, hero);
    drawBar(state, hero);
    // A project that has opened since the last look, whoever paid for it.
    const done = WORKS.filter((w) => isBuilt(state, w.id));
    const opened = builtNow && done.find((w) => !builtNow.includes(w.id));
    builtNow = done.map((w) => w.id);
    if (opened) { commonRoom.say(`${opened.name} is open`); commonRoom.look(opened.id); }
  }

  return {
    node, bar: bar.node, update,
    trying: () => trying,
    furnishing: () => part === 'furnish',
    // Anything being tried goes back when the player looks elsewhere.
    leave() { if (trying) { trying = null; furnishing.key = null; } },
    // The line said at the bar over the last round, while it is still fresh.
    toast: () => (toast && toast.until > Date.now() ? toast.text : null),
  };
}
