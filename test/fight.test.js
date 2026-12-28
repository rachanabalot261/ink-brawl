'use strict';
// Whole fights, computer against computer.
const test = require('node:test'), assert = require('node:assert/strict'), { createHash } = require('node:crypto');
const { load, desktop } = require('./load.js');

const state = G =>
  JSON.stringify([G.f.map(f => [f.x, f.y, f.vx, f.vy, f.hp, f.en, f.wep, f.wins, f.pose]), G.shots.length]);
function fingerprint(seed, steps) {
  const g = load(seed), h = createHash('sha256'); g.startMatch(0);
  for (let i = 0; i < steps; i++) {
    g.step(g.STEP); if (!g.G.playing) g.startMatch(0);
    if (i % 10 === 0) h.update(state(g.G));
  }
  return h.digest('hex');
}

test('the same seed gives the same fight twice, another seed another fight', () => {
  const one = fingerprint(42, 3000);
  assert.equal(fingerprint(42, 3000), one); assert.notEqual(fingerprint(43, 3000), one);
});

// looks for NaN and Infinity in everything the game knows, however deep
function badNumbers(value, name = 'G', seen = new Set()) {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [`${name} = ${value}`];
  if (!value || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value); return Object.entries(value).flatMap(([k, v]) => badNumbers(v, `${name}.${k}`, seen));
}
function longFight(g, steps, every) {
  const { G } = g, seen = { knockouts: 0, lowest: 100, ragdolls: 0, shots: 0 }; let last = null;
  for (let i = 1; i <= steps; i++) {
    if (every) every(i);
    g.step(g.STEP); if (!G.playing) g.startMatch(0);
    const A = G.arena;
    for (const f of G.f) {
      const body = f.rag ? f.rag.p.p : f, who = `${f.name} in step ${i}`;
      assert.ok(body.x >= A.x1 && body.x <= A.x2, `${who}: x is ${body.x}`);
      assert.ok(body.y >= A.y1 && body.y <= A.y2, `${who}: y is ${body.y}`);
      assert.ok(f.hp >= 0 && f.hp <= 100 && f.en >= 0 && f.en <= 100, `${who}: health ${f.hp}, energy ${f.en}`);
      seen.lowest = Math.min(seen.lowest, f.hp); if (f.rag) seen.ragdolls++;
    }
    seen.shots += G.shots.length; if (G.over && G.over !== last) seen.knockouts++; last = G.over;
    if (i % 50 === 0) assert.deepEqual(badNumbers({ G, FX: g.FX, loose: g.Live.loose }, 'game'), []);
  }
  // it was a real fight
  assert.ok(seen.knockouts >= 2 && seen.lowest === 0 && seen.ragdolls > 100 && seen.shots > 100, JSON.stringify(seen));
}

test('10,000 steps on paper: nobody leaves the arena, no number breaks', () => {
  const g = load(11); g.G.level = 2; g.startMatch(0); longFight(g, 10000);
});

test('10,000 steps on a desktop with moving windows and loose words', () => {
  let windows = [{ id: 1, x: 100, y: 180, w: 640, h: 560 }, { id: 2, x: 800, y: 260, w: 600, h: 420 }];
  const g = desktop(12, windows), { G, Live } = g, words = [];
  for (const w of windows)
    for (let y = w.y + 50; y < w.y + w.h - 20; y += 34)
      for (let x = w.x + 20; x < w.x + w.w - 90; x += 78) words.push({ x, y, w: 70, h: 16, kind: 'word', own: w.id });
  const F = { w: G.W, h: G.H, stride: G.W * 4, b: new Uint8ClampedArray(G.W * G.H * 4).fill(255) };
  const info = { ox: 0, oy: 0, sw: G.W, sh: G.H }, video = { videoWidth: G.W };
  Object.assign(Live, { ok: true, video, info, F, items: words });
  g.startMatch(0); G.level = 2; g.buildArena();
  let torn = 0;
  longFight(g, 10000, i => {
    if (i % 700 === 0) {
      const by = i % 1400 ? 60 : -60; windows = windows.map((w, n) => ({ ...w, x: w.x + by, y: w.y + (n ? by : 0) }));
      g.newWindows(windows);
    }
    torn = Math.max(torn, Live.loose.length);
  });
  assert.ok(torn > 5, `words torn off the windows: ${torn}`);
});
