'use strict';
// The world: arena, platforms, windows, matches, and one step of the fight. Nothing here draws or touches the page,
// so the tests can run it without a window.
const BAR = 34, FLOOR = { id: 'floor', floor: true };
const WEATHER = [
  { n: 'Calm', wind: 10, leaves: 2 }, { n: 'Breezy', wind: 50, leaves: 6 }, { n: 'Windy', wind: 110, leaves: 12 }
];
const G = {
  mode: 'panel', modeT: 0, W: 1280, H: 720, panel: null, arena: null, plats: [], base: [], walls: [], wins: [],
  f: [], shots: [], objs: [], storms: [], players: 1, level: 1, weather: 1, cos: [1, 5],
  time: 0, stop: 0, slow: 0, over: null, overT: 0, intro: 0, clash: null, playing: false, paused: false, inv: 0,
  flash: 0, champion: '',
  focused: true, foot: 0, mouse: { x: -99, y: -99 }, shards: [], outline: 0, toast: null
};

// ---- layout ----------------------------------------------------------------
// The sheet of paper: centred at first, later it stays where it was dragged.
function placePanel() {
  const deskH = G.H - G.foot, w = Math.min(1060, G.W * .82) | 0, h = Math.min(560, deskH * .8) | 0, p = G.panel;
  G.panel = {
    x: p ? clamp(p.x, 0, G.W - w) : ((G.W - w) / 2) | 0, y: p ? clamp(p.y, 0, deskH - h) : ((deskH - h) / 2) | 0, w, h
  };
  buildArena();
}
// The paper was dragged: everything on it moves along, and so does the camera.
function movePaper(x, y) {
  const p = G.panel, nx = clamp(x, 0, G.W - p.w), ny = clamp(y, 0, G.H - G.foot - p.h), dx = nx - p.x, dy = ny - p.y;
  p.x = nx; p.y = ny;
  for (const f of G.f) {
    f.x += dx; f.y += dy;
    for (const q of [f.rope, f.hang]) if (q) { q.x += dx; q.y += dy; }
    if (f.rag) for (const k in f.rag.p) { const q = f.rag.p[k]; q.x += dx; q.ox += dx; q.y += dy; q.oy += dy; }
    for (const k in f.cloth) for (const q of f.cloth[k]) { q.x += dx; q.ox += dx; q.y += dy; q.oy += dy; }
  }
  for (const q of [CAM, ...G.shots, ...G.objs, ...FX.p, ...FX.marks, ...FX.words, ...Wind.leaves, ...Wind.lines]) {
    q.x += dx; q.y += dy;
  }
  CAM.px += dx; CAM.py += dy;
  for (const s of G.storms) { s.x += dx; s.cloudY += dy; }
  buildArena();
}
function buildArena() {
  const desk = G.mode === 'desktop', p = G.panel;
  if (!desk) {
    const A = (G.arena = { x1: p.x, y1: p.y + BAR, x2: p.x + p.w, y2: p.y + p.h - 26 });
    Object.assign(FLOOR, { x1: A.x1, x2: A.x2, y: A.y2 });
    const y = A.y2 - 125; G.walls = [];
    setPlats([
      FLOOR, { id: 'L', x1: p.x + p.w * .1, x2: p.x + p.w * .34, y },
      { id: 'R', x1: p.x + p.w * .66, x2: p.x + p.w * .9, y },
      { id: 'T', x1: p.x + p.w * .39, x2: p.x + p.w * .61, y: y - 120 }
    ]);
  } else {
    const fy = G.H - 1 - G.foot; G.arena = { x1: 0, y1: 0, x2: G.W, y2: fy };
    Object.assign(FLOOR, { x1: 0, x2: G.W, y: fy });
    const plats = [FLOOR]; G.walls = [];
    G.wins.forEach((w, i) => {
      if (w.y > 70 && w.y < fy - 40)
        visible(w.x, w.x + w.w, w.y, i, true).forEach(([a, b], n) => {
          if (b - a > 34)
            plats.push({ id: w.id + ':' + n, win: w.id, x1: Math.max(0, a), x2: Math.min(G.W, b), y: w.y });
        });
      for (const x of [w.x, w.x + w.w])
        if (x > 12 && x < G.W - 12)
          visible(w.y, w.y + w.h, x, i, false).forEach(([a, b]) => {
            if (b - a > 50) G.walls.push({ x, y1: a, y2: b, win: w.id });
          });
    });
    plats.push(...Live.plats(plats));
    // with everything maximized there is nothing to stand on, so draw some ink ledges
    if (plats.length < 3)
      for (const [id, x, w, y] of [
        ['i1', .08, .2, 130], ['i2', .72, .2, 130], ['i3', .38, .24, 260], ['i4', .1, .16, 400], ['i5', .74, .16, 400]
      ])
        if (fy - y > 150) plats.push({ id, ink: true, x1: G.W * x, x2: G.W * (x + w), y: fy - y });
    setPlats(plats);
  }
}
function visible(a, b, at, i, horiz) {
  let seg = [[a, b]];
  for (let k = 0; k < i; k++) {
    const w = G.wins[k], [p, q, u, v] = horiz ? [w.x, w.x + w.w, w.y, w.y + w.h] : [w.y, w.y + w.h, w.x, w.x + w.w];
    if (at < u + 1 || at > v - 1) continue;
    seg = seg.flatMap(([s, e]) => (q <= s || p >= e ? [[s, e]] : [[s, p], [q, e]].filter(z => z[1] > z[0])));
  }
  return seg;
}
// Whoever stands on something that moved is carried along.
function setPlats(next) {
  G.base = next; refreshPlats();
  for (const f of [...G.f, ...G.objs])
    if (f.ground && !f.ground.tank) {
      const g = f.ground, over = p => f.x >= p.x1 - 5 && f.x <= p.x2 + 5,
        n =
          next.find(p => p.id === g.id && (!g.live || over(p))) ||
            next.find(p => p.win && p.win === g.win && over(p)) ||
            (g.live && next.find(p => p.live && p.own === g.own && Math.abs(p.rel - g.rel) < 6 && over(p)));
      if (n) { f.y = n.y; f.ground = n; } else { f.ground = null; if (f.jumps !== undefined) f.jumps = 1; }
    }
}
function refreshPlats() { G.plats = G.base.concat(G.objs.filter(o => o.k === 'tank' && !o.drop).map(o => o.plat)); }
function winAt(x, y) {
  if (G.mode !== 'desktop') return null;
  const w = G.wins.find(w => x >= w.x && x <= w.x + w.w && y >= w.y - 4 && y <= w.y + w.h);
  return w ? w.id : null;
}
function newWindows(list) {
  const old = new Map(G.wins.map(w => [w.id, w])); G.wins = list;
  if (G.mode !== 'desktop') return;
  for (const n of list) {
    const p = old.get(n.id); if (!p) continue; const dx = n.x - p.x, dy = n.y - p.y; if (!dx && !dy) continue;
    for (const f of [...G.f, ...G.objs]) {
      if (f.ground && (f.ground.win === n.id || (f.ground.live && f.ground.own === n.id))) f.x += dx;
      if (f.hang && (f.hang.p.win === n.id || f.hang.p.own === n.id)) { f.hang.x += dx; f.hang.y += dy; }
      if (f.rope && f.rope.win === n.id) { f.rope.x += dx; f.rope.y += dy; }
    }
    for (const m of FX.marks) if (m.owner === n.id) { m.x += dx; m.y += dy; }
    Live.windowMoved(n.id, dx, dy);
  }
  const ids = new Set(list.map(w => w.id)); FX.marks = FX.marks.filter(m => !m.owner || ids.has(m.owner));
  for (const f of G.f) if (f.rope && f.rope.win && !ids.has(f.rope.win)) f.rope = null;
  buildArena();
}

// ---- matches ----------------------------------------------------------------
function startMatch(players) {
  G.players = players; G.playing = true; G.paused = false;
  G.f = [
    makeFighter(0, players ? 'Inky' : 'Inky (computer)', '#17171c', players === 0, G.cos[0]),
    makeFighter(1, players === 2 ? 'Blaze' : 'Blaze (computer)', '#d8371a', players < 2, G.cos[1])
  ];
  FX.clear(); newRound();
}
function clearObjs() {
  for (const o of G.objs) if (o.snd) o.snd.stop();
  for (const f of G.f) if (f.tank) f.tank = null;
  G.objs = []; G.storms = []; refreshPlats();
}
function newRound() {
  clearObjs(); const A = G.arena, w = A.x2 - A.x1; G.shots = []; G.clash = null; G.over = null; G.slow = 0; G.stop = 0;
  G.f.forEach((f, i) => resetFighter(f, A.x1 + w * (i ? .72 : .28), A.y2, i ? -1 : 1));
  G.f.forEach(f => { f.ground = FLOOR; }); G.intro = 1; Snd.play('bell');
}
function knockout(loser, winner) {
  winner.wins++; G.over = { winner, match: winner.wins >= 3 }; G.overT = 0; G.slow = 1.1; G.clash = null; G.inv = .09;
  G.f.forEach(f => { f.beam = null; stopLoops(f); f.charge = 0; });
  Snd.play('ko'); FX.kick(18); const c = chest(loser); FX.focus(c[0], c[1], 260); Wind.blast(c[0], c[1], 400, 700);
}
function newRoundSoon() { if (G.over.match) G.f.forEach(f => { f.wins = 0; }); newRound(); }

// ---- simulation --------------------------------------------------------------
function human(f) { return !f.cpu && !(G.mode === 'desktop' && !G.focused); }
function step(dt) {
  G.time += dt;
  Wind.update(dt); Wind.scenery(dt, G.arena, WEATHER[G.weather].leaves * (G.mode === 'desktop' ? 2 : 1));
  if (G.intro > 0) { G.intro -= dt; if (G.intro > .35) G.f.forEach(f => { f.inp.hit = {}; }); }
  const fight = G.intro <= .35;
  objsStep(dt); refreshPlats(); stormStep(dt);
  for (const f of G.f) {
    if (!human(f)) {
      if (!f.aiOn) { f.inp = newInput(); f.aiOn = true; f.ai = { t: .2 }; }
      if (fight && !G.over) think(f, dt);
      else if (G.over) f.inp = newInput();
    } else if (f.aiOn) { f.inp = newInput(); f.aiOn = false; }
    if (!fight) { const k = f.inp; f.inp = newInput(); fighterStep(f, dt); f.inp = k; } else fighterStep(f, dt);
    costumeStep(f, dt); styleStep(f, dt);
  }
  const [a, b] = G.f, dx = b.x - a.x;
  if (
    !a.rag && !b.rag && !a.tank && !b.tank && a.dashT <= 0 && b.dashT <= 0 && Math.abs(dx) < 32 &&
    Math.abs(a.y - b.y) < 70
  ) { const s = (32 - Math.abs(dx)) * .2 * (Math.sign(dx) || 1); a.x -= s; b.x += s; }
  clashStep(dt); shotsStep(dt); Live.step(dt); FX.step(dt);
  if (G.over) {
    G.overT += dt;
    if (G.overT > (G.over.match ? 3.6 : 2.3)) {
      if (G.over.match && G.mode === 'panel') {
        G.champion = G.over.winner.name; G.playing = false; G.over = null; clearObjs();
      } else newRoundSoon();
    }
  }
}
function clashStep(dt) {
  const [a, b] = G.f;
  if (!G.clash) {
    if (a.beam && b.beam && a.face !== b.face && Math.abs(a.x - b.x) > 90 && Math.abs(a.y - b.y) < 90) {
      G.clash = { t: 0, k: .5 }; FX.word((a.x + b.x) / 2, (a.y + b.y) / 2 - 120, 'MASH!', '#1e6bff', 34);
    }
    return;
  }
  const C = G.clash; if (!a.beam || !b.beam) { G.clash = null; return; }
  C.t += dt; C.k = clamp(C.k + (a.mash - b.mash) * .035 + rnd(-.25, .25) * dt, 0, 1); a.mash = b.mash = 0;
  const pa = chest(a), pb = chest(b), x = pa[0] + (pb[0] - pa[0]) * C.k, y = pa[1] + (pb[1] - pa[1]) * C.k; C.x = x;
  C.y = y;
  const D = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]); a.beam.cut = Math.max(0, D * C.k - 32);
  b.beam.cut = Math.max(0, D * (1 - C.k) - 32);
  FX.kick(5);
  if (Math.random() < dt * 60) FX.sparks(x, y, 4, '#4aa3ff', 700);
  if (Math.random() < dt * 20) Wind.blast(x, y, 300, 500);
  if (C.t > 2.4 || C.k < .12 || C.k > .88) {
    const w = C.k >= .5 ? a : b, l = w === a ? b : a; l.beam = null; stopLoops(l); w.beam.cut = null; w.beam.t = .6;
    w.beam.dmg = 60; l.stun = .4; G.clash = null; FX.boom(x, y, 70); FX.focus(x, y, 240); G.inv = .07; Snd.play('boom');
  }
}
function shotsStep(dt) {
  const A = G.arena;
  for (const s of G.shots) {
    const px = s.x, py = s.y; s.life -= dt; if (s.g) s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    const t = other(s.o), kind = s.k, ball = kind === 'ball', boom = s.boom;
    if (ball) {
      s.tail.push([s.x, s.y]);
      if (s.tail.length > 12) s.tail.shift();
      if (Math.random() < dt * 40)
        FX.add({
          k: 'aura', x: s.x, y: s.y, vx: rnd(-20, 20), vy: rnd(-40, 20), g: 0, life: .25, r: 4,
          col: ELEM[s.el || 0].p[Math.random() < .3 ? 1 : 0]
        });
    }
    if (kind === 'knife') s.a += dt * 22 * Math.sign(s.vx);
    if (boom && Math.random() < dt * 50) FX.smoke(s.x, s.y, 1, kind === 'tshell' ? '#ffb24a' : '#9a9aa2', 15, 4);
    // hits the opponent's cannon or tank
    if (ball) {
      s.dig = (s.dig || 0) - dt;
      if (s.dig <= 0) { s.dig = .03; Live.hit(s.x, s.y, s.r + 5, s.vx * .6, s.vy * .6 - 60, 2, { burn: s.el === 1 }); }
    } else if (
      kind === 'bullet' && s.past > 0 && Live.active && Live.hit(s.x, s.y, 3, s.vx * .25, s.vy * .25 - 60, 1)
    ) { s.life = 0; FX.sparks(s.x, s.y, 5, '#8a8a92', 260); continue; }
    const ob = objHit(s.x, s.y, s.o);
    if (ob && !(t.tank === ob)) {
      s.life = 0;
      if (boom) explode(s.x, s.y, boom[0], boom[1], s.o);
      else damageObj(ob, ball ? 8 : s.dmg, s.x, s.y);
      continue;
    }
    if (bodyDist(t, s.x, s.y) < (ball ? 24 : boom ? 20 : 15)) {
      if (boom) { s.life = 0; explode(s.x, s.y, boom[0], boom[1], s.o); continue; }
      const n = Math.hypot(s.vx, s.vy), front = Math.sign(s.vx) === -t.face;
      if (t.blocking && W(t).blade && W(t).blade !== 'dagger' && front && t.inv <= 0) {
        s.vx *= -1; s.vy = s.vy * -.6 + rnd(-160, 60); s.o = t; s.glass = 1e9; FX.sparks(s.x, s.y, 10, '#ffb81f');
        Snd.play(ball ? 'clang' : 'ricochet'); continue;
      }
      const r = hurt(t, s.o, {
        dmg: s.dmg, kx: (s.vx / n) * (ball ? 360 : kind === 'knife' ? 200 : 110), ky: ball ? -170 : -15, x: s.x, y: s.y,
        snd: ball ? 'heavy' : 'cut', el: ball ? s.el || 0 : undefined, quiet: !ball && s.dmg < 4, stun: ball ? .3 : .13,
        blade: kind === 'knife'
      });
      if (r !== 'miss') {
        s.life = 0;
        if (ball) {
          FX.ring(s.x, s.y, 50, ELEM[s.el || 0].edge, 6); FX.ring(s.x, s.y, 28, '#fff', 4); FX.focus(s.x, s.y, 110);
          Wind.blast(s.x, s.y, 220, 450);
        }
        continue;
      }
    }
    if (boom && s.vy > 0)
      for (const p of G.plats)
        if (
          py <= p.y && s.y >= p.y && s.x >= p.x1 && s.x <= p.x2 &&
          !(p.tank && t.tank !== G.objs.find(o => o.plat === p))
        ) { s.life = 0; s.y = p.y; explode(s.x, s.y, boom[0], boom[1], s.o); break; }
    if (s.life <= 0) continue;
    if (kind === 'bullet' && (s.x - t.x) * s.vx > 0) {
      s.past += Math.hypot(s.vx, s.vy) * dt;
      if (s.past > s.glass && Math.random() < .5) {
        s.life = 0; const w = winAt(s.x, s.y); FX.mark(s.x, s.y, 'hole', rnd(10, 18), w);
        FX.sparks(s.x, s.y, 5, '#8a8a92', 260);
        if (w) Snd.play('glass');
        continue;
      } else if (s.past > s.glass) s.glass = 1e9;
    }
    if (s.x < A.x1 || s.x > A.x2 || s.y < A.y1 - 200 || s.y > A.y2) {
      s.life = 0; s.x = clamp(s.x, A.x1, A.x2); s.y = clamp(s.y, A.y1, A.y2);
      if (boom) explode(s.x, s.y, boom[0], boom[1], s.o);
      else if (ball) { FX.boom(s.x, s.y, 30); Snd.play('boom'); FX.mark(s.x, s.y, 'burn', 26, winAt(s.x, s.y)); }
      else if (kind === 'knife') {
        FX.mark(s.x - Math.sign(s.vx) * 2, s.y, 'knife', Math.atan2(s.vy, s.vx), winAt(s.x, s.y)); Snd.play('clank');
      } else FX.sparks(s.x, s.y, 5, '#8a8a92', 260);
    }
  }
  const bs = G.shots.filter(s => s.k === 'ball' && s.life > 0);
  for (const p of bs)
    for (const q of bs)
      if (p.o !== q.o && p.life > 0 && q.life > 0 && Math.hypot(p.x - q.x, p.y - q.y) < 28) {
        p.life = q.life = 0; FX.boom(p.x, p.y, 44); FX.focus(p.x, p.y, 140); Snd.play('boom');
      }
  G.shots = G.shots.filter(s => s.life > 0);
}
