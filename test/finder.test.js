'use strict';
// The word finder: a picture goes in, exact boxes come out.
const test = require('node:test'), assert = require('node:assert/strict');
const { load, seeded } = require('./load.js'), { Picture } = require('./picture.js');
const g = load(1), BLUE = [40, 90, 200], GREY = [225, 228, 235];

// all boxes, from top left to bottom right, as plain objects
const plain = list =>
  [...list].map(({ x, y, w, h, kind }) => ({ x, y, w, h, kind })).sort((a, b) => a.y - b.y || a.x - b.x);
function find(p) {
  const work = g.findShapes(p.data, p.w, p.h); let r, pauses = 0;
  while (!(r = work.next()).done) pauses++;
  return Object.assign(plain(r.value), { pauses });
}
const boxes = found => [...found];

test('two words in a line are two boxes, exact to the pixel', () => {
  const p = new Picture(300, 200), words = [p.word(20, 40, 5), p.word(20 + 5 * 10 + 4, 40, 3), p.word(20, 70, 7)];
  assert.deepEqual(boxes(find(p)), words);
});

test('light text on a dark window is found as well', () => {
  const p = new Picture(300, 200, [24, 26, 32]);
  const words = [p.word(33, 21, 4, [230, 230, 230]), p.word(33, 61, 9, [90, 200, 120])];
  assert.deepEqual(boxes(find(p)), words);
});

test('two panels of different colour: words on both sides, and the seam between them is not ink', () => {
  const p = new Picture(400, 200).rect(150, 0, 250, 200, [36, 41, 47]);
  const words = [p.word(20, 50, 6), p.word(171, 50, 6, [240, 240, 240])];
  assert.deepEqual(boxes(find(p)), words);
});

test('dirt, thin lines and frames are not words', () => {
  const p = new Picture(500, 300);
  p.rect(10, 10, 3, 3, BLUE); p.rect(40, 30, 30, 5, BLUE); p.rect(100, 20, 6, 20, BLUE);
  p.rect(0, 100, 500, 1, BLUE); p.rect(250, 0, 1, 300, BLUE);
  p.rect(30, 150, 180, 1, BLUE).rect(30, 250, 180, 1, BLUE).rect(30, 150, 1, 100, BLUE).rect(210, 150, 1, 101, BLUE);
  assert.deepEqual(boxes(find(p)), []);
});

test('noise as in a photo or a video does not hide the words', () => {
  const p = new Picture(300, 200, GREY), words = [p.word(20, 40, 5), p.word(120, 130, 8)];
  assert.deepEqual(boxes(find(p.noise(seeded(3), 12))), words);
});

test('icons in one flat colour are found at every size and place', () => {
  const missed = [];
  for (const size of [20, 24, 32, 36, 44, 48, 56, 64, 80, 96])
    for (const at of [64, 69, 75, 80, 86, 95]) {
      const p = new Picture(320, 320, GREY).rect(at, at + 3, size, size, BLUE), found = boxes(find(p));
      const right = [{ x: at, y: at + 3, w: size, h: size, kind: 'icon' }];
      if (JSON.stringify(found) !== JSON.stringify(right)) missed.push(`${size} px at ${at}`);
    }
  assert.deepEqual(missed, []);
});

test('an icon with a white letter in it is one thing', () => {
  const p = new Picture(320, 200, GREY).rect(96, 60, 48, 48, BLUE); p.word(110, 78, 2, [255, 255, 255]);
  assert.deepEqual(boxes(find(p)), [{ x: 96, y: 60, w: 48, h: 48, kind: 'icon' }]);
});

test('the closed parts of a letter in an icon belong to the icon', () => {
  const p = new Picture(320, 200, GREY).rect(96, 60, 48, 48, BLUE);
  p.rect(106, 70, 28, 28, [255, 255, 255]).rect(112, 76, 16, 16, BLUE);
  assert.deepEqual(boxes(find(p)), [{ x: 96, y: 60, w: 48, h: 48, kind: 'icon' }]);
});

test('a bar with icons stays one background, also between the icons and at the edge of the screen', () => {
  const p = new Picture(480, 220, [90, 148, 109]).rect(0, 172, 480, 48, [32, 38, 46]), right = [];
  for (const [i, colour] of [BLUE, [245, 166, 35], [48, 164, 108], [229, 72, 77], [107, 116, 128]].entries()) {
    p.rect(110 + i * 46, 180, 32, 32, colour); right.push({ x: 110 + i * 46, y: 180, w: 32, h: 32, kind: 'icon' });
  }
  assert.deepEqual(boxes(find(p)), right);
});

test('a panel is a background, however much text it holds', () => {
  const p = new Picture(480, 320, GREY).rect(100, 60, 260, 200, [255, 255, 255]), words = [];
  for (let y = 80; y < 240; y += 24) for (let x = 120; x < 300; x += 84) words.push(p.word(x, y, 7));
  assert.deepEqual(boxes(find(p)), words);
});

test('the work is cut into slices: a pause after every row of tiles and every 12 rows of pixels', () => {
  const p = new Picture(640, 480);
  assert.ok(find(p).pauses >= Math.ceil(480 / 32) + 480 / 12);
});

// the whole way of a screen picture, for the usual scales of Windows
for (const scale of [1, 1.25, 1.5, 2])
  test(`a screen at ${scale * 100} %: the boxes are in the right place`, () => {
    const { G, Live, buildArena } = load(1), p = new Picture(400, 300, GREY);
    const right = [p.word(40, 120, 6), p.word(200, 180, 4), { x: 300, y: 40, w: 30, h: 30, kind: 'icon' }];
    p.rect(300, 40, 30, 30, BLUE);
    Object.assign(G, { W: 400, H: 300, mode: 'desktop' });
    Object.assign(Live, { ok: true, info: { ox: 0, oy: 0, sw: 400, sh: 300 } }); buildArena();
    for (const _ of Live.scan(p.frame(scale)));
    const found = plain(Live.items), off = Number.isInteger(scale) ? 0 : 1; assert.equal(found.length, 3);
    right.sort((a, b) => a.y - b.y);
    for (const [i, box] of found.entries())
      for (const k of ['x', 'y', 'w', 'h'])
        assert.ok(Math.abs(box[k] - right[i][k]) <= off, `${k} is ${box[k]}, not ${right[i][k]}`);
  });
