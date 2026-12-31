// Stats tab (it was the Gear tab): the eight slots (what is worn, its rarity, and what it does), the career
// charts (js/ui/career.js), ability scores, lifetime stats, deeds and titles, and the Bestiary, each behind
// its own section tab. There is nothing to manage
// here: gear equips and sells itself. A named Legendary's card is full width, with its story line.
//
// Each section is rebuilt only when something it shows changes, so a tap is never lost to the
// once-a-second redraw.

import { TIERS } from '../../data/items.js';
import { MONSTERS } from '../../data/monsters.js';
import { REGIONS } from '../../data/regions.js';
import { DUNGEONS } from '../../data/dungeons.js';
import { regionOpen } from '../hero.js';
import { REGION_COLORS } from './map.js';
import { foeName } from '../tasks.js';
import { RACES, RACE_TRAITS } from '../../data/races.js';
import { CLASSES } from '../../data/classes.js';
import { ABILITIES, ABILITY_NAMES, mod } from '../rules.js';
import { GEAR_SLOTS } from '../../data/loot.js';
import { describe, describeAll, flavorOf, gearScore, compareStats, pieceLabel, pieceText } from '../loot.js';
import { LOOT, MASTERY, masteryRank } from '../rules.js';
import { RARES, RARE_LIST, MASTERY_TEXT } from '../../data/rares.js';
import { SITES, SITE_LIST } from '../../data/sites.js';
import { drawStill } from '../sprite.js';
import { el, num, signed, duration, sectionTabs, pressBtn } from './dom.js';
import { icon } from './icons.js';
import { heroSpriteLook } from './hero.js';
import { DEEDS, DEED_BY_ID, DEED_GROUPS, DEED_TEXT } from '../../data/deeds.js';
import { wearTitle } from '../deeds.js';
import { careerPage, careerKey } from './career.js';
import { ENCHANT_TEXT, WISP_CHOICES } from '../../data/tavern.js';
import { enchantOn } from '../smith.js';
import { unlockedAt, chooseWisp, WISP_RANK, wispColor } from '../tavern.js';
import { WISP_LEVEL } from '../../data/items.js';

// 'travel 21% quicker' -> 'Travel 21% quicker.'
const sentence = (text) => text[0].toUpperCase() + text.slice(1) + (text.endsWith('.') ? '' : '.');
const capital = (text) => text[0].toUpperCase() + text.slice(1);

export function mountGear(root, app) {
  const gearPage = el('div', {});
  const deedPage = el('div', {});
  const abilityPage = el('div', {});
  const lifePage = el('div', {});
  const beastPage = el('div', {});
  const careerBox = el('div', {});
  const tabs = sectionTabs('gear', [
    { id: 'gear', label: 'Gear', icon: icon('weapon'), node: gearPage },
    { id: 'career', label: 'Career', icon: icon('up'), node: careerBox },
    { id: 'abilities', label: 'Abilities', icon: icon('d20'), node: abilityPage },
    { id: 'lifetime', label: 'Lifetime', icon: icon('book'), node: lifePage },
    { id: 'deeds', label: 'Deeds', icon: icon('medal'), node: deedPage },
    { id: 'bestiary', label: 'Bestiary', icon: icon('eye'), node: beastPage },
  ]);
  root.append(el('h2', { className: 'view-title', textContent: 'Stats' }), tabs.nav, gearPage, careerBox, abilityPage, lifePage, deedPage, beastPage);

  const keys = {};
  const changed = (name, value) => { const k = JSON.stringify(value); if (keys[name] === k) return false; keys[name] = k; return true; };

  // ----- gear -----
  const portrait = el('canvas', { className: 'paperdoll', attrs: { 'aria-label': 'Your hero in their gear' } });
  let lookKey = '';
  // The slots marked new (the gear round): `hero.newGear` holds, for each slot changed since the Gear section
  // last showed it, the piece worn before. Once shown it is cleared from the save, and the marks stay here
  // until the player leaves the section or the tab (a gap in the once-a-second redraws).
  let shownNew = {};
  let shownFor = null;
  let lastLook = 0;
  function noteSeen(hero) {
    const now = performance.now();
    const looking = !root.hidden && !gearPage.hidden;
    if (!looking || now - lastLook > 1500 || shownFor !== hero.id) shownNew = {};
    shownFor = hero.id;
    if (looking) {
      lastLook = now;
      for (const [k, v] of Object.entries(hero.newGear ?? {})) if (!(k in shownNew)) shownNew[k] = v;
      if (Object.keys(hero.newGear ?? {}).length) hero.newGear = {};
    }
    tabs.badge('gear', Object.keys(hero.newGear ?? {}).length || '');
  }
  function drawGear(state, hero) {
    noteSeen(hero);
    const look = heroSpriteLook(hero);
    const lk = JSON.stringify(look);
    if (lk !== lookKey) { lookKey = lk; drawStill(portrait, look, { facing: 'down', scale: 2 }); }
    const wispOpen = unlockedAt(state, WISP_RANK) && hero.level >= WISP_LEVEL;
    if (!changed('gear', [hero.id, hero.gear, hero.level, hero.enchants, wispOpen, hero.wisp, shownNew])) return;
    const slots = GEAR_SLOTS.map((slot) => {
      const item = hero.gear[slot.id];
      if (!item) {
        const why = slot.id === 'cloak' && hero.level < LOOT.cloakLevel ? `Opens at level ${LOOT.cloakLevel}, and comes with a cloak.` : 'Empty. The first one found goes straight in.';
        return el('li', { className: 'slot-card empty' },
          el('div', { className: 'slot-head' }, el('span', { className: 'slot-icon' }, icon(slot.id)), el('span', { className: 'slot-name', textContent: slot.name })),
          el('p', { className: 'slot-item', textContent: why }),
          el('p', { className: 'slot-does', textContent: `${slot.does}.` }));
      }
      const tier = TIERS[item.tier];
      const flavor = flavorOf(item);
      const ench = enchantOn(hero, slot.id);
      const isNew = slot.id in shownNew;
      const was = shownNew[slot.id] ?? null;
      const changes = isNew ? compareStats(slot.id, was, item) : [];
      const card = el('li', { className: `slot-card t${item.tier}${item.legend ? ' named' : ''}${isNew ? ' new' : ''}` },
        el('div', { className: 'slot-head' }, el('span', { className: 'slot-icon' }, icon(slot.id)), el('span', { className: 'slot-name', textContent: slot.name }), isNew ? el('span', { className: 'new-chip', textContent: 'New' }) : null),
        el('p', { className: 'slot-item', textContent: item.name }),
        el('span', { className: 'rarity-chip', textContent: `${pieceLabel(item)}${item.forge ? ` · Reforged ${['', 'once', 'twice', 'three times'][item.forge]}` : ''}` }),
        el('p', { className: 'slot-does', textContent: sentence(describe(slot.id, item)) }),
        // A new piece: what it replaced, and each number that changed, as a line of its own.
        isNew ? el('div', { className: 'slot-new' },
          el('p', { className: 'slot-was', textContent: was ? `Was ${was.name} (${pieceText(was)}).` : 'The slot was empty.' }),
          changes.length ? el('ul', { className: 'slot-changes' }, ...changes.map((c) => el('li', {},
            `${c.label}: ${c.from} → `, el('strong', { className: c.up ? 'up' : 'down', textContent: c.to })))) : null) : null,
        ench ? el('p', { className: 'slot-ench' }, icon('spark'), el('span', { textContent: `${ENCHANT_TEXT[ench].name}: ${ENCHANT_TEXT[ench].does}.` })) : null,
        flavor ? el('p', { className: 'slot-flavor', textContent: flavor }) : null);
      card.style.setProperty('--tier', tier.color);
      return card;
    });
    const total = describeAll(hero);
    const best = Math.max(...Object.values(hero.gear).filter(Boolean).map((g) => g.tier));
    const doll = el('div', { className: 'doll-card' },
      el('div', { className: 'doll-frame' }, portrait),
      el('div', { className: 'doll-side' },
        el('p', { className: 'doll-score' }, el('span', { textContent: 'Gear score' }), el('strong', { textContent: num(gearScore(hero)) })),
        el('p', { className: 'doll-title', textContent: 'All told' }),
        total.length
          ? el('ul', { className: 'bonus-chips' }, ...total.map((t) => el('li', { textContent: capital(t) })))
          : el('p', { className: 'hint', textContent: 'Nothing yet. The starting kit is worth what was paid for it.' })));
    doll.style.setProperty('--tier', TIERS[Math.max(0, best)].color);
    const key = el('div', { className: 'rarity-key' }, ...TIERS.map((t) => { const s = el('span', { textContent: t.name }); s.style.setProperty('--tier', t.color); return s; }));
    // The wisp's colour, once a hero of the tavern has reached Paragon 3 (a keepsake) and this hero has a wisp.
    const wisp = wispOpen ? el('section', { className: 'panel wisp-pick' },
      el('h3', { textContent: 'The wisp' }),
      el('p', { className: 'hint', textContent: 'A keepsake of the Paragons of the tavern: the wisp may be any of these colours.' }),
      el('div', { className: 'row' }, ...WISP_CHOICES.map((w) => {
        const on = (hero.wisp ?? 'class') === w.id;
        const b = pressBtn('', on, () => { if (chooseWisp(state, hero, w.id)) app?.changed(); }, 'btn swatch');
        b.style.background = w.color ?? wispColor({ class: hero.class });
        b.setAttribute('aria-label', w.name);
        b.title = w.name;
        return b;
      }))) : null;
    gearPage.replaceChildren(
      doll,
      ...(wisp ? [wisp] : []),
      el('ul', { className: 'slot-grid' }, ...slots),
      key,
      el('details', { className: 'panel how' }, el('summary', { textContent: 'How gear works' }),
        el('p', { className: 'hint', textContent: 'Gear looks after itself. A piece better than the one worn arrives sealed, in a bundle, a small chest, or a coffer, and waits on the Hero tab to be opened; left alone, the hero opens it after four hours. Everything else is sold on the spot. Better means rarer, or the same rarity at a higher level or a better grade. Rarity sets the size of a piece\'s bonus and its look on the hero; level adds a little on top. Every piece found has a grade, Worn, Sound, Fine, Superior, or Masterwork: Fine is the piece at its own level, and each grade above or below is worth a quarter of a level, so a Masterwork counts half a level higher and a Worn piece half a level lower. Monsters drop gear rarely and a rare monster always, every finished quest pays one piece, and dungeon bosses drop the best. Now and then a piece goes to the slot that needs it most, and now and then one is a cut above: a rarity step and a level better than where it came from. Each dungeon also has one named Legendary. The gear score adds up everything worn: a hundred for each step of rarity, about fourteen for each level, and about four for each grade. The smith at the tavern can reforge a piece, or enchant a slot.' })));
  }

  // ----- ability scores -----
  function drawAbilities(hero) {
    if (!changed('abilities', [hero.id, hero.abilities, hero.class, hero.race])) return;
    const main = CLASSES[hero.class].main;
    const trait = RACE_TRAITS[hero.race];
    abilityPage.replaceChildren(el('section', { className: 'panel' },
      el('h3', { textContent: 'Ability scores' }),
      el('div', { className: 'abilities' }, ...ABILITIES.map((a) => el('div', { className: 'ability' + (a === main ? ' main' : '') },
        el('span', { className: 'ab-name', textContent: ABILITY_NAMES[a] }),
        el('span', { className: 'ab-score', textContent: String(hero.abilities[a]) }),
        el('span', { className: 'ab-mod', textContent: signed(mod(hero.abilities[a])) })))),
      el('p', { className: 'hint', textContent: `The outlined score is the ${CLASSES[hero.class].name}'s main ability.` }),
      el('p', { className: 'hint', textContent: `${RACES[hero.race].name} quirk, ${trait.quirk}: ${trait.effect[0].toLowerCase() + trait.effect.slice(1)}.${trait.built ? '' : ' (Wakes up in a later build.)'}` })));
  }

  // ----- lifetime -----
  function drawLifetime(hero) {
    const s = hero.stats;
    if (!changed('life', [hero.id, s, hero.feats.length, Math.floor(hero.age / 60)])) return;
    const worst = s.mostEmbarrassingDefeat ? foeName(s.mostEmbarrassingDefeat) : null;
    const stat = (glyph, label, value, cls = '') => el('li', { className: 'life ' + cls }, icon(glyph), el('span', { className: 'life-label', textContent: label }), el('strong', { textContent: value }));
    lifePage.replaceChildren(el('section', { className: 'panel' },
      el('h3', { textContent: 'Lifetime' }),
      el('ul', { className: 'life-grid' },
        stat('pin', 'Time adventuring', duration(hero.age), 'wide'),
        stat('swords', 'Tasks finished', num(s.tasks)),
        stat('star', 'Natural 20s', num(s.natural20s), 'gold'),
        stat('d20', 'Natural 1s', num(s.natural1s), 'red'),
        stat('scroll', 'Story quests', num(s.quests), 'green'),
        stat('board', 'Odd jobs', num(s.oddJobs), 'green'),
        stat('flag', 'Feats', num(hero.feats.length), 'gold'),
        stat('door', 'Dungeons cleared', `${num(s.dungeonClears)} of ${num(s.dungeonRuns)}`, 'purple'),
        stat('flag', 'Lesser delves cleared', `${num(s.siteClears ?? 0)} of ${num(s.siteRuns ?? 0)}`, 'purple'),
        stat('eye', 'Rare monsters beaten', num(s.rares ?? 0), 'gold'),
        stat('board', 'Bounties done', num(s.bounties ?? 0), 'green'),
        stat('star', 'Errands run', num(s.errands ?? 0), 'green'),
        stat('compass', 'Places found exploring', num(s.places ?? 0), 'green'),
        stat('flame', 'Longest streak', `${num(s.bestStreak ?? 0)} rolls`, 'gold'),
        stat('trinket', 'Gear found', `${num(s.itemsFound)}, ${num(s.upgrades)} worn`, 'blue'),
        stat('coin', 'Sold the rest for', `${num(s.soldFor)} gp`, 'gold'),
        stat('skull', 'Knockouts', num(s.knockouts), 'red'),
        stat('skull', 'Most Embarrassing Defeat', worst ?? 'None yet', 'wide red'))));
  }

  // ----- deeds and titles -----
  // The title worn is chosen in one place at the top, from the deeds done; the deeds themselves are in groups that
  // fold (DEED_GROUPS), and a group stays as the player left it.
  const deedsOpen = new Set();
  function drawDeeds(hero) {
    const done = hero.deeds ?? [];
    if (!changed('deeds', [hero.id, done, hero.title])) return;
    const row = (d) => {
      const got = done.includes(d.id);
      return el('li', { className: 'deed' + (got ? ' done' : '') + (hero.title === d.id ? ' wearing' : '') },
        el('span', { className: 'deed-icon' }, icon(got ? 'medal' : 'lock')),
        el('div', {},
          el('p', { className: 'deed-name', textContent: d.name }),
          el('p', { className: 'hint', textContent: d.about }),
          el('p', { className: 'deed-title', textContent: `${hero.name} ${d.title}` })));
    };
    const groups = DEED_GROUPS.map((g) => {
      const deeds = g.deeds.map((id) => DEED_BY_ID[id]);
      const n = deeds.filter((d) => done.includes(d.id)).length;
      const fill = el('i');
      fill.style.width = `${(100 * n) / deeds.length}%`;
      const box = el('details', { className: 'deed-group' + (n === deeds.length ? ' full' : '') },
        el('summary', {}, el('span', { className: 'deed-group-name', textContent: g.name }), el('span', { className: 'deed-count', textContent: `${n} of ${deeds.length}` }), el('div', { className: 'bar thin' }, fill)),
        el('ul', { className: 'deeds' }, ...deeds.map(row)));
      box.open = deedsOpen.has(g.name);
      box.addEventListener('toggle', () => { if (box.open) deedsOpen.add(g.name); else deedsOpen.delete(g.name); });
      return box;
    });
    const earned = DEEDS.filter((d) => done.includes(d.id));
    const pick = el('select', { className: 'pick', attrs: { 'aria-label': 'Title worn' }, onchange: () => { if (wearTitle(hero, pick.value || null)) app?.changed(); } },
      el('option', { value: '', textContent: DEED_TEXT.none, selected: !hero.title }),
      ...earned.map((d) => el('option', { value: d.id, textContent: `${hero.name} ${d.title}`, selected: hero.title === d.id })));
    deedPage.replaceChildren(el('section', { className: 'panel' },
      el('h3', { textContent: 'Deeds and titles' }),
      el('p', { className: 'hint', textContent: `${done.length} of ${DEEDS.length} deeds done. Each one done offers a title to wear after the name, on the Hero tab and in the Hall of Legends.` }),
      earned.length ? el('label', { className: 'title-pick' }, el('span', { textContent: 'Title worn' }), pick) : el('p', { className: 'hint', textContent: 'No titles earned yet.' }),
      ...groups));
    tabs.badge('deeds', '');
  }

  // ----- bestiary -----
  // Every region, in road order, each a fold-out with its monsters and its dungeon's boss. The region
  // the hero is in starts open; what is opened or closed by hand stays that way until the hero moves on.
  const folded = {}; // region id -> open (true) or closed (false), as last tapped
  let foldedFor = '';
  function drawBestiary(hero) {
    if (!changed('beasts', [hero.id, hero.region, hero.siteClears, REGIONS.map((r) => [regionOpen(hero, r.id), hero.dungeonClears[r.id] ?? 0, [...MONSTERS[r.id], ...RARES[r.id]].map((m) => hero.bestiary[m.id] ?? 0)])])) return;
    if (foldedFor !== hero.id + hero.region) { foldedFor = hero.id + hero.region; for (const k of Object.keys(folded)) delete folded[k]; }
    const all = REGIONS.flatMap((r) => MONSTERS[r.id]);
    const metAll = all.filter((m) => hero.bestiary[m.id]).length;
    const bossesBeaten = REGIONS.filter((r) => hero.dungeonClears[r.id]).length;
    const raresMet = RARE_LIST.filter((m) => hero.bestiary[m.id]).length;
    const keepersBeaten = SITE_LIST.filter((s) => hero.siteClears?.[s.id]).length;
    // One monster's row: its count, its mastery rank as pips, and how far it is to the next rank.
    const beastRow = (m) => {
      const count = hero.bestiary[m.id] ?? 0;
      const at = m.rare ? MASTERY.rareAt : MASTERY.at;
      const rank = masteryRank(count, m.rare);
      const next = at[rank];
      const pips = el('span', { className: 'pips', attrs: { 'aria-label': rank ? MASTERY_TEXT.ranks[rank - 1] : 'No rank yet' } }, ...at.map((_, i) => el('i', { className: i < rank ? 'on' : '' })));
      const note = count
        ? `${rank ? MASTERY_TEXT.ranks[rank - 1] + `: ${Math.round(100 * MASTERY.dr * rank)}% less damage from it, ${Math.round(100 * MASTERY.gold * rank)}% more gold. ` : ''}${next ? `${num(next - count)} more to ${MASTERY_TEXT.ranks[rank]}.` : 'Nothing more to learn.'}`
        : m.rare === 2 ? m.sign : '';
      return el('li', { className: 'beast' + (count ? '' : ' unknown') + (m.rare ? ' rare' + (m.rare === 2 ? ' elusive' : '') : '') },
        el('span', { className: 'beast-icon' }, icon(count ? (m.rare ? 'star' : 'eye') : 'lock')),
        el('div', {},
          el('div', { className: 'beast-head' }, el('span', { textContent: count ? m.name : m.rare === 2 ? 'An elusive beast, not yet defeated' : m.rare ? 'A rare one, not yet defeated' : 'Not yet defeated' }), el('span', { className: 'beast-count' }, count ? pips : null, count ? '×' + num(count) : '')),
          count ? el('p', { className: 'hint', textContent: m.about }) : null,
          note ? el('p', { className: 'beast-rank', textContent: note }) : null));
    };
    const total = el('i');
    total.style.width = `${(100 * metAll) / all.length}%`;
    const regions = REGIONS.map((r, i) => {
      const monsters = MONSTERS[r.id];
      const met = monsters.filter((m) => hero.bestiary[m.id]).length;
      const reached = regionOpen(hero, r.id) || met > 0;
      const d = DUNGEONS[r.id];
      const clears = hero.dungeonClears[r.id] ?? 0;
      const fill = el('i');
      fill.style.width = `${(100 * met) / monsters.length}%`;
      const rows = reached ? [...monsters, ...RARES[r.id]].map(beastRow) : [];
      if (reached) {
        for (const s of SITES[r.id]) {
          const n = hero.siteClears?.[s.id] ?? 0;
          rows.push(el('li', { className: 'beast keeper' + (n ? '' : ' unknown') },
            el('span', { className: 'beast-icon' }, icon(n ? 'flag' : 'lock')),
            el('div', {},
              el('div', { className: 'beast-head' }, el('span', { textContent: n ? s.boss.name : 'The keeper of a lesser delve' }), el('span', { className: 'beast-count', textContent: n ? '×' + num(n) : '' })),
              el('p', { className: 'hint', textContent: n ? s.boss.about : `Keeps ${s.name}.` }))));
        }
        rows.push(el('li', { className: 'beast boss' + (clears ? '' : ' unknown') },
          el('span', { className: 'beast-icon' }, icon(clears ? 'crown' : 'lock')),
          el('div', {},
            el('div', { className: 'beast-head' }, el('span', { textContent: clears ? d.boss.name : 'The boss of the dungeon' }), el('span', { className: 'beast-count', textContent: clears ? '×' + num(clears) : '' })),
            el('p', { className: 'hint', textContent: clears ? `Boss of ${d.name}.` : `Waits at the bottom of ${d.name}.` }))));
      }
      const here = r.id === hero.region;
      const fold = el('details', { className: 'beast-region' + (reached ? '' : ' unreached') },
        el('summary', {},
          el('span', { className: 'region-num', textContent: String(i + 1) }),
          el('span', { className: 'beast-region-name' }, el('strong', { textContent: r.name }), el('span', { className: 'hint', textContent: reached ? `${met} of ${monsters.length} monsters${clears ? ', boss beaten' : ''}${here ? '. You are here' : ''}` : 'Not yet reached' })),
          reached ? el('span', { className: 'beast-region-bar bar thin' }, fill) : el('span', { className: 'beast-lock' }, icon('lock'))),
        reached ? el('ul', { className: 'bestiary' }, ...rows) : null);
      fold.style.setProperty('--region', REGION_COLORS[r.id]);
      fold.open = reached && (folded[r.id] ?? here);
      fold.addEventListener('toggle', () => { folded[r.id] = fold.open; });
      return fold;
    });
    beastPage.replaceChildren(el('section', { className: 'panel' },
      el('h3', { textContent: 'Bestiary' }),
      el('p', { className: 'hint', textContent: `${metAll} of ${all.length} monsters defeated at least once, ${raresMet} of ${RARE_LIST.length} rare ones, ${keepersBeaten} of ${SITE_LIST.length} keepers of lesser delves, and ${bossesBeaten} of ${REGIONS.length} bosses. Every monster earns three ranks as its defeats add up; each rank is ${Math.round(100 * MASTERY.dr)}% less damage from it and ${Math.round(100 * MASTERY.gold)}% more gold. Tap a region to open it.` }),
      el('div', { className: 'bar thin beast-bar' }, total),
      el('div', { className: 'beast-regions' }, ...regions)));
  }

  // ----- career -----
  function drawCareer(hero) {
    if (careerBox.hidden || !changed('career', careerKey(hero))) return; // drawn only while it is showing
    careerBox.replaceChildren(...careerPage(hero));
  }

  function update(state, hero) {
    drawGear(state, hero);
    drawCareer(hero);
    drawAbilities(hero);
    drawLifetime(hero);
    drawDeeds(hero);
    drawBestiary(hero);
  }
  return { update };
}
