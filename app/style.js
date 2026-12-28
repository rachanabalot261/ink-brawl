'use strict';
// The "animation" feel: a camera that follows and punches in, squash and stretch, limb smears, dust and shadows.
const CAM = { x: 0, y: 0, z: 1, punch: 0, px: 0, py: 0, ready: false };
function camStep(dt) {
  const p = G.panel, A = G.arena, panel = G.mode === 'panel' && G.playing;
  const cx0 = p.x + p.w / 2, cy0 = p.y + BAR + (p.h - BAR) / 2, vw = p.w, vh = p.h - BAR;
  let tx = cx0, ty = cy0, tz = 1, rate = 4;
  if (panel) {
    const pts = G.f.map(chest);
    for (const f of G.f)
      if (f.beam) { const g = beamGeo(f); pts.push([g.x + g.vx * f.beam.len, g.y + g.vy * f.beam.len]); }
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), dx = Math.max(...xs) - Math.min(...xs),
      dy = Math.max(...ys) - Math.min(...ys);
    tz = clamp(Math.min(vw / (dx + 520), vh / (dy + 360)), 1, 1.5);
    tx = (Math.max(...xs) + Math.min(...xs)) / 2; ty = (Math.max(...ys) + Math.min(...ys)) / 2 + 20;
    if (G.over && G.overT < 1.6) {
      const l = G.f.find(f => f !== G.over.winner) || G.f[0], c = chest(l); tx = c[0]; ty = c[1]; tz = 1.75; rate = 6;
    }
    if (CAM.punch > 0) {
      tz += CAM.punch * .22; tx += (CAM.px - tx) * CAM.punch * .5; ty += (CAM.py - ty) * CAM.punch * .5; rate = 10;
    }
  } else rate = 14;
  if (!CAM.ready) { CAM.x = tx; CAM.y = ty; CAM.ready = true; }
  const e = 1 - Math.exp(-rate * dt);
  CAM.z += (tz - CAM.z) * e; CAM.x += (tx - CAM.x) * e; CAM.y += (ty - CAM.y) * e;
  const hw = vw / 2 / CAM.z, hh = vh / 2 / CAM.z;
  // the floor stays where it is on screen; the camera only looks up from it
  const yMax = A.y2 - (A.y2 - cy0) / CAM.z;
  CAM.x = clamp(CAM.x, A.x1 - 6 + hw, A.x2 + 6 - hw); CAM.y = clamp(CAM.y, Math.min(yMax, A.y1 - 30 + hh), yMax);
  if (!panel && G.mode !== 'cracking') { CAM.x = cx0; CAM.y = cy0; }
  CAM.punch = Math.max(0, CAM.punch - dt * 3.2);
}
// the middle of the paper on the screen, where the camera shows CAM.x and CAM.y; null when there is no camera
function camCentre() {
  if ((G.mode !== 'panel' && G.mode !== 'cracking') || (Math.abs(CAM.z - 1) < .002 && !G.playing)) return null;
  const p = G.panel; return [p.x + p.w / 2, p.y + BAR + (p.h - BAR) / 2];
}
function camApply(c) {
  const m = camCentre(); if (!m) return;
  c.translate(m[0], m[1]); c.scale(CAM.z, CAM.z); c.translate(-CAM.x, -CAM.y);
}
// the way back: which place in the game is drawn at this place on the screen
function camPoint(q) {
  const m = camCentre(); if (!m) return { x: q.x, y: q.y };
  return { x: (q.x - m[0]) / CAM.z + CAM.x, y: (q.y - m[1]) / CAM.z + CAM.y };
}
function camPunch(x, y, k = 1) { CAM.punch = Math.max(CAM.punch, k); CAM.px = x; CAM.py = y; }
// squash and stretch, applied to the drawn joints around the feet
function squash(f, o) {
  const k = f.sq || 0; if (Math.abs(k) < .01 || f.rag || f.spin) return o;
  for (const n of ['p', 's', 'h', 'ef', 'hf', 'eb', 'hb', 'kf', 'ff', 'kb', 'fb'])
    o[n] = [f.x + (o[n][0] - f.x) * (1 - k * .45), f.y + (o[n][1] - f.y) * (1 + k)];
  return o;
}
function styleStep(f, dt) {
  f.sq = (f.sq || 0) * Math.exp(-11 * dt);
  // remember the fastest-moving hand or foot during an unarmed attack, for the smear
  const j = joints(f);
  if (f.atk && !f.atk.blade && f.atkT >= f.atk.act[0] * .5 && f.atkT <= f.atk.act[1] + .04) {
    const last = f.smearPrev; let best = null, bv = 0;
    if (last)
      for (const [e, h] of [['ef', 'hf'], ['eb', 'hb'], ['kf', 'ff'], ['kb', 'fb']]) {
        const v = Math.hypot(j[h][0] - last[h][0], j[h][1] - last[h][1]);
        if (v > bv) { bv = v; best = [e, h]; }
      }
    if (best && bv > 2.2) {
      (f.smear ||= []).push({ a: j[best[0]], b: j[best[1]], life: .09 });
      if (f.smear.length > 10) f.smear.shift();
    }
  }
  f.smearPrev = j;
  if (f.smear) { for (const s of f.smear) s.life -= dt; f.smear = f.smear.filter(s => s.life > 0); }
  // footstep dust while running
  if (f.ground && Math.abs(f.vx) > 240 && !f.atk) {
    const s = Math.sin(f.phase);
    if (Math.sign(s) !== Math.sign(f.lastS || 0))
      FX.add({
        k: 'smoke', x: f.x - Math.sign(f.vx) * 6, y: f.y - 2, vx: -f.vx * .15, vy: -rnd(10, 30), g: -20, life: .3,
        r: rnd(3, 5), col: '#c9c6c0'
      });
    f.lastS = s;
  }
  // skid when turning hard on the ground
  if (f.ground && f.lastVx && Math.sign(f.vx) !== Math.sign(f.lastVx) && Math.abs(f.lastVx) > 250) {
    FX.smoke(f.x, f.y - 2, 3, '#c9c6c0', 60, 5);
  }
  f.lastVx = f.vx;
}
function drawSmear(c, f) {
  if (!f.smear || f.smear.length < 2) return;
  for (let i = 1; i < f.smear.length; i++) {
    const a = f.smear[i - 1], b = f.smear[i]; c.globalAlpha = Math.min(1, b.life / .09) * .28;
    c.fillStyle = f.col; c.beginPath(); c.moveTo(a.a[0], a.a[1]); c.lineTo(a.b[0], a.b[1]); c.lineTo(b.b[0], b.b[1]);
    c.lineTo(b.a[0], b.a[1]); c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
}
// a soft shadow on the surface under each fighter
function drawShadow(c, f) {
  if (f.tank) return;
  let y = G.arena.y2; const x = f.rag ? f.rag.p.p.x : f.x, fy = f.rag ? f.rag.p.p.y : f.y;
  for (const p of G.plats) if (x >= p.x1 && x <= p.x2 && p.y >= fy - 2 && p.y < y) y = p.y;
  const h = y - fy, k = clamp(1 - h / 260, .15, 1);
  c.fillStyle = `rgba(20,20,30,${.14 * k})`; c.beginPath();
  c.ellipse(x, y + 1, 20 * (.5 + .5 * k), 4 * (.5 + .5 * k), 0, 0, TAU); c.fill();
}
