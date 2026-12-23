// Pixel art for the house (js/house.js), drawn in code: the five new rooms and a room still going up, the
// furnishings, the cat, the goose, and the tankards. Nothing to download and nothing to credit.
// Every drawing is made of small rectangles, at two screen pixels to an art pixel, like the heroes in the
// common room (js/ui/common-room.js). `g` is a canvas context and `t` the time in milliseconds.
const LINE = '#2b1a0c';
const rect = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const box = (g, c, x, y, w, h, line = LINE) => { rect(g, line, x, y, w, h); rect(g, c, x + 1, y + 1, w - 2, h - 2); };
const disc = (g, c, cx, cy, rx, ry = rx) => { for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.4) ** 2)))); rect(g, c, cx - w, cy + y, w * 2 + 1, 1); } };
const flame = (g, x, y, t, k = 0) => { const f = Math.sin(t / 110 + k * 2.3) > 0 ? 1 : 0; rect(g, '#f07a2a', x, y - 2 - f, 1, 3 + f); rect(g, '#fff0a0', x, y - 1, 1, 2); };

// ---------- the new rooms: 88 x 103 art pixels, the wall down to 76 ----------
export const WW = 88, WH = 103;
const FLOOR = 76;
function boards(g, a = '#4a3826', b = '#2a2016') {
  rect(g, a, 0, FLOOR, WW, WH - FLOOR);
  for (let y = FLOOR + 8; y < WH; y += 9) rect(g, b, 0, y, WW, 1);
  for (let i = 0; i < 3; i++) rect(g, b, 20 + i * 30, FLOOR + i * 9, 1, 9);
}
function flags(g, a, b) {
  rect(g, a, 0, FLOOR, WW, WH - FLOOR);
  for (let y = 0; y < 3; y++) { rect(g, b, 0, FLOOR + 8 + y * 9, WW, 1); for (let x = 0; x < 5; x++) rect(g, b, 8 + x * 20 + (y % 2) * 10, FLOOR + y * 9, 1, 9); }
}
function post(g) { rect(g, LINE, 0, 0, 5, FLOOR + 2); rect(g, '#6b4a2b', 1, 0, 3, FLOOR + 1); rect(g, '#3a2c1e', 0, 0, WW, 4); rect(g, '#5a4028', 0, 3, WW, 1); }
const skirt = (g, c = '#3a2c1e') => rect(g, c, 0, FLOOR - 4, WW, 4);

// By project id: draw(g, t, art). `art` is only for the gallery: { statue, faces }, small canvases of the
// legends drawn from the game's own sprites.
export const ROOMS = {
  kitchen(g, t) {
    rect(g, '#a08a68', 0, 0, WW, FLOOR);
    for (let y = 40; y < FLOOR; y += 6) for (let x = 5; x < WW; x += 6) rect(g, ((x + y) / 6) % 2 < 1 ? '#c9bfa6' : '#b3a68a', x, y, 5, 5);
    flags(g, '#5d554c', '#463f38'); skirt(g, '#4a3a28');
    // the hood and the range
    for (let i = 0; i < 16; i++) rect(g, i % 4 === 3 ? '#5e3526' : '#7a4632', 42 - i * 0.6, 6 + i, 28 + i * 1.2, 1);
    rect(g, LINE, 31, 22, 50, 2); rect(g, '#8a6038', 31, 21, 50, 1);
    box(g, '#33323a', 32, 48, 48, 34); rect(g, '#55535e', 32, 48, 48, 2);
    box(g, '#1d1c22', 38, 57, 16, 13); box(g, '#1d1c22', 59, 57, 16, 13);
    const glow = 0.5 + 0.5 * Math.sin(t / 260);
    rect(g, glow > 0.5 ? '#ff9a3a' : '#e8702a', 40, 63, 12, 5); rect(g, '#ffd36a', 42, 65, 3, 2); rect(g, '#ffd36a', 48, 64, 2, 3);
    rect(g, '#c9962c', 62, 59, 10, 1); rect(g, '#1d1c22', 34, 82, 4, 3); rect(g, '#1d1c22', 74, 82, 4, 3);
    // pots, and steam
    box(g, '#c0703a', 37, 39, 13, 9); rect(g, '#e8a060', 38, 40, 4, 1); rect(g, LINE, 34, 41, 3, 1);
    box(g, '#5a5a66', 57, 35, 17, 13); rect(g, '#7c7c8a', 58, 36, 5, 2); rect(g, LINE, 55, 38, 2, 2); rect(g, LINE, 74, 38, 2, 2);
    for (let i = 0; i < 4; i++) { const p = ((t / 1800 + i / 4) % 1); g.globalAlpha = 0.45 * (1 - p); rect(g, '#fff', 61 + i * 3 + Math.sin(t / 300 + i) * 2, 33 - p * 14, 2, 3); }
    g.globalAlpha = 1;
    // pans on a rail, a shelf with a loaf and a cheese, onions
    rect(g, LINE, 8, 10, 20, 1);
    for (const [x, c] of [[10, '#c0703a'], [18, '#6a6a76'], [25, '#c0703a']]) { rect(g, LINE, x, 10, 1, 6); disc(g, LINE, x, 19, 3); disc(g, c, x, 19, 2); }
    rect(g, LINE, 7, 38, 22, 3); rect(g, '#8a6038', 7, 38, 22, 1);
    disc(g, '#8a5a2b', 13, 35, 5, 2); disc(g, '#c98a48', 13, 34, 4, 1); box(g, '#e8c04a', 20, 32, 8, 6); rect(g, '#fff0a0', 22, 34, 2, 1);
    for (let i = 0; i < 4; i++) disc(g, i % 2 ? '#c9803a' : '#e0a85a', 9 + (i % 2) * 2, 46 + i * 4, 2);
    // a sack of flour
    disc(g, LINE, 16, 84, 8, 8); disc(g, '#d8c9a4', 16, 84, 7, 7); rect(g, LINE, 13, 75, 7, 2);
    post(g);
  },
  gallery(g, t, s) {
    rect(g, '#5e2630', 0, 0, WW, FLOOR);
    for (let x = 7; x < WW; x += 8) rect(g, '#6d2f39', x, 4, 2, 50);
    rect(g, '#3a2318', 0, 54, WW, 22); rect(g, '#c9962c', 0, 53, WW, 1);
    for (let x = 8; x < WW; x += 16) box(g, '#4a2e1e', x, 57, 12, 14, '#2a180e');
    boards(g, '#5a3a24', '#3a2416'); skirt(g, '#2a180e');
    // a runner on the floor
    rect(g, '#7c2a22', 8, 84, 76, 13); rect(g, '#c9962c', 8, 85, 76, 1); rect(g, '#c9962c', 8, 95, 76, 1);
    // two portraits of the other legends
    for (const [k, face] of (s?.faces ?? []).entries()) { const x = k ? 64 : 9; box(g, '#c9962c', x, 12, 20, 26); rect(g, k ? '#2f4a5a' : '#3f4a2e', x + 3, 15, 14, 20); g.drawImage(face, 25, 14, 14, 20, x + 3, 15, 14, 20); rect(g, '#f0d070', x + 1, 13, 18, 1); }
    // the plinth, the statue, a rope
    box(g, '#9c978c', 29, 78, 32, 14, '#4a453e'); rect(g, '#bdb8ac', 30, 79, 30, 2); box(g, '#c9962c', 39, 84, 12, 4);
    box(g, '#aaa59a', 32, 73, 26, 6, '#4a453e');
    if (s?.statue) g.drawImage(s.statue, 13, 12);
    for (const x of [22, 67]) { rect(g, LINE, x - 1, 80, 3, 16); rect(g, '#f0d070', x, 80, 1, 15); disc(g, '#f0d070', x, 79, 1); rect(g, LINE, x - 2, 95, 5, 2); }
    for (let x = 23; x < 67; x++) { const y = 84 + 7 * (1 - ((x - 44.5) / 22) ** 2); rect(g, '#a8372b', x, y, 1, 2); }
    post(g);
  },
  cellar(g, t) {
    rect(g, '#4b4752', 0, 0, WW, FLOOR);
    for (let y = 4; y < FLOOR; y += 9) for (let x = -6; x < WW; x += 14) { const o = ((y - 4) / 9) % 2 ? 7 : 0; rect(g, '#3a3640', x + o, y, 1, 9); rect(g, '#5a5562', x + o + 2, y + 2, 5, 1); }
    for (let y = 4; y < FLOOR; y += 9) rect(g, '#3a3640', 0, y, WW, 1);
    flags(g, '#47424c', '#322e38');
    // the arch and the stair going down into something violet
    disc(g, '#7a7484', 52, 40, 24, 24); rect(g, '#7a7484', 28, 40, 49, 42); disc(g, '#120c1c', 52, 41, 19, 20); rect(g, '#120c1c', 33, 41, 39, 41);
    const p = 0.55 + 0.25 * Math.sin(t / 700);
    g.globalAlpha = p; disc(g, '#5a3a9a', 52, 52, 15, 16); g.globalAlpha = p * 0.9; disc(g, '#9a6cf0', 52, 54, 9, 10); g.globalAlpha = 1; disc(g, '#e6d8ff', 52, 55, 3, 5);
    for (let i = 0; i < 5; i++) { const w = 37 - i * 5; rect(g, ['#6a6474', '#5a5464', '#4c4656', '#3e3848', '#302a3a'][i], 52 - w / 2, 80 - i * 4, w + 1, 3); }
    for (let i = 0; i < 6; i++) { const q = (t / 4200 + i / 6) % 1; g.globalAlpha = 1 - q; rect(g, '#d9c8ff', 40 + ((i * 11) % 25), 66 - q * 44, 1, 1); }
    g.globalAlpha = p * 0.35; rect(g, '#9a6cf0', 34, 84, 37, 14); g.globalAlpha = 1;
    // a lantern on a bracket, and barrels
    rect(g, LINE, 14, 18, 8, 1); rect(g, LINE, 21, 18, 1, 4); box(g, '#ffcf6a', 18, 22, 7, 9); flame(g, 21, 28, t);
    for (const [x, y] of [[8, 74], [16, 62]]) { box(g, '#6e4a2a', x, y, 14, 16); rect(g, '#8a6038', x + 3, y + 1, 2, 14); rect(g, '#3b2614', x, y + 4, 14, 1); rect(g, '#3b2614', x, y + 11, 14, 1); }
    post(g);
  },
  guest(g, t) {
    rect(g, '#566049', 0, 0, WW, FLOOR); for (let x = 8; x < WW; x += 10) rect(g, '#5f6a51', x, 4, 1, 46);
    rect(g, '#4a3524', 0, 50, WW, 26); rect(g, '#6b4a2b', 0, 49, WW, 1); boards(g); skirt(g);
    // the landing with a door, number four
    rect(g, LINE, 56, 34, 32, 3); rect(g, '#8a6038', 56, 34, 32, 1); box(g, '#7a5230', 66, 8, 16, 27); box(g, '#684526', 68, 11, 12, 9, '#4a2e16'); rect(g, '#f0d070', 78, 23, 1, 2);
    rect(g, '#f0d070', 73, 21, 1, 3); rect(g, '#f0d070', 75, 21, 1, 5); rect(g, '#f0d070', 73, 23, 3, 1);
    // the stair, with a red runner
    for (let i = 0; i < 9; i++) { const x = 14 + i * 5, y = 78 - i * 5; rect(g, LINE, x, y, 5 + (8 - i) * 0, FLOOR + 6 - y); rect(g, '#5a3e26', x, y + 1, 5, FLOOR + 5 - y); rect(g, '#a07040', x, y, 6, 1); rect(g, '#a8372b', x + 1, y, 4, 2); }
    for (let i = 0; i < 9; i++) { const x = 15 + i * 5, y = 78 - i * 5; rect(g, '#2b1a0c', x, y - 14, 1, 14); }
    for (let i = 0; i < 46; i++) rect(g, i % 9 < 1 ? '#c99a5a' : '#8a6038', 14 + i, 64 - i, 2, 2);
    disc(g, '#c9962c', 14, 63, 2); rect(g, LINE, 13, 65, 3, 15); rect(g, '#8a6038', 14, 65, 1, 14);
    // the key rack, and a lamp
    box(g, '#7a5636', 9, 14, 24, 13); for (let i = 0; i < 4; i++) { rect(g, '#f0d070', 13 + i * 5, 18, 2, 2); rect(g, '#f0d070', 13 + i * 5, 20, 1, 4); }
    rect(g, LINE, 46, 10, 1, 6); box(g, '#ffe0a0', 43, 16, 7, 7); flame(g, 46, 21, t, 2);
    // somebody's boots, left out to be cleaned
    box(g, '#5a3a24', 70, 84, 4, 7); rect(g, LINE, 70, 90, 7, 2); box(g, '#5a3a24', 77, 85, 4, 7); rect(g, LINE, 77, 91, 7, 2);
    post(g);
  },
  observatory(g, t) {
    rect(g, '#3a3f60', 0, 0, WW, FLOOR); for (let y = 10; y < FLOOR; y += 12) rect(g, '#434970', 0, y, WW, 1); boards(g, '#46385a', '#2e2440'); skirt(g, '#262a44');
    // the great window
    disc(g, '#c9962c', 55, 32, 28, 28); rect(g, '#c9962c', 27, 32, 57, 30); disc(g, '#10142c', 55, 32, 25, 25); rect(g, '#10142c', 30, 32, 51, 27); rect(g, '#1c2450', 30, 48, 51, 11);
    for (let i = 0; i < 22; i++) { const x = 32 + ((i * 17) % 47), y = 14 + ((i * 23) % 40); if (Math.sin(t / 500 + i * 1.9) > -0.5) rect(g, i % 5 ? '#fff' : '#ffe9a0', x, y); }
    disc(g, '#f4f0d8', 68, 22, 6); disc(g, '#dcd6b4', 70, 21, 2); rect(g, '#dcd6b4', 65, 25, 2, 1);
    const s = (t / 5000) % 1; if (s < 0.16) for (let i = 0; i < 6; i++) { g.globalAlpha = 1 - i / 6; rect(g, '#fff', 34 + s * 150 + i * -1.4, 14 + s * 70 - i); } g.globalAlpha = 1;
    rect(g, '#c9962c', 54, 7, 2, 53); rect(g, '#c9962c', 30, 38, 51, 1);
    // the telescope
    for (let i = 0; i < 34; i++) { const x = 28 + i, y = 72 - i * 0.75, h = i < 10 ? 5 : i < 22 ? 7 : 9; rect(g, LINE, x, y - h / 2 - 1, 1, h + 2); rect(g, '#d9a441', x, y - h / 2, 1, h); rect(g, '#fbe08a', x, y - h / 2 + 1, 1, 1); if (i === 10 || i === 22 || i === 33) rect(g, '#8a5a1a', x, y - h / 2, 1, h); }
    for (let i = 0; i < 26; i++) { rect(g, '#5a3a24', 45 - i * 0.45, 64 + i, 2, 1); rect(g, '#5a3a24', 45 + i * 0.45, 64 + i, 2, 1); rect(g, '#6b4a2b', 45, 64 + i, 2, 1); } disc(g, '#8a5a1a', 46, 63, 3);
    // a chart on the wall and a stack of books
    box(g, '#e8dcb8', 8, 18, 16, 20); for (const [x, y] of [[11, 22], [15, 25], [19, 23], [17, 31], [12, 33]]) rect(g, '#3a3f60', x, y, 2, 2); rect(g, '#8a7a5a', 12, 23, 4, 1); rect(g, '#8a7a5a', 17, 26, 1, 5);
    box(g, '#8a2f24', 8, 86, 18, 5); box(g, '#2f6d72', 10, 82, 15, 5); box(g, '#c9962c', 9, 78, 14, 5);
    post(g);
  },
};
// A room still going up: raw timber, courses of brick as high as the money, a ladder, and dust.
export function drawSite(g, t, share) {
  rect(g, '#241b14', 0, 0, WW, FLOOR); for (let i = 0; i < 9; i++) rect(g, '#fff6d8', (i * 19 + 9) % 84, (i * 13 + 8) % 40);
  boards(g, '#3f3022', '#241a12');
  const top = Math.round(FLOOR - 6 - share * 60);
  for (let y = FLOOR - 5; y > top; y -= 5) { const o = ((FLOOR - y) / 5) % 2 ? 0 : 5; for (let x = 3 - o; x < WW; x += 11) { rect(g, '#4a2a1c', x, y, 11, 5); rect(g, (x * 7 + y) % 3 ? '#8a5038' : '#7a4632', x, y, 10, 4); } }
  for (const x of [8, 45, 82]) { rect(g, LINE, x - 1, 6, 4, FLOOR + 8); rect(g, '#a07a48', x, 6, 2, FLOOR + 7); }
  for (const y of [22, 50]) { rect(g, LINE, 4, y - 1, 82, 4); rect(g, '#b88a52', 4, y, 82, 2); }
  for (let i = 0; i < 38; i++) { rect(g, '#7a5a34', 9 + i, 21 - (i * 14) / 38 + 0, 1, 1); }
  rect(g, LINE, 58, 22, 1, 62); rect(g, LINE, 67, 22, 1, 62); for (let y = 26; y < 84; y += 6) rect(g, '#d0a060', 58, y, 10, 1); rect(g, '#d0a060', 59, 22, 1, 62); rect(g, '#d0a060', 66, 22, 1, 62);
  rect(g, LINE, 28, 2, 1, 26 + Math.round(Math.sin(t / 900) * 3)); const by = 28 + Math.round(Math.sin(t / 900) * 3); box(g, '#8a8f98', 24, by, 9, 8);
  box(g, '#7a4632', 14, 86, 11, 5); box(g, '#8a5038', 25, 86, 11, 5); box(g, '#8a5038', 19, 81, 11, 5);
  post(g);
}

// ---------- the furnishings ----------
// By place in the room, then by piece; w and h are art pixels. Where each stands is in css/screens.css (.at-*).
const hide = (g) => { for (let y = 0; y < 13; y++) { const w = 21 + Math.round(4 * Math.sin(y * 0.9)); rect(g, LINE, 34 - w - 1, y + 1, w * 2 + 2, 1); rect(g, y % 3 ? '#4f8a4a' : '#3f7440', 34 - w, y + 1, w * 2, 1); } };
export const FURNISH = {
  floor: { w: 68, h: 16, draw: [
    (g) => { const c = ['#a8372b', '#d9b45a', '#4f7a8a', '#e8dcc0', '#6b4a8a', '#7a8f4a']; for (let y = 0; y < 13; y++) { const i = Math.round((12 - y) * 0.6); for (let x = i; x < 68 - i; x++) rect(g, y === 0 || y === 12 ? LINE : c[Math.floor((x - i) / ((68 - 2 * i) / 12)) % 6], x, y + 2); } },
    (g) => { for (let y = 0; y < 14; y++) { const i = Math.round((13 - y) * 0.6); rect(g, LINE, i, y + 1, 68 - 2 * i, 1); if (y && y < 13) { rect(g, '#d9c08a', i + 1, y + 1, 66 - 2 * i, 1); if (y > 1 && y < 12) rect(g, '#2f5a7a', i + 3, y + 1, 62 - 2 * i, 1); const d = 5 - Math.abs(y - 6.5); for (const cx of [18, 34, 50]) if (d > 0) { rect(g, '#e8dcc0', cx - d * 1.4, y + 1, d * 2.8, 1); if (d > 2) rect(g, '#a8372b', cx - (d - 2) * 1.4, y + 1, (d - 2) * 2.8, 1); } } } },
    (g) => { hide(g); for (let i = 0; i < 7; i++) rect(g, '#d9b45a', 17 + i * 5, 6 + (i % 2), 3, 2); rect(g, LINE, 56, 4, 11, 9); rect(g, '#5f9a56', 57, 5, 9, 7); rect(g, '#fff0a0', 61, 6, 2, 2); rect(g, LINE, 62, 7); rect(g, '#e8dcc0', 58, 2, 1, 3); rect(g, '#e8dcc0', 63, 2, 1, 3); rect(g, LINE, 2, 7, 11, 2); rect(g, '#4f8a4a', 3, 7, 10, 1); for (const [x, y] of [[13, 0], [50, 0], [13, 14], [50, 14]]) rect(g, '#3f7440', x, y, 5, 2); },
  ] },
  ceiling: { w: 40, h: 30, draw: [
    (g, t) => { rect(g, LINE, 20, 0, 1, 12); for (let i = 0; i < 12; i++) { rect(g, LINE, 20 - i, 6 + i * 0.7); rect(g, LINE, 20 + i, 6 + i * 0.7); } disc(g, LINE, 20, 18, 16, 4); disc(g, '#8a6038', 20, 18, 15, 3); disc(g, '#3a2616', 20, 18, 11, 1); for (const [i, x] of [6, 14, 26, 34].entries()) { rect(g, '#f3ead2', x, 13, 2, 4); flame(g, x, 13, t, i); } },
    (g, t) => { rect(g, '#1d1c22', 20, 0, 1, 25); disc(g, '#1d1c22', 20, 9, 9, 1); disc(g, '#1d1c22', 20, 20, 17, 2); disc(g, '#4a4a56', 20, 19, 15, 1); rect(g, '#1d1c22', 18, 24, 5, 4); for (const [i, x] of [12, 28].entries()) { rect(g, '#f3ead2', x, 5, 2, 4); flame(g, x, 5, t, i); } for (const [i, x] of [3, 11, 19, 28, 36].entries()) { rect(g, '#f3ead2', x, 14, 2, 5); flame(g, x, 14, t, i + 2); } },
    (g, t) => { rect(g, '#c9962c', 20, 0, 1, 6); disc(g, '#8a5a1a', 20, 7, 6, 2); disc(g, '#f0d070', 20, 6, 5, 1); disc(g, '#8a5a1a', 20, 16, 18, 3); disc(g, '#f0d070', 20, 15, 17, 2); for (const [i, x] of [3, 10, 17, 24, 30, 37].entries()) { rect(g, '#fff', x, 9, 1, 5); flame(g, x, 9, t, i); } for (let i = 0; i < 12; i++) { const x = 4 + i * 3, h = 5 + Math.round(4 * Math.sin((i / 11) * Math.PI)); rect(g, i % 2 ? '#cfe8f4' : '#eaf6fb', x, 18, 1, h); if (Math.sin(t / 240 + i * 1.7) > 0.75) { rect(g, '#fff', x - 1, 17 + h, 3, 1); rect(g, '#fff', x, 16 + h, 1, 3); } } },
  ] },
  window: { w: 50, h: 30, draw: [
    (g) => { rect(g, LINE, 1, 1, 48, 2); rect(g, '#8a6038', 1, 1, 48, 1); for (const [x, d] of [[3, 1], [38, -1]]) for (let y = 3; y < 28; y++) { rect(g, LINE, x, y, 9, 1); rect(g, '#b89a68', x + 1, y, 7, 1); rect(g, '#9a7f50', x + 3, y, 1, 1); rect(g, '#9a7f50', x + 6, y, 1, 1); if (y === 27) rect(g, LINE, x, y, 9, 1); } box(g, '#7a8f4a', 4, 18, 5, 5); },
    (g) => { box(g, '#8a2024', 0, 0, 50, 7); rect(g, '#f0d070', 1, 5, 48, 1); for (let x = 2; x < 49; x += 4) rect(g, '#f0d070', x, 7, 1, 2); for (const left of [true, false]) for (let y = 7; y < 29; y++) { const w = y < 19 ? 12 - Math.round((y - 7) * 0.5) : 6 + Math.round((y - 19) * 0.45); const x = left ? 1 : 49 - w; rect(g, LINE, x, y, w, 1); rect(g, '#a02a2c', x + 1, y, w - 2, 1); rect(g, '#7a1a20', x + 3, y, 1, 1); if (y === 19) rect(g, '#f0d070', x, y, w, 2); } },
    (g, t) => { box(g, '#2f2318', 5, 2, 40, 25); const c = ['#3a7ab0', '#d9a441', '#a8372b', '#4f8a5a', '#7a5ab0']; for (let y = 0; y < 23; y++) for (let x = 0; x < 38; x++) rect(g, c[(Math.floor((x + y) / 7) + Math.floor((x - y + 40) / 7)) % 5], x + 6, y + 3); g.globalAlpha = 0.14 + 0.08 * Math.sin(t / 900); rect(g, '#fff', 6, 3, 38, 23); g.globalAlpha = 1; for (const x of [15, 25, 34]) rect(g, '#2f2318', x, 3, 1, 23); rect(g, '#2f2318', 6, 14, 38, 1);
      // the griffin, slightly off true
      disc(g, '#2f2318', 25, 15, 9, 9); disc(g, '#ffe9a0', 25, 15, 8, 8); rect(g, '#8a5a1a', 20, 14, 9, 4); rect(g, '#8a5a1a', 27, 10, 4, 5); rect(g, '#c9962c', 31, 12, 2, 1); rect(g, '#8a5a1a', 20, 18, 2, 4); rect(g, '#8a5a1a', 26, 18, 2, 3); rect(g, '#8a5a1a', 19, 9, 6, 2); rect(g, '#8a5a1a', 20, 11, 5, 3); rect(g, '#8a5a1a', 17, 15, 3, 1); rect(g, '#fff', 29, 11); },
  ] },
  wall: { w: 40, h: 36, draw: [
    (g) => { disc(g, LINE, 20, 18, 14); for (const [r, c] of [[13, '#2b2118'], [11, '#e8dcc0'], [8, '#a8372b'], [5, '#e8dcc0'], [2, '#241b14']]) disc(g, c, 20, 18, r); for (const [x, y, c] of [[11, 12, '#4f8a5a'], [27, 23, '#3a7ab0'], [34, 7, '#a8372b']]) { rect(g, '#d8d8d8', x, y, 4, 1); rect(g, c, x + 4, y - 1, 3, 3); } },
    (g) => { box(g, '#c9962c', 3, 1, 34, 34); rect(g, '#f0d070', 4, 2, 32, 1); box(g, '#4a6a7a', 7, 5, 26, 26, '#8a5a1a'); rect(g, '#5a7a3a', 8, 23, 24, 7); disc(g, '#f4f1e6', 18, 21, 7, 5); disc(g, '#dcd8c8', 16, 22, 4, 2); rect(g, '#f4f1e6', 23, 10, 3, 10); disc(g, '#f4f1e6', 25, 10, 3, 2); rect(g, '#f08a2a', 28, 10, 3, 2); rect(g, LINE, 26, 9); rect(g, '#f08a2a', 17, 26, 1, 3); rect(g, '#f08a2a', 21, 26, 1, 3); box(g, '#f0d070', 14, 32, 12, 3); },
    (g) => { rect(g, LINE, 0, 1, 40, 2); rect(g, '#c9962c', 0, 1, 2, 2); rect(g, '#c9962c', 38, 1, 2, 2); box(g, '#274430', 3, 3, 34, 29); rect(g, '#c9962c', 5, 5, 30, 1); rect(g, '#c9962c', 5, 28, 30, 1); rect(g, '#c9962c', 5, 5, 1, 24); rect(g, '#c9962c', 34, 5, 1, 24); for (const x of [9, 29]) { rect(g, '#7a5230', x, 15, 2, 12); disc(g, '#5f8a4a', x + 1, 12, 4, 5); disc(g, '#7aa85a', x, 11, 2, 2); } disc(g, '#d94a2a', 20, 20, 4, 5); disc(g, '#d94a2a', 22, 11, 2, 2); rect(g, '#ffe58a', 23, 11); for (let i = 0; i < 5; i++) { rect(g, '#f08a4a', 15 - i * 0.6, 13 + i, 3, 1); rect(g, '#f08a4a', 23 + i * 0.6, 13 + i, 3, 1); } rect(g, '#d94a2a', 16, 25, 9, 1); for (let x = 4; x < 37; x += 2) rect(g, '#c9962c', x, 32, 1, 3); },
  ] },
  fireside: { w: 26, h: 32, draw: [
    (g) => { disc(g, LINE, 13, 21, 9, 3); disc(g, '#a07040', 13, 20, 8, 2); disc(g, '#b88a52', 12, 19, 5, 1); rect(g, LINE, 6, 23, 2, 8); rect(g, LINE, 18, 23, 2, 6); rect(g, LINE, 12, 24, 2, 8); },
    (g) => { box(g, '#2f5a3c', 4, 2, 18, 20); rect(g, '#3f7450', 6, 4, 14, 3); box(g, '#2f5a3c', 1, 8, 6, 18); box(g, '#2f5a3c', 19, 8, 6, 18); box(g, '#4a8460', 6, 17, 14, 6); rect(g, '#264a30', 9, 9, 1, 1); rect(g, '#264a30', 13, 9, 1, 1); rect(g, '#264a30', 17, 9, 1, 1); rect(g, '#264a30', 11, 13, 1, 1); rect(g, '#264a30', 15, 13, 1, 1); box(g, '#2f5a3c', 5, 22, 16, 6); rect(g, '#6b4a2b', 3, 26, 2, 5); rect(g, '#6b4a2b', 21, 26, 2, 5); },
    (g, t) => { box(g, '#c9962c', 4, 3, 18, 24, '#5a3a10'); rect(g, '#f0d070', 5, 4, 16, 1); box(g, '#5a2a6a', 7, 7, 12, 13, '#8a5a1a'); for (const [x, c] of [[4, '#a8372b'], [12, '#4fb0c0'], [20, '#a8372b']]) { rect(g, '#5a3a10', x - 1, 0, 4, 4); rect(g, c, x, 1, 2, 2); } box(g, '#c9962c', 1, 14, 5, 13, '#5a3a10'); box(g, '#c9962c', 20, 14, 5, 13, '#5a3a10'); box(g, '#7a3f8a', 5, 18, 16, 5, '#3a1a4a'); rect(g, '#8a5a1a', 5, 24, 16, 5); rect(g, '#5a3a10', 3, 28, 3, 4); rect(g, '#5a3a10', 20, 28, 3, 4); if (Math.sin(t / 500) > 0.8) { rect(g, '#fff', 12, 0, 2, 4); rect(g, '#fff', 11, 1, 4, 2); } },
  ] },
  cat: { w: 34, h: 28, draw: [
    (g, t) => { box(g, '#8a5a6a', 4, 21, 26, 6); rect(g, '#a87a8a', 5, 22, 24, 1); rect(g, '#d9c08a', 9, 22, 1, 4); rect(g, '#d9c08a', 24, 22, 1, 4); drawCat(g, 6, 11, t); },
    (g, t) => { disc(g, LINE, 17, 22, 16, 5); disc(g, '#8a2024', 17, 22, 15, 4); disc(g, '#b03a3c', 17, 20, 12, 2); rect(g, '#f0d070', 1, 24, 2, 3); rect(g, '#f0d070', 31, 24, 2, 3); drawCat(g, 6, 9, t); },
    (g, t) => { for (const x of [1, 31]) { rect(g, LINE, x - 1, 1, 4, 26); rect(g, '#8a6038', x, 1, 2, 25); disc(g, '#c9962c', x, 1, 1); } box(g, '#2f4f7a', 0, 3, 34, 6); for (let x = 1; x < 33; x += 4) rect(g, '#f0d070', x, 8, 2, 2); box(g, '#8a6038', 1, 21, 32, 6); box(g, '#e8dcc0', 3, 18, 28, 4); box(g, '#fff', 4, 15, 8, 4); drawCat(g, 7, 8, t); },
  ] },
};
function drawCat(g, x, y, t) {
  const b = Math.sin(t / 900) > 0 ? 0 : 1; // breathing
  disc(g, LINE, x + 12, y + 7, 10, 5 - b); disc(g, '#d98a3a', x + 12, y + 7 + (b ? 0 : 0), 9, 4 - b);
  for (const i of [8, 12, 16]) rect(g, '#a8602a', x + i, y + 3 + b, 1, 4);
  disc(g, LINE, x + 4, y + 7, 4, 4); disc(g, '#e8a050', x + 4, y + 7, 3, 3); rect(g, LINE, x + 1, y + 2, 2, 2); rect(g, LINE, x + 6, y + 2, 2, 2); rect(g, '#e8a050', x + 1, y + 3, 2, 1); rect(g, '#e8a050', x + 6, y + 3, 2, 1);
  rect(g, LINE, x + 2, y + 7, 2, 1); rect(g, LINE, x + 6, y + 7, 1, 1); rect(g, '#f4c0a0', x + 4, y + 8); rect(g, LINE, x + 8, y + 11, 14, 2); rect(g, '#d98a3a', x + 9, y + 11, 12, 1); rect(g, '#fff', x + 20, y + 11, 1, 1);
}
// The goose, let in after enough rounds. Faces right; the page mirrors it to face left.
export function drawGoose(g, step, honk) {
  g.clearRect(0, 0, 26, 24); const l = step % 2;
  disc(g, LINE, 10, 14, 9, 6); disc(g, '#f4f1e6', 10, 14, 8, 5); disc(g, '#d8d3c0', 8, 14, 5, 2); rect(g, LINE, 0, 10, 3, 3); rect(g, '#f4f1e6', 1, 11, 3, 2);
  rect(g, LINE, 15, 3, 5, 11); rect(g, '#f4f1e6', 16, 4, 3, 11); disc(g, LINE, 18, 4, 4, 3); disc(g, '#f4f1e6', 18, 4, 3, 2); rect(g, LINE, 19, 3);
  rect(g, '#f08a2a', 21, 4, 4, 1); rect(g, '#d06a1a', 21, honk ? 6 : 5, 4, 1);
  rect(g, '#f08a2a', 8 + l * 2, 20, 1, 3); rect(g, '#f08a2a', 12 - l * 2, 20, 1, 3); rect(g, '#f08a2a', 8 + l * 2, 22, 3, 1); rect(g, '#f08a2a', 12 - l * 2, 22, 3, 1);
}
// A tankard on the rail over the bar, pewter or gold, and one raised in a toast.
export function drawMug(g, x, y, gold) { box(g, gold ? '#f0d070' : '#b8bcc4', x, y, 6, 7); rect(g, LINE, x + 6, y + 1, 2, 1); rect(g, LINE, x + 7, y + 2, 1, 3); rect(g, LINE, x + 6, y + 5, 2, 1); rect(g, gold ? '#fff6c8' : '#e6e9ee', x + 1, y + 1, 1, 5); }
export function drawToast(g) { g.clearRect(0, 0, 12, 13); box(g, '#c98a2a', 1, 4, 8, 9); rect(g, '#e8b04a', 2, 5, 2, 7); rect(g, LINE, 9, 6, 2, 1); rect(g, LINE, 10, 7, 1, 3); rect(g, LINE, 9, 10, 2, 1); rect(g, '#fff', 1, 2, 8, 3); rect(g, '#fff', 2, 1, 3, 1); rect(g, '#fff', 6, 1, 2, 1); }

// A legend's standing picture (a 64 x 64 canvas) turned to stone, for the plinth in the gallery.
export function inStone(picture) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.drawImage(picture, 0, 0);
  g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'screen'; g.fillStyle = '#3c3e3a'; g.fillRect(0, 0, 64, 64);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(picture, 0, 0);
  return c;
}
