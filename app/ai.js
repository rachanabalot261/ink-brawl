'use strict';
// The computer player presses the same keys a person would.
const LEVEL = [
  { react: .42, go: .4, guard: .12, mash: 4 },
  { react: .24, go: .7, guard: .38, mash: 7 },
  { react: .12, go: .95, guard: .66, mash: 10 }
];
const MELEE = [0, 1, 2, 3, 4];
function think(f, dt) {
  const L = LEVEL[G.level], I = f.inp, o = other(f), a = f.ai, hit = I.hit;
  if (G.clash) { if (Math.random() < L.mash * dt) { hit.sp = 1; f.mash++; } return; }
  if (f.rag || f.stun > 0 || f.beam) return;
  const tx = o.tank ? o.tank.x : o.x, dx = tx - f.x, ad = Math.abs(dx), dir = Math.sign(dx) || 1, dy = o.y - f.y;
  a.t -= dt;
  if (f.item) {
    a.hold = (a.hold || 0) + dt; I.l = I.r = I.d = I.atk = 0;
    if ((a.hold > L.react + .25 && o.inv <= 0) || a.hold > 2.5) { hit.grab = 1; a.hold = 0; a.t = .2; }
    return;
  }
  if (f.tank) return tankBrain(f, o, a, L, dt, ad, dir);
  const storm = G.storms.find(s => s.o === f && !s.struck);
  if (storm && !a.dodged && Math.random() < L.guard * 1.5) {
    a.dodged = 1; I.l = I.r = I.d = 0; I[Math.random() < .5 ? 'l' : 'r'] = 1;
    if (Math.random() < .5) hit.dash = 1;
    a.t = .35;
    return;
  }
  if (!storm) a.dodged = 0;
  if (a.burst > 0) { a.burst -= dt; I.atk = 1; if (!W(f).auto && f.shotCd <= 0) hit.atk = 1; } else I.atk = 0;
  if (a.charge > 0) { a.charge -= dt; I.sp = 1; if (a.charge <= 0 || ad < 70) { a.charge = 0; I.sp = 0; } return; }
  if (f.hang) {
    I.l = I.r = I.d = 0;
    if (f.hang.t > .45 && !f.hang.climb) {
      if (dy > 60) I.d = 1;
      else hit.u = 1;
    }
    a.t = .1;
    return;
  }
  if (f.rope) {
    I.u = 1; a.rope = (a.rope || 0) + dt;
    if (a.rope > .9 || f.rope.len < 40) { hit.rope = 1; a.rope = 0; a.t = .25; }
    return;
  }
  // go and get in the tank that was called
  if (f.waitTank && (a.waitT = (a.waitT || 0) + dt) > 4) { f.waitTank = null; a.waitT = 0; I.want = 1; }
  if (f.waitTank && G.objs.includes(f.waitTank) && !f.waitTank.drop) {
    const t = f.waitTank; I.l = I.r = 0;
    if (Math.abs(t.x - f.x) > 60) I[t.x > f.x ? 'r' : 'l'] = 1;
    else if (f.wep === 8) hit.atk = 1;
    else I.want = 8;
    if (Math.abs(t.y - f.y) > 60 && f.ground) hit.u = I.u = 1;
    return;
  }
  if (!f.ground && f.vy > 60 && dy < -70 && f.jumps > 0) { hit.u = 1; I.u = 1; }
  if (a.t > 0) return;
  a.t = L.react * rnd(.7, 1.4); I.l = I.r = I.d = I.u = 0;
  const walk = s => { I[s > 0 ? 'r' : 'l'] = 1; },
    melee = () => {
      if (!MELEE.includes(f.wep) || Math.random() < .08)
        I.want = MELEE[(1 + Math.random() * 4) | 0] * (Math.random() < .85 ? 1 : 0);
    };
  // keep working the cannon once it is down
  const cn = G.objs.find(q => q.k === 'cannon' && q.owner === f);
  if (f.wep === 7 && cn && ad > 160) {
    if (Math.abs(cn.x - f.x) > 60) walk(cn.x - f.x);
    else if (cn.fuse <= 0 && cn.cd <= 0) hit.atk = 1;
    if (Math.random() < .25) a.t = .1;
    else return;
  }
  // defend
  const shot = G.shots.some(s => s.o === o && Math.abs(s.x - f.x) < 240 && (f.x - s.x) * s.vx > 0);
  if (((o.atk && ad < 125) || shot || o.beam) && Math.random() < L.guard) {
    const r = Math.random();
    if (o.beam || r < .25) { hit.u = 1; I.u = 1; walk(Math.random() < .5 ? dir : -dir); } else if (r < .5) {
      hit.dash = 1; walk(dir);
    } else if (f.ground) { I.d = 1; a.t = .28; }
    return;
  }
  if (o.hp <= 0) return;
  if (o.inv > .2 && ad < 120 && !o.tank) { walk(-dir); return; }
  if (o.tank && ad < 200) {
    if (Math.random() < .5) walk(-dir);
    else {
      if (f.wep !== 3) I.want = 3;
      else hit.atk = 1;
      walk(dir);
    }
    return;
  }
  if (dy < -210 && f.ground && Math.random() < .5) { if (Math.random() < .5) walk(dir); hit.rope = 1; return; }
  if (dy < -60 && ad < 260) { if (ad > 40) walk(dir); hit.u = 1; I.u = 1; a.t = .55; return; }
  if (dy > 80 && f.ground && !f.ground.floor && ad < 300) {
    if (Math.random() < .6) { I.d = 1; hit.u = 1; }
    walk(dir);
    return;
  }
  if (Live.active && ad > 130 && f.ground && Math.random() < .4 && Live.nearest(f, 270)) {
    hit.grab = 1; a.hold = 0;
    return;
  }
  if (Live.active && ad > 220 && f.ground && Math.random() < .35) {
    const p = Live.loose.find(
      p =>
        p.k === 'piece' && !p.by && !p.home && p.still > .2 && p.w <= 300 && Math.abs(p.y - f.y) < 40 &&
          Math.abs(p.x - f.x) < 280
    );
    if (p) { walk(p.x - f.x); a.t = .22; return; }
  }
  const r = Math.random();
  if (ad > 230) {
    if (r < .22) {
      const w = Math.random() < .5 ? 5 : 6;
      if (f.wep !== w) I.want = w;
      a.burst = rnd(.35, .9);
      if (Math.random() < .5) walk(dir);
      a.t = .3;
    } else if (r < .3 && f.en >= 45 && f.ground) { I.d = 1; hit.sp = 1; a.t = .25; }
    else if (r < .37 && f.ground && ad > 300) {
      if (f.wep !== 7) I.want = 7;
      else hit.atk = 1;
      a.t = .2;
    } else if (r < .41 && !f.tankUsed && f.ground && ad > 320) {
      if (f.wep !== 8) I.want = 8;
      else hit.atk = 1;
      a.t = .2;
    } else if (r < .55 && f.en > 35) { a.charge = rnd(.5, 1.15); hit.sp = 1; I.sp = 1; }
    else if (r < .64 && f.en > 14) { hit.sp = 1; I.sp = 0; }
    else if (r < .7 && f.wep === 2) hit.heavy = 1;
    else { walk(dir); if (Math.random() < .22) hit.u = I.u = 1; if (Math.random() < .2) hit.dash = 1; }
  } else if (ad > (f.wep === 3 || f.wep === 4 ? 115 : f.wep === 1 ? 88 : 54)) {
    walk(dir);
    if (!MELEE.includes(f.wep)) {
      if (Math.random() < .6) melee();
      else a.burst = .25;
    }
    if (Math.random() < .12) hit.u = I.u = 1;
  } else if (Math.random() < L.go) {
    a.burst = 0; if (!MELEE.includes(f.wep) && Math.random() < .7) { melee(); return; }
    if (Math.random() < .24) hit.heavy = 1;
    else hit.atk = 1;
    a.t = Math.min(a.t, .15);
  } else if (Math.random() < .5) walk(-dir);
}
function tankBrain(f, o, a, L, dt, ad, dir) {
  const I = f.inp, t = f.tank;
  if (t.hp < 26 || (o.hp <= 0 && !G.over)) { I.hit.u = 1; return; }
  I.heavy = ad < 420 && Math.random() < .9 ? 1 : 0;
  if (a.t > 0) return;
  a.t = L.react * rnd(.8, 1.5); I.l = I.r = 0;
  if (ad > 430) I[dir > 0 ? 'r' : 'l'] = 1;
  else if (ad < 200) I[dir > 0 ? 'l' : 'r'] = 1;
  if (t.cd <= 0 && Math.random() < .7) I.hit.atk = 1;
}
