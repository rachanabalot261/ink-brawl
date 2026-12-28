'use strict';
// The live screen: words and icons become platforms, are torn off, thrown, and go home again.
const test = require('node:test'), assert = require('node:assert/strict');
const { desktop, run, press } = require('./load.js'), { Picture } = require('./picture.js');
const PAPER = [225, 228, 235], INK = [30, 30, 30], one = { id: 1, x: 200, y: 100, w: 900, h: 600 };

function look(g, picture) {
  let slices = 1; const work = g.Live.scan(picture.frame()); while (!work.next().done) slices++;
  return slices;
}
// a desktop with one window and these words on it
function withWords(draw) {
  const g = desktop(1, [one]), { G, Live } = g, picture = new Picture(G.W, G.H, PAPER), words = draw(picture);
  Object.assign(Live, { ok: true, video: { videoWidth: G.W }, info: { ox: 0, oy: 0, sw: G.W, sh: G.H } });
  look(g, picture); assert.equal(Live.items.length, words.length);
  return { g, G, Live, picture, words };
}

test('words in a line are one platform, and a fighter can stand on it', () => {
  const { g, G } = withWords(p => [p.word(400, 500, 6), p.word(466, 500, 9), p.word(700, 500, 4)]);
  const live = G.base.filter(p => p.live).map(p => [p.x1, p.x2, p.y]); // a gap of 8 px joins, one of 146 px does not
  assert.deepEqual([...live].map(p => [...p]).sort((a, b) => a[0] - b[0]), [[400, 554, 500], [700, 738, 500]]);
  const [a] = G.f; Object.assign(a, { x: 510, y: 440, vy: 0, ground: null }); run(g, 2);
  assert.ok(a.ground.live); assert.equal(a.y.toFixed(1), '505.0', 'the word sags by 5 px under the weight');
});

test('a word that is torn off: only its letters come along, and the gap has the colour of the page', () => {
  const { Live } = withWords(p => [p.word(400, 500, 6)]); let cut; const piece = Live.piece;
  Live.piece = (k, ...rest) => {
    cut = k.getContext('2d').getImageData(0, 0, k.width, k.height); return piece.call(Live, k, ...rest);
  };
  Live.lift(Live.items[0], 0, 0);
  assert.equal(Live.items.length, 0); const [hole] = Live.holes; assert.equal(hole.col, `rgb(${PAPER})`);
  assert.deepEqual([hole.x, hole.y, hole.w, hole.h], [398, 498, 62, 16], 'the box of the word and 2 px around it');
  const alpha = (x, y) => cut.data[((y - 498) * 62 + x - 398) * 4 + 3];
  assert.equal(alpha(400, 505), 255, 'a stroke of the first letter');
  assert.equal(alpha(403, 508), 0, 'inside of the letter'); assert.equal(alpha(408, 505), 0, 'between two letters');
});

test('a thrown word hits: 5 points and more, depending on its size', () => {
  const { g, G, Live } = withWords(p => [p.word(400, 700, 12)]), [a, b] = G.f, floor = G.arena.y2;
  Object.assign(a, { x: 460, y: floor }); Object.assign(b, { x: 800, y: floor }); run(g, .1);
  press(a, 'grab'); run(g, .5); assert.ok(a.item, 'holds the word over the head'); assert.equal(Live.items.length, 0);
  press(a, 'grab'); run(g, 1); assert.equal(a.item, null);
  assert.ok(b.hp <= 95 && b.hp >= 84, `health ${b.hp}`);
});

test('a word on the floor goes home, and then the finder sees it again', () => {
  const { g, Live, picture } = withWords(p => [p.word(400, 500, 6)]), p = Live.lift(Live.items[0], 0, 0);
  const rows = () => [...Live.items].map(i => i.y).sort();
  picture.word(400, 300, 5, INK); look(g, picture); // something else is new, so the whole picture is searched again
  assert.deepEqual(rows(), [300], 'the torn word is still in the picture, but no longer there for the game');
  run(g, 3); assert.ok(p.still > 0 && p.y > 780, 'it lies on the floor');
  run(g, 14.5); assert.deepEqual([Live.holes.length, Live.loose.length], [0, 0]);
  look(g, picture); assert.deepEqual(rows(), [300, 500]);
});

test('when the page behind a gap changes, for example by scrolling, the gap goes away', () => {
  const { g, Live, picture } = withWords(p => [p.word(400, 500, 6), p.word(400, 560, 6)]);
  Live.lift(Live.items.find(i => i.y === 500), 0, 0); look(g, picture); assert.equal(Live.holes.length, 1);
  picture.rect(380, 480, 200, 60, [60, 90, 60]); look(g, picture); look(g, picture);
  assert.equal(Live.holes.length, 0);
});

test('a picture that did not change is not searched again', () => {
  const { g, picture } = withWords(p => [p.word(400, 500, 6)]), again = look(g, picture);
  picture.word(400, 300, 5, INK); const changed = look(g, picture);
  assert.ok(again < changed / 3, `${again} slices, and ${changed} after a change`);
  assert.equal(g.Live.items.length, 2);
});

test('a sword cuts a word in reach in two, a fist knocks it off whole', () => {
  for (const [weapon, parts] of [[1, 2], [0, 1]]) {
    const { g, G, Live } = withWords(p => [p.word(425, 40, 6), p.word(560, 40, 6)]), [a, b] = G.f;
    Object.assign(a, { x: 400, y: 90, vy: 0, face: 1, ground: null, wep: weapon }); b.x = 1000;
    run(g, .1); assert.deepEqual([a.y, a.ground.win], [100, one.id], 'on the top edge of the window');
    press(a, 'atk'); run(g, .15);
    assert.deepEqual([[...Live.items].map(i => i.x), Live.loose.length], [[560], parts]);
  }
});

test('an explosion throws the words around it, not the far ones', () => {
  const { g, Live } = withWords(p => [p.word(400, 500, 6), p.word(430, 540, 6), p.word(900, 500, 6)]);
  g.explode(430, 520, 80, 20, g.G.f[0]);
  assert.deepEqual([...Live.items].map(i => i.x), [900]); assert.ok(Live.loose.length >= 2);
});
