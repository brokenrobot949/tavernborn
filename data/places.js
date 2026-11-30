// Exploring a region, and renown there (after the Quests tab was tidied). The rules are in js/explore.js,
// the numbers in js/rules.js (EXPLORE, RENOWN).
//   PLACES        eight places in each region, found in this order as the fog lifts. `kind` says what a
//                 place does when found:
//                   job       a short job, first on the region's quest board (after today's errand)
//                   den       the same, longer, against something living there
//                   blessing  a boon (`boon`, an id in BOONS) for a few hours
//                   cache     a purse, once
//                   rumour    the region's elusive beast turns up more often
//                   lookout   clears more of the fog at once
//                   lasting   rests and potions heal more while the hero is in the region
//                   shortcut  every delve in the region has a room fewer
//                 `seen` is what the place is, `found` the Chronicle line ({name} is the hero). A job's
//                 `steps` are its task lines; `done` closes it.
//   RENOWN_RANKS  each region's five ranks, lowest first
//   SECOND_REGULARS  a second regular client per region, who comes with renown rank 3
//   RENOWN_EMBLEMS   an emblem for the tavern sign per region, with renown rank 4 (an icon in js/ui/icons.js)
//   RENOWN_TEXT   the lines the rules write
// Voice: a dry chronicler; no exclamation marks.

const job = (title, check, notice, steps, done) => ({ title, check, notice, steps, done });

export const PLACES = {
  mugwick: [
    { id: 'old_windmill', kind: 'lookout', name: 'The Old Windmill', seen: 'A windmill with three sails and an opinion about the fourth. From the top, the whole Vale is laid out like a ledger.', found: '{name} climbs the old windmill and draws the Vale on the back of a rent demand.' },
    { id: 'dropped_purse', kind: 'cache', name: 'A Purse in the Hedge', seen: 'A purse in a hedge, with a note inside it: IF FOUND, KEEP QUIET.', found: '{name} finds a purse in a hedge and does as the note asks.' },
    { id: 'scarecrow', kind: 'job', name: 'The Wandering Scarecrow', seen: 'A scarecrow three fields from home, facing the wrong way. The crows deny everything.', found: '{name} finds a scarecrow three fields from where it was put, looking pleased with itself.',
      job: job('Who Moved the Scarecrow', 'Investigation', 'Farmer Dunnock wants to know who keeps moving his scarecrow, and why it looks so pleased.',
        ['Measuring how far the scarecrow walked in the night', 'Sitting up in the wheat with a lantern', 'Following straw prints to the goblins\' allotment'],
        'The goblins wanted a scarecrow of their own. They have been given one, and an understanding.') },
    { id: 'wishing_stump', kind: 'blessing', boon: 'luck', name: 'The Wishing Stump', seen: 'An oak stump studded with coins. Nobody remembers the tree. Everybody remembers to pay.', found: '{name} presses a copper into the Wishing Stump. It feels like an investment.' },
    { id: 'gamekeeper', kind: 'rumour', name: 'The Gamekeeper\'s Hut', seen: 'An old gamekeeper who has kept a tally of everything that walks the Vale after dark, and shares it for the price of a pie.', found: '{name} buys the gamekeeper a pie and hears where the things of the night go walking.' },
    { id: 'rat_granary', kind: 'den', name: 'The Rat King\'s Granary', seen: 'A granary with no grain left in it and a great many rats, who have elected one of their number to sit at the top.', found: '{name} finds a granary full of rats, and one rat in a paper crown.',
      job: job('Deposing the Rat King', 'Athletics', 'The granary\'s owner would like it back. The rats have not been told.',
        ['Clearing the rats from the lower floor', 'Clearing the rats from the upper floor', 'Breaking up a meeting of rats in the loft', 'Removing the Rat King from office'],
        'The granary is clear of rats. The Rat King went quietly, which nobody expected.') },
    { id: 'millers_bench', kind: 'lasting', name: 'The Miller\'s Bench', seen: 'A bench by the millpond where the miller\'s wife leaves tea and cake for anyone who looks as if they need it.', found: '{name} sits on the miller\'s bench and is brought tea without asking.' },
    { id: 'coal_chute', kind: 'shortcut', name: 'The Coal Chute', seen: 'A coal chute behind the tavern that goes further down than coal ever needed, and a few other chutes like it about the Vale.', found: '{name} finds a coal chute behind the tavern that leads somewhere it should not.' },
  ],
  mumblewood: [
    { id: 'reading_stone', kind: 'blessing', boon: 'scholar', name: 'The Reading Stone', seen: 'A flat stone where the wood leaves its notes. Today they are about you, and they are mostly fair.', found: '{name} sits at the Reading Stone and comes away knowing more than is comfortable.' },
    { id: 'squirrel_savings', kind: 'cache', name: 'A Squirrel\'s Savings', seen: 'A hollow tree stuffed with acorns, buttons, and a surprising quantity of silver.', found: '{name} finds a squirrel\'s savings and takes only the silver. The acorns are left with a receipt.' },
    { id: 'tallest_pine', kind: 'lookout', name: 'The Tallest Pine', seen: 'A pine that talks in its sleep, mostly about the view, which is excellent.', found: '{name} climbs the tallest pine, which mutters directions all the way up.' },
    { id: 'wolf_hollow', kind: 'den', name: 'The Wolf Hollow', seen: 'A hollow ringed with bones, most of them deer, a few of them tax collectors.', found: '{name} finds the wolves\' hollow by the smell, and then by the bones.',
      job: job('Moving the Wolves On', 'Survival', 'A wolf pack has set up in the hollow and is charging a toll on the woodcutters\' path.',
        ['Following wolf tracks to the hollow', 'Driving off the lookout wolves', 'Facing down the pack in the hollow', 'Facing down the pack\'s grandmother'],
        'The wolves have moved on, grumbling. The woodcutters\' path is free again, for now.') },
    { id: 'sprite_court', kind: 'job', name: 'The Sprite Court', seen: 'A ring of toadstools where the sprites hold court over very small disputes, with very long hearings.', found: '{name} steps over a ring of toadstools and is told to stand for the court.',
      job: job('Giving Evidence at the Sprite Court', 'Persuasion', 'The sprites are trying a hedgehog for trespass and need a witness of good character.',
        ['Being sworn in on an acorn', 'Answering questions about the hedgehog\'s character', 'Waiting out an adjournment for dew'],
        'The hedgehog is acquitted. The court thanks the witness and fines them for wearing boots.') },
    { id: 'owls_post', kind: 'rumour', name: 'The Owls\' Post', seen: 'A dead oak where every owl in the wood brings its gossip. One of them knows where the elusive one goes.', found: '{name} listens at the Owls\' Post until one owl mentions something worth hearing.' },
    { id: 'badger_run', kind: 'shortcut', name: 'A Badger Run', seen: 'A badger\'s tunnel, widened by somebody larger than a badger, that runs under half the wood.', found: '{name} finds a badger run big enough to walk in, which is worrying in its own way.' },
    { id: 'hermits_spring', kind: 'lasting', name: 'The Hermit\'s Spring', seen: 'A spring that tastes of mint and good advice. The hermit who keeps it charges nothing and mentions it often.', found: '{name} drinks from the Hermit\'s Spring and feels slightly improved, as advertised.' },
  ],
  saltmarrow: [
    { id: 'wreckers_cache', kind: 'cache', name: 'The Wrecker\'s Strongbox', seen: 'A cave above the tideline with a strongbox in it. The lock is good. The hinges are not.', found: '{name} opens a wrecker\'s strongbox from the hinge side.' },
    { id: 'net_lofts', kind: 'job', name: 'The Net Lofts', seen: 'Fishing nets hung to dry, all of them cut in the night by something with claws.', found: '{name} finds a loft of cut nets and a trail of wet claw marks.',
      job: job('Who Cut the Nets', 'Investigation', 'Somebody cuts the nets every night, and the fishermen want a name.',
        ['Mending nets and waiting', 'Following wet claw marks down the shingle', 'Having words with a crab the size of a cart'],
        'The crab has been persuaded to cut somebody else\'s nets. The fishermen call this a result.') },
    { id: 'drowned_bell', kind: 'blessing', boon: 'fortune', name: 'The Drowned Bell', seen: 'A bell on a rock, rung at low tide. Ring it, the fishermen say, and the sea pays you back.', found: '{name} rings the Drowned Bell. The sea says nothing, but the purse feels heavier.' },
    { id: 'smugglers_cairn', kind: 'lookout', name: 'The Smugglers\' Cairn', seen: 'A cairn on the headland with a perfectly good view of every cove and a perfectly bad excuse for being there.', found: '{name} sits on the smugglers\' cairn and maps the coves.' },
    { id: 'hags_rock', kind: 'den', name: 'The Hag\'s Rock', seen: 'A rock in the bay where a sea hag combs her hair with a fishbone and charges for directions.', found: '{name} sees a sea hag on a rock in the bay. She waves, which is worse.',
      job: job('Evicting the Sea Hag', 'Arcana', 'The harbour master wants the hag off the rock before the season starts.',
        ['Rowing out to the rock against the tide', 'Breaking the hag\'s charm on the oars', 'Arguing about the lease on the rock', 'Rowing back faster than a hag can swim'],
        'The hag has moved to a rock further out, with a better view. Everyone is happier.') },
    { id: 'tide_clerk', kind: 'rumour', name: 'The Tide Clerk\'s Shed', seen: 'A shed where an old clerk writes down everything the tide brings in, including the things that walk.', found: '{name} reads the tide clerk\'s ledger and finds a pattern in it.' },
    { id: 'fishwife_kitchen', kind: 'lasting', name: 'The Fishwife\'s Kitchen', seen: 'A kitchen at the end of the quay where chowder is served to anyone damp enough.', found: '{name} is sat down in the fishwife\'s kitchen and fed until they protest.' },
    { id: 'smugglers_stair', kind: 'shortcut', name: 'The Smugglers\' Stair', seen: 'Steps cut into the cliff, slippery and secret, that come out wherever a smuggler might want to be.', found: '{name} finds the smugglers\' stair, and three smugglers who wish it had stayed secret.' },
  ],
  peaks: [
    { id: 'shepherds_bothy', kind: 'job', name: 'The Shepherd\'s Bothy', seen: 'A stone hut where a shepherd counts the sheep the ogres keep borrowing.', found: '{name} finds a shepherd\'s bothy with a tally of sheep borrowed and never returned.',
      job: job('Borrowing the Sheep Back', 'Animal Handling', 'The ogres have borrowed the flock again. The shepherd would like it back this side of winter.',
        ['Tracking hoofprints up the pass', 'Distracting two ogres with a riddle', 'Walking forty sheep down a goat path'],
        'The flock is home. The ogres send a note saying they only wanted to look.') },
    { id: 'giants_chair', kind: 'lookout', name: 'The Giant\'s Chair', seen: 'A rock shaped like a chair, if the sitter were sixty feet tall. The view from the seat takes in three passes.', found: '{name} sits in the Giant\'s Chair and maps three passes at once.' },
    { id: 'dwarven_strongroom', kind: 'cache', name: 'A Dwarven Strongroom', seen: 'A strongroom in the rock, opened long ago by somebody who left in a hurry and left a little behind.', found: '{name} finds a dwarven strongroom with something still in the corner.' },
    { id: 'anvil_shrine', kind: 'blessing', boon: 'hardy', name: 'The Anvil Shrine', seen: 'A dwarven shrine to the god of things that do not break. Offerings are hammered flat.', found: '{name} hammers a copper flat on the Anvil Shrine and feels harder to dent.' },
    { id: 'harpy_ledge', kind: 'den', name: 'The Harpy Ledge', seen: 'A ledge of nests over the road, and a song that carries for miles and gets into the head.', found: '{name} finds the ledge where the harpies rehearse.',
      job: job('Silencing the Harpy Ledge', 'Athletics', 'The harpies have learned a new song, and the pass would like them to forget it.',
        ['Climbing to the ledge under fire', 'Taking the harpies\' song sheet', 'Holding the ledge through the second verse', 'Facing the harpy who wrote it'],
        'The ledge is quiet. The song is in a hero\'s pocket, where it can do less harm.') },
    { id: 'giants_tally', kind: 'rumour', name: 'The Giant\'s Tally', seen: 'Marks scratched in a cliff: a giant\'s count of everything that came up the pass, and what was eaten.', found: '{name} reads the giant\'s tally on the cliff and learns what walks the high snow.' },
    { id: 'air_shaft', kind: 'shortcut', name: 'The Air Shaft', seen: 'A dwarven air shaft, square and dry, with a ladder that goes down further than air needs.', found: '{name} finds a dwarven air shaft with the ladder still in it.' },
    { id: 'hot_spring', kind: 'lasting', name: 'The Hot Spring', seen: 'A spring that steams in the snow. Ogres and travellers use it on alternate days, by agreement.', found: '{name} sits in the hot spring on a travellers\' day, having checked twice.' },
  ],
  gloamfen: [
    { id: 'lantern_post', kind: 'rumour', name: 'The Lantern Post', seen: 'A post in the bog where the will-o\'-wisps gather to compare notes on who they have led astray.', found: '{name} listens at the lantern post and learns more than the wisps intended.' },
    { id: 'drowned_saint', kind: 'blessing', boon: 'keen', name: 'The Drowned Saint', seen: 'A saint\'s statue up to its neck in the fen. It has prayed for help for a century and is open to praying for others.', found: '{name} prays with the Drowned Saint, who seems glad of the company.' },
    { id: 'ferry_pole', kind: 'job', name: 'The Ferry Pole', seen: 'A ferry pole stuck in the mud with a note: BACK SOON. The note is forty years old.', found: '{name} finds a ferry pole in the mud and a note promising a quick return.',
      job: job('Finding the Ferryman', 'Survival', 'The fen folk want to know where the ferryman went, and whether he is still owed.',
        ['Wading the old ferry route', 'Asking the frogs, who saw nothing', 'Finding the ferryman, still waiting for a fare'],
        'The ferryman has been paid at last and gone to his rest. The fen folk consider the account closed.') },
    { id: 'bog_hoard', kind: 'cache', name: 'The Bog Hoard', seen: 'A hoard of old coins sinking into the peat, buried for safety by someone who chose badly.', found: '{name} pulls a hoard of coins out of the peat before the peat can object.' },
    { id: 'troll_bridge', kind: 'den', name: 'The Troll Bridge', seen: 'A bridge over nothing in particular, with a troll under it charging for the privilege of not using it.', found: '{name} finds a troll bridge over a ditch, and a troll who means it.',
      job: job('Renegotiating the Troll Bridge', 'Intimidation', 'The troll has raised the toll on a bridge nobody needs. The fen folk want a word said.',
        ['Walking up to the bridge with confidence', 'Refusing to pay a toll for a ditch', 'Explaining the matter to the troll', 'Explaining it again to the troll\'s brother'],
        'The toll is abolished. The troll says it was never really about the money.') },
    { id: 'heron_tree', kind: 'lookout', name: 'The Heron Tree', seen: 'A dead tree where the herons stand. From the top, the fen looks almost reasonable.', found: '{name} climbs the Heron Tree and sees the fen from the herons\' side.' },
    { id: 'eel_smokers', kind: 'lasting', name: 'The Eel-Smoker\'s Hut', seen: 'A hut where eels are smoked and visitors are dried off, in that order.', found: '{name} is dried off at the eel-smoker\'s hut and smells of it for days.' },
    { id: 'abbey_drain', kind: 'shortcut', name: 'The Abbey Drain', seen: 'A stone drain from the sunken abbey, big enough to crawl along and old enough to have opinions.', found: '{name} finds the abbey\'s old drain, and does not enjoy it.' },
  ],
  cinder: [
    { id: 'dry_well', kind: 'job', name: 'The Dry Well', seen: 'A well with a notice nailed to the bucket: OUT OF ORDER, BY ORDER. Nobody in the Wastes remembers whose.', found: '{name} finds a dry well with a notice on it. The notice is in better condition than the well.',
      job: job('By Whose Order', 'Investigation', 'The caravans want the well back in order, and the order taken down.',
        ['Reading the notice for a signature', 'Tracing the seal to a buried courthouse', 'Having the order overturned by a mummified clerk'],
        'The order is overturned. The well is still dry, but it is dry lawfully now.') },
    { id: 'patient_sun', kind: 'blessing', boon: 'blessed', name: 'Shrine of the Patient Sun', seen: 'A shrine to a sun god who has waited three thousand years for an apology. Offerings are accepted. Apologies are noted.', found: '{name} leaves a copper at the Shrine of the Patient Sun. The sun says nothing, pointedly.' },
    { id: 'caravan_wreck', kind: 'cache', name: 'The Caravan Wreck', seen: 'A caravan that took a shortcut. The camels were repossessed. The cargo was overlooked.', found: '{name} finds a wrecked caravan and a purse the repossessors missed. It seems rude to leave it.' },
    { id: 'scorpion_den', kind: 'den', name: 'The Scorpion Den', seen: 'Giant Scorpions come and go from a crack in the rock. Something much larger lives at the back and does not come and go.', found: '{name} finds a crack in the rock with a great many scorpions in it, and one very large one.',
      job: job('Clearing the Scorpion Den', 'Athletics', 'The caravans would like the crack in the rock to have fewer scorpions in it.',
        ['Smoking the first scorpions out of the crack', 'Holding the mouth of the den', 'Going in after the stragglers', 'Facing the brood-mother at the back'],
        'The den is clear. Something will move in again, but not for a while.') },
    { id: 'dune_hermit', kind: 'rumour', name: 'The Hermit of Dune Nine', seen: 'Lives in a barrel and keeps a tally of every dust devil that passes. Has strong views about the old one.', found: '{name} meets the Hermit of Dune Nine, who explains the dust devils at length, and where the old one goes.' },
    { id: 'glass_field', kind: 'lookout', name: 'The Glass Field', seen: 'Sand fused to glass where lightning struck. From the top of it, half the Wastes can be seen.', found: '{name} climbs the Glass Field and draws half the Wastes on the back of a tax notice.' },
    { id: 'second_thoughts', kind: 'lasting', name: 'The Oasis of Second Thoughts', seen: 'Palms, water, and shade. Caravans stop here to reconsider.', found: '{name} finds an oasis and has a second thought. It is about lunch.' },
    { id: 'staff_stair', kind: 'shortcut', name: 'A Stair Going Down', seen: 'Sandstone steps into the dark, ending at a door marked STAFF ONLY. There are others like it under the Wastes.', found: '{name} finds a staff entrance to the buried places. The staff are not expecting visitors.' },
  ],
  underdeep: [
    { id: 'glowcap_garden', kind: 'lasting', name: 'The Glowcap Garden', seen: 'A garden of glowing mushrooms, tended by a myconid who believes in rest and says so, slowly.', found: '{name} is talked into resting in the Glowcap Garden by a mushroom who speaks very slowly.' },
    { id: 'pay_packet', kind: 'cache', name: 'A Lost Pay Packet', seen: 'A miner\'s pay packet, sealed and never collected. The name on it has been scratched out by someone else.', found: '{name} finds a pay packet in the dark and nobody to give it to.' },
    { id: 'echo_chamber', kind: 'lookout', name: 'The Echo Chamber', seen: 'A great cave where every sound comes back changed. Shout, and the shape of the caverns answers.', found: '{name} shouts in the Echo Chamber and learns the shape of the deep from the answer.' },
    { id: 'lamplighter', kind: 'rumour', name: 'The Lamplighter\'s Round', seen: 'An old lamplighter who walks the same tunnels every night and knows what moves between the lamps.', found: '{name} walks a round with the lamplighter and hears what moves between the lamps.' },
    { id: 'spider_bridge', kind: 'job', name: 'The Spider Bridge', seen: 'A rope bridge over a chasm, lately repaired in web by someone who wants visitors.', found: '{name} finds a bridge over the chasm, freshly mended in web.',
      job: job('Cutting the Bridge Free', 'Acrobatics', 'The deep dwarves want their bridge back from the spiders, who have made improvements.',
        ['Testing the web with a long pole', 'Cutting the bridge free a rope at a time', 'Crossing before the spiders notice'],
        'The bridge is the dwarves\' again. The spiders have sent a bill for the improvements.') },
    { id: 'many_eyes', kind: 'blessing', boon: 'scholar', name: 'The Shrine of Many Eyes', seen: 'A shrine to something with too many eyes. It sees everything, and shares, if asked politely.', found: '{name} asks the Shrine of Many Eyes politely, and is shown things.' },
    { id: 'ooze_pit', kind: 'den', name: 'The Ooze Pit', seen: 'A pit where the oozes gather to digest what they found that week, lost property included.', found: '{name} finds the ooze pit by stepping in the edge of it.',
      job: job('Draining the Ooze Pit', 'Endurance', 'The deep dwarves have lost a ledger in the ooze pit and want it back, dry.',
        ['Lowering a bucket into the pit', 'Fighting off the first ooze to object', 'Wading in after the ledger', 'Fighting the ooze that ate the ledger'],
        'The ledger is back with the dwarves, mostly legible. The oozes are sulking.') },
    { id: 'dumbwaiter', kind: 'shortcut', name: 'The Dumbwaiter', seen: 'A deep dwarf dumbwaiter, still on its ropes, that goes down and back up without asking questions.', found: '{name} finds a dumbwaiter in the rock and fits in it, just.' },
  ],
  wyrmspire: [
    { id: 'drake_roost', kind: 'den', name: 'The Drake Roost', seen: 'A shelf of warm rock where young drakes sleep in a heap and wake up hungry.', found: '{name} finds a roost of young drakes and walks round it very quietly.',
      job: job('Clearing the Drake Roost', 'Athletics', 'The drakes roost over the pilgrims\' path, and the pilgrims have stopped coming. The cult is short of pilgrims.',
        ['Walking softly across the warm rock', 'Waking the smallest drake first', 'Holding the path against the rest', 'Facing the roost\'s mother'],
        'The roost is empty. The pilgrims are back, and the cult sends thanks and an invoice.') },
    { id: 'ash_ridge', kind: 'lookout', name: 'The Ash Ridge', seen: 'A ridge of cooled ash high on the mountain. From it, every road to the summit can be counted.', found: '{name} climbs the Ash Ridge and counts every road to the summit.' },
    { id: 'offering_box', kind: 'cache', name: 'The Pilgrims\' Offering Box', seen: 'An offering box left full on the path. The pilgrims gave up before the cult could collect.', found: '{name} finds a full offering box on the pilgrims\' path and decides the cause is a good one.' },
    { id: 'small_notice', kind: 'job', name: 'The Cult\'s Notice Board', seen: 'A board covered in the cult\'s announcements, one of them asking for help in very small writing.', found: '{name} reads the cult\'s notice board, including the notice in very small writing.',
      job: job('Answering the Small Notice', 'Persuasion', 'A junior cultist wants help leaving the cult without filling in the forms.',
        ['Meeting a junior cultist behind a rock', 'Forging a leaving form in good order', 'Walking the cultist out past the clerks'],
        'The cultist has left, with a reference. The cult has not noticed, and will not.') },
    { id: 'coin_spring', kind: 'blessing', boon: 'fortune', name: 'The Coin Spring', seen: 'A hot spring where pilgrims throw coins for luck. The dragon collects on Tuesdays.', found: '{name} throws a coin in the Coin Spring before the dragon can collect it.' },
    { id: 'debtors_wall', kind: 'rumour', name: 'The Debtors\' Wall', seen: 'A wall of names: everyone who owes the dragon, with notes on where each was last seen.', found: '{name} reads the Debtors\' Wall and finds a useful note in the margin.' },
    { id: 'pilgrims_rest', kind: 'lasting', name: 'The Pilgrims\' Rest', seen: 'A hostel cut into the rock, kept warm by the mountain and cheap by the cult\'s indifference.', found: '{name} takes a bed at the pilgrims\' rest, warmed by the mountain.' },
    { id: 'service_tunnel', kind: 'shortcut', name: 'The Service Tunnel', seen: 'A tunnel for the drake clerks\' deliveries: narrow, warm, and quicker than the stairs.', found: '{name} finds the drake clerks\' service tunnel and takes it without a delivery.' },
  ],
};

export const PLACE_LIST = Object.values(PLACES).flat();
export const PLACE_BY_ID = Object.fromEntries(Object.entries(PLACES).flatMap(([region, list]) => list.map((p) => [p.id, { ...p, region }])));

// What each kind of place gives, said once on its card.
export const PLACE_GIVES = {
  job: 'A short job, first on the quest board here after any errand. Pays a piece of gear and a purse.',
  den: 'A job: clear it out. Pays a good piece of gear and a purse.',
  blessing: '{boon} for {hours} hours ({does}).',
  cache: 'A purse, once.',
  rumour: '{beast} turns up twice as often here.',
  lookout: 'Clears the fog for some way around.',
  lasting: 'While {name} is here, rests and potions heal a fifth more.',
  shortcut: 'Every delve here has one room fewer.',
};
export const PLACE_KIND_NAME = { job: 'A short job', den: 'A den', blessing: 'A blessing', cache: 'A find', rumour: 'A rumour', lookout: 'A lookout', lasting: 'A place to rest', shortcut: 'A way through' };

export const RENOWN_RANKS = {
  mugwick: ['Known in the Vale', 'A Friend of the Farms', 'Trusted at the Mill', 'One of the Vale', 'Squire of the Vale'],
  mumblewood: ['Known to the Wood', 'Heard by the Trees', 'Trusted by the Sprites', 'Friend of the Old Wood', 'Warden of the Mumblewood'],
  saltmarrow: ['Known on the Quay', 'Welcome in the Coves', 'Trusted by the Fleet', 'Salt-Sworn', 'Harbour-Master of Saltmarrow'],
  peaks: ['Known in the Passes', 'Welcome at the Bothies', 'Trusted at the Hospice', 'Stone-Sworn', 'Thane of the Peaks'],
  gloamfen: ['Known in the Fen', 'Welcome on the Causeway', 'Trusted by the Fen Folk', 'Bog-Sworn', 'Reeve of Gloamfen'],
  cinder: ['Known at the Wells', 'Welcome at the Fires', 'Trusted by the Caravans', 'Sand-Sworn', 'Warden of the Wastes'],
  underdeep: ['Known in the Deep', 'Welcome at the Lamps', 'Trusted by the Assessors', 'Deep-Sworn', 'Lamp-Bearer of the Underdeep'],
  wyrmspire: ['Known on the Mountain', 'Welcome at the Hostel', 'Trusted by the Clerks', 'Fire-Sworn', 'Creditor of Wyrmspire'],
};

// What each rank gives, the same in every region. {merchant} etc. are filled in by the screens.
export const RENOWN_GIVES = [
  'The travelling merchant\'s wares cost a tenth less while {name} is in {place}.',
  'Rumours: the rare monsters of {place} turn up half again as often.',
  'A second regular: {regular}, with four jobs and a gift at the end.',
  'An emblem for the tavern sign: {emblem}.',
  'The title, and everything in {place} pays a tenth more gold for good.',
];

// Regulars: `beats` are the jobs, in order, taken like a regular's jobs in data/board.js.
export const SECOND_REGULARS = {
  mugwick: { id: 'mr_bunce', name: 'Mr Bunce the beekeeper', beats: [
    { job: 'Moving Mr Bunce\'s hives, very slowly', done: 'The hives are moved. The bees noticed, but were reasonable about it.' },
    { job: 'Taking honey to market for Mr Bunce', done: 'The honey sold. A goblin paid in buttons, and Mr Bunce says buttons are buttons.' },
    { job: 'Fetching Mr Bunce\'s swarm out of the church tower', done: 'The swarm is home. The vicar asks that it not happen during the sermon again.' },
    { job: 'Being thanked by Mr Bunce, at length', done: 'There was no job. There was mead, and a talk on bees that went on into the evening.' },
  ] },
  mumblewood: { id: 'aunt_quillon', name: 'Aunt Quillon the herbalist', beats: [
    { job: 'Gathering moonwort for Aunt Quillon', done: 'The moonwort is gathered by moonlight, which Aunt Quillon insists is the only way.' },
    { job: 'Fetching Aunt Quillon\'s cat down from a talking tree', done: 'The cat is down. The tree has asked for it back.' },
    { job: 'Delivering Aunt Quillon\'s remedies', done: 'Every remedy is delivered. One patient complains of feeling better than expected.' },
    { job: 'Sitting for one of Aunt Quillon\'s tonics', done: 'The tonic tasted of mint and pond. The hero feels very slightly taller.' },
  ] },
  saltmarrow: { id: 'old_ned', name: 'Old Ned the ferryman', beats: [
    { job: 'Bailing out Old Ned\'s ferry', done: 'The ferry floats. Ned says it always did, mostly.' },
    { job: 'Rowing for Old Ned while his arm mends', done: 'The passengers were landed dry, which Ned calls showing off.' },
    { job: 'Finding Old Ned\'s lost oar', done: 'The oar was up a smuggler\'s chimney. Nobody asks how.' },
    { job: 'Taking the last ferry of the night with Old Ned', done: 'There was no job. There were stars, and a story about a mermaid that may be true.' },
  ] },
  peaks: { id: 'brother_halm', name: 'Brother Halm of the hospice', beats: [
    { job: 'Digging out the hospice path for Brother Halm', done: 'The path is clear. The snow is already planning its return.' },
    { job: 'Carrying supplies up to Brother Halm', done: 'The supplies are up. Brother Halm counts them twice and blesses the mule.' },
    { job: 'Finding a lost pilgrim for Brother Halm', done: 'The pilgrim is found, cold, grateful, and certain the dog did all the work.' },
    { job: 'Taking soup with Brother Halm', done: 'There was no job. There was soup, and silence, and it was the best hour of the month.' },
  ] },
  gloamfen: { id: 'sister_moll', name: 'Sister Moll of the fen chapel', beats: [
    { job: 'Ringing the fen chapel bell for Sister Moll', done: 'The bell rang. Three of the dead came to the service and sat at the back.' },
    { job: 'Mending the chapel\'s floating pews', done: 'The pews float level again. The congregation is relieved, and damp.' },
    { job: 'Seeing Sister Moll across the bog', done: 'Sister Moll arrived dry. The hero did not.' },
    { job: 'Hearing Sister Moll\'s blessing', done: 'There was a blessing, a cup of something hot, and a reminder to wipe the boots.' },
  ] },
  cinder: { id: 'mother_sabbek', name: 'Mother Sabbek, caravan master', beats: [
    { job: 'Scouting a route for Mother Sabbek\'s caravan', done: 'The route is good. Mother Sabbek takes a different one, on principle.' },
    { job: 'Guarding Mother Sabbek\'s water carts', done: 'The water arrived. Mother Sabbek counted every drop and found one missing.' },
    { job: 'Haggling for Mother Sabbek in a buried market', done: 'The price is fair. Mother Sabbek calls it robbery and pays it.' },
    { job: 'Riding at the head of Mother Sabbek\'s caravan', done: 'There was no job. There was a place of honour, and a camel with opinions.' },
  ] },
  underdeep: { id: 'grisk', name: 'Grisk, a deep dwarf assessor', beats: [
    { job: 'Carrying Grisk\'s measuring rods', done: 'The rods were carried. Grisk measured everything twice, the hero included.' },
    { job: 'Assessing a mushroom farm with Grisk', done: 'The farm is assessed. The myconids dispute the figures, slowly.' },
    { job: 'Getting Grisk\'s stamp back from a spider', done: 'The stamp is back. The spider had already stamped several things.' },
    { job: 'Being stamped APPROVED by Grisk', done: 'The hero is stamped APPROVED on the back of the hand. It does not wash off.' },
  ] },
  wyrmspire: { id: 'cantor_vell', name: 'Cantor Vell, who sings for the cult', beats: [
    { job: 'Fetching Cantor Vell\'s music from the summit', done: 'The music is fetched, slightly singed. Cantor Vell says it was always like that.' },
    { job: 'Standing guard at Cantor Vell\'s practice', done: 'The practice went well. Two drakes came to listen and left in tears.' },
    { job: 'Finding Cantor Vell a new choir', done: 'There is a new choir. It is mostly clerks, who sing in triplicate.' },
    { job: 'Hearing Cantor Vell sing for the dragon', done: 'The dragon slept through the song, which in Wyrmspire counts as approval.' },
  ] },
};

// The sign's emblems for renown rank 4, by region: an icon in js/ui/icons.js and its name.
export const RENOWN_EMBLEMS = {
  mugwick: { id: 'sheaf', name: 'Wheatsheaf' },
  mumblewood: { id: 'oakleaf', name: 'Oak leaf' },
  saltmarrow: { id: 'anchor', name: 'Anchor' },
  peaks: { id: 'peak', name: 'Mountain' },
  gloamfen: { id: 'bulrush', name: 'Bulrush' },
  cinder: { id: 'scarab', name: 'Scarab' },
  underdeep: { id: 'mushroom', name: 'Mushroom' },
  wyrmspire: { id: 'wyrm', name: 'Dragon' },
};

export const RENOWN_TEXT = {
  rank: 'Renown in {place}: {rank}. {gives}',
  explored: 'Every corner of {place} is on {name}\'s map. The cartographers\' guild sends a form.',
  jobTaken: 'Took a job found while exploring: {quest}. {notice}',
  cache: 'The purse holds {gold} gp.',
};

// The streak (js/streak.js): its tiers, lowest first, and the lines it writes.
export const STREAK_TIERS = ['Warmed up', 'On a roll', 'Hot streak', 'Unstoppable'];
export const STREAK_TEXT = {
  tier: '{tier}: {count} rolls without a natural 1.',
  ended: 'A natural 1 ends a streak of {count} rolls. {name} blames {blame}.',
  saved: 'A natural 1, and the lucky charm takes it. The streak of {count} holds.',
  knocked: 'The knockout ends a streak of {count} rolls as well.',
  blame: ['the dice', 'the light', 'the weather', 'a stone in the boot', 'the bard', 'nobody in particular', 'a sneeze', 'the boots'],
};
