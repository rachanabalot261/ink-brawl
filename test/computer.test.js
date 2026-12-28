'use strict';
// The computer opponent only presses keys. These tests ask it many times what it does in one situation.
const test = require('node:test'), assert = require('node:assert/strict');
const { pair, run } = require('./load.js');
const EASY = 0, MEDIUM = 1, HARD = 2;

// Puts the computer into the same situation n times and counts its answers.
function ask(level, apart, situation, n = 400) {
  const g = pair(7, apart), { G } = g, [me, foe] = G.f; G.level = level;
  const count = { near: 0, away: 0, jump: 0, block: 0, dash: 0, blow: 0, far: 0 };
  for (let i = 0; i < n; i++) {
    me.inp = g.newInput(); me.ai = { t: 0 }; me.wep = 0; me.en = 50; me.face = 1;
    if (situation) situation(g, me, foe);
    const before = [me.x, me.y, me.hp, foe.hp].join(); g.think(me, g.STEP);
    assert.equal([me.x, me.y, me.hp, foe.hp].join(), before, 'thinking moves nobody, it only presses keys');
    const { l, r, u, d, sp, want, hit } = me.inp;
    if (r) count.near++; if (l) count.away++; if (hit.u || u) count.jump++; if (d && !hit.sp) count.block++;
    if (hit.dash) count.dash++; if (hit.atk || hit.heavy) count.blow++; if (want >= 5 || hit.sp || sp) count.far++;
  }
  for (const k in count) count[k] /= n;
  return count;
}

test('far away it comes nearer or shoots, and never walks off', () => {
  const c = ask(MEDIUM, 450);
  assert.ok(c.near > .3, `comes nearer: ${c.near}`); assert.ok(c.far > .3, `shoots: ${c.far}`); assert.equal(c.away, 0);
});

test('side by side it strikes: nearly always on hard, less than half of the time on easy', () => {
  const easy = ask(EASY, 45).blow, medium = ask(MEDIUM, 45).blow, hard = ask(HARD, 45).blow;
  assert.ok(easy > .3 && easy < .5, `easy ${easy}`); assert.ok(medium > .6 && medium < .8, `medium ${medium}`);
  assert.ok(hard > .9, `hard ${hard}`);
});

test('it defends against a blow: rarely on easy, mostly on hard', () => {
  const attacked = (g, me, foe) => { foe.atk = g.ATK.jab; }, defends = c => c.block + c.dash + c.jump;
  const easy = defends(ask(EASY, 60, attacked)), hard = defends(ask(HARD, 60, attacked));
  assert.ok(easy < .25, `easy ${easy}`); assert.ok(hard > .55 && hard < .85, `hard ${hard}`);
});

test('it jumps for someone who stands above it', () => {
  const above = (g, me, foe) => { foe.y = me.y - 120; };
  assert.equal(ask(MEDIUM, 100, above).jump, 1);
});

test('it waits for its reaction time before it thinks again', () => {
  const g = pair(7, 45), [me] = g.G.f; g.G.level = EASY; me.ai = { t: 0 }; g.think(me, g.STEP);
  assert.ok(me.ai.t > 0); let steps = 0; me.inp = g.newInput();
  while (me.ai.t > g.STEP) { g.think(me, g.STEP); steps++; assert.deepEqual(Object.keys(me.inp.hit), []); }
  assert.ok(steps * g.STEP < g.LEVEL[EASY].react * 1.4);
});

test('hard wins against easy in at least 9 of 12 rounds', () => {
  const g = pair(5), { G } = g, think = g.think, won = [0, 0];
  // the level is one setting for both, so it is switched before each of the two thinks
  g.think = (f, dt) => { G.level = f.i ? EASY : HARD; think(f, dt); };
  g.startMatch(0); let last = null;
  for (let i = 0; i < 200000 && won[0] + won[1] < 12; i++) {
    g.step(g.STEP); if (G.over && G.over !== last) won[G.over.winner.i]++;
    last = G.over; if (!G.playing) g.startMatch(0);
  }
  assert.equal(won[0] + won[1], 12); assert.ok(won[0] >= 9, `hard ${won[0]}, easy ${won[1]}`);
});
