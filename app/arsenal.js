'use strict';
// Cannon, tank, lightning and explosions.
function explode(x, y, R, dmg, owner) {
  FX.boom(x, y, R * .5); FX.focus(x, y, R * 1.5); Snd.play('cannon'); Wind.blast(x, y, R * 3.5, 700);
  FX.mark(x, y, 'burn', R * .5, winAt(x, y)); Live.blast(x, y, R * 1.15, true);
  for (const t of G.f) {
    if (t === owner) continue;
    const c = chest(t), d = Math.min(Math.hypot(c[0] - x, c[1] - y), Math.hypot(t.x - x, t.y - 10 - y));
    if (d < R) {
      const k = 1 - (d / R) * .6, a = Math.atan2(c[1] - y - 30, c[0] - x);
      hurt(t, owner, {
        dmg: dmg * k, kx: Math.cos(a) * 620 * k, ky: Math.min(-320, Math.sin(a) * 620 * k), x: c[0], y: c[1], big: 1,
        word: 'KABOOM!', char: d < R * .75, unblock: d < R * .5
      });
    }
  }
  for (const o of G.objs.slice())
    if (o.owner !== owner) {
      const d = Math.hypot(o.x - x, o.y - 25 - y);
      if (d < R + 40) damageObj(o, dmg * (1 - d / (R + 40)) * 1.4, x, y);
    }
}
function objHit(x, y, owner, pad = 0) {
  return G.objs.find(
    o =>
      o.owner !== owner && !o.drop &&
        (o.k === 'tank'
          ? Math.abs(x - o.x) < 64 + pad && y > o.y - 64 && y < o.y
          : Math.abs(x - o.x) < 28 + pad && y > o.y - 42 && y < o.y + 2)
  );
}
function damageObj(o, dmg, x, y) {
  if (!G.objs.includes(o)) return;
  o.hp -= dmg; o.hit = .08; FX.sparks(x, y, 7, '#ffcf5a', 420); Snd.play('clank');
  if (o.hp > 0) return;
  G.objs.splice(G.objs.indexOf(o), 1);
  if (o.snd) o.snd.stop();
  if (o.k === 'cannon') {
    FX.boom(o.x, o.y - 18, 36); Snd.play('boom');
    for (let i = 0; i < 6; i++)
      FX.add({
        k: 'debris', x: o.x, y: o.y - 15, vx: rnd(-260, 260), vy: rnd(-520, -200), g: 1400, life: 1.1, r: rnd(3, 7),
        a: 0, w: rnd(-12, 12), col: i & 1 ? '#6b4320' : '#24262b'
      });
    return;
  }
  // the tank blows up
  G.inv = .07; FX.boom(o.x, o.y - 30, 90); FX.focus(o.x, o.y - 30, 220); Snd.play('cannon'); Snd.play('boom');
  Wind.blast(o.x, o.y, 500, 900);
  FX.mark(o.x, o.y - 6, 'burn', 60, winAt(o.x, o.y - 6)); Live.blast(o.x, o.y - 25, 130, true);
  for (let i = 0; i < 14; i++)
    FX.add({
      k: 'debris', x: o.x + rnd(-40, 40), y: o.y - 30, vx: rnd(-420, 420), vy: rnd(-900, -300), g: 1600, life: 1.6,
      r: rnd(4, 11), a: 0, w: rnd(-14, 14), col: ['#5c6b3a', '#2c2f33', '#3a4526', '#7a5a3a'][i & 3]
    });
  const d = o.driver;
  if (d) {
    d.tank = null; o.driver = null; d.y = o.y - 60;
    hurt(d, other(d), {
      dmg: 14, kx: rnd(-300, 300), ky: -950, x: d.x, y: d.y - 50, big: 1, word: 'BOOM!', char: 1, unblock: 1
    });
  }
  for (const f of G.f) if (f.ground === o.plat) f.ground = null;
}

// ---- cannon -------------------------------------------------------------
function useCannon(f) {
  const mine = G.objs.find(o => o.k === 'cannon' && o.owner === f), A = G.arena;
  if (mine && Math.abs(mine.x - f.x) < 95 && Math.abs(mine.y - f.y) < 60) {
    if (mine.fuse <= 0 && mine.cd <= 0) {
      mine.fuse = .45; Snd.play('fuse'); f.face = Math.sign(mine.x - f.x) || f.face; f.palm = .25;
    }
    return;
  }
  if (!f.ground) return;
  if (mine) { G.objs.splice(G.objs.indexOf(mine), 1); FX.smoke(mine.x, mine.y - 15, 10, '#b0b0b8', 90, 9); }
  const x = clamp(f.x + f.face * 42, A.x1 + 30, A.x2 - 30);
  G.objs.push({
    k: 'cannon', owner: f, x, y: f.y - 40, vx: 0, vy: 0, ground: null, face: f.face, hp: 45, fuse: 0, cd: .3, ang: .5,
    wheel: 0, hit: 0
  });
  Snd.play('clunk'); FX.smoke(x, f.y - 5, 8, '#9a8f80', 90, 7);
}
function aimArc(x0, y0, tx, ty, v, g) {
  const dx = Math.max(20, Math.abs(tx - x0)), dy = y0 - ty, v2 = v * v;
  const disc = v2 * v2 - g * (g * dx * dx + 2 * dy * v2);
  return disc < 0 ? .75 : Math.atan((v2 - Math.sqrt(disc)) / (g * dx));
}
function cannonStep(o, dt) {
  const t = other(o.owner), A = G.arena;
  fallOnto(o, dt, 26);
  o.vx *= Math.exp(-5 * dt);
  if (o.ground) { o.x = clamp(o.x + o.vx * dt, A.x1 + 26, A.x2 - 26); o.wheel += (o.vx * dt) / 11; }
  o.face = Math.sign(t.x - o.x) || o.face;
  const c = chest(t);
  o.ang += (clamp(aimArc(o.x, o.y - 18, c[0], c[1], 900, 1400), -.2, 1.25) - o.ang) * (1 - Math.exp(-5 * dt));
  o.cd -= dt; o.hit -= dt;
  if (o.fuse > 0) {
    o.fuse -= dt; FX.sparks(o.x - o.face * 12, o.y - 26, 1, '#ffb81f', 140);
    if (o.fuse <= 0) {
      const ca = Math.cos(o.ang), sa = Math.sin(o.ang), mx = o.x + o.face * ca * 42, my = o.y - 18 - sa * 42;
      G.shots.push({
        k: 'cball', x: mx, y: my, vx: o.face * ca * 900, vy: -sa * 900, g: 1400, o: o.owner, life: 4, r: 9,
        boom: [85, 22]
      });
      o.vx = -o.face * 190; o.cd = .9; Snd.play('cannon'); FX.kick(11); FX.flash(mx, my, 30, '#ffb81f');
      FX.smoke(mx, my, 16, '#a6a6ae', 160, 11); Wind.blast(mx, my, 300, 600); FX.ring(mx, my, 40, '#fff', 6);
    }
  }
}
function drawCannon(c, o) {
  c.save(); c.translate(o.x, o.y); c.scale(o.face, 1); c.lineJoin = 'round';
  c.save(); c.translate(0, -18); c.rotate(-o.ang);
  const barrel = () => {
    c.beginPath(); c.roundRect(-16, -7.5, 58, 15, 6); c.moveTo(-14, 0); c.arc(-18, 0, 5, 0, TAU);
  };
  c.strokeStyle = '#fff'; c.lineWidth = 4; barrel(); c.stroke(); c.fillStyle = o.hit > 0 ? '#fff' : '#24262b'; barrel();
  c.fill();
  c.fillStyle = '#3c3f46'; c.fillRect(32, -8.5, 5, 17); c.fillRect(6, -8, 4, 16); c.restore();
  c.fillStyle = '#8a5a2b'; c.strokeStyle = '#16161a'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(-24, -10); c.lineTo(14, -13); c.lineTo(18, -4); c.lineTo(-28, -3); c.closePath(); c.fill();
  c.stroke();
  c.fillStyle = '#6b4320'; c.beginPath(); c.arc(-2, -11, 11, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = '#3a2410'; c.lineWidth = 2; c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = o.wheel + (i * PI) / 4; c.moveTo(-2 - Math.cos(a) * 9, -11 - Math.sin(a) * 9);
    c.lineTo(-2 + Math.cos(a) * 9, -11 + Math.sin(a) * 9);
  }
  c.stroke();
  c.restore();
}
// shared by cannon and tank: fall onto window tops, ledges or the floor
function fallOnto(o, dt, half) {
  const A = G.arena;
  if (o.ground) {
    if (!G.base.includes(o.ground) || o.x < o.ground.x1 - 10 || o.x > o.ground.x2 + 10) o.ground = null;
    else { o.y = o.ground.y; o.vy = 0; return 0; }
  }
  o.vy = Math.min(o.vy + GRAV * dt, 1700); const py = o.y; o.y += o.vy * dt; if (o.drop) o.x += o.vx * dt;
  const skip = o.drop && o.owner && o.owner.ground ? o.owner.y - 5 : -1e9;
  for (const p of G.base)
    if (p.y >= skip && py <= p.y + 3 && o.y >= p.y && o.x >= p.x1 - half * .5 && o.x <= p.x2 + half * .5) {
      const v = o.vy; o.y = p.y; o.vy = 0; o.ground = p;
      return v;
    }
  if (o.y > A.y2) { const v = o.vy; o.y = A.y2; o.vy = 0; o.ground = G.base.find(p => p.floor); return v; }
  return 0;
}

// ---- tank ---------------------------------------------------------------
function useTank(f) {
  const mine = G.objs.find(o => o.k === 'tank' && o.owner === f), A = G.arena;
  if (mine) {
    if (!mine.drop && !mine.driver && Math.abs(mine.x - f.x) < 100 && Math.abs(mine.y - f.y) < 80) enterTank(f, mine);
    else if (human(f)) FX.word(f.x, f.y - 112, 'Walk to your tank', f.col, 14);
    return;
  }
  if (f.tankUsed) { if (human(f)) FX.word(f.x, f.y - 112, 'One tank per round', f.col, 14); return; }
  f.tankUsed = true;
  const t = {
    k: 'tank', owner: f, x: clamp(f.x, A.x1 + 70, A.x2 - 70), y: A.y1 - 70, vx: 0, vy: 0, ground: null, face: f.face,
    hp: 130, max: 130, cd: .6, mg: 0, ang: .1, tread: 0, drop: true, driver: null, hit: 0,
    plat: { id: 'tank' + Math.random(), x1: 0, x2: 0, y: -9999, tank: true }
  };
  G.objs.push(t); f.waitTank = t; Snd.play('gust');
  FX.word(t.x, A.y1 + 90, 'TANK!', f.col, 34);
}
function enterTank(f, t) {
  stopLoops(f);
  Object.assign(f, {
    tank: t, waitTank: null, atk: null, rope: null, charge: 0, beam: null, trail: null, spin: 0, blocking: false
  });
  t.driver = f; Snd.play('clunk'); FX.word(t.x, t.y - 100, 'Roll out!', f.col, 18);
}
function exitTank(f) {
  const t = f.tank; f.tank = null; t.driver = null; if (t.snd) { t.snd.stop(); t.snd = null; }
  f.y = t.y - 66; f.vy = -760; f.ground = null; f.jumps = 1; f.inv = .3; Snd.play('jump');
}
function tankDrive(f, I, hit, dt) {
  const t = f.tank, o = other(f);
  if (hit.u || hit.dash || hit.rope) return exitTank(f);
  f.x = t.x - t.face * 8; f.y = t.y - 22; f.vx = f.vy = 0; f.ground = null; f.face = t.face;
  if (hit.atk && t.cd <= 0) {
    const ca = Math.cos(t.ang), sa = Math.sin(t.ang), px = t.x + t.face * 10, py = t.y - 54, mx = px + t.face * ca * 66,
      my = py - sa * 66;
    G.shots.push({
      k: 'tshell', x: mx, y: my, vx: t.face * ca * 1250, vy: -sa * 1250, g: 500, o: f, life: 3, r: 6, boom: [72, 18]
    });
    t.cd = 1.1; t.vx -= t.face * 130; Snd.play('cannon'); FX.kick(10); FX.flash(mx, my, 34, '#ffb81f');
    FX.smoke(mx, my, 12, '#a6a6ae', 150, 10); Wind.blast(mx, my, 300, 600); FX.ring(mx, my, 36, '#fff', 5);
  }
  if (I.heavy && t.mg <= 0) {
    const mx = t.x + t.face * 64, my = t.y - 30, c = chest(o), a = Math.atan2(c[1] - my, c[0] - mx) + rnd(-.05, .05);
    if (Math.cos(a) * t.face > .3) {
      G.shots.push({
        k: 'bullet', x: mx, y: my, vx: Math.cos(a) * 1500, vy: Math.sin(a) * 1500, o: f, life: 1.6, dmg: 2, past: 0,
        glass: rnd(50, 420)
      });
      t.mg = .1; Snd.play('mg'); FX.flash(mx, my, 12);
    }
  }
}
function tankStep(t, dt) {
  const A = G.arena, d = t.driver, x0 = t.x;
  const v = fallOnto(t, dt, 60);
  if (v > 400) {
    Snd.play('clunk'); Snd.play('heavy'); FX.kick(t.drop ? 20 : 8); FX.smoke(t.x, t.y, 22, '#9a8f80', 260, 12);
    Wind.blast(t.x, t.y, 420, 700); FX.ring(t.x, t.y, 110, '#16161a', 5);
    if (t.drop)
      for (const f of G.f)
        if (f !== t.owner && Math.abs(f.x - t.x) < 72 && f.y <= t.y + 2 && f.y > t.y - 110)
          hurt(f, t.owner, {
            dmg: 16, kx: Math.sign(f.x - t.x || 1) * 720, ky: -520, x: f.x, y: f.y - 40, big: 1, word: 'CRUSH!',
            unblock: 1
          });
    if (t.drop) {
      t.drop = false; const f = t.owner;
      if (f.waitTank === t && Math.abs(f.x - t.x) < 150 && Math.abs(f.y - t.y) < 120 && !f.rag && f.hp > 0 && !G.over)
        enterTank(f, t);
    }
  }
  t.drop = t.drop && !t.ground;
  const drive = d ? (d.inp.r ? 1 : 0) - (d.inp.l ? 1 : 0) : 0;
  t.vx += (drive * 210 - t.vx) * (1 - Math.exp(-4 * dt));
  if (t.ground) t.x += t.vx * dt;
  t.x = clamp(t.x, A.x1 + 66, A.x2 - 66); t.tread += t.x - x0;
  const o = other(t.owner), c = chest(o);
  t.face = Math.sign(o.x - t.x) || t.face;
  const want = clamp(aimArc(t.x + t.face * 10, t.y - 54, c[0], c[1], 1250, 500), -.15, .95);
  t.ang += (want - t.ang) * (1 - Math.exp(-6 * dt));
  t.cd -= dt; t.mg -= dt; t.hit -= dt;
  Object.assign(t.plat, { x1: t.x - 58, x2: t.x + 58, y: t.drop ? -9999 : t.y - 44 });
  for (const f of G.f) if (f.ground === t.plat) f.x += t.x - x0;
  if (d) {
    if (!t.snd) t.snd = Snd.loop('engine'); t.snd.set(Math.min(1, Math.abs(t.vx) / 210));
    if (Math.random() < dt * (4 + Math.abs(t.vx) * .05)) FX.smoke(t.x - t.face * 62, t.y - 36, 1, '#7a7a82', 30, 5);
    if (Math.abs(t.vx) > 40 && Math.random() < dt * 20)
      FX.smoke(t.x - Math.sign(t.vx) * 60, t.y - 4, 1, '#9a8f80', 50, 5);
  } else if (t.snd) { t.snd.stop(); t.snd = null; }
}
function drawTank(c, t) {
  const mine = t.owner.i ? ['#7a5a3a', '#4a3622'] : ['#5c6b3a', '#3a4526'], hull = t.hit > 0 ? '#fff' : mine[0];
  c.save(); c.translate(t.x, t.y); c.scale(t.face, 1); c.lineJoin = 'round'; c.strokeStyle = '#16161a';
  c.lineWidth = 2.5;
  c.save(); c.translate(10, -54); c.rotate(-t.ang); c.fillStyle = mine[1]; c.beginPath(); c.rect(0, -4.5, 64, 9);
  c.rect(58, -6.5, 12, 13); c.fill(); c.stroke(); c.restore();
  c.fillStyle = hull; c.beginPath(); c.ellipse(-4, -44, 32, 19, 0, PI, TAU); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-62, -22); c.lineTo(-55, -44); c.lineTo(52, -44); c.lineTo(66, -28); c.lineTo(62, -22);
  c.closePath(); c.fill(); c.stroke();
  star(c, -18, -33, 6, '#fff');
  c.fillStyle = '#2c2f33'; c.beginPath(); c.roundRect(-64, -23, 128, 23, 11); c.fill(); c.stroke();
  c.strokeStyle = '#55595f'; c.lineWidth = 2; c.setLineDash([5, 5]); c.lineDashOffset = -t.tread * t.face;
  c.beginPath(); c.roundRect(-61, -20, 122, 17, 8); c.stroke(); c.setLineDash([]);
  for (let k = 0; k < 6; k++) {
    const x = -50 + k * 20; c.fillStyle = '#6b7078'; c.beginPath(); c.arc(x, -11.5, 6.5, 0, TAU); c.fill();
    c.strokeStyle = '#16161a'; c.lineWidth = 1.5; c.stroke(); const a = t.tread / 6.5; c.beginPath();
    c.moveTo(x - Math.cos(a) * 5, -11.5 - Math.sin(a) * 5); c.lineTo(x + Math.cos(a) * 5, -11.5 + Math.sin(a) * 5);
    c.stroke();
  }
  c.restore();
  if (!t.drop) {
    const w = 80, x = t.x - w / 2, y = t.y - 96; c.fillStyle = 'rgba(255,255,255,.9)';
    c.fillRect(x - 2, y - 2, w + 4, 10); c.fillStyle = t.owner.col;
    c.fillRect(x, y, (w * Math.max(0, t.hp)) / t.max, 6); c.strokeStyle = '#16161a'; c.lineWidth = 1.5;
    c.strokeRect(x, y, w, 6);
  } else {
    c.strokeStyle = 'rgba(22,22,26,.5)'; c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath();
    c.moveTo(t.x, G.arena.y1); c.lineTo(t.x, t.y - 50); c.stroke(); c.setLineDash([]);
  }
}

// ---- lightning ------------------------------------------------------------
function callLightning(f) {
  const o = other(f); f.en -= 40; f.summon = .55;
  G.storms.push({
    f, o, x: o.x, t: 0, struck: false, bolt: null, cloudY: G.arena.y1 + (G.mode === 'desktop' ? 70 : 40)
  });
  Snd.play('gust'); FX.word(f.x, f.y - 112, 'Thunder!', '#1e6bff', 18);
}
function stormStep(dt) {
  for (const s of G.storms) {
    s.t += dt;
    if (s.t < .85) s.x += clamp(s.o.x - s.x, -270 * dt, 270 * dt);
    if (!s.struck && s.t >= .85) strike(s);
  }
  G.storms = G.storms.filter(s => s.t < 1.5);
}
function strike(s) {
  s.struck = true; const A = G.arena;
  let gy = A.y2; for (const p of G.plats) if (p.y > s.cloudY + 40 && p.y < gy && s.x >= p.x1 && s.x <= p.x2) gy = p.y;
  const o = s.o, hitY = o.rag ? o.rag.p.p.y : o.y - 40,
    hitIt = Math.abs((o.tank ? o.tank.x : o.x) - s.x) < 36 && hitY > s.cloudY;
  const end = hitIt ? Math.max(hitY + 30, s.cloudY + 60) : gy;
  const pts = [[s.x, s.cloudY]]; let x = s.x;
  for (let y = s.cloudY; y < end;) {
    y = Math.min(end, y + rnd(18, 40)); x = y === end ? s.x : x + rnd(-22, 22); pts.push([x, y]);
  }
  const forks = [1, 2].map(() => {
    const k = (1 + Math.random() * (pts.length - 2)) | 0, f = [pts[k]]; let [fx, fy] = pts[k];
    for (let i = 0; i < 4; i++) { fx += rnd(-28, 28) + 10; fy += rnd(15, 30); f.push([fx, fy]); }
    return f;
  });
  s.bolt = { pts, forks, t: .28 };
  Snd.play('thunder'); FX.kick(17); G.flash = .12; Wind.blast(s.x, end, 360, 800);
  FX.sparks(s.x, end, 22, '#8fd0ff', 600); FX.ring(s.x, end, 70, '#8fd0ff', 6);
  if (!hitIt) FX.mark(s.x, gy - 2, 'burn', 34, winAt(s.x, gy - 3));
  else {
    G.inv = .07; Snd.play('zap');
    hurt(o, s.f, {
      dmg: 18, kx: rnd(-80, 80), ky: -340, x: s.x, y: hitY, big: 1, word: 'ZZAP!', zap: 1, char: 1, unblock: 1
    });
  }
}
function drawStorms(c) {
  for (const s of G.storms) {
    const grow = Math.min(1, s.t / .25), fade = s.t > 1.15 ? Math.max(0, 1 - (s.t - 1.15) / .35) : 1, y = s.cloudY;
    c.globalAlpha = fade;
    c.strokeStyle = 'rgba(80,110,160,.55)'; c.lineWidth = 1.5; c.beginPath();
    for (let i = 0; i < 9; i++) {
      const rx = s.x + ((i * 37 + G.time * 120) % 110) - 55, ry = y + 18 + ((i * 53 + G.time * 520) % 90);
      c.moveTo(rx, ry); c.lineTo(rx - 4, ry + 10);
    }
    c.stroke();
    const inner = s.t > .55 && Math.random() < .35;
    for (const [dx, dy, r] of [[-34, 4, 20], [-14, -8, 26], [12, -4, 24], [34, 6, 19], [0, 10, 22]]) {
      c.fillStyle = inner ? '#8a93a6' : '#3d4048'; c.beginPath(); c.arc(s.x + dx * grow, y + dy, r * grow, 0, TAU);
      c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.arc(s.x - 10, y - 12, 16 * grow, 0, TAU); c.fill();
    if (s.bolt && s.t - .85 < s.bolt.t && ((G.time * 40) | 0) % 3) {
      const path = p => { c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (const q of p) c.lineTo(q[0], q[1]); };
      c.lineCap = c.lineJoin = 'round';
      for (const [col, w] of [['rgba(150,200,255,.45)', 14], ['#6fb7ff', 6], ['#ffffff', 2.4]]) {
        c.strokeStyle = col; c.lineWidth = w; path(s.bolt.pts); c.stroke();
        for (const f of s.bolt.forks) { c.lineWidth = w * .5; path(f); c.stroke(); }
      }
    }
    c.globalAlpha = 1;
  }
}
function objsStep(dt) { for (const o of G.objs.slice()) (o.k === 'tank' ? tankStep : cannonStep)(o, dt); }
function drawObjs(c, tanks) {
  for (const o of G.objs)
    if ((o.k === 'tank') === tanks) {
      if (tanks && o.driver) drawFighter(c, o.driver);
      (tanks ? drawTank : drawCannon)(c, o);
    }
}
