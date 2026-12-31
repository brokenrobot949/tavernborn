# Tavernborn: project rules for Claude Code

## What this is
An idle D&D-style fantasy game. One hero adventures on their own from a tavern, The Wobbly
Griffin, and reaches level 20 in about two weeks of real time (a month until November 2026, three weeks until December 2026). The player guides growth.
Spec: the "Tavernborn — Game Design Document" Claude Doc (tabs: Design, Sprite looks,
Claude Code handoff). The spec wins over guesses.

## Who you're working with
Rob is the game designer and does not write code.
- Explain what you built in plain language.
- End every phase with a short phone test checklist.
- Do not ask Rob to edit code. Terminal commands only when a phase's handoff needs them.

## Hard constraints
- Multi-file static site on GitHub Pages, same pattern as PetCraft, Whimsywild RP5, and Undercut.
- No build step, no CDN, no frameworks. Plain HTML, CSS, and JavaScript ES modules.
- Saves in `localStorage`, with export and import of a save string in Settings.
- Mobile-first layout. Touch targets at least 44 px.
- ES modules do not load from `file://`. Test with `python tools/serve.py` (no caching) or on Pages.
- Node is allowed for dev-only tools in `tools/`. No npm dependencies.

## Architecture
- `js/main.js` boot, tab routing, render loop
- `js/state.js` the save: create, migrate, export/import
- `js/keep.js` the save on this device, and the only file that touches it: one tab in charge (`claim`, `inCharge`), daily
  backups (`backUp`, `backups`, `readBackup`), damage (`readSave`), and the reminder to copy the save (`copyAge`).
  `js/ui/recover.js` holds its cards (a save that will not open, open in another tab, the list of backups)
- `js/sim.js` all game logic in one pure function, `advance(state, seconds)`. It never touches the page.
  The live game calls it once a second; on load it is called with the seconds since `lastSavedAt`.
  Long gaps run task by task, not second by second. Random numbers come from a seeded generator
  stored in the save. It returns a list of events; the Chronicle and "While you were away" use that list.
- `js/rules.js`, `tasks.js`, `hero.js`, `skills.js`, `loot.js` the systems `sim.js` calls. `loot.js` makes,
  judges, equips, and sells gear; `loot()` in `tasks.js` is the one place a piece is made, and it hands the piece to
  `deliver` in `js/parcels.js` (sealed finds: `openParcel`, `openAll`, `openDue`; `handOver` puts a piece on or sells
  it). `js/ui/reveal.js` is the card that shows what came out. `tasks.js` also holds
  the player's standing orders (`setFocus`, `setThen`, `orderTravel`, `payCleric`); `skills.js` and `hero.js` hold the
  growth choices (`learnSkill`, `chooseSubclass`, `respec`, `raiseAbility`)
- `js/tavern.js` the tavern and legacy: upgrades (`buyUpgrade`, `tavernMods`), the trophy wall, the roster
  (`switchHero`, `dismissHero`), retirement and the Hall (`retire`, `portraitOf`), Paragon ranks and their keepsakes
  (`tavernParagon`, `chooseWisp`), mentors (`chooseMentor`, `mentorWord`, `mentorRescue`). Text in `data/tavern.js`
- `js/smith.js` the smith (`reforge`, `enchant`); `js/rifts.js` the Rifts' rule of the day (`riftRuleOn`, `riftNumbers`)
- `js/house.js` the house: the building fund and its five rooms, furnishings, rounds, and a purse left behind (`payIn`,
  `putAside`, `leavePurse`, `buyPiece`, `buyRound`), kept in `state.tavern.house`. Text in `data/house.js`; screens in
  `js/ui/house.js` (the House section and the bar) and `js/ui/house-art.js` (the rooms, furniture, goose, and tankards, drawn in code)
- `js/road.js` choices on the road (`afterTask`, `answerChoice`), the travelling merchant (`merchantOn`, `buyWare`),
  and festivals (`festivalOn`, `joinFestival`); `js/boons.js` timed boons; `js/deeds.js` deeds and titles
  (`checkDeeds`, `wearTitle`). Text in `data/road.js`, `data/market.js`, `data/deeds.js`
- `js/streak.js` the streak (`noteRoll`, called from `rollCheck`; `streakMods`, `streakFinds`, `streakRare`); `js/explore.js`
  exploring and renown (`afterWork`, called by `advance` after every task; `regionMods`, `rareBoost`, `elusiveBoost`,
  `merchantShare`, `nextPlaceJob`, `regularBeat`). Text in `data/places.js`. `js/ui/closeup.js` draws a region close up
- `js/world.js` the world's clock and calendar: the time of day, the weather, and the day's happenings, read from
  `state.lastSavedAt` (which `advance` moves on). `js/board.js` the notice board's bounties (`postingsOn`,
  `takeBounty`, `noteBounty`). `tasks.js` also holds `orderDelve` (the dungeon or one of a region's two lesser delves).
  Text in `data/rares.js` (rare monsters, mastery), `data/sites.js` (lesser delves), `data/board.js` (bounties,
  regulars, happenings and their errands)
- `js/sprite.js` LPC layer compositing and animation
- `js/audio.js` sound: effects and the tavern tune, synthesised with the Web Audio API (no audio files), and the
  sound settings, kept in localStorage under `tavernborn.settings`, apart from the save
- `js/ui/` one module per tab, plus `create.js` (creation), `away.js` (the summary card), `story.js` (chapter
  cards), `legacy.js` (the retirement card and Hall portraits), `questlog.js` (the Quests tab's sheet: the log and the notice board), `career.js` (the Stats
  tab's charts), `smithy.js` (the smith's section of the Tavern tab), `settings.js` (sound switches, volume, credits
  button), `credits.js` (the credits screen), `dom.js` (helpers, and `sectionTabs`, the pill row that splits a
  long tab into sections), `icons.js` (the small line icons, drawn as inline SVG), `barkeep.js` (the Quests tab's one
  suggestion, `barkeepWord`, with `barkeepCard` and `takeWord` shared with the Hero tab);
  `data/` all content (`data/loot.js` holds gear names and the named Legendaries; `data/items.js` the
  sprite look of each class, slot, and rarity); `css/backdrops.css` the scene backdrops, their scrolling, and
  day and night; `css/screens.css` the visual pass (Chronicle colours, section tabs, Map, Gear, Tavern); `tools/` dev-only

## Sprites
- Asset list: `data/races.js` and `data/items.js`. A layer is `{ def, color }`, where `def` is an LPC
  sheet definition file name and `color` a recolor or variant it offers.
- `node tools/sprites.mjs check | fetch | bake` (see `tools/README.md`) reads draw order, body-type
  paths, palettes, and credits from the LPC generator repository, recolors once, and writes
  `assets/lpc/`, `data/sprite-layers.js`, `data/credits.js`, and `CREDITS.md`. Never edit those by hand.
- The game does no recoloring. `sprite.js` stacks the baked PNGs in `zPos` order on a small buffer and
  scales up 4x with smoothing off.
- Frames are 64 x 64. Rows are up, left, down, right. Walk uses frames 1 to 8 of 9, slash 0 to 5,
  thrust 0 to 7, shoot 0 to 12 (the Ranger's bow), hurt 0 to 5 (one row). Some weapons swing on 128 or 192 px "oversize" sheets; the
  tool records those in `CUSTOM_ANIMS`.
- Rerun `bake` whenever layers are added, so the credits stay exact. LPC licenses require credit.
- Adding a body type, animation, or hair colour means editing the lists at the top of
  `data/races.js` or `tools/sprites.mjs` and rebaking.
- The level 10 emblem is `EMBLEM` in `data/items.js` (LPC's neck clip, baked like any layer). The level 15
  wisp and the level 20 glow are drawn in code by `sprite.js` (`fx` on a look); LPC has no art for either.

## Known art limits found in Phase 0
- No LPC torso or leg armour has a muscular sheet; muscular bodies wear the male sheet.
- Robe, mage belt, and buckles are female-only art; the vest is male-only.
- Staffs have no slash art (Wizards attack with thrust). Round and kite shields have no hurt art.
- Dagger, rapier, saber, mace, flail, longsword, and longsword_alt each ship in one fixed look.
- The cane is drawn in the shield hand and only has walk art; the club only has swing art. The Cleric
  Common weapon uses both: the cane, mirrored into the weapon hand at bake time (`mirror: true`), and
  the club for the slash. It is not drawn during thrust or hurt.
- LPC has four blunt weapons, so the Cleric's Uncommon weapon is the mace recoloured to bronze at bake
  time (`force: 'metal', ramp: true` maps the mace's greys onto the bronze palette by brightness).
- The round and kite shields, the cane, and the club have no hurt art. The shields' fall is made from their walking picture
  (`FALL` in js/sprite.js); the cane and the club vanish for the second and a half of a fall.
- LPC's cloth hood (Wizard Common, Rogue Rare and Very Rare) has no room for hair; most styles poke through
  its top, so it hides the hair like the closed helmets (`HIDE_HAIR`).
- The robe and the mage belt have no thrust art, and Wizards attack with thrust, so the robe used to vanish (showing the
  shirt and trousers under it) on every attack. `standIn: ['thrust']` in `data/items.js` makes `bake` build their thrust
  sheets from the standing walk frame (`*.standin.png`); the arm reaches out in the shirt sleeve beneath.

## Working rules
- Build phase by phase. Finish a phase's "done when" before starting the next.
- The site must work at the end of every phase. Test at 375 x 812 before saying a phase is done.
- Update the Status section at the end of each phase.

## Build phases
| Phase | Delivers | Done when |
| --- | --- | --- |
| 0. Sprite proof | One hero composited from layers, animated, with gear swapping | Rob approves the look on his phone |
| 1. Core loop | Creation, task bar, d20 rolls, XP, Chronicle, save and offline progress, Roam only, region 1 | A hero levels overnight with the tab closed |
| 2. Simulator | `tools/simulate.html` runs 500 heroes and charts time to each level | Level 20 lands at 28 to 32 days (now 13 to 15: see "The two-week curve") |
| 3. Activities and map | Quests, dungeons, knockouts with the paid skip, all eight regions, world map, story chapter cards | A simulated hero clears Wyrmspire |
| 4. Growth | Skill trees for four classes (six since the Barbarian and Ranger), subclasses, ability increases, respec | Every skill has an effect and a Chronicle line |
| 5. Gear and visuals | Loot, auto-equip, five looks per slot, milestones, backdrops | The sprite changes at each rarity tier |
| 6. Tavern and legacy | Upgrades, roster, retirement, Hall of Legends, Planar Rifts | A hero can retire and a new one gets the bonus |
| 7. Polish | Writing pass, sound, credits screen, settings | Tone matches the Humor and voice section |

## Status
- Current phase: 7 (Polish), built and waiting on Rob's phone test. This is the last phase in the plan. The newest
  work is the twelve fixes (save safety, shorter screens, "After a clear", Rift pay, Guard capstones); before that, the
  house (building fund, furnishings, rounds); before that, the shield kept in the off hand; before that, the two-week curve (level 20 at 14 days: below); before that, the gear round (sealed finds, aimed and lucky pieces, quality grades, the gear score); before that, exploring, renown,
  and the streak; before that, the Quests tab tidied (map first, a three-part region
  card, the log and board in a sheet, the barkeep's word); before that, skills you can see (move pop-ups, capstone auras, counts in words); before that, the rewritten skill trees (ranks and forks); before that, the Skills tab's handbook look; before that, the three-week curve (levels 12 to 20 sooner); before that, round six (the quest log, career charts, the smith, mentors, the Rifts' rules), described below; before that,
  the two new classes, Barbarian and Ranger, and round five (rare monsters, lesser
  delves, the notice board, happenings).
  Phases 1 to 6 are also still in his phone test. Phase 0 is approved.
- Built in Phase 7: sound effects and a tavern tune (`js/audio.js`), settings with the mute switch
  (`js/ui/settings.js`), the in-game credits screen (`js/ui/credits.js`), and a writing pass held in place by
  `tools/check-text.mjs`.
- Sound: nothing is recorded or downloaded. `audio.js` builds every sound from oscillators and noise (a plucked
  string, a small bell, a pipe, a thump, a rattle). `main.js` passes each live tick's events to
  `playEvents`, which plays only the one that matters most (`pickSound`: level-up, dungeon clear, Paragon
  rank, knockout, Legendary, quest, natural 20, other gear going on, natural 1, potion), and nothing for an
  ordinary task or a piece that is only sold. A long time away plays one chime when the away card opens.
  Buying an upgrade, paying the cleric, and respec play coins; retiring plays a short fanfare. Browsers keep
  pages silent until the first tap, so sound starts then; the context is suspended while the page is hidden.
- The tavern tune: D minor, three time, about 143 beats a minute, eight bars of Dm, C, Bb, A on a plucked
  bass and chords, with a pipe melody that alternates between two passes (`TUNE`). Scheduled a half second
  ahead, so it keeps time when the phone is busy.
- Settings (Tavern tab, above Save): "Mute everything" (the doc's mute switch), "Sound effects", "Tavern
  music", a volume slider, "Play a level-up" to test, and "Open the credits". Defaults: effects on, music
  off, volume 60%. They belong to the device, not the save, so a save string does not carry them.
- Credits screen: loads `data/credits.js` only when opened. The LPC generator link and commit, all 44 named
  artists, the licences, then every one of the 127 layers as a fold-out with its files, artists, notes,
  licences, and links. It says the backdrops, map, sounds, and tune are made in code. CREDITS.md stays as
  the full file.
- Writing pass: `node tools/check-text.mjs` gathers all 3,005 lines of player-facing text (about 23,000
  words: the data files and the string literals in `js/`) and checks them against "Humor and voice": no
  exclamation marks, emoji, internet or pop-culture words, mocking words, or fourth-wall words in story text;
  British spelling (-our, -re, -ll; Oxford -ize is kept; "Divine Favor" keeps the 5e spelling); every
  placeholder is one the game fills; task lines at most 70 characters; Chronicle sentences end properly; no
  line twice in one list. `--list` prints the whole script. Fixed in the pass: five "traveler(s)", "Hair
  color", two task lines too long for a phone, "a parking notice" (now carts), a stray leading space in the
  Legendary line, and a Phase 6 legend line that repeated an existing joke. The rest was read in samples and
  through a count of repeated phrases; the running themes (rent, receipts, paperwork, three hundred years)
  are the story's own and were kept.
- `node tools/check-sim.mjs` proves the sim (201 checks): Phases 1 to 6 as before, plus for Phase 7 the
  writing check, which sound plays when several things happen at once, every sound exists, the tune's bars,
  the default settings, and the credits data.
- No rule, number, or save change in Phase 7: pacing is as measured in Phase 6, and saves stay version 5.
- Spec departures to raise with Rob, new in Phase 7:
  - Music is off by default (effects on). An idle game is opened in odd places; the switch is one tap away.
  - Sound is made in code rather than from recordings, so there is nothing to download or credit.
  - The doc does not name a spelling; the game is held to British spelling, as most of it was written.

## Visual pass after Phase 7 (waiting on Rob's phone test)
- Hero tab scene: the backdrop scrolls while the hero walks. Each backdrop is two tracks (sky, ground) of three
  tiles (plain, mirrored, plain) that slide two tiles and loop; the mirror makes both seams meet. The sky moves
  at a quarter of the ground's speed. `--ground-time` is set from the scene's width so the ground passes at
  about 120 px a second. It stops while the hero swings, stands in the tavern, or falls. Every ground has a
  few pebbles (`.bd > i`) so the motion shows on plain earth. A soft shadow sits under the hero
  (`SpriteView`'s `shadow`).
- Fights alternate walking and swinging (`PATTERNS` in `js/ui/hero.js`, read from the task's elapsed
  seconds): roam walks up for the first 20% and then swings 4 s, walks 3 s; a quest walks 6, swings 4, walks 3,
  swings 3; dungeon rooms, bosses, and the Rifts are mostly swings with short walks. Travel is all walking.
- Day and night from the device's clock (`timeOfDay`): dawn 5 to 7, day 7 to 18, dusk 18 to 21, night after.
  Outdoors only (not dungeons, the Rifts, the tavern, or the Underdeep): a multiply tint, and stars over the
  regions with open sky. The tavern's window shows the sky too, on the Hero tab and the Tavern tab.
- Chronicle: each line has a round icon in its family's colour (fights, crits, bad luck, growth, skills,
  dungeons, quests, the road, loot by rarity, healing, the tavern, the Rifts, story). Highlights are cards.
  "Everything / Highlights" switches the list. Highlights (`isHighlight` in `js/hero.js`: level-ups,
  milestones, Paragon ranks, Feats, knockouts, bosses beaten, clears, chapters, new regions, trophies,
  finished quests, Very Rare and Legendary gear) are trimmed last: the Chronicle still holds 200 lines, but
  up to 60 highlights outlive the ordinary lines (`KEPT_MAX`). No save change.
- Map: region colours (`REGION_COLORS` in `js/ui/map.js`) glowing under open regions, fog over locked ones
  with a padlock, a sea, sand, swamp, cave, and the volcano's glow, scorched parchment edges, a compass,
  the travelled road drawn solid, and a red flag and pulse on the hero's region. The region card opens with
  that region's backdrop as a still strip, then progress tiles (monsters met, story quests, the dungeon), a
  dark dungeon box, and icon buttons. Standing orders are four large icon buttons.
- Gear: section tabs (Gear, Abilities, Lifetime, Bestiary). A dark card with the hero in their gear and
  "All told" as chips, then the eight slots as a two-column grid of cards tinted and bordered in their
  rarity's colour, each with a slot icon and a rarity chip. Legendaries shine; a named Legendary's card is full
  width with its story line. Lifetime is a grid of icon tiles.
- Tavern: a hanging inn sign, the common room (the tavern backdrop with the trophy plaques and every hero on
  the roster standing in it), a line overheard at the bar that changes every 20 seconds (`BAR_TALK` in
  `data/tavern.js`, 14 lines), then section tabs: Upgrades (icons and rank pips; the pill shows how many can be
  afforded), Heroes (with portraits), Hall (legends and the trophy wall), Cleric (the cleric and respec),
  Settings (sound, credits, save, load, workshop).
- The Tavern tab's seven section pills sit in two rows (four, then three: `.subnav.two-rows`).
- Section tabs remember the last section on the device (`tavernborn.section.*` in localStorage, apart from the
  save).
- Skills tab: a header of a gold coin with the points to spend (glowing while any wait) and tiles for skills
  learned, subclass, Feats, and the proficiency bonus. Section pills: Skill tree always, and Subclass and
  Abilities only while they wait, each with a count. Branches have a colour and icon (Might red and swords,
  Guard blue and shield, Fortune gold and coin), a progress bar, and a crown on the hero's subclass. The tree is
  a path of numbered tier medallions with pips; each skill is a card with a badge (an arrow for a passive, a
  spark for a signature move, a star for the capstone): filled when learned, gold-edged when it can be learned,
  dashed with a padlock and the reason when not. The explanations sit in "How skills work" at the bottom.
  (Class `.tier-step`, not `.tier`: `.tier` is the sprite lab's rarity button.)
- Bestiary (Gear tab): every region in road order as a fold-out in its colour, with monsters met, a bar, and
  the dungeon's boss once beaten (count from `dungeonClears`). The hero's region starts open; regions not
  reached are locked. A total across all 51 monsters and 8 bosses at the top.
- The Bard (Tavern tab, a sixth section): the eight chapters of The Dragon's Due as verses in their region's
  colour, each with its title, its `learned` line, and "Hear it again" (the chapter card). A chapter is known
  once any hero of the tavern has cleared that dungeon (`state.tavern.trophies`, which keeps retired heroes'
  clears too, or a roster hero's `dungeonClears`); the card names the roster hero who cleared it, or "a hero of
  this tavern". Unheard chapters say which dungeon the bard is waiting on. Text in `BARD`, `data/tavern.js`.
- `node tools/make-test-save.mjs [days] [class] [race] [--unspent]` makes a save string for testing screens
  (`--unspent` leaves the skill points, ability points, and subclass waiting).
- Scene extras (`js/ui/scene-fx.js`, styles at the end of `css/screens.css`), round two of the pass:
  - The foe: a dark shape with glinting eyes on the right of the scene once the hero has walked up to it.
    Twelve shapes (`SHAPES`), picked from the monster's or boss's name (`shapeFor`); quests and the Rifts pick
    one steadily from the task text. None for travel, rests, or dungeon rooms that are a trap. It flinches when
    a roll lands; the hero flashes red when hurt.
  - Dice rise from the fight for each roll seen live (`popRoll`, at most three a second, none after a gap of
    more than 3 seconds): the d20 in gold for a natural 20, red for a 1, grey for a miss, with XP, gold, and
    hit points lost. `main.js` hands each live tick's events to the Hero tab (`show(events, gap)`).
  - Level-up and Paragon rank: gold rays behind the hero and a banner (`burst`). Arriving in a region: a
    banner with its name and levels (`arrival`).
  - Weather (`weatherFor`): leaves in the Mumblewood, rain on the coast (greying the daytime sky), snow in
    the Peaks, blowing sand in the Wastes, spells of 90 minutes that come and go the same on every device;
    mist in Gloamfen, spores in the Underdeep, and embers at Wyrmspire always. Mugwick Vale is fair. Not in
    the tavern, dungeons, or the Rifts. Phones set to reduce motion get a still scene.
- Home screen: `manifest.webmanifest` and `assets/icons/` (192, 512, maskable 512, and the Apple 180), so
  the game can be added to a phone's home screen and opens full screen. The icons are drawn by
  `tools/make-icons.html` from the game's own LPC layers (a Human Fighter in Rare gear), already credited.
- Round three (Rob's notes on gear, the tavern, and the foes):
  - Gear is judged by power (`gearPower` in `js/rules.js`): rarity plus a seventh of a rarity step per level
    above 1, so seven levels are worth one step. A level 3 Legendary (the Boots of Office) gives way to a Very
    Rare of level 11 or a Rare of level 18. Each slot's number is `at20` (what a level 20 Legendary gives, the
    same totals as before) in proportion to power; the weapon's roll bonus is rounded to a whole number. Along
    the usual path the numbers match the Phase 5 table; a piece far ahead of its level is worth less than it
    was. The sprite can now step back a look when a newer, commoner piece wins. `better`, `weakestSlot`, and
    `bestItem` all use power.
    Measured after the change (`node tools/simulate.mjs`, 500 heroes): median level 20 at 29.6 days (10th to
    90th: 27.7 to 32.2), every level within 4% of its target except level 3 (+11%, as before), all 500 clear
    the last dungeon. At the end 63% of slots are Very Rare and 37% Legendary (was 56 / 44); 493 of 500 heroes
    still wear a Legendary.
  - The glass case: a named Legendary that loses its place is not sold (`receive` returns it as `kept`).
    `displayLegend` (js/tavern.js) puts it in `state.tavern.relics` ({ legend, level, hero }), one of each,
    keeping the higher level; a copy no better than the one in the case is sold. Chronicle lines in
    `LOOT_LINES` (`upgradeShelved`, `shelved`, `legendShelved`, `legendSpare`). Shown in the Tavern tab's Hall
    section (a shelf per named Legendary, empty ones saying where each comes from) and as gems in a small
    case on the common room wall. Saves stay version 5; `tavernFields` keeps only valid relics.
  - The common room (`js/ui/common-room.js`): a pixel-art hearth drawn every frame (stone surround, mantel,
    logs, a fire from layered sines, embers) with a flickering glow, and every hero on the roster walking
    about on real LPC walk frames (`SpriteView` at half size, two screen pixels to a sprite pixel): to the
    fire, the window, the bar, the door, the middle of the room, standing a few seconds on the standing
    frame (`still` on `SpriteView.set`) facing what they came for, then off again. It pauses while the
    Tavern tab is hidden.
  - Foes v2 (`js/ui/foes.js`): pixel art instead of dark shapes. Twelve hand-drawn maps facing left, with
    the outline added in code round every filled pixel as LPC draws its own, drawn four or five screen pixels
    to a map pixel (the hero is four). A palette per kind and colours per monster by name (`VARIANTS`); the
    Rifts are violet, bosses have gold eyes. They step in, bob, and flinch in steps, like the sprites.
- `node tools/check-sim.mjs` (209 checks) adds two for the kept highlights and, for round three, seven
  levels to a rarity step, the Boots of Office giving way at Very Rare 11, whole-number weapon rolls, and the
  glass case (unsold, one of each, the higher copy, in the save string).
- Spec departures to raise with Rob: the time of day comes from the phone's clock, not from the hero's own day
  count; the Highlights list keeps 60 lines at most.

## Round four after Phase 7 (waiting on Rob's phone test)
Rob picked eleven of a list of suggestions: choice cards, the merchant, deeds and titles, festivals, fight bars, class
effects, bosses, loot arriving, the hero on the map, and the barkeep (no other patrons).
- Choices on the road (`data/road.js`, 18 meetings; `js/road.js`): from level 2, between roam, quest, and travel
  tasks, one turns up every 3 to 6 hours of the hero's age (the first after 1 to 2). It waits 4 hours in
  `hero.choice` while work carries on; the Hero tab shows a card with two buttons and a badge on the Hero tab.
  With no word, the hero takes the option in character (`auto`), unless they cannot pay for it. Options pay XP
  in minutes of work (`workXp`), gold in level-scaled units (`goldUnit`: 25 gp at 1, about 5,000 at 10, 40,000 at
  20), boons, a piece of gear (as from a chest), or hit points (never below 1), some on a chance. `afterTask` is
  called by `advance` after every task. Events `meeting` and `choice`; Chronicle kind `choice`.
- Boons (`BOONS` in `js/rules.js`, names in `data/market.js`): short spells of the same numbers skills and gear
  change, on the hero's own clock (`hero.boons`), added in `modsOf` (`withBoons`). The same boon again extends it.
  Shown as chips under the hero's name.
- The travelling merchant, Odlin Farthingale (Tavern tab, first section): in the yard on about 6 days in 10 by
  the device's calendar (`merchantOn`, a hash of the day), four of eight wares a visit, one of each per visit
  (`state.tavern.merchant`), priced in gold units. Wares: five boons, a crate of three potions for the next
  dungeon or Rifts run (`hero.supplies`), and a mystery crate (one piece at the hero's level). The simulator's
  player never shops there.
- Festivals by the device's calendar (`FESTIVALS`): Lantern Night 5 to 25 November, Midwinter 18 December to
  6 January, the Blossom Fair 10 to 30 April, Midsummer 14 June to 4 July, the Harvest Fair 20 September to
  10 October. Bunting or lanterns in the tavern only (the common room, and the Hero tab while recovering there),
  every other bar line about it, and a card on the Tavern tab: each hero may join once a year (`hero.joined`) for
  24 hours of festive spirits (+10% XP and gold).
- Deeds (`data/deeds.js`, 24): checked after every task and after buying or joining; each writes a Chronicle line
  (kind `deed`, a highlight) and offers a title, chosen on the Gear tab's Deeds section (`hero.title`), shown
  after the name on the Hero tab and kept in the Hall. Thresholds were set from the simulator: a career rolls about
  3,000 natural 20s and as many 1s.
- Fight bars (`.fight-bars`): the hero's real hit points over their head and the foe's bar over theirs, which
  wears down with the fight's progress (the roll at the end decides). A boss's bar is in as many parts as it
  takes blows. A foe beaten live sinks and fades (`defeatGhost`).
- Class effects while swinging (CSS only, `.scene.attacking[data-cls]`): a sword arc (Fighter), two crossing cuts
  (Rogue), a fireball and its flash (Wizard), a burst of holy light and a halo (Cleric). Healing shows motes round
  the hero (`healGlow`), gold for a Cleric.
- Bosses (`js/ui/bosses.js`): eight hand-drawn maps at 6 screen pixels to a map pixel (an ordinary foe is 4 or
  5), each in its own colours. A boss arriving live gets a banner and a shudder (`bossEntrance`); during a boss
  fight the hero steps back a little (`.vs-boss`).
- Loot arriving (`lootDrop`): a chest by the foe opens and the piece, in its rarity's colour, flies to the hero.
  Very Rare and Legendary come in a beam of light. At most two shown per tick.
- The hero on the map: always shown on the Map tab in their own gear (the red flag is gone). Standing just right of
  their region's dot, facing out; walking the road during travel and the walk back after a knockout, placed by the
  journey's progress and facing along the current stretch; by the tavern's little house while recovering
  (`TAVERN_DOOR`). It jumps to its place when the map is redrawn and eases after that (`.placed`).
- The barkeep: a balding grey-bearded dwarf in a vest behind a new bar counter in the common room, who wanders
  along the bar now and then. Heroes walk in front of the counter.
- Saves: version 6 (`roadFields` in `js/state.js`): unreadable choices, boons, and deeds are dropped; a hero from
  an older save starts with none and earns the deeds already done on the next task.
- `node tools/check-sim.mjs` (229 checks) adds 19 for this round: every choice whole, meetings turning up and
  being decided alone, answering, boons, the merchant's days, stock and prices, festivals and the new year,
  deeds and titles, the save string, and a version 5 save. Two older checks changed: the story quest piece check
  now compares names with the starting kit (the trinket has none), and check 15's hero uses seed base 2, since the
  road draws from the same dice and the old seed's hero now ends without a Legendary.
- Measured after the change (`node tools/simulate.mjs`, 500 heroes, nobody answering choices or shopping): median level
  20 at 29.2 days (10th to 90th: 27.3 to 31.7), about half a day quicker than before from choices the heroes
  decide alone; every level within 5% of its target except level 3 (+11%, as before); all 500 clear the last dungeon.
- Spec departures to raise with Rob: none of this round is in the design doc. The merchant and festivals follow
  the phone's calendar, not the hero's days; the hero keeps working while a choice waits.

## The tavern's name and sign (waiting on Rob's phone test)
- The player names the tavern. A brand-new tavern (no heroes, no legends) asks on creation's Name step ("And
  the tavern?"); after that, tap the sign on the Tavern tab to rename it or repaint it. `state.tavern.name` is
  null for the old name; `cleanTavernName` trims it to 28 characters. A rename writes a Chronicle line (`RENAMED`).
- The game's text still says "The Wobbly Griffin". `named` in `js/ui/dom.js` swaps the chosen name in as text is
  put on the page (`el`, the Hero tab's `setText`, and a few direct assignments), so a rename reaches every line,
  old Chronicle lines included. A rename redraws every screen (`app.renamed`). Write new text with the old name
  and it will follow.
- The sign (`state.tavern.sign`, choices in `SIGN` in `data/tavern.js`): seven boards, four colours of letters,
  ten emblems (icons from `js/ui/icons.js`), nine mottos. `signOf` falls back to the defaults for anything
  unreadable. No save version change: older saves get the old name and the oak sign.
- The bar counter now stands on the line where the floor meets the back wall (`bottom: 25%`), with the barkeep
  behind it, so heroes pass in front of it rather than over it.

## Well Rested (waiting on Rob's phone test)
- A hero waiting at the tavern while another is out banks rested time: an hour for every three hours waited, a full
  day at most (`REST` in `js/rules.js`: `every` 3, `cap` 24 h, `xp` 0.5). `advance` calls `restWaiting` for the
  waiting heroes, then the active hero's bank runs down second for second on their own clock (`useRest`), except
  during knockout recovery (task kind `tavern`). While any is left, every XP gain is 50% larger: `restedXp` in
  `xpBonus` (js/tasks.js) and in the XP from choices on the road (js/road.js). Kept in `hero.rested` as whole
  seconds waited (three to a second of rest), so one long `advance` and many short ones agree exactly; `restedOf`
  turns it into seconds of rest. Rob moved the rate from one hour per four to one per three after the first build.
- Shown as a "Well Rested" bar on each hero card in the Tavern tab's Heroes section (filled toward a full day,
  updated in place by `drawRest` so taps are not lost), and as a chip with the time left under the active hero's
  name on the Hero tab.
- Saves stay version 6: `roadFields` sets `rested` to 0 when missing or unreadable and trims it to the cap.
- The rule "inactive heroes are frozen" now has one exception: they bank rest. Nothing else changes for them.
- Measured (6 trios rotating every 8 hours, against the same heroes alone): a hero in a rotating trio reaches
  level 20 in about 22.0 days of their own adventuring against 28.8 alone, rested about two thirds of the time
  (23.4 days and half the time at the first rate, one hour per four). A lone
  hero is unchanged, so `node tools/simulate.mjs` (one hero) is unaffected. Rob accepted the quicker pace.
- `node tools/check-sim.mjs` adds 7 checks: banking while waiting, the cap, the bonus, running out, the good bench,
  the save string, and mending a bad bank. The roster check now ignores `rested` when comparing a waiting hero.

## Round five: roaming, questing, and delving with more in them (waiting on Rob's phone test)
Rob's note: the Bestiary and the story quests were finished quickly, and then a region was the same thing over and over
until the dungeon. He took all four proposals: rare monsters and mastery, lesser delves, a daily notice board, and
regional happenings. None of it is in the design doc.
- The world's clock (`js/world.js`): `state.lastSavedAt` is the real moment the sim has reached, and `advance` now moves
  it on itself (`main.js` no longer does). The rules read the time of day, the weather, the day's happenings, and the
  board from it, so they are the same lived through or spent away, and one long `advance` equals many short ones.
  `timeOfDay` and `weatherFor` moved there from the UI (still re-exported where they were). Checks and the simulator
  start at 1 January 1970, so they do not depend on today's date.
- Rare monsters (`data/rares.js`, numbers in `RARE`): two per region and one elusive beast, 24 in all, written like
  monsters but with numbers worked out from their level (a step harder, three to four times as long, more gold).
  A roam task is a rare one 1% of the time (never one more than a level above the hero), and the elusive beast 0.6%
  of the time while its condition holds: night in the Vale and the Underdeep, dusk in Gloamfen, dawn at Wyrmspire, and
  the passing weather elsewhere (leaves, rain, snow, sand). A rare one beaten always leaves a piece
  (`LOOT.shift.rare` -1.3, `.elusive` -0.8, so a rare one never has a Legendary on it and an elusive one seldom). `MONSTER_BY_ID` holds them too; `MONSTERS` is still only the ordinary 51.
  Seen live: a banner, and the foe glows gold (pale blue for an elusive one).
- Mastery (`MASTERY`, `masteryRank`): a monster's defeats (the Bestiary's own count) earn three ranks, Acquainted,
  Familiar, An Authority, at 10, 100, and 500 (3, 10, and 30 for rare ones). Each rank is 10% less damage from that
  monster and 5% more gold from it, on the road and in dungeon rooms. Never XP. Each rank is a `mastery` Chronicle
  line (the third is a highlight).
- Lesser delves (`data/sites.js`, numbers in `SITE`): two per region, 16 in all, the first built for the level the
  region opens at and the second part-way up (1 and 2, 3 and 4, 5 and 7, 8 and 9, 10 and 11, 12 and 14, 15 and 17,
  18 and 19). A site is shaped like a dungeon (4 to 6 rooms, then a keeper who takes two blows) with numbers from its
  level, a little kinder than a dungeon's. It pays under a dungeon's rate (0.52 XP a second in rooms, 150 XP for the
  keeper), opens no road, earns no chapter or trophy, and has no named Legendary; the keeper gives a boss's piece the
  first time and about a chest's after (`LOOT.shift.keeper`). `hero.site` is where Delve goes (`orderDelve(hero, siteId | null)`), `delveTarget`
  and `placeOf(run)` give the dungeon or site, and `hero.siteClears` counts clears. Defeats there are counted under
  the site's id (`delveFails`, the `confidence` event carries `site`). Event `sitecleared`. A site uses the plain
  stone backdrop and an ordinary foe drawing with gold eyes for its keeper.
- Story quests by level: `storyOpensAt(region, i)` is the quest's own level, but never later than one below the
  region's last, so the sixth (and the Feat) can be done before the dungeon. Until the next opens the board gives odd
  jobs (`storyReady`). Quest levels and rewards are as before.
- The regular (`REGULARS` in `data/board.js`): one named client per region with four jobs. Every fourth odd job in a
  region is theirs (`REGULAR_EVERY`, `qp.reg`), each with its own closing line; after the fourth they send a piece of
  gear (event and Chronicle kind `regular`).
- Happenings (`HAPPENINGS`, `happeningsOn(date)`): three of the eight regions have one on each day, by the device's
  calendar, from two written per region. Kinds: `gold` (everything there pays 25% more gold), `rare` (rare monsters
  three times as common), `loot` (monsters and rooms drop gear twice as often), `jobs` (odd jobs pay 50% more gold,
  with better gear). Each has an errand: a four-step job that comes first on that region's quest board, once per hero
  per day (`hero.errands`), set at the hero's own level whatever the region's, paying a chest's piece and a gold unit.
  The first task in such a region writes one `happening` line (`hero.seen`).
- The notice board (`js/board.js`, `BOUNTIES`): three bounties a day by the device's calendar (`postingsOn`): a hunt
  for one of the region's monsters, then luck or work (natural 20s, quests, tasks without a knockout, a second hunt),
  then something harder (a rare monster, or a dungeon or site cleared). A hero takes one a day (`takeBounty`); it keeps
  until done, or until another is taken in its place. `noteBounty` (called by `advance` after every task) counts it
  and pays gold units, 30 or 45 minutes' XP, and for the hard ones a piece of gear. The simulator's player takes none.
- Seven new deeds (31 in all): a rare monster, all 24, An Authority on 10 monsters, all 16 lesser delves, 10 bounties,
  a regular's story, 10 errands. "The Whole Bestiary" still means the ordinary 51.
- Screens. Map: a gold star on regions with something on; the region card has six tiles (monsters, story quests,
  dungeon, rare ones, lesser delves, the regular), today's news, the level the next story quest opens at, and the
  dungeon and both sites each with a "Delve here" button; a Notice board panel under the standing orders. Hero tab:
  chips for today's happening and the bounty in hand; the task line says Errand, Odd job, or For a regular. Gear tab:
  the Bestiary shows mastery pips and what the next rank needs, rare ones in silver, elusive ones with when to look,
  and the keepers; Lifetime has four more tiles. The away card lists rare monsters, mastery ranks, sites, errands,
  and bounties.
- Saves stay version 6 (`exploreFields` in `js/state.js`): unreadable fields are dropped; an older hero starts with
  none. A hero already past a story quest's level loses nothing; one part-way through a quest finishes it.
- `chronicle` (js/hero.js) now remembers how many highlights a list holds instead of counting them after every task; a
  month away resolves in about 0.6 s (0.87 s before this round).
- The simulator's player now clears each lesser delve once on reaching its level, does each story quest as it opens,
  and roams between (it used to quest until all six were done), so a run is mostly short roam tasks and takes about
  ten minutes for 500 heroes.
- Measured (`node tools/simulate.mjs`, 250 heroes on the final numbers; 500 on the numbers just before, within 0.1
  days): median level 20 at 29.3 days (10th to 90th: 27.4 to 31.9), all clear the last dungeon. Levels 5 to 20 are
  within 3% of target; level 3 is +19% and level 4 +13% (level 3 was +11%), because the simulated player now stops
  for the Vale's two lesser delves. 2.7 knockouts per hero (4.2 before: more roaming, and mastery). Gear is a little
  richer: average rarity 1.52 at level 10, 2.55 at 15, 3.49 at 20 (1.30, 2.27, 3.31 before); at the end 42% of slots
  are Very Rare and 58% Legendary (63 / 37 before). Per hero: about 680 rare monsters beaten, all 16 lesser delves
  cleared in 27 runs, 1,560 pieces found (800 before). Bounties are not in these numbers; one a day is worth about 2%.
- `node tools/check-sim.mjs` (281 checks) adds 43 for this round. Three older checks changed: roam drops are counted
  apart from rare monsters' pieces, the cloak check no longer asks for a level, and the notice board check skips
  errands.
- Spec departures to raise with Rob: none of this round is in the design doc. Happenings, the board, and the elusive
  beasts follow the phone's clock and calendar. Story quests now wait for the hero's level. Mastery makes old monsters
  safer and richer, never quicker.

## Barbarian and Ranger (waiting on Rob's phone test)
Rob asked for two more classes. Added to the design doc on 24 November 2026: the Classes table and a note on each (Design tab), the skill example table, and a Barbarian and a Ranger section of layers (Sprite looks tab).
- A class is data: `data/classes.js`, a tree in `data/skills-<class>.js` (registered in `TREES`, js/skills.js), looks in
  `GEAR`, `EMBLEM`, and `WISP_COLOR` (data/items.js), names in `NOUNS`, `STARTING_NAMES`, and `TITLES` (data/loot.js),
  a line in `CLASS_NOTES` (js/ui/create.js), an attack effect in css/screens.css (`.scene[data-cls=...]`), and the
  file name in `tools/check-text.mjs`. Nothing else names a class. No save change: saves stay version 6.
- Barbarian: Strength, hit die d12 (the largest), ability order as the Fighter's. `ward: -0.1`: every hit lands 10%
  harder, so the extra hit points are not free. Attacks with slash. Subclasses: Berserker (Might: Rage clears one bad
  room a run, Frenzy rerolls twice a run), Ironhide (Guard: hit points, Not Today, Undying Rage), Plunderer (Fortune:
  gold, a second piece of gear, hidden rooms, three extra boss purses). Title: Thane of the Snug.
- Ranger: Dexterity, hit die d8, Wisdom second (quest checks and drops). Attacks with `shoot`. Subclasses: Hunter
  (Might: criticals, Second Arrow every 15 minutes, Hunter's Mark against bosses), Wayfinder (Guard: traps, dodging,
  Camp Craft, Fall Back, Safe Camp between rooms), Trapper (Fortune: gold and XP from the road, travel, Scout Ahead,
  a second piece of gear and rarer finds). Title: Verderer of the Yard.
- All 72 new skills use the passive numbers and signature moves that already existed (`FX_KEYS`, `SIG_TYPES`), so
  `js/tasks.js` did not change. Skill ids start `b_` and `ra_`.
- Barbarian looks: sleeveless jerkin to legion harness; headband, three LPC barbarian helms, then the horned helm;
  bracers; a scythe (Common), the war axe in bronze, plain, and gold (bronze and gold by `ramp`, like the Cleric's
  mace) with the halberd at Very Rare; no shield, so the off-hand is a necklace (neck ring to golden torc).
- Ranger looks: green tunic to mantled leathers; feathered caps and hoods; three LPC bows in five colours, with the
  arrow layer (drawn only while shooting); the off-hand is the quiver, with a different belt or strap at each rarity.
- The shoot animation: `ANIMS.shoot` in js/sprite.js (13 frames). `tools/sprites.mjs` bakes shoot sheets only for
  what a shooting class can wear, and for every body, head, and head of hair (`SHOOTS`), so the other four classes'
  gear did not grow. The art went from 7.6 MB to 10.6 MB (746 layers, 153 credited items, 47 artists; CREDITS.md and
  the credits screen were regenerated). In the sprite lab, "Shoot" on another class shows the hero without their gear.
- Attack effects: a broad red arc and dust for the Barbarian; an arrow and a spark for the Ranger.
- `node tools/check-sim.mjs` (281 checks, same count): the tree checks now expect six trees, 216 skills, and 18
  capstones; all 216 skills change what happens and all 72 signature moves fire.
- Measured (`node tools/simulate.mjs 324`, 54 heroes a class, 18 a subclass): median level 20 at 29.3 days overall
  (10th to 90th: 27.3 to 31.8), all 324 clear the last dungeon. Level 20 in days / knockouts by class: Fighter
  30.1 / 1.6, Wizard 27.9 / 2.8, Rogue 29.3 / 1.8, Cleric 29.0 / 3.6, Barbarian 30.0 / 1.1, Ranger 27.9 / 3.2. By
  subclass: Berserker 29.1 / 0.9, Ironhide 31.9 / 0.3, Plunderer 30.0 / 1.9, Hunter 27.7 / 3.7, Wayfinder 30.6 / 1.4,
  Trapper 27.7 / 4.6. So the Barbarian is the sturdiest class and among the slowest, the Ranger as quick as the Wizard
  and nearly as fragile as the Cleric; both sit inside the range the first four already covered. Nothing was tuned.
- Spec departures to raise with Rob: the Barbarian's negative ward and the
  Ranger's d8 (5e gives d10) are balance choices. The Fighter's creation line no longer says "the most hit points".

## Tab names and the walking shield (waiting on Rob's phone test)
- The Map tab is labelled Quests and the Gear tab Stats (`TABS` in `js/main.js`). Code, files, and section ids keep
  the old names (`map`, `gear`); only the labels and the one line of text that named the Map tab changed.
- The walking shield was first drawn behind the body from the side; "The shield stays in the off hand" below replaced that.

## The shield stays in the off hand (waiting on Rob's phone test)
Rob asked for anyone with a shield to carry it in the off hand the whole time. Drawing only (`js/sprite.js`); no art was
rebaked, and no rule or save changed.
- From the side, LPC's weapon is always in the far hand and the near arm is free, so the near arm is the off hand. Shields
  are drawn on it, in front of the body, walking and swinging alike. Drawing it behind the body was wrong: it
  looked slung on the back and jumped to the front on every swing.
- `sheetsFor` holds the exceptions, each a "pose" (which cell to draw for a row and column, moved, mirrored, or flattened):
  the revised heater's side walk is on the weapon arm, so it uses its slash sheet's third frame, moved with the arm
  (`ARM_SWING`); it also fell in the weapon hand, and the spartan shield changed hands mid-fall, so those frames are mirrored;
  the round and kite shields no longer vanish in a fall.
- The Cleric's Common cane was on the shield arm from the side. It now stands in the far hand, made from its front view
  in two parts (`CANE_PARTS`), since that picture has a gap where the fist goes.

## Round six: the quest log, career charts, the smith, mentors, the Rifts' rules (waiting on Rob's phone test)
Rob picked five of six suggestions (not the rival adventurer). None of it is in the design doc. Saves stay version 6
(`lateFields` in `js/state.js`: anything unreadable is dropped; an older hero starts with none of it).
- The quest log (`js/ui/questlog.js`; since "The Quests tab tidied" it is in a sheet, and no longer a fold-out): the story quest in hand, story quests ready or
  waiting in every open region, today's errands, the bounty in hand, the regular here, the dungeon that opens the road
  on, lesser delves not yet cleared up to the hero's level, and at level 20 today's Rift rule. An entry with a place
  opens that region's card on the map below. It only gathers what other screens already said.
- Career charts (`js/ui/career.js`, Stats tab, Career section): Pace (the level by day against `LEVEL_TARGET_HOURS`,
  dashed), XP each day, gold in the purse at the end of each day, knockouts by place. Tapping a mark shows its
  numbers under the chart; "Every level, written out" lists them. Data in `hero.career`: `days` ([XP, gold,
  knockouts, level] as each of the hero's days ended, written by `noteCareer` after every task), `levelAt` (`noteLevel`),
  `ko` (by region id or 'rift', in `knockOut`). An older hero's charts begin the day the save loads.
- The smith, Brannoc Ashby (`js/smith.js`, Tavern tab, Smith section; numbers `SMITH`, `ENCHANTS` in `js/rules.js`):
  - Reforging (`reforge`): the piece counts as a level more (`forge` on the piece, 3 at most; `gearPower` and the
    weapon's critical line both read it). The n-th costs 2n gold units of the piece's level (10,040 gp first at 10). The work
    goes with the piece: a better piece replaces it as usual.
  - Enchanting (`enchant`): eight enchantments (`ENCHANTS`): +1 to rolls, criticals on a 19, 5% less damage, +5% hit
    points, +10% gold, +3% XP, travel and recovery 15% quicker, rests and potions 15% better. One per slot, each on
    one slot at a time (another slot moves it), kept in `hero.enchants` by slot, so it stays when the piece changes.
    8 gold units of the hero's level each (about 40,000 gp at 10, 320,000 at 20). `gearMods` adds them.
- Mentors (`js/tavern.js`): a legend in the Hall may take one hero on the roster in hand (`chooseMentor`, from the
  legend's card in the Hall). Once in each of the hero's days (`mentorWord`, called by `advance` after every task, not
  while knocked out) word comes with a 4-hour boon of the mentor's class (`MENTOR_TEXT`: Fighter Well fed, Wizard
  Clear-headed, Rogue In good standing, Cleric Blessed, Barbarian Lucky, Ranger Keen-edged). The first knockout of
  each such day lasts half as long (`mentorRescue`, `MENTOR.rescue`). One hero per legend. Chronicle kind `mentor`.
- The Rifts' rules (`js/rifts.js`, `RIFT_RULES` in `data/tavern.js`): one of seven each day by the device's calendar
  (`riftRuleOn`): Still Air (none), the Dry Stair (no potions carried in; the merchant's wait), Teeming (gold x1.5,
  damage x1.1), the Wardens' Watch (a Warden every 5th floor), Thin Walls (floors half as long, paying for the time they
  take, no healing between them), Bright Halls (DC -1, XP x0.8), the Steep Stair (+1 DC every 2nd floor, pay rising
  twice as fast). A run keeps its rule (`hero.rift.rule`) past midnight; `hero.riftBests` keeps the best floor under
  each. Shown on the Quests tab (the log and the Rifts order).
- Paragon keepsakes (`PARAGON_KEEPSAKES`): the first time any hero of the tavern (roster or Hall, `tavernParagon`)
  reaches a rank: 1 a medal emblem for the sign, 2 a motto, 3 a choice of wisp colour on the Stats tab (`hero.wisp`,
  `WISP_CHOICES`, `chooseWisp`), 4 black lacquer for the board, 5 talk about the tavern's Paragons at the bar
  (`BAR_TALK_PARAGON`), 7 starlight letters and a portrait emblem. Each writes a `tavern` Chronicle line. The sign
  editor shows a choice only once open (`signOpen`) and says what comes next. Nothing changes a rule.
- `node tools/check-sim.mjs` (313 checks) adds 32 for this round. `node tools/simulate.mjs <heroes> smith` plays the
  standard road with a player who also pays the smith (`smithShop` in `tools/simulate-core.js`).
- Measured (`node tools/simulate.mjs 200`, and `200 smith`): the standard player, who never visits the smith, is
  unchanged: median level 20 at 29.3 days (10th to 90th: 27.3 to 31.9), all clear the last dungeon. A player who buys
  every enchantment and reforging they can afford twice over reaches level 20 at 28.7 days (27.1 to 31.3) and spends
  about 1.8 million gp at the smith (and 270,000 on upgrades, against 1.37 million without it). The first prices
  (half these) brought that to 26.6 days, under the target, so they were doubled before Rob saw them.
- Spec departures to raise with Rob: none of this is in the design doc. The smith makes a hero who uses it quicker;
  the simulated standard player does not use it, so the 28 to 32 day target is for a player who never does.
  The Rifts' rules follow the phone's calendar. Mentors need a retired legend, so the single-hero simulator never
  has one.

## The three-week curve (waiting on Rob's phone test)
Rob found levels after 10 too slow to stay interesting: the month-long curve spent 27 of 30 days on levels 11 to 20, and
levels 17 to 20 took three and a half days each. He chose level 20 at three weeks. The design doc's Leveling and pacing
table, vision lines, and the handoff's Phase 2 target were updated to match.
- `LEVEL_TARGET_HOURS` (js/rules.js): levels 1 to 11 unchanged; then 141, 180, 222, 266, 312, 359, 407, 455, 504 hours
  (level 12 at 5.9 days, 15 at 11.1, 18 at 17.0, 20 at 21.0). Each late level is 1.5 to 2 days. `XP_RATE` did not change,
  so a level simply costs less XP: level 20 needs 1,266,858 XP in all (was 1,828,962).
- Saves: version 7. `PAST_CURVES[4..6]` hold the month-long curve (`MONTH_TARGET_HOURS`), so `rescaleXp` keeps a hero's
  place within their level. At level 20 the XP past the cap carries over whole, so Paragon ranks do not jump (they used to
  be left as raw XP, which a smaller cap would have turned into extra ranks).
- The simulator's pass band is now 19 to 23 days (`tools/simulate.mjs`, `tools/simulate.html`).
- The deed "Favoured of the Dice" now asks for 2,000 natural 20s (was 2,500), set from a month-long career of about 3,000; a three-week career rolls roughly a third fewer (estimated from the task count, not measured).
- Measured (`node tools/simulate.mjs 250`): median level 20 at 20.4 days (10th to 90th: 19.3 to 22.4), all 250 clear the
  Hoard. Levels 5 to 20 within 3% of target (level 3 +17%, level 4 +12%, as before). By class: Fighter 20.9, Wizard
  19.5, Rogue 20.6, Cleric 20.4, Barbarian 20.9, Ranger 19.7 days. Knockouts 2.4 a hero (2.7 before). Gear keeps pace,
  since rarity follows level: average rarity 1.52 at level 10, 2.51 at 15, 3.46 at 20; at the end 44% Very Rare, 56%
  Legendary (42 / 58 before). Gold is about the same: 957,000 gp on upgrades by level 20 and 475,000 in the purse.
  Fewer things happen along the way: about 1,090 pieces found and 450 rare monsters beaten (1,560 and 680 before). A
  second hero with one legend reaches level 20 in 20.1 days.
- `node tools/check-sim.mjs` (316 checks) adds 3: levels 1 to 11 cost what they did, a version 6 hero halfway through a
  level stays halfway, and a level 20 hero keeps their XP past the cap and Paragon rank. Two older save checks now read
  the old curve.
- Not retuned: monster mastery counts, the "1,000 natural 1s" deed, and Paragon XP (50,000 per rank); all still
  reachable, mostly after level 20.

## Exploring, renown, and the streak (waiting on Rob's phone test)
Rob picked these from ideas for making long stays in a region less samey, and approved a clickable mock-up; he changed the
streak to count rolls (a natural 1 ends it, a natural 20 is special) and said a small speed-up to level 20 is fine. None
of it is in the design doc. Saves stay version 8 (`worldFields` in `js/state.js`; an older hero starts with no streak,
nothing explored, and no renown).
- The streak (`js/streak.js`, numbers `STREAK` in `js/rules.js`): one counter per hero, `hero.streak` { n, best, charm }.
  Every d20 roll that stands adds 1, in any order (`noteRoll` at the end of `rollCheck`). A natural 1 (outcome 'fumble',
  so a rerolled or overruled 1 does not count) ends it; a critical (a 20, or a 19 for crit builds) gives a lucky charm
  that takes the next natural 1 instead; one charm at a time. A knockout ends it (`streakKnocked`). Tiers at 10, 25, 50,
  100: Warmed up +5% gold; On a roll +10% gold, gear finds x1.25; Hot streak +15% gold, finds x1.5, +5% XP; Unstoppable
  +20% gold, finds x2, +10% XP, rare monsters x2. Gold and XP go through `withBoons` in `js/tasks.js`, finds multiply the
  drop chance at the three `dropChance` calls, rare monsters in `roamTask`. Chronicle lines (kind `streak`) only for
  reaching the top two tiers, the charm saving a streak of 25 or more, and one of 25 or more ending. Rolling a million
  dice: an average streak lasts about 38 rolls (about an hour of roaming), two in three reach Warmed up, one in ten
  Unstoppable, and a hero spends about a fifth of their rolls at each tier.
- Exploring (`js/explore.js`, `EXPLORE` in `js/rules.js`): a roam explores 1 point of the region, a quest step half;
  dungeon rooms and the Rifts none. `EXPLORE.points` is each region's size, set from the simulator (12 heroes, measured
  as each left a region) so that a hero leaving at the usual time has explored about 85 to 90% (7 of 8 places); the
  early regions are mostly story quests, so they hold few points (Vale 25, Mumblewood 75, then 1,750 up to 15,000).
  Eight places a region (`PLACES` in `data/places.js`, 64 in all, one of each kind), found in order as the share
  explored passes `EXPLORE.at`: a job and a den (put first on the region's quest board after any errand, `hero.placeJobs`;
  they pay a chest's piece, or a boss's for a den, and a gold unit, and count apart from odd jobs), a blessing (a 4-hour
  boon), a cache (two gold units), a rumour (the elusive beast twice as often there), a lookout (6% more explored at
  once), a place to rest (rests and potions heal 20% more there), a shortcut (every delve there a room fewer). Each find
  writes a Chronicle line (kind `place`) and adds renown. A line when a region is mapped end to end.
- Renown (`RENOWN` in `js/rules.js`): earned in the region where it is done: a roam 1, a quest step 2, a room 3, a
  quest finished 15, a place found 25, a dungeon or delve cleared 40. `RENOWN.top` is each region's rank 5, set from
  the simulator so a hero leaving at the usual time is at rank 3; ranks at 1/15, 3/15, 6/15, 10/15, and all of it. Rank
  names in `RENOWN_RANKS`. Rank 1: the travelling merchant a tenth cheaper while there (`warePrice`). 2: rare monsters
  half again as often there. 3: a second regular (`SECOND_REGULARS`, eight more with four jobs each), who follows the
  first (`regularBeat`: `questProgress.reg` counts on through both). 4: an emblem for the tavern sign
  (`state.tavern.emblems`, kept by the tavern; eight new icons in `js/ui/icons.js`, `renown` on the emblem in `SIGN`,
  `signOpen`). 5: a deed with the rank's name as a title, and a tenth more gold there for good. Chronicle kind `renown`
  (a highlight).
- Ten new deeds (41 in all): the top renown rank in each region, every place found (the Cartographer), and a streak of
  100 (the Unstoppable). Lifetime tiles for places found and the longest streak.
- Screens. Quests tab: tapping an open region opens its close-up (`js/ui/closeup.js`, drawn in code per region: ground
  colours, scattered marks, the road, the dungeon and both delves, fog in 30 patches lifting from the road's way in, the
  found places nudged clear of each other, the hero at the edge of the explored part), with "The road" back and the
  share explored; a tapped place or landmark shows a card under the map. The road map shows each region's share
  explored. Under the orders, the streak meter (tier, count, best, ticks, what the tier gives, the charm). The region
  card: Explored and Places found in the progress lines, a renown box with "What renown brings" folded; Places lists the
  eight places as a grid; the Quest board shows found jobs with Take it. The quest log lists found jobs (leaving out
  ones in regions the hero is more than 3 levels past) and the second regular; the barkeep suggests a found job here.
  Hero tab: a streak chip. Away card: places found, regions mapped, found jobs done, renown ranks, the streak.
- `node tools/check-sim.mjs` (347 checks) adds 25 (the streak roll by roll and through `advance`, the region sizes, every
  region's places, exploring the Vale, the found jobs, the region's numbers, renown and its rewards, the save string and
  mending bad values); the regular check now expects the Vale's second regular after the first. `tools/check-text.mjs`
  reads `data/places.js`.
- Measured (`node tools/simulate.mjs 250`, before the Vale's and the Mumblewood's top renown went from 330 and 650 to
  600 and 900): median level 20 at 19.7 days (10th to 90th: 17.9 to 22.0; was 20.5), inside the 19 to 23 day band; all
  clear the Hoard. Levels 5 to 11 come 7 to 11% early, 12 to 20 4 to 6% early (level 3 +15% as before). By class: Fighter
  20.0, Wizard 18.3, Rogue 20.0, Cleric 19.4, Barbarian 20.1, Ranger 19.9 days. Gear a little richer (average rarity
  1.62 at level 10, 2.76 at 15, 3.49 at 20; at the end 57% Legendary). Rob accepted a small speed-up.
- Spec departures to raise with Rob: none of this is in the design doc. Exploring and renown are per hero (the sign's
  emblems are the tavern's). Found jobs left in old regions stay on that region's board but leave the quest log.

## The two-week curve (waiting on Rob's phone test)
Rob found three weeks still too long to stay interested and asked for level 20 in about 14 days. Not a change to any
system, only to pacing. The design doc's Leveling and pacing table, vision lines, and the handoff's Phase 2 target were
updated to match on 17 December 2026.
- `LEVEL_TARGET_HOURS` (js/rules.js): levels 1 to 7 unchanged; then 28, 42, 60, 82, 106, 131, 157, 184, 212, 241, 271,
  303, 336 hours (level 10 at 2.5 days, 12 at 4.4, 15 at 7.7, 18 at 11.3, 20 at 14.0). Each level from 8 is a little
  longer than the one before, 10 hours up to 33; the three-week curve's level 11 alone took 33.
- `XP_RATE` from level 8 is about 7% higher (0.635 at 8 up to 0.79 at 19 and 20). With exploring, renown, the streak, and
  the gear round the simulated hero earned that much more than the old rates and reached every level 6 to 7% early; the
  raise puts levels 12 to 20 on target. Level 20 needs 894,348 XP in all (was 1,266,858). `workXp` (choices, bounties)
  reads the same rates, so those pay about 7% more XP late on.
- Saves: version 9. `PAST_CURVES[7]` and `[8]` hold the three-week curve on the old rates (`RATE_TO_V8`,
  `THREE_WEEK_TARGET_HOURS`); `rescaleXp` keeps a hero's place within their level, and XP past level 20 carries over whole.
  A version 8 save from `make-test-save` (level 13, 94.9% through) loaded in the game at 375 x 812 at level 13, 94.9%
  through. The Pace chart's dashed line follows the new targets, so a hero who lived part of a career on the old curve
  sits below it.
- Region sizes (`EXPLORE.points`) and top renown (`RENOWN.top`) from the Saltmarrow Coast on were scaled down, measured
  with a 24-hero script as each hero left a region, so a hero still leaves having explored about 85 to 90% at renown
  rank 3 or 4. Points: Saltmarrow 1,600, Peaks 3,000, Gloamfen 5,000, Wastes 9,400, Underdeep 9,700, Wyrmspire 7,200
  (were 1,750, 4,000, 7,000, 14,000, 15,000, 10,000). Top renown: 2,800, 4,700, 6,700, 12,700, 13,100, 9,900 (were 3,000,
  6,000, 10,000, 20,000, 21,000, 15,000). The Vale and the Mumblewood are unchanged.
- "Favoured of the Dice" asks for 1,400 natural 20s (was 2,000); a two-week career rolls about 1,410 (median of 24).
- The simulator's pass band is 13 to 15 days (`tools/simulate.mjs`, `tools/simulate.html`).
- Measured (`node tools/simulate.mjs 250`): median level 20 at 13.9 days (10th to 90th: 12.6 to 15.4), all 250 clear the
  Hoard. Levels 12 to 20 within 2% of target, 8 to 11 2 to 6% early, 5 to 7 8 to 9% early and level 3 +15% (as before). By
  class: Fighter 14.1, Wizard 13.0, Rogue 14.1, Cleric 13.6, Barbarian 14.1, Ranger 14.0 days. By subclass 12.5 (Evoker) to
  15.5 (Shadow); Guard subclasses 14.9 to 15.5, the slow safe choice as before. 2.0 knockouts a hero. Gear keeps pace:
  average rarity 2.15 at level 10, 3.04 at 15, 3.46 at 20; at the end 54% Very Rare, 46% Legendary. Fewer things happen in
  a shorter career: about 1,220 pieces found and 610 rare monsters beaten per hero. A second hero with one legend: 13.7 days.
- `node tools/check-sim.mjs`: the three-week check now reads the old curve, and two checks are new (levels 1 to 7 cost
  what they did and level 20 costs less; a version 8 hero keeps their place and their XP past the cap). "Thirty days away
  resolves in under a second" fails on this machine (1.6 to 1.8 s), and failed the same before this change.
- Not retuned: monster mastery counts, the "1,000 natural 1s" deed, Paragon XP, tavern prices, and the smith's prices.
  Tavern upgrades are bought on the same schedule by level (957,000 gp by level 20).

## The twelve fixes (waiting on Rob's phone test)
Rob asked for a review of the whole game, then for all twelve things it recommended. None of it is in the design doc. Saves
stay version 9 (`lateFields` mends `hero.then` and `hero.downAt`; an older hero starts with neither).
- Save safety (`js/keep.js`, `js/ui/recover.js`). Two tabs on one save used to write over each other: now the last one opened
  is in charge, and the other stops, writes nothing, and offers "Play here". A save that cannot be read used to look like a
  new game: now nothing is touched, and a page offers another try, the backups, a save string, or a new tavern (what is left
  of the old save is kept under `tavernborn.damaged`). Backups: the first save of each day, three days of them, and one more
  of the tavern last replaced by loading a string or a backup; Tavern, Settings lists them. After a week without a copy off
  the device, Settings carries a badge and the away card mentions it once a day.
- The away card (`js/ui/away.js`) opens at its title: four headlines at most (a knockout or a changed order always has one),
  XP, gold, and tasks, "Waiting for you" (a button each, straight to the place: `app.open(tab, section)`), and the whole
  list folded away. It used to stop with an error after three defeats in a lesser delve; fixed (`s.confidence`).
- Hero tab: a waiting choice sits above the task bar, the finds are one row that scrolls sideways, and the barkeep's word is
  there too. For a tavern's first hero the barkeep introduces the quest board, the first skill point, and the subclass
  (`firstWord`). "Not now" is remembered for each suggestion, not only the last.
- Tavern tab: the eight section pills sit right under the sign. The common room, the bar, the festival, and the merchant are
  the first section, Taproom (its id is still `merchant`); the room also shows in House, and nowhere else.
- Skills: a tapped seal's card rises from the foot of the screen (sticky, not modal) with its button in reach. Closed at first.
- Smith: the eight slots as a 4 x 2 grid of tiles (rarity colour, reforging pips, a spark if enchanted), one worked on below.
- Deeds: seven groups that fold (`DEED_GROUPS` in `data/deeds.js`; a new deed must go in one), one list for the title worn.
- After a clear (`hero.then`, `THENS` in `js/rules.js`, `setThen` and `moveOn` in `js/tasks.js`): under Delve on the Quests tab,
  Delve again (as before, the default), Roam, Quest, or Travel on (to the next region's quest board, if the road is open and
  the hero is its level; else the quest board here). A delve the barkeep suggests goes back to what the hero was doing.
  Event and Chronicle kind `order`. The simulator's `runHero` takes `then`.
- Guard capstones (`steady: 0.15` in `fx`, `STEADY`): 1% more XP for each hour since the last knockout, up to 15%
  (`steadyXp`). A chip on the Hero tab shows it.
- The Rifts pay 2.6 times the XP and twice the gold they did (`RIFT.pay`).
- Measured. `node tools/simulate.mjs 150`: median level 20 at 13.5 days (13.9 before), all clear the Hoard, 1.8 knockouts. Guard
  subclasses 13.3 to 14.0 days, Might 12.5 to 13.9, Fortune 13.2 to 14.7 (Guard was 14.9 to 15.5).
  - Looking in once a day (36 heroes a row): Delve again 16.0 days and 20.0 knockouts; Roam after 15.7 and 6.6; Quest after 13.6 and
    4.9; Travel on 12.9 and 0.9. So the knockouts did come from repeating dungeons unattended. Travel on is quicker than
    a hero watched all day (13.8), since it never waits.
  - A day at level 20 (12 heroes, XP / gold / knockouts): roam 76,000 / 112,000 / 0; quest 91,000 / 178,000 / 0; delve 83,000 / 127,000
    / 0.3; Rifts 99,000 / 119,000 / 18.7 (were 40,000 / 79,000). So the Rifts are the most XP, and quests the most gold.
- `node tools/check-sim.mjs` (426 checks) adds 26. `keep.js` is checked there on a stand-in for the browser's storage.
- Spec departures to raise with Rob: none of this is in the design doc. Guard heroes are now only about half a
  day slower than Might, and safer; "Travel on" makes a hero who is rarely looked at the quickest of all.

## The house: building fund, furnishings, rounds (waiting on Rob's phone test)
Rob had bought every tavern upgrade by his third hero and asked for another late-game gold sink. He approved a clickable
mock-up (his wording: "buy a round", never "stand a round"). None of it is in the design doc. Nothing here gives XP on the
road, to protect the two-week pace. Saves stay version 9 (`soundHouse` mends `state.tavern.house`; an older tavern starts with nothing built).
- The building fund (`HOUSE.works` in `js/rules.js`, `WORKS` in `data/house.js`): five projects, 12,000,000 gp in all, paid
  into by any hero, any amount, one in hand at a time; what is paid into one stays there if another is begun.
  - The kitchen (1M): one hot meal in each of a hero's days, the `hardy` boon for 4 hours (`hotMeal`).
  - The gallery (1.5M): a statue of a chosen legend, the others in oils. Looks only.
  - The deep cellar (2.5M): Rift runs may start at floor 5, 10, or 15 (`riftStart`), a choice for the whole tavern.
  - The guest wing (3M): a fourth hero slot (`heroRooms`). A save with four heroes and no wing is refused.
  - The observatory (4M): shows tomorrow's happenings, notice board, and Rift rule, and changes one of them a day
    (`changeTomorrow`). So `happeningsOn`, `postingsOn`, and `riftRuleOn` take the save as their last argument: always pass it.
- A share (0, 10, 25, or 50%) of what each task earns can be put aside (`putAside`, called by `advance`), home or away. Not
  from finds opened or choices answered by hand. With nothing being built it waits in the tin and goes to the next project begun;
  with everything built the share stops, and the tin comes off the next round. `hero.takings` feeds "About N more days".
- Retiring asks what becomes of the purse (`showPurseCard`): left to the tavern (`leavePurse`) it pays the project in hand,
  then waits in the tin, or buys rounds once everything is built. The legend keeps `gave`.
- Furnishings (`SPOTS`): six places, three pieces each at 20,000 / 90,000 / 350,000 (2,760,000 in all), looks only, tried in the room before paying.
- Rounds: the n-th costs n x 10,000 gp, no end, chalked up by name. Gifts (`HOUSE.gifts`): 1 new bar talk, every 5th a tankard
  on the shelf, 10 a motto for the sign, 25 the goose, 50 the deed and title Friend of the House (42 deeds now), 100 a brass
  bar top. Ten rounds cost 550,000 gp, 25 cost 3.25M, 50 cost 12.75M, 100 cost 50.5M.
- Screens (Tavern tab): the Upgrades section is now House (Building, with the old upgrades first until they are bought, and
  Furnishings); the bar box under the common room; the common room swipes sideways to each project's building site or finished room.
  The room keeps still for phones set to reduce motion. The glass case moved above the hearth.
- Measured. A hero earns about 1.35M gp on the way to level 20 and about 125,000 a day on the road after it, so the fund is about nine careers' gold.
  - The kitchen (72 heroes in a finished tavern with three legends, with and without it): level 20 at 13.25 days against 13.30, knockouts 1.36 against 1.63.
  - Rift runs from a deeper floor at first paid less by the day (level 20 hero: 40,700 XP from floor 1, 27,300 from floor 15), since
    runs are shorter. `HOUSE.deepPay` (15%, 35%, 70% more on every floor for a start at 5, 10, 15) was added. With it (36 heroes):
    39,700 / 42,400 / 42,900 / 45,100 XP and 71,800 / 73,700 / 75,900 / 62,400 gp a day from floors 1 / 5 / 10 / 15. Floor 10
    begins on a Warden, so it gives the most Legendaries; floor 15 the most XP and the least gold. Roaming still pays more than any (77,600 XP, 126,300 gp).
  - `node tools/simulate.mjs 100`: median level 20 at 13.9 days, as before.
- `node tools/check-sim.mjs` (400 checks) adds 31. The "thirty days away" check is a timing (about 0.8 s here, the same with
  and without the house): it can fail if other heavy jobs run beside it, so run it alone before believing it.
- Spec departures to raise with Rob: none of this is in the design doc. New since the mock-up: the deeper Rift starts pay more.

## The gear round: sealed finds, aimed and lucky pieces, quality grades, the gear score (waiting on Rob's phone test)
Rob found upgrades rare and asked for them to feel more regular. From a list of ideas he picked four: drops aimed at the
weakest slot, lucky pieces, showing before and after (with a gear score and "new" marks), and unopened finds. Not in the
design doc. No save version change (still 8): `parcelFields` in `js/state.js` drops unreadable parcels and marks.
- Aimed finds (`LOOT.aim` 0.4, `rollItem` in `js/loot.js`): a piece with no slot given goes to `weakestSlot` 40% of the
  time, any open slot the rest.
- Lucky pieces (`LOOT.lucky` 0.06): "a cut above", a rarity step and a level better than its source gives, but luck never
  makes a Legendary (`luckyTierCap` 3), so monsters on the road still never drop one. `rollItem` returns `lucky`; the
  parcel keeps it, and the reveal card and the Chronicle say "A cut above what a rare monster usually gives."
- Sealed finds (`js/parcels.js`, `PARCEL` in `js/rules.js`): a piece better than the one worn, and better than anything
  already waiting for that slot, is wrapped (a bundle from monsters, rooms, and odd jobs; a small chest from quests, chests,
  and keepers; a coffer from bosses and named Legendaries: `parcelKind`) and kept in `hero.parcels`. Anything else is sold on
  the spot as before; a piece better than the worn one but not than a waiting one is sold with its own line
  (`PARCEL_TEXT.outdone`). The player opens one (`openParcel`) or all (`openAll`) on the Hero tab; left 4 hours of the
  hero's own time, the hero opens it (`openDue`, called by `advance` after every task); past 10 waiting, the oldest opens at
  once. A piece is judged again when opened. Events: `parcel` (sealed, a plain chime when seen live, a gold chest in the
  scene) and `loot` with `opened` ('player' or 'alone') and `lucky`. Chronicle kind `parcel`; opened lines begin
  "Opened:" or "{name} could not wait any longer and opened a bundle. Inside: ...". `PARCEL.seal` is switched off at the
  top of `tools/check-sim.mjs` for the older checks, which watch pieces go on as found, and on for this round's checks.
- Quality grades (Rob chose them after the first measurements): every piece found is Worn, Sound, Fine, Superior, or
  Masterwork (`grade` 0 to 4 on the piece, `GRADE` in `js/rules.js`, names in `GRADE_NAMES`, data/loot.js), at odds
  3:3:3:2:1. Fine is the piece at its own level; each grade above or below is a quarter of a level (`GRADE.step` 0.25), read
  through `workedLevel` (level, the smith's work, and the grade) by `gearPower` and the weapon's critical line. So a
  Masterwork counts half a level higher, a Worn piece half a level lower, and a Worn piece of the next level still beats a
  Superior. A piece with no grade (the starting kit, the named Legendaries, anything from before grades) counts as Fine, so
  no saved gear changed. A grade sells for 10% more or less a step. Shown wherever rarity is (`pieceLabel` "Rare ·
  Superior · Level 12" on chips, `pieceText` "Rare, Superior, level 12" in sentences and the Chronicle). Saves keep `grade`
  (`gearFields`, `cleanItem`); a piece is written { tier, level, name, grade, legend, forge } in that order everywhere, so the
  save string round-trips.
- With grades, road monsters and rare monsters were moved closer to the rarity the hero wears (`LOOT.shift.roam` -1.6 to
  -1.2, `.rare` -1.3 to -0.6) and capped at Very Rare (`LOOT.cap`), so neither drops a Legendary. Measured: grades alone
  (step 0.5) took upgrades from 106 to 127 a career, because worn gear mostly comes from bosses and quests a rarity above road
  finds, so few road finds compete at all; a step of 1 level was worse (106: a high grade blocks the next level's finds);
  moving the two sources closer and a step of 0.25 gave the most.
- The gear score (`gearScore` in `js/loot.js`): a hundred times the summed power of everything worn (0 for the starting kit,
  5,371 for Legendaries of level 20 everywhere; a level is about 14, a grade about 4). Shown under the gold on the Hero tab,
  on the Stats tab's "All told" card, and before and after on the reveal card.
- Before and after (`compareStats` in `js/loot.js`): each number of the slot that changed, "Every roll +2 → +3", in green,
  or red when it went down (a newer piece of a lower level can pay criticals a little less). On the reveal card, and on the
  Stats tab's slot cards marked "New".
- "New" marks: `hero.newGear` holds, for each slot changed since the Stats tab's Gear section last showed it, the piece
  worn before. The Stats tab and its Gear pill carry a count; showing the section clears it from the save, and the marks
  stay on screen until the player leaves (`noteSeen` in `js/ui/gear.js`). The Hero tab's badge counts the waiting parcels
  plus any choice on the road.
- Screens: the Hero tab's "finds to open" panel under the task bar (a button for each parcel with the time until it opens
  itself, and "Open them all"); the reveal card (`js/ui/reveal.js`); the away card's "Sealed finds" and "Waiting to be
  opened"; three new icons (bundle, chest, coffer).
- Before and after keeps one decimal place (`pct1`), so a grade's small step shows (criticals 14.7% to 15.3%).
- How often gear improves (a 40-hero script on the standard road; old rules 118 upgrades a career, the longest wait 84 h):
  aiming, luck, and sealing alone gave 104 (longest wait 44 h), since without grades each slot can improve only about once
  a hero level. With grades and the closer road drops: 165 a career with the hero opening every find after 4 hours, 176
  with them opened as they come (about 1.5 times the old rules); half the waits between upgrades are under 1.0 to 1.4 hours
  (2.1 before), the longest 48 to 67. Level 20 at 18.6 to 18.7 days in that script (18.9 before).
  `node tools/simulate.mjs 250` on the final numbers: median level 20 at 19.5 days (10th to 90th: 17.7 to 21.7; 19.7 before
  this round), all 250 clear the Hoard, levels 5 to 20 6 to 9% early (level 3 +15%). Per hero 1,672 pieces found and 165
  worn; at the end 52% of slots Very Rare and 48% Legendary.
- `node tools/check-sim.mjs` (367 checks) adds 20: aiming, luck, road and rare monsters never dropping a Legendary, the gear
  score, before and after, grades (their odds, a quarter of a level each, no grade counting as Fine, prices and names, the
  save string), sealing, every waiting parcel beating the one before, opening one and all, the hero opening after the wait,
  the pile's limit, the away card's counts, determinism, the save string, and mending.
- Spec departures to raise with Rob: none of this is in the design doc. A better piece no longer goes on the moment it is
  found; the hero waits up to 4 hours for the player to open it.

## The Quests tab tidied (waiting on Rob's phone test)
Rob found the tab cluttered (about 4.7 phone screens, the map below a screen-long quest log). He approved a clickable
mock-up. No rule or save change; everything shown was already in the game, only where it sits is new.
- From the top (`js/ui/map.js`): the title and two buttons, Quest log (count of what is on) and Notice board (3 posted
  today, or the bounty in hand), that slide up a sheet; the barkeep's word; the map; the standing order as a row of
  buttons with one line on what the hero does next (`orderLine`: the job in hand, or what the board gives next, the
  delve room, the Rifts' rule, travel, recovery) and "How orders work" folded under it (`orderHelp`); then the region
  card. The tab is about 1,300 px at 375 wide (was about 3,300).
- The region card keeps its backdrop strip (now with the levels) and is in three parts (`part` in `mountMap`, not
  remembered on the device): Overview (flavour, the above-level warning, six progress lines, today's happening, Travel
  here, the chapter), Places (the dungeon and both lesser delves as one row each with Delve here; "About this place"
  folds open and stays open across redraws), Quest board (today's errand with Take it, the job in hand, the next story
  quest with Quest here, the regular, odd jobs done). A gold number on a part's pill counts what can be done there now.
  Tapping a region on the map opens its Overview.
- The sheet (`mountQuestSheet` in `js/ui/questlog.js`): two tabs, Quest log and Notice board. The log is grouped "Here"
  and "Elsewhere"; an entry with a place closes the sheet and opens that region's card at the part that shows it
  (`part` on each `questEntries` entry). The notice board moved here unchanged. The sheet and its dimmed backdrop stay
  in the tab between redraws and refresh themselves while open (`refresh`). Escape or a tap on the backdrop closes it.
- The barkeep's word (`barkeepWord` in `js/ui/barkeep.js`): one suggestion with a button that gives the order, and
  "Not now", which sets that suggestion aside on the device until the day changes (`tavernborn.barkeep.notnow`). In
  order: today's errand here, the next story quest here, the dungeon here once the hero is its level, a lesser delve
  here not yet cleared, the next region once open and the hero is its level, a story quest elsewhere still within 3
  levels of the hero (`STALE_STORY`), an errand elsewhere today, the Rifts at level 20, the notice board. Nothing is
  suggested that is already the order, nor while travelling, walking back, knocked out, or mid-run in a dungeon or the
  Rifts.
- Class names: `.delve-place` and `.barkeep-word`, since `.place` (the Hero tab's scene) and `.barkeep` (the common
  room's sprite) were taken. Old styles for the tiles, dungeon boxes, notice board panel, and fold-out log were removed.
- Checked: `node tools/check-text.mjs` and `node tools/check-sim.mjs` pass; the barkeep was run over test heroes from
  day 0.2 to 25 in three classes and three orders with no suggestion of the order in hand. Tested at 375 x 812.

## Skills you can see (waiting on Rob's phone test)
Rob picked three ideas from the Skills discussion: capstones you can see, skills that report back, moves shown live.
No rule or save change.
- Moves live (`movePop` in `js/ui/scene-fx.js`, called from `show` in `js/ui/hero.js`): when a signature move fires
  while the Hero tab is watched, its name rises over the hero on a small ribbon in its branch's colour, after the dice,
  two at most per tick, none after a long gap (`POPS_UP_TO`).
- Capstones (`.cap-aura`, `data-cap` on the scene): a hero who has learned their subclass's capstone has a ring of light
  at their feet in the branch's colour (Might orange-red, Guard blue, Fortune gold), breathing slowly and flaring
  outward on every swing. Not in the tavern; still for phones set to reduce motion.
- Counts in words (`DONE` in `js/ui/skills.js`): each move's count is said in terms of what it does, on the skill card
  and in "What they do": "Saved the hero 4 times", "Turned 1,051 failures into successes", "Gave 2,182 second tries",
  "Paid out on 517 criticals". The counts were already kept (`hero.fired`).

## The skill trees rewritten: ranks and forks (waiting on Rob's phone test)
Rob approved a clickable draft of the Fighter and asked for all six classes in the same shape. Saves are version 8.
- The shape (`js/skills.js`, `ROWS`, `ROW_GATE`): every branch is eight skills in five rows. Row 1: two passives with
  ranks. Row 2: a fork of two signature moves, of which one may be learned. Row 3: one passive with ranks. Row 4: a
  second fork. Row 5: the capstone (subclass only, as before). A row opens at 0, 2, 4, 6, 8 points in the branch.
  Passives have 3 ranks, except the Might branches' roll bonus (+1 on rolls in fights a rank), which has 2. A branch
  holds 12 points (11 for Might: `branchPoints`); a class 35 or so; a hero still earns 27. 144 skills (was 216), 90 moves.
- `hero.skills` holds one entry per point, so a rank-3 skill is listed three times and `fx` (per rank) adds itself up;
  `rankOf`, `pointsIn(hero, branch)`. `whyNot` says why: top rank, the other side of the fork taken ("X was chosen
  instead. A respec at the tavern reopens the choice."), the row's gate, the capstone, no points. Raising a rank writes
  `RANK_UP` (data/chronicle.js). `soundSkills` cleans a save's list (ranks to the top, one side of a fork, rows in
  order, this class only).
- The trees (`data/skills-<class>.js`, the layout explained at the top of the Fighter's file): most names, jokes, and
  moves kept; narrow passives folded into ranked ones (gold, XP, hit points, damage, speed, criticals, travel, rests);
  the per-place roll skills became one "+1 in fights" passive. New moves so every fork has two sides: Relentless
  Assault, Stand Fast (as a move), Spoils of War (Fighter); Chain Lightning, Misty Step, Clairvoyance (as a move)
  (Wizard); Feint, Smoke Bomb, Casing the Joint (as a move) (Rogue); Bless, Aegis (as a move), Providence (Cleric); Blood
  Up, Unmoved (as a move), Lion's Share (as a move) (Barbarian); Volley, High Ground (as a move), Hidden Cache (Ranger).
  All use the existing passive keys and move types, so `js/tasks.js` did not change. Dropped: per-place rolls, the
  +2 hit points a level skills, potions per run, potion prices, quest speed (kept only in the Diviner's Third Eye),
  and a few others.
- Saves: version 8. A hero from an older save gets every skill point back (levels and Feats), keeps the subclass, and
  the Chronicle says so once (`SKILLS_REWRITTEN`). Fire counts for moves that no longer exist are dropped.
- The Skills tab draws the rows: pips under ranked seals, "or" between a fork's two diamonds (the side not taken fades),
  "Opens at N points in <branch>" under a closed row, ribbons counting points of the branch's total. The card says
  "Passive, rank 2 of 3" or "Signature move, one of a pair", and its button "Learn for 1 point" or "Raise to rank 3
  for 1 point". The Learn button is bolder (gold edge, pressed shadow); Rob found it hard to see, which was the chat
  mock-up's own button style, not the game's, but it is clearer now either way.
- The simulated player (`grow` in `tools/simulate-core.js`) goes down its subclass's branch first, then the other two
  by turns, taking one side of each fork or the other by the hero's id.
- Tuned once: the Might speed passive is 4% a rank (5% at first), and each Guard branch's third passive pays a failed
  roll 4% more of the reward a rank (it had shortened knockouts, which Guard heroes rarely suffer).
- Measured (`node tools/simulate.mjs 250`): median level 20 at 20.5 days (19 to 23: pass), all 250 clear the Hoard.
  Levels 5 to 20 within 4% of target (level 3 +17%, level 4 +10%, as before). By class: Fighter 21.1, Wizard 19.8, Rogue
  20.7, Cleric 20.1, Barbarian 21.2, Ranger 20.7 days. By subclass, Might 18.5 to 20.3, Fortune 19.8 to 21.3, Guard 21.7
  to 22.7 (the safe, slow choice, as before: 2.6 knockouts a hero overall). Gear as before (average rarity 3.39 at 20).
- `node tools/check-sim.mjs` (322 checks): the tree checks were rewritten for the new shape (eight skills a branch,
  rows, ranks with their lines, forks, the 27-point cap, `soundSkills`); the old-save check now expects skills to come
  back as points; the Paragon check gives its Rifts hero a 40,000 XP head start, since a Shadow with no XP skills earns
  about 42,000 a day at level 20, just short of the 50,000 for rank 1.
- The design doc's Skill trees section (Design tab) was rewritten to match on 24 November 2026: the shape, ranks, forks,
  an example table of the four original classes, and the Defaults table's skill point line.

## The Skills tab as a handbook (waiting on Rob's phone test)
Rob chose this from a clickable mock-up, asking for an old player's-handbook feel on the game's own colours and a soft
glow on learned skills. No rule changes; the trees themselves are untouched (a tree redesign was discussed, not done).
- `js/ui/skills.js`: a header with the hero's name in red, an italic line (race, class, level, subclass, skills learned),
  and a gold coin with the points to spend. Section pills: Skill tree and What they do always; Subclass and Abilities
  only while they wait (unchanged inside).
- The tree: three ribbon bookmarks (the branch on show in full colour, the others in their pale tint), the branch's
  blurb with a drop capital, then four rows of three seals joined by lines that take the branch colour once a tier
  opens. A round seal is a passive, a diamond a signature move, the great star the capstone. Learned seals are filled in
  the branch colour with a slow gold glow (still on phones set to reduce motion); learnable ones have a gold ring; closed
  tiers are dashed and faded. A seal's picture comes from what it does (`SIG_ICON`, `FX_ICON`), so no data file changed;
  four icons were added to `js/ui/icons.js` (target, hourglass, bolt, repeat).
- Tapping a seal opens its card under the tree, set like a handbook sidebar (panel colour, heavy bars top and bottom):
  name, kind and tier, the rule, the joke from its Learn line, and "Learn for 1 point" (second tap to confirm).
  The card opens on the first learnable skill of the branch.
- What they do: a stat block of everything learned added up in plain words (`SUMMARY`: rolls, criticals, failed rolls,
  XP, gold, damage, dodging, hit points, healing, speed, finds), with proficiency, skills learned, and Feats; then each
  signature move learned with how many times it has fired.
- Fire counts: `hero.fired` (skill id to count), added by `fire()` in `js/tasks.js` and kept through a respec. Saves stay
  version 7 (`lateFields` keeps only real signature moves, in whole numbers; an older hero starts at none). The counts
  on screen update in place, so taps are not lost.
- Styles: the handbook block in `css/screens.css` (`.hb-*`); the old points tiles, branch tabs, and tier path are gone.
- `node tools/check-sim.mjs` (318 checks) adds 2: firings counted and saved, and unreadable counts dropped.
- Tested at 375 x 812 with a level 12 Fighter. The live tick of a fire count was not watched (the code path is the
  in-place update; the counts themselves are proved by the checks).

## Known gaps closed after Phase 7
- All 26 LPC hair colours are baked (`HAIR_COLORS` in `data/races.js`, natural shades first). The art is now
  7.6 MB; the credits did not change, since no new artwork was added.
- Each dungeon has its own backdrop (`css/backdrops.css`, `.scene[data-dungeon=<region>]`, set by the Hero tab;
  the shared stone stays as the fallback): a brick cellar with barrels, a root-hung burrow, a wet lighthouse
  with a sea window, a dwarven hall of columns and gold runes, a drowned abbey window, a sandstone tomb, a
  dark market of stalls and lanterns, and the gold of the hoard.
- The trophy wall shows in the tavern scene: one plaque per trophy hung, above the bottle shelf, each in its
  dungeon's colour (`TROPHY_COLORS` in `data/tavern.js`).
- The credits screen opens with "Tavernborn was designed by Rob, and built with Claude Code."
- The design doc's Sprite looks tab now says the Cleric's Uncommon weapon is the mace recoloured to bronze.

## Phase 6 record
- Built in Phase 6 (`js/tavern.js`, `data/tavern.js`, numbers in `js/rules.js` under TAVERN, LEGACY, RIFT,
  PARAGON_XP): four tavern upgrades, the trophy wall, a roster of three heroes, retirement to the Hall of
  Legends with a redrawable portrait and the legacy bonus, the Planar Rifts, and Paragon ranks.
- Upgrades (`TAVERN`), bought with the active hero's gold, belong to the tavern, so every hero has them.
  Each is a pure function call (`buyUpgrade`) that writes a Chronicle line of kind `tavern`.
  - A better room, 5 ranks: knockout recovery 8% quicker per rank, added to boots and skills, 60% off at most.
  - A stable, 5 ranks: travel 8% quicker per rank, added to boots (75% off at most, as before).
  - A notice board, 5 ranks: odd jobs pay 10% more XP and gold per rank (steps and the finishing fee), and
    their gear is 0.1 of a rarity step better per rank. Story quests are untouched.
  - A trophy wall, 3 ranks: 3, 6, then 8 hooks. Cosmetic only. Each dungeon's first clear by any hero of the
    tavern wins its trophy (`TROPHIES`, `state.tavern.trophies`); it hangs if there is a free hook and waits
    behind the bar if not.
  - Prices: room and stable 2,500 / 15,000 / 60,000 / 200,000 / 600,000; notice board 2,000 / 12,000 /
    50,000 / 175,000 / 500,000; trophy wall 5,000 / 50,000 / 300,000. All of it: 2,849,000 gp, about two
    careers' gold. A first hero holds about 20,000 gp at level 8, 65,000 at 10, 500,000 at 15, 1.5 million at 20.
- The roster (`MAX_HEROES` 3): one hero adventures at a time. The others wait at the tavern exactly as they
  were: `advance` only moves the active hero, so no time passes for them (no XP, gold, or risk). Before the
  active hero changes, `main.js` settles the time so far on the one who was out. Recruiting opens creation,
  which can be called off ("Never mind") while other heroes wait. Dismissing a hero is for good, with no
  legend. A save with more than three heroes is refused.
- Retirement (`retire`): level 20 only. Offered once by a card when level 20 is first seen
  (`hero.retireOffered`), then always on the Hero tab; also on the Tavern roster. Both ask for a second tap.
  The legend keeps `look` (the input to `heroLook`, from `portraitOf`, so the portrait redraws exactly:
  gear tiers, emblem, wisp, glow), name, race, class, subclass, Paragon rank, a copy of `stats`, the best
  item worn, the Most Embarrassing Defeat by name, dungeons cleared, Bestiary count, gold, days, deepest
  Rifts floor, and a one-line legend (`LEGEND_LINES`). The slot is freed and the next waiting hero goes out;
  with none left, creation opens and says what the bonus is worth. `legacyBonus` = 2% per legend, at most
  10% (`legacyFor`), read by `xpBonus` in `js/tasks.js`. The hero's gold leaves with them (both retirement
  texts say so).
- The Planar Rifts (`RIFT`): from level 20, a fourth standing order on the Map tab ("Rifts"), entered from
  wherever the hero stands. Task kind `rift`, one roll per floor. Floor 1 is a room of the Hoard of
  Vexaldrith; each floor after hits 12% harder and pays 4% more, and every third is +1 DC. Hit points come
  back a little between floors as on the road; potions are limited to those carried in, as in a dungeon.
  Every tenth floor a Warden leaves a piece of boss gear and, 5% of the time, a named Legendary the hero is
  not wearing, at level 20. A knockout ends the run; the next starts at floor 1. Changing order ends it too.
  Measured on geared level 20 heroes: runs end between floor 10 and 50 by build; best floors 25 to 50 in a
  day. Own backdrop (`data-bg="rift"`).
- Paragon ranks: titles only. XP past level 20 counts; rank r needs `PARAGON_XP` (50,000) x r(r+1)/2 in all.
  Ten written titles (`PARAGON_TITLES`), then "Paragon 11" and so on. Each rank is a `paragon` event and
  Chronicle line, once. At level 20 the Hero tab's XP bar fills toward the next rank. Level 20 heroes earn
  about 30,000 to 50,000 XP a day, so rank 1 comes in one or two days, rank 5 in two to four weeks.
- Measured, `node tools/simulate.mjs`, 500 heroes, the simulated player buying upgrades (`shop`: the
  cheapest rank whenever the purse holds twice its price): median level 20 at 29.8 days (10th to 90th:
  27.9 to 32.3), all 500 clear The Hoard of Vexaldrith, 4.2 knockouts per hero (2.4 h recovering). By level 20
  the average hero has the room, stable, and notice board at rank 4 and the trophy wall at 2.8, has spent about
  1.09 million gp on them, and keeps about 490,000. Levels 2 to 6 did not move. A second hero (100 heroes,
  starting in the tavern their first hero left, with one legend's +2% XP): median level 20 at 28.8 days,
  against 29.5 for those same first heroes, so about 0.7 days quicker; all 100 clear the last dungeon.
- Saves: version 5. `migrate` keeps only upgrade ranks that exist, works `legacyBonus` out again from the
  Hall, fills the trophy wall from dungeons already cleared (version 4 saves only), and counts a level 20
  hero's Paragon ranks quietly. No hero loses a level, skill, point, gear, or gold.
- `node tools/check-sim.mjs` proves the sim (192 checks): Phases 1 to 5 as before, plus for Phase 6 each
  upgrade's price and effect, upgrades shared across heroes, the trophy wall, the roster, retirement and the
  portrait look, the legacy bonus and its cap, the Rifts and Paragon ranks, determinism and the save string
  with two heroes and the Rifts, and a version 4 save loading intact.
- Spec departures to raise with Rob, new in Phase 6:
  - The Rifts are a standing order reached from the Map tab's order buttons, not a ninth spot on the map.
  - Paragon ranks come from XP past level 20 (any activity), not from Rift floors alone.
  - Inactive heroes are frozen: no time passes for them. (The doc says they "wait at the tavern exactly as
    you left them".)
  - A hero can be dismissed for good to free a slot (the doc has no way to empty a slot below level 20).
  - A retiring hero's gold is not passed on.
  - Trophies are a list on the Tavern tab, and plaques on the tavern wall behind the hero.
  - Wardens hand over named Legendaries at level 20, so one can replace a lower-level Legendary.

## Phase 5 record
- Built in Phase 5: loot (`js/loot.js`, names in `data/loot.js`, numbers in `js/rules.js`), gear that changes
  the rules, auto-equip and auto-sell, the eight named Legendaries, the cloak at level 5, the level 10, 15,
  and 20 milestones on the sprite, a backdrop for each region plus the dungeon and the tavern
  (`css/backdrops.css`), the knockout fall, the Gear tab, loot on the away card, the real effect of the six
  loot skills, and gear in the simulator's report.
- A piece of gear is `{ tier (0 Common to 4 Legendary), level, name }`, plus `legend` (a region id) on a named
  Legendary. It sits in `hero.gear[slot]`; there is no inventory. "Better" was rarity first, then level, in
  Phase 5; since round three of the visual pass it is power (see that section). A better piece goes on at
  once and whichever piece loses is sold (`sellPrice` in `js/rules.js`), except a named Legendary.
- What gear does (`GEAR_STATS` in `js/rules.js`): one job per slot. Weapon: +1 to every roll per rarity step,
  and criticals pay more with its level. Off-hand: chance to halve a hit. Head: hit points. Body: damage
  taken. Hands: gold. Feet: travel and knockout recovery. Cloak: healing from rests and potions. Trinket: XP.
  A slot's number is rarity steps plus a little per level; nineteen levels are worth just under one rarity
  step. The starting kit (Common, level 1) is worth exactly nothing. A full Legendary level 20 kit: +4 to
  rolls, 7.4% dodge, +9.9% hit points, 9.9% less damage, +15% gold, 25% quicker travel and recovery, +20%
  healing, +5% XP. `gearMods(hero)` is the one door from gear into the rules; `modsOf(hero)` in `js/tasks.js`
  adds it to the skill numbers, and `maxHp` reads it.
- Where gear comes from (`LOOT` in `js/rules.js`): a monster beaten on the road 1% (Wisdom adds a tenth per
  modifier point; a natural 20 doubles it), a dungeon room cleared cleanly 10%, every finished quest one
  piece (a story quest's goes to the slot that needs it most, an odd job's to any slot), every beaten boss one
  piece, and a 15% chance per clear of the dungeon's named Legendary while the hero is not wearing it. Rarity is
  `level / 5 + the source's shift + luck`, so each source has a ceiling: monsters never drop Legendary, quests
  run about a tier behind bosses, and Legendaries come from the level 18 and 20 bosses, level 20 quests,
  and hidden chests.
- The named Legendaries (`LEGENDARIES` in `data/loot.js`), one per dungeon and one per slot: Boots of Office
  (Cellar, feet), Old Bramblewick's Mantle (Thornwarren, cloak), the Tide-Reeve's Counting Gloves
  (Lighthouse, hands), the Under-King's Second-Best Crown (Hall, head), The Abbot's Last Word (Abbey,
  off-hand), The Third Seal (Tomb, trinket), The Broker's Guarantee (Market, body), Vexaldrith's Spare Tooth
  (Hoard, weapon). Each is tier 4 at its dungeon's level, so an early one is the best in its slot until a
  higher-level Legendary turns up.
- Events and Chronicle: a found piece is a `loot` event (`slot, tier, level, name, equipped, gold, source,
  legend`) and a Chronicle line of kind `upgrade` or `sold` that carries `tier` for its colour. Levels 5, 10,
  15, and 20 write a `milestone` line. `summarize` counts `found`, `upgrades`, and `soldFor`.
- Measured, `node tools/simulate.mjs`, 500 heroes, every point spent, median (target): L2 10 min (10 min),
  L3 66 min (1 h), L4 3.1 h (3 h), L5 6.2 h (6.5 h), L6 10.8 h (11 h), L8 30.1 h (30 h), L10 3.1 days (3),
  L12 6.1 days (6), L15 13.1 days (13), L18 22.9 days (23), L20 29.8 days (30). Middle 80% reach level 20
  between 27.8 and 32.3 days. All 500 clear The Hoard of Vexaldrith (median day 29.8).
- Gear by level, as the average rarity across the eight slots (0 Common to 4 Legendary): L5 0.18, L8 0.76,
  L10 1.30, L12 1.76, L15 2.27, L18 2.84, L20 3.31. After the last dungeon: 56% of slots Very Rare, 44%
  Legendary; 496 of 500 heroes wear a Legendary and 466 wore all five rarities in one slot. Each hero finds
  about 800 pieces, wears 75, and sells the rest for about 87,000 gp (gold at the end: about 1.6 million, still
  with little to spend it on until Phase 6).
- Knockouts per hero per month: 4.2 overall (0.3 roaming, 1.3 on quests, 1.0 in dungeon rooms, 1.6 to
  bosses), down from 5.8 in Phase 4. By class: Fighter 2.6, Wizard 3.7, Rogue 4.0, Cleric 6.4. By subclass,
  level 20 in days / knockouts: Vanguard 30.0 / 2.2, Bulwark 32.2 / 0.8, Sellsword 30.5 / 4.9, Evoker
  28.4 / 5.5, Abjurer 30.5 / 0.7, Diviner 27.8 / 5.1, Duelist 29.3 / 5.1, Shadow 31.9 / 2.1, Treasure Hunter
  29.7 / 4.9, Warpriest 29.6 / 6.3, Lifebinder 33.0 / 2.2, Pilgrim 28.5 / 10.9.
- What changed in the rules to make room for gear (`js/rules.js`; rerun the simulator after touching any):
  - `GROWN.dcFrom` is now `[5, 8, 10, 13, 15, 18]`: anything of those levels and up is +1 harder to roll
    against for each step (three steps in Phase 4). This is what a weapon's bonus pays for.
  - `GROWN.damagePerLevel` is 0.02 (was 0.015).
  - `XP_RATE` is up about 6% from level 6 (0.51 at level 6, 0.57 at 7, rising to 0.74 at 19 and 20). Levels
    2 to 5 cost what they did. `PAST_CURVES[3]` holds the Phase 4 curve.
  - Still true from Phase 4: Intelligence gives 1% XP per modifier point, the Wizard's 15% ward stays, and
    skills, wards, and armour together never turn aside more than 60% of a hit.
- The trees (Phase 4, replaced by "The skill trees rewritten" above; kept as a record): each class has a Might, a Guard, and a Fortune branch (the three subclasses), twelve
  skills each in four tiers of three. A tier opens after two skills in the tier above. The twelfth skill of a
  branch is its capstone and needs that branch's subclass (chosen from level 3). At most 27 skills.
- How a skill works: `fx` is passive numbers, summed across learned skills (`FX_KEYS` in `js/skills.js`);
  `sig` is a signature move, looked up by type in `js/tasks.js` (`SIG_TYPES`), which fires on its own and
  writes its `fire` line as a `skill` event. Moves with limited uses count in `hero.delve.used` (per run), the
  quest's `used`, the boss fight, or `hero.cooldowns`. To add or change a skill, edit the data file; a new
  kind of effect needs a key or type in `js/skills.js` and its code in `js/tasks.js`.
- The six loot skills now do what the doc says, and no card says "Not built yet": Hazard Pay and The Big
  Score make a beaten boss drop a second piece (`items` on a `bossPurse` move); Sticky Fingers gives a 20%
  chance of a second piece wherever a room, chest, boss, or quest gives one (`bonusLoot`; it no longer pays a
  purse); Eye for Quality adds 0.3 of a rarity step to everything found (`quality`, a new `FX_KEYS` entry);
  Locate Object and Treasure Map put a chest in the hidden room.
- The player's growth choices are four functions that only change the save and write a Chronicle line:
  `learnSkill`, `chooseSubclass`, `respec` (`js/skills.js`) and `raiseAbility` (`js/hero.js`). Skill points (one
  per level and per Feat) and ability points (two at levels 4, 8, 12, 16, 19) bank until spent. Respec costs
  `respecPrice(level)`, returns every skill point, reopens the subclass, and keeps ability scores.
- Saves: version 4. `migrate` in `js/state.js` turns a Phase 4 hero's bare `{ tier: 0 }` gear into the named
  starting kit, hands the cloak to a hero already at level 5 or more, and moves XP to the same place within
  the level on the new curve. No hero loses a level, a skill, a point, a Feat, or any gold.
- `node tools/check-sim.mjs` proves the sim (131 checks): Phases 1, 3, and 4 as before, plus for Phase 5 five
  different baked looks per visible slot, the starting kit, 4,000 random pieces through auto-equip and
  auto-sell, drops from each source, the guaranteed quest piece, gear never going backwards, the named
  Legendaries, the cloak at 5, the six loot skills, determinism with loot, a version 3 save loading intact,
  and one simulated hero's gear climbing from Common to Legendary. Run it after any change to `js/sim.js`,
  `tasks.js`, `rules.js`, `hero.js`, `skills.js`, `loot.js`, `state.js`, or the data files.
- Spec departures to raise with Rob. From earlier phases, still standing: the Dwarf grudge is +2 on the roll,
  the Wizard ward, chapter cards do not change for later heroes, Fireball turns one failed room per run into
  a success, Slip Away skips a room only below half hit points, Divine Favor is the first roll after arriving
  and the first of each dungeon run, Healing Word heals up to three times a run, Second Wind is in the Vanguard
  branch, respec does not refund ability scores, and Strength's "faster monster tasks" and Dexterity's
  "critical chance" are covered by skills. New in Phase 5:
  - A lower-level piece of a higher rarity always wins, so the sprite never goes back to an older look.
  - A story quest's guaranteed piece is aimed at the hero's weakest slot (the doc says only "one piece").
  - Odd jobs also pay a piece, to a random slot.
  - Wisdom's "extra loot" is a better drop chance from monsters and rooms.
  - A natural 20's "bonus (extra loot or XP)" is the 1.5x reward it already was, plus a doubled drop chance.
  - The named Legendary is a 15% chance per clear, not a certainty, so there is a reason to run a dungeon again.
  - The level 10 emblem is LPC's neck clip, which comes with a short collar in the class colour; the title
    that goes with it is shown after the hero's class on the Hero tab (`TITLES` in `data/loot.js`).
  - Sticky Fingers no longer pays a second purse of gold; it pays in gear.
- `index.html` is the game. The Phase 0 sprite proof is `sprite-lab.html`; the simulator is
  `tools/simulate.html` (both linked from Tavern > Workshop).
- Levels 3 to 6 were moved later than the design doc's table after Rob's play test (they came too fast);
  do not move them earlier. `LEVEL_TARGET_HOURS` in `js/rules.js` holds every target.
- The Skills tab redraws only when something on it changes (a rebuild every second would swallow taps).
  Learn, ability, and respec buttons ask for a second tap. The Gear tab has nothing to tap.
- The knockout fall plays only for a knockout seen as it happens, for a second and a half, in the scene where
  it happened; then the scene moves to the tavern.
- `sprite.js` draws the front of every shield above hats (LPC puts it under them, which clipped wide brims).
- Local preview: `.claude/launch.json` has five servers (ports 8771, 8773, 8779, 8784, 8792) so sessions do not collide.
  Phase 6 was tested on `tavernborn-phase5` (8792).
