'use strict';
// The desktop mode: fighters stand on the windows, and the windows move.
const test = require('node:test'), assert = require('node:assert/strict');
const { desktop, run, press, release } = require('./load.js');
const one = { id: 1, x: 300, y: 400, w: 600, h: 300 }, FLOOR = 815;

function on(g, f, x, y) { Object.assign(f, { x, y: y - 60, vx: 0, vy: 0, ground: null }); run(g, .5); }

test('a fighter lands exactly on the top edge of a window', () => {
  const g = desktop(1, [one]), [a] = g.G.f; on(g, a, 500, 400);
  assert.equal(a.y, 400); assert.equal(a.ground.win, 1);
});

test('next to the window there is only the floor', () => {
  const g = desktop(1, [one]), [a] = g.G.f; on(g, a, 1000, 400); run(g, 1);
  assert.equal(a.y, FLOOR); assert.equal(a.ground.id, 'floor');
});

test('a moving window carries the fighter along', () => {
  const g = desktop(1, [one]), [a] = g.G.f; on(g, a, 500, 400);
  g.newWindows([{ ...one, x: 360, y: 340 }]);
  assert.deepEqual([a.x, a.y], [560, 340]); run(g, .2); assert.equal(a.y, 340);
});

test('a window that closes lets the fighter fall to the floor', () => {
  const g = desktop(1, [one]), [a] = g.G.f; on(g, a, 500, 400);
  g.newWindows([]); assert.equal(a.ground, null);
  run(g, .1); assert.ok(a.y > 400 && a.y < FLOOR, 'on the way down');
  run(g, 1); assert.equal(a.y, FLOOR);
});

test('an edge behind another window cannot be stood on', () => {
  const front = { id: 2, x: 450, y: 300, w: 200, h: 300 }, g = desktop(1, [front, one]);
  const edges = g.G.base.filter(p => p.win === 1).map(p => [p.x1, p.x2]);
  assert.deepEqual([...edges].map(e => [...e]), [[300, 450], [650, 900]]);
});

test('down and jump drops through a window, but not through the floor', () => {
  const g = desktop(1, [one]), [a] = g.G.f; on(g, a, 500, 400);
  a.inp.d = 1; press(a, 'u'); run(g, 1); release(a, 'u');
  assert.equal(a.y, FLOOR); press(a, 'u'); g.step(g.STEP); assert.ok(a.vy < 0, 'on the floor it is a jump');
});

test('without windows there are ledges drawn in ink', () => {
  const g = desktop(1, []);
  assert.equal(g.G.base.filter(p => p.ink).length, 5);
});

function hangOn(g, a) {
  Object.assign(a, { x: 500, y: 400 + g.HANG + 8, vx: 0, vy: -100, ground: null }); a.inp.u = 1; run(g, .3);
  assert.ok(a.hang, 'hangs by the hands');
}
test('a fighter hangs from an edge and climbs up', () => {
  const g = desktop(1, [one]), [a] = g.G.f; hangOn(g, a);
  assert.ok(Math.abs(a.y - 400 - g.HANG) < 3, 'arms stretched');
  press(a, 'u'); run(g, .5); assert.equal(a.y, 400); assert.equal(a.ground.win, 1);
});

test('a hanging fighter moves with the window, and lets go when the floor is too near', () => {
  const g = desktop(1, [one]), [a] = g.G.f; hangOn(g, a);
  g.newWindows([{ ...one, x: 350, y: 380 }]); run(g, .05); assert.ok(a.hang); assert.ok(Math.abs(a.x - 550) < 3);
  g.newWindows([{ ...one, x: 350, y: FLOOR - 60 }]);
  run(g, .5, () => assert.ok(a.y <= FLOOR, `feet at ${a.y}, below the floor`)); assert.equal(a.hang, null);
});

function ropeUp(g, a) {
  Object.assign(a, { x: 500, y: FLOOR, vx: 0, vy: 0 }); run(g, .1); press(a, 'rope'); g.step(g.STEP);
}
test('a rope on a window moves with it, and is gone when the window closes', () => {
  const g = desktop(1, [one]), [a] = g.G.f; ropeUp(g, a);
  assert.deepEqual([a.rope.x, a.rope.y], [500, 400]);
  g.newWindows([{ ...one, x: 330, y: 370 }]); assert.deepEqual([a.rope.x, a.rope.y], [530, 370]);
  g.newWindows([]); assert.equal(a.rope, null);
});

test('a rope on a word moves with the window of the word', () => {
  const big = { id: 1, x: 300, y: 100, w: 600, h: 650 }, g = desktop(1, [big]), [a] = g.G.f;
  Object.assign(g.Live, { ok: true, video: {}, items: [{ x: 450, y: 500, w: 120, h: 18, kind: 'word', own: 1 }] });
  g.buildArena(); ropeUp(g, a); assert.deepEqual([a.rope.x, a.rope.y], [500, 500]);
  g.newWindows([{ ...big, x: 360, y: 140 }]); assert.deepEqual([a.rope.x, a.rope.y], [560, 540]);
});
