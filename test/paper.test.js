'use strict';
// The sheet of paper: its camera, and what happens when the paper is dragged during a fight.
const test = require('node:test'), assert = require('node:assert/strict');
const { pair, run } = require('./load.js');

// where the game draws a point: camApply() records the steps that a canvas would get
function drawn(g, x, y) {
  let ox = 0, oy = 0, k = 1;
  g.camApply({ translate(a, b) { ox += a * k; oy += b * k; }, scale(z) { k *= z; } });
  return { x: ox + x * k, y: oy + y * k };
}
const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < .01;

function zoomed() {
  const g = pair(1, 60); g.G.f[0].x -= 150; g.G.f[1].x -= 150;
  run(g, 2, () => g.camStep(g.STEP)); assert.ok(g.CAM.z > 1.4, 'the camera is close');
  return g;
}

test('the camera and its way back agree: a click finds what is drawn there', () => {
  const g = zoomed(), [a] = g.G.f, spot = drawn(g, a.x, a.y - 50);
  assert.ok(Math.hypot(spot.x - a.x, spot.y - a.y + 50) > 50, 'it is drawn somewhere else than it is');
  assert.ok(near(g.camPoint(spot), { x: a.x, y: a.y - 50 }));
});

test('a grabbed arm follows the mouse, with the camera close', () => {
  const g = zoomed(), [a] = g.G.f; g.toRag(a, 0, 0); a.rag.grab = 'hf';
  const goal = { x: a.x + 40, y: a.y - 120 }; g.G.mouse = drawn(g, goal.x, goal.y);
  g.step(g.STEP); assert.ok(near(a.rag.p.hf, goal));
});

test('dragging the paper does not move the picture on it', () => {
  const g = zoomed(), { G } = g, [a] = G.f, p = G.panel;
  const place = () => { const d = drawn(g, a.x, a.y); return { x: d.x - p.x, y: d.y - p.y }; }, before = place();
  g.movePaper(p.x - 150, p.y + 40); g.camStep(g.STEP); const after = place();
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) < 2, JSON.stringify([before, after]));
  run(g, .1); assert.equal(a.y, G.arena.y2, 'still on the floor');
});

test('a fighter who hangs from a ledge stays there when the paper is dragged', () => {
  const g = pair(1), { G } = g, [a] = G.f, ledge = G.plats.find(p => p.id === 'L');
  Object.assign(a, { x: ledge.x1 + 60, y: ledge.y + g.HANG + 8, vx: 0, vy: -100, ground: null }); a.inp.u = 1;
  run(g, .3); assert.ok(a.hang);
  g.movePaper(G.panel.x + 60, G.panel.y - 30); run(g, .1); assert.ok(a.hang);
});

test('the paper cannot be dragged off the screen', () => {
  const g = pair(1), { G } = g; g.movePaper(-5000, 9000);
  assert.equal(G.panel.x, 0); assert.equal(G.panel.y + G.panel.h, G.H);
});
