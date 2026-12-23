// The house (after the two-week curve): what the tavern itself can be made into with a great deal of gold.
// The five projects of the building fund, the furnishings, and the rounds bought at the bar. The numbers
// (prices, shares, hours, floors) are HOUSE in js/rules.js, the rules are in js/house.js, and the drawings
// are in js/ui/house-art.js. Voice: a dry chronicler; no exclamation marks. {name}, {work}, {gold}, {dish},
// {count}, and {what} are filled in by the game.

// The projects, in the order they are offered. `stages` are said while it is a quarter, half, three quarters
// built; `done` is the Chronicle line when it opens.
export const WORKS = [
  { id: 'kitchen', name: 'The kitchen', icon: 'flame',
    does: 'A hot meal once a day of adventuring: 10% less damage taken for 4 hours.',
    stages: ['Arguing about where the door goes', 'Walls, mostly', 'A chimney that draws', 'Waiting on the cook'],
    done: 'The kitchen opens at The Wobbly Griffin. The stew of the day is, for the first time, from the day.' },
  { id: 'gallery', name: 'The gallery', icon: 'frame',
    does: 'A statue of a legend of your choosing, and the others in oils. For show, and very good at it.',
    stages: ['Measuring the wall, twice', 'Plaster, drying', 'Frames, and nothing in them', 'A plinth, and opinions about who goes on it'],
    done: 'The gallery opens at The Wobbly Griffin. The regulars walk through it slowly, with their hands behind their backs.' },
  { id: 'cellar', name: 'The deep cellar', icon: 'vortex',
    does: 'A run into the Planar Rifts may start at floor 5, 10, or 15, for more XP and gold on every floor.',
    stages: ['Digging', 'Digging, with a lantern', 'A staircase that goes further than planned', 'Fitting a door, from this side'],
    done: 'The deep cellar is finished. The barkeep has asked that nobody count the steps aloud.' },
  { id: 'guest', name: 'The guest wing', icon: 'bed',
    does: 'Room for a fourth hero at the tavern.',
    stages: ['A drawing on the back of a bill', 'Walls, with holes for windows', 'A staircase, one step short', 'Beds, and a dispute about pillows'],
    done: 'The guest wing opens at The Wobbly Griffin. There are four keys on the rack, and three of them fit.' },
  { id: 'observatory', name: 'The observatory', icon: 'star',
    does: 'See tomorrow\'s happenings, bounties, and Rift rule, and change one of the three each day.',
    stages: ['A very long ladder', 'A round wall, nearly round', 'A dome, on its side in the yard', 'Polishing the glass'],
    done: 'The observatory opens at The Wobbly Griffin. Tomorrow turns out to be mostly weather.' },
];
export const WORK_BY_ID = Object.fromEntries(WORKS.map((w) => [w.id, w]));

// The dish of the day, by the calendar: on the kitchen's card, and in the line each hot meal writes.
export const DISHES = [
  'mutton pie, with the crust on the outside',
  'marsh eel, which was given every chance',
  'dumplings of a serious size',
  'Mumblewood mushrooms, the sort that stay still',
  'a goose-egg omelette, which the goose has not been told about',
  'pease pudding, hot, by popular demand',
  'the good cheese, and an explanation of what happened to the bad one',
];

export const HOUSE_TEXT = {
  begun: 'Work begins on {work}. The barkeep has bought a pencil.',
  meal: 'A hot meal from the tavern kitchen: {dish}.',
  left: '{name} leaves {gold} gp to The Wobbly Griffin. The barkeep counts it twice, and then once more for the pleasure of it.',
  evening: 'The purse of {name} buys {count} for the house. It is a long evening.',
  changed: 'The great lens is turned a little to the left, and tomorrow\'s {what} is no longer what it was going to be.',
  what: { news: 'news', board: 'notice board', rift: 'Rift rule' },
};

// The furnishings: six places in the common room, three pieces for each, at the three prices in HOUSE.furnishings.
// For looks only. `put` is where the piece goes, for the Chronicle line.
export const SPOTS = [
  { id: 'floor', name: 'Floor', icon: 'board', put: 'for the floor', picks: [
    { name: 'A rag rug', about: 'Made from the shirts of regulars, some of them asked.' },
    { name: 'A Saltmarrow rug', about: 'Woven on the coast. It is only damp when it rains there.' },
    { name: 'A dragonskin rug, imitation', about: 'The label says imitation twice, in case a dragon reads it.' } ] },
  { id: 'ceiling', name: 'Ceiling', icon: 'lantern', put: 'for the ceiling', picks: [
    { name: 'A cartwheel with candles', about: 'The cart has been informed.' },
    { name: 'An iron chandelier', about: 'Two tiers. The barkeep stands to one side of it.' },
    { name: 'A crystal chandelier', about: 'From a palace that was closing down, or is now.' } ] },
  { id: 'window', name: 'Window', icon: 'eye', put: 'for the window', picks: [
    { name: 'Sacking, hemmed', about: 'Keeps out the draught and most of the light.' },
    { name: 'Red velvet curtains', about: 'They were a stage once. They still expect applause.' },
    { name: 'A stained-glass griffin', about: 'It was fitted level. The griffin was not.' } ] },
  { id: 'wall', name: 'Wall', icon: 'frame', put: 'for the wall', picks: [
    { name: 'A dartboard', about: 'The wall around it is the older of the two targets.' },
    { name: 'The Goose, in oils', about: 'The painter has captured the likeness and left the Vale.' },
    { name: 'The Mumblewood tapestry', about: 'Forty weavers, nine years, and one tree that is upside down.' } ] },
  { id: 'fireside', name: 'Fireside', icon: 'flame', put: 'by the fire', picks: [
    { name: 'A three-legged stool', about: 'Two of the legs agree.' },
    { name: 'The good armchair', about: 'Nobody has said whose it is. Everybody knows.' },
    { name: 'The Under-King\'s third-best throne', about: 'It came with a cushion, a curse, and a receipt for one of them.' } ] },
  { id: 'cat', name: 'The cat', icon: 'heart', put: 'for the cat', picks: [
    { name: 'A folded blanket', about: 'The cat comes out from under the stairs to look at it, and stays.' },
    { name: 'A velvet cushion', about: 'Bought for the bench. The cat has made other arrangements.' },
    { name: 'A four-poster bed', about: 'Full size, for a cat. The cleric has asked about it, for a friend.' } ] },
];
export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
export const SPOT_EMPTY = 'Nothing here yet.';
export const CAT_HIDING = 'The cat is under the stairs. It has been offered nothing worth coming out for.';

// What comes of buying rounds: `id` matches HOUSE.gifts (js/rules.js), which says after how many.
export const ROUND_GIFTS = [
  { id: 'known', icon: 'people', name: 'The regulars learn your name', does: 'New talk at the bar.' },
  { id: 'tankard', icon: 'mug', name: 'A tankard over the bar', does: 'And another for every fifth round after it.' },
  { id: 'motto', icon: 'board', name: 'A new line for the sign', does: '"The next one is on the house".' },
  { id: 'goose', icon: 'flag', name: 'The goose is let in', does: 'On probation.' },
  { id: 'title', icon: 'medal', name: 'Friend of the House', does: 'A title for every hero of the tavern.' },
  { id: 'brass', icon: 'crown', name: 'The barkeep buys one back', does: 'A brass top for the bar, engraved with the date.' },
];
export const ROUND_TOASTS = [
  '{name} buys a round. The room drinks to {name}, and then, for fairness, to the barkeep.',
  '{name} buys a round. Somebody proposes a toast to absent friends, two of whom are at the bar.',
  '{name} buys a round. A farmer drinks to the goose, quietly, facing away from the window.',
  '{name} buys a round. The cleric has the small one, twice.',
  '{name} buys a round. The bard adds a verse. It is about the round.',
  '{name} buys a round. The barkeep rings the bell, having waited years for a reason.',
  '{name} buys a round. Two dwarves toast each other until neither can remember who started.',
];
// Overheard at the bar once a round has been bought. {name} is the hero who is out.
export const BAR_TALK_KNOWN = [
  'Three people say good evening to {name} before the door has shut.',
  'Somebody has kept a seat for {name}. Somebody else is in it, keeping it warm.',
  'The barkeep starts pouring when {name} is still in the yard.',
  'A stranger asks who {name} is, and is told, at length, by six people at once.',
];
// And once the goose is in.
export const BAR_TALK_GOOSE = [
  'The goose has a stool. Nobody gave it the stool.',
  'The goose is on probation. So far it has been the best-behaved thing at the bar, which is being held against the bar.',
];
