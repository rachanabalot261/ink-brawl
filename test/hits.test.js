'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { pair, run, press, release } = require('./load.js');

test('a jab takes 4 points, once, and only while the arm is out', () => {
  const g = pair(1), [, b] = g.G.f, [a] = g.G.f; a.wep = 0;
  press(a, 'atk'); run(g, .04); assert.equal(b.hp, 100, 'the arm is not out yet');
  run(g, .1); assert.equal(b.hp, 96);
  run(g, .3); assert.equal(b.hp, 96, 'one blow, one hit');
});

test('a blow hits up to its reach, and not behind the back', () => {
  const after = (apart, face) => {
    const g = pair(1, apart), [a, b] = g.G.f; a.wep = 0; a.atk = g.ATK.jab; a.atkT = .05; a.face = face;
    g.step(g.STEP); return b.hp;
  };
  assert.equal(after(57, 1), 96, 'reach of a jab: 48 + 10');
  assert.equal(after(59, 1), 100);
  assert.equal(after(40, -1), 100);
});

test('a longer weapon reaches further and hurts more', () => {
  const g = pair(1, 90), [a, b] = g.G.f; a.wep = 1;
  press(a, 'atk'); run(g, .3);
  assert.equal(b.hp, 93, 'the first katana cut takes 7');
});

test('blocking from the front lets 12 % through, and never kills', () => {
  const g = pair(1), [a, b] = g.G.f; a.wep = 1; b.inp.d = 1; run(g, .05); assert.equal(b.blocking, true);
  press(a, 'atk'); run(g, .2);
  assert.equal(b.hp.toFixed(2), (100 - 7 * .12).toFixed(2));
  b.hp = 1.2; g.hurt(b, a, { dmg: 50, kx: 100, ky: 0, x: b.x, y: b.y });
  assert.equal(b.hp, 1);
});

test('blocking does not help against a blow from behind', () => {
  const g = pair(1), [a, b] = g.G.f; b.blocking = true; b.face = 1;
  assert.equal(g.hurt(b, a, { dmg: 10, kx: 100, ky: 0, x: b.x, y: b.y }), 'hit');
  assert.equal(b.hp, 90);
});

test('each further hit of a combo does less: 10, 9.1, 8.2 and at the end 3.5', () => {
  const g = pair(1), [a, b] = g.G.f, lost = [];
  b.hp = 1000;
  for (let i = 0; i < 10; i++) {
    const before = b.hp; g.hurt(b, a, { dmg: 10, kx: 1, ky: 0, x: b.x, y: b.y });
    lost.push(+(before - b.hp).toFixed(2));
  }
  assert.deepEqual(lost, [10, 9.1, 8.2, 7.3, 6.4, 5.5, 4.6, 3.7, 3.5, 3.5]);
});

test('a bullet takes 6 points and is used up', () => {
  const g = pair(1, 300), [a, b] = g.G.f; a.wep = 5;
  run(g, .3); press(a, 'atk'); run(g, .4);
  assert.equal(b.hp, 94); assert.equal(g.G.shots.length, 0); assert.equal(a.ammo[5], 9);
});

test('a sword sends a bullet back to the shooter', () => {
  const g = pair(1, 300), [a, b] = g.G.f; a.wep = 5; b.wep = 1; b.inp.d = 1;
  run(g, .3); press(a, 'atk'); run(g, .6);
  assert.equal(b.hp, 100); assert.equal(a.hp, 94);
});

test('energy: a ball costs 10, lightning costs 40 and strikes 0.85 s later', () => {
  const g = pair(1, 300), [a, b] = g.G.f; a.en = 50;
  press(a, 'sp'); g.step(g.STEP); release(a, 'sp'); g.step(g.STEP);
  assert.ok(Math.abs(a.en - 40) < 1, 'a tap throws a ball'); assert.equal(g.G.shots.length, 1);
  g.G.shots = []; a.en = 50; a.inp.d = 1; run(g, .5);
  const energy = a.en; press(a, 'sp'); g.step(g.STEP); assert.ok(Math.abs(energy - 40 - a.en) < 1);
  run(g, .8); assert.equal(b.hp, 100, 'the cloud is still gathering');
  run(g, .1); assert.equal(b.hp, 82);
});

test('three knockouts win the match, with full health in every new round', () => {
  const g = pair(1), { G } = g;
  for (let round = 1; round <= 3; round++) {
    const [a, b] = G.f; b.inv = 0; g.hurt(b, a, { dmg: 200, kx: 100, ky: 0, x: b.x, y: b.y });
    assert.equal(b.hp, 0); assert.equal(a.wins, round); assert.ok(b.rag, 'the loser falls like a ragdoll');
    if (round < 3) { run(g, 2.4); assert.deepEqual([G.f[0].hp, G.f[1].hp], [100, 100]); }
  }
  assert.equal(G.playing, true); run(g, 3.7);
  assert.equal(G.playing, false); assert.equal(G.champion, 'Inky');
});
