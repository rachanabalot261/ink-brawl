'use strict';
const cv = document.getElementById('c'), c = cv.getContext('2d'), menu = document.getElementById('menu'),
  $ = id => document.getElementById(id);
const saved = (() => {
  try { return JSON.parse(localStorage.getItem('inkbrawl') || '{}'); } catch (e) { return {}; }
})();
Live.want = saved.live !== false;
Object.assign(G, { level: saved.level ?? 1, weather: saved.weather ?? 1, cos: saved.cos || [1, 5] });
const save = () => {
  try {
    localStorage.setItem(
      'inkbrawl', JSON.stringify({ level: G.level, weather: G.weather, cos: G.cos, live: Live.want })
    );
  } catch (e) {}
};

// ---- layout ----------------------------------------------------------------
function layout() {
  const d = devicePixelRatio || 1; G.W = innerWidth; G.H = innerHeight;
  cv.width = Math.round(G.W * d); cv.height = Math.round(G.H * d); placePanel();
}
function showMenu(on, msg) {
  menu.hidden = !on; $('resume').hidden = !(G.playing && G.paused);
  if (on) {
    $('sub').textContent = msg || 'Two ink fighters. One white page. Press F9 to break out.'; placeMenu();
    G.f.forEach(stopLoops);
  }
}
function placeMenu() {
  const p = G.panel;
  Object.assign(menu.style, {
    left: p.x + 2 + 'px', top: p.y + BAR + 'px', width: p.w - 4 + 'px', height: p.h - BAR - 2 + 'px'
  });
}

// ---- breaking out, and coming back ------------------------------------------
function makeShards() {
  const p = G.panel, cx = p.x + p.w / 2 + rnd(-60, 60), cy = p.y + p.h / 2 + rnd(-40, 40), as = [];
  for (let i = 0; i < 15; i++) as.push((i / 15) * TAU - PI + rnd(0, .3));
  for (const [x, y] of [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]])
    as.push(Math.atan2(y - cy, x - cx));
  as.sort((a, b) => a - b);
  const edge = a => {
    const u = Math.cos(a), v = Math.sin(a);
    return Math.min(
      u > 0 ? (p.x + p.w - cx) / u : u < 0 ? (p.x - cx) / u : 1e9,
      v > 0 ? (p.y + p.h - cy) / v : v < 0 ? (p.y - cy) / v : 1e9
    );
  };
  const rays = as.map(a => {
    const e = edge(a);
    return [0, rnd(.2, .34), rnd(.52, .72), 1].map(k => [cx + Math.cos(a) * e * k, cy + Math.sin(a) * e * k]);
  });
  G.shards = []; G.crack = { x: cx, y: cy };
  rays.forEach((r, i) => {
    const q = rays[(i + 1) % rays.length];
    for (let k = 0; k < 3; k++) {
      const pts = k ? [r[k], r[k + 1], q[k + 1], q[k]] : [r[0], r[1], q[1]],
        mx = pts.reduce((s, v) => s + v[0], 0) / pts.length, my = pts.reduce((s, v) => s + v[1], 0) / pts.length;
      const a = Math.atan2(my - cy, mx - cx), v = rnd(250, 800);
      G.shards.push({
        mx, my, pts: pts.map(v => [v[0] - mx, v[1] - my]), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 320, w: rnd(-7, 7)
      });
    }
  });
}
function toggleDesktop() {
  if (G.mode === 'panel') {
    if (!G.playing) startMatch(G.players);
    G.paused = false; showMenu(false); makeShards(); G.mode = 'cracking'; G.modeT = 0; Snd.play('glass');
    host.desktop(true); Live.start(); host.ignore(false); ignoring = false;
  } else if (G.mode === 'desktop') {
    Live.stop(); G.mode = 'returning'; G.modeT = 0; G.shots = []; G.clash = null; clearObjs(); FX.clear(); makeShards();
    Snd.play('dash');
    G.f.forEach((f, i) => {
      stopLoops(f); f.rag = null; f.rope = null; f.hang = null; f.atk = null; f.beam = null; f.charge = 0; f.stun = 0;
      f.trail = null; f.ground = null; f.from = [f.x, f.y];
      f.to = [G.panel.x + G.panel.w * (i ? .7 : .3), G.panel.y + G.panel.h - 26];
    });
  }
}
function transition(dt) {
  G.modeT += dt;
  if (G.mode === 'cracking' && G.modeT > .65) {
    G.mode = 'desktop'; G.modeT = 0; FX.marks = []; clearObjs(); buildArena(); G.outline = 2.2; Snd.play('shatter');
    FX.kick(22); G.slow = .5;
    const p = G.panel; FX.ring(G.crack.x, G.crack.y, p.w * .5, '#fff', 14);
    Wind.blast(G.crack.x, G.crack.y, 1400, 1200);
    G.f.forEach((f, i) => {
      if (f.rag) pushRag(f, (i ? 1 : -1) * 500, -900);
      else {
        Object.assign(f, {
          ground: null, vy: -980, vx: (i ? 1 : -1) * 380, jumps: 2, flip: .4, atk: null, stun: 0, inv: 1
        });
      }
    });
    G.toast = {
      t: 5,
      s: Live.want
        ? 'R grabs the blue-boxed thing, R again throws it. Hold W under a word to hang. Or drag anything with the mouse. Esc to go back.'
        : 'The whole desktop is yours. Window tops are platforms. F9 or Esc to go back.'
    };
  }
  if (G.mode === 'returning') {
    const k = Math.min(1, G.modeT / .75), e = k * k * (3 - 2 * k);
    G.f.forEach(f => {
      f.x = f.from[0] + (f.to[0] - f.from[0]) * e; f.y = f.from[1] + (f.to[1] - f.from[1]) * e - Math.sin(k * PI) * 130;
      f.spin = k * TAU;
      for (let i = 0; i < 10; i++) f.pose[i] += (POSE.up[i] - f.pose[i]) * .1;
    });
    if (k >= 1) {
      G.mode = 'panel'; buildArena();
      G.f.forEach(f => { f.spin = 0; f.vx = f.vy = 0; f.y = G.arena.y2; f.ground = FLOOR; if (f.hp <= 0) f.hp = 0; });
      if (G.over) newRoundSoon();
      Snd.play('land'); FX.kick(8); host.desktop(false);
    }
  }
}
// ---- drawing -------------------------------------------------------------------
function drawPanel() {
  const p = G.panel;
  c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 22; c.shadowOffsetY = 6; c.fillStyle = '#fff';
  c.fillRect(p.x, p.y, p.w, p.h); c.restore();
  c.fillStyle = '#ececf1'; c.fillRect(p.x, p.y, p.w, BAR); c.strokeStyle = '#16161a'; c.lineWidth = 2;
  c.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
  c.beginPath(); c.moveTo(p.x, p.y + BAR); c.lineTo(p.x + p.w, p.y + BAR); c.stroke();
  c.fillStyle = '#16161a'; c.font = '700 14px "Segoe Print","Segoe UI"'; c.textAlign = 'left';
  c.textBaseline = 'middle'; c.fillText('Ink Brawl', p.x + 14, p.y + BAR / 2 + 1);
  c.lineWidth = 2; const y = p.y + BAR / 2, x = p.x + p.w - 22; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x - 5, y - 5); c.lineTo(x + 5, y + 5); c.moveTo(x + 5, y - 5); c.lineTo(x - 5, y + 5);
  c.moveTo(x - 40, y + 4); c.lineTo(x - 29, y + 4); c.stroke();
}
function drawBeam(f) { if (f.beam) drawBeamFx(c, f); }
function drawShards(t, alpha) {
  c.globalAlpha = alpha; c.lineWidth = 1.5; c.strokeStyle = '#16161a'; c.fillStyle = '#fff';
  for (const s of G.shards) {
    const x = s.mx + s.vx * t, y = s.my + s.vy * t + 1100 * t * t;
    if (y > G.H + 200) continue;
    c.save(); c.translate(x, y); c.rotate(s.w * t); c.beginPath();
    for (const [a, b] of s.pts) c.lineTo(a, b);
    c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  c.globalAlpha = 1;
}
function drawShot(s) {
  c.lineCap = 'round';
  if (s.k === 'ball') {
    drawBallShot(c, s);
  } else if (s.k === 'knife') {
    c.save(); c.translate(s.x, s.y); c.rotate(s.a); c.strokeStyle = 'rgba(160,170,190,.35)'; c.lineWidth = 2;
    c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(-12, 0); c.lineTo(13, 0); c.stroke();
    c.strokeStyle = '#5b6472'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-2, 0); c.lineTo(13, 0); c.stroke();
    c.strokeStyle = '#2b2430'; c.beginPath(); c.moveTo(-12, 0); c.lineTo(-4, 0); c.stroke(); c.restore();
  } else if (s.k === 'cball' || s.k === 'tshell') {
    const a = Math.atan2(s.vy, s.vx); c.save(); c.translate(s.x, s.y); c.rotate(a);
    if (s.k === 'tshell') {
      c.fillStyle = 'rgba(255,150,40,.7)'; c.beginPath(); c.moveTo(-6, -3); c.lineTo(-22 - rnd(0, 6), 0);
      c.lineTo(-6, 3); c.fill(); c.fillStyle = '#3a3f45'; c.beginPath(); c.ellipse(0, 0, 9, 4.5, 0, 0, TAU); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
    } else {
      c.fillStyle = '#1b1c20'; c.beginPath(); c.arc(0, 0, s.r, 0, TAU); c.fill(); c.strokeStyle = '#fff';
      c.lineWidth = 2; c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(-3, -3, 2.6, 0, TAU);
      c.fill();
    }
    c.restore();
  } else {
    const n = Math.hypot(s.vx, s.vy);
    for (const [k, w, l] of [['rgba(255,170,40,.6)', 4, 46], ['#16161a', 2.6, 12]]) {
      c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(s.x, s.y);
      c.lineTo(s.x - (s.vx / n) * l, s.y - (s.vy / n) * l); c.stroke();
    }
  }
}
function hud() {
  const desk = G.mode !== 'panel' && G.mode !== 'cracking', p = G.panel, W0 = desk ? 620 : p.w - 40,
    x0 = desk ? (G.W - W0) / 2 : p.x + 20, y0 = desk ? 12 : p.y + BAR + 12, bw = W0 / 2 - 34;
  if (desk) {
    c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.roundRect(x0 - 14, y0 - 8, W0 + 28, 60, 12); c.fill();
    c.strokeStyle = '#16161a'; c.lineWidth = 2; c.stroke();
  }
  c.textBaseline = 'middle';
  G.f.forEach((f, i) => {
    const x = i ? x0 + W0 - bw : x0,
      fill = (v, y, h, col) => {
        c.fillStyle = col; const w = (bw * clamp(v, 0, 100)) / 100; c.fillRect(i ? x + bw - w : x, y, w, h);
      };
    c.fillStyle = '#e4e4ea'; c.fillRect(x, y0, bw, 15); fill(f.hpShow, y0, 15, '#ffc21f'); fill(f.hp, y0, 15, f.col);
    c.strokeStyle = '#16161a'; c.lineWidth = 2; c.strokeRect(x, y0, bw, 15);
    c.fillStyle = '#e4e4ea'; c.fillRect(x, y0 + 19, bw, 6); fill(f.en, y0 + 19, 6, ELEM[f.elem || 0].edge);
    const w = WEP[f.wep],
      extra = f.tank
        ? ' (driving)'
        : w.k === 'gun'
          ? f.reload > 0
            ? ', reloading'
            : ' ' + f.ammo[f.wep]
          : w.k === 'tank' && f.tankUsed
            ? ' (used)'
            : '';
    c.fillStyle = '#16161a'; c.font = '600 12px "Segoe UI"'; c.textAlign = i ? 'right' : 'left';
    c.fillText(f.name + (!f.cpu && f.aiOn ? ' (autopilot)' : ''), i ? x + bw : x, y0 + 37);
    c.textAlign = i ? 'left' : 'right';
    c.fillText((f.tank ? 'Tank' : w.n) + extra + (f.elem ? ' · ' + ELEM[f.elem].n : ''), i ? x : x + bw, y0 + 37);
    for (let n = 0; n < 3; n++) {
      c.beginPath(); c.arc(x0 + W0 / 2 + (i ? 1 : -1) * (9 + n * 8), y0 + 8, 3, 0, TAU);
      c.fillStyle = n < f.wins ? f.col : '#fff'; c.fill(); c.lineWidth = 1.2; c.stroke();
    }
    if (f.combo > 2 && G.time - f.comboT < 1) {
      c.font = '900 20px "Segoe Print","Segoe UI"'; c.textAlign = i ? 'right' : 'left'; const cx = i ? x + bw : x;
      c.lineWidth = 5; c.strokeStyle = '#fff'; c.strokeText(f.combo + ' hits!', cx, y0 + 66); c.fillStyle = f.col;
      c.fillText(f.combo + ' hits!', cx, y0 + 66);
    }
  });
}
function bigText(s, sub) {
  const A = G.arena, x = (A.x1 + A.x2) / 2, y = A.y1 + (A.y2 - A.y1) * .4; c.save(); c.translate(x, y); c.rotate(-.04);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.font = '900 68px "Segoe Print","Segoe UI"'; c.lineWidth = 12; c.strokeStyle = '#fff'; c.strokeText(s, 0, 0);
  c.fillStyle = '#16161a'; c.fillText(s, 0, 0);
  if (sub) {
    c.font = '700 22px "Segoe Print","Segoe UI"'; c.lineWidth = 7; c.strokeText(sub, 0, 56); c.fillText(sub, 0, 56);
  }
  c.restore();
}
function draw() {
  const d = devicePixelRatio || 1; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, G.W, G.H);
  const inPanel = G.mode === 'panel' || G.mode === 'cracking', p = G.panel; c.save();
  if (inPanel) {
    drawPanel(); c.beginPath();
    c.rect(
      p.x + 2, p.y + BAR + 1, p.w - 4,
      (G.playing && G.mode === 'panel' ? G.arena.y2 + 6 : p.y + p.h - 2) - p.y - BAR - 1
    );
    c.clip();
  }
  // the impact frame: a split second of black page and white figures
  if (G.inv > 0 && inPanel && G.playing) {
    c.fillStyle = '#0e0e12'; c.fillRect(p.x, p.y + BAR, p.w, p.h - BAR); camApply(c);
    for (const f of G.f) drawFigure(c, joints(f), '#fff', false, 4);
    c.restore();
    return;
  }
  if (inPanel) camApply(c);
  if (G.mode === 'returning') drawShards(Math.max(0, .75 - G.modeT) * 1.2, clamp(G.modeT * 4, 0, 1));
  if (FX.shake > .3) c.translate(rnd(-1, 1) * FX.shake * .7, rnd(-1, 1) * FX.shake * .7);
  if (inPanel) {
    c.strokeStyle = '#16161a'; c.lineWidth = 3; c.lineCap = 'round';
    for (const q of G.base) { c.beginPath(); c.moveTo(q.x1, q.y + 2); c.lineTo(q.x2, q.y + 2); c.stroke(); }
  }
  if (G.mode === 'desktop')
    for (const q of G.base)
      if (q.ink)
        for (const [k, w] of [['rgba(255,255,255,.95)', 9], ['#16161a', 4]]) {
          c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x1, q.y + 3);
          c.lineTo(q.x2, q.y + 3); c.stroke();
        }
  if (G.mode === 'desktop') Live.drawUnder(c);
  if (G.outline > 0) {
    c.globalAlpha = Math.min(1, G.outline) * .9; c.lineWidth = 4; c.strokeStyle = '#1e6bff';
    for (const q of G.base) if (!q.floor) { c.beginPath(); c.moveTo(q.x1, q.y); c.lineTo(q.x2, q.y); c.stroke(); }
    c.globalAlpha = 1;
  }
  if (G.playing) {
    FX.drawMarks(c); Wind.drawLines(c); Wind.drawLeaves(c); FX.drawBack(c);
    for (const f of G.f) drawShadow(c, f);
    if (G.mode === 'desktop') Live.drawLoose(c, false);
    drawObjs(c, false);
    for (const f of G.f) if (!f.tank) drawFighter(c, f);
    if (G.mode === 'desktop') Live.drawLoose(c, true);
    drawObjs(c, true);
    for (const s of G.shots) drawShot(s);
    G.f.forEach(drawBeam);
    if (G.clash && G.clash.x)
      drawOrb(
        c, G.clash.x, G.clash.y, 34 + Math.sin(G.time * 60) * 5, (((G.time * 20) | 0) & 1 ? G.f[0] : G.f[1]).elem || 0
      );
    drawStorms(c); FX.drawFront(c);
    if (G.flash > 0) {
      c.fillStyle = `rgba(235,245,255,${G.flash * 4})`;
      if (inPanel) c.fillRect(p.x, p.y, p.w, p.h);
      else
        for (const s of G.storms)
          if (s.bolt) {
            const g = c.createRadialGradient(s.x, G.H / 2, 0, s.x, G.H / 2, 420);
            g.addColorStop(0, `rgba(235,245,255,${G.flash * 3})`); g.addColorStop(1, 'rgba(235,245,255,0)');
            c.fillStyle = g; c.fillRect(s.x - 420, 0, 840, G.H);
          }
    }
  }
  c.restore();
  if (G.mode === 'cracking') {
    const r = (G.modeT / .6) ** 1.5 * p.w * .75; c.save(); c.beginPath(); c.arc(G.crack.x, G.crack.y, r, 0, TAU);
    c.clip(); c.strokeStyle = '#16161a'; c.lineWidth = 2;
    for (const s of G.shards) {
      c.beginPath();
      for (const [a, b] of s.pts) c.lineTo(s.mx + a, s.my + b);
      c.closePath(); c.stroke();
    }
    c.restore();
  }
  if (G.mode === 'desktop' && G.modeT < 1.3) drawShards(G.modeT, clamp((1.3 - G.modeT) * 2, 0, 1));
  if (G.playing && G.mode !== 'returning') {
    hud();
    if (G.over) {
      if (G.overT > .35)
        bigText(G.over.match ? G.over.winner.name.split(' ')[0] + ' wins!' : 'K.O.', G.over.match ? 'Match over' : '');
    } else if (G.intro > 0 && G.mode === 'panel') bigText(G.intro > .35 ? 'Ready' : 'Fight!');
    if (G.mode === 'panel') {
      c.fillStyle = '#55555e'; c.font = '12px "Segoe UI"'; c.textAlign = 'center';
      c.fillText('F9: break out to your desktop     Esc: pause', p.x + p.w / 2, p.y + p.h - 12);
    }
  }
  if (G.mode === 'desktop' && G.toast) {
    c.font = '600 14px "Segoe UI"'; c.textAlign = 'center'; const w = c.measureText(G.toast.s).width + 32, y = 84;
    c.globalAlpha = Math.min(1, G.toast.t); c.fillStyle = 'rgba(22,22,26,.92)'; c.beginPath();
    c.roundRect(G.W / 2 - w / 2, y, w, 32, 9); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle';
    c.fillText(G.toast.s, G.W / 2, y + 16); c.globalAlpha = 1;
  }
}

// ---- outfit previews in the menu ----------------------------------------------------
const previews = [0, 1].map(i => {
  const f = makeFighter(i, '', i ? '#d8371a' : '#17171c', false, G.cos[i]); resetFighter(f, 60, 122, i ? -1 : 1);
  f.ground = { y: 122, x1: -1e9, x2: 1e9 }; f.wep = i ? 3 : 1;
  return f;
});
function drawPreviews(dt) {
  if (menu.hidden) return;
  const saveG = G.f; G.f = previews;
  for (const [i, f] of previews.entries()) {
    const cvp = $('pv' + i), q = cvp.getContext('2d'), d = devicePixelRatio || 1;
    if (cvp.width !== 120 * d) { cvp.width = 120 * d; cvp.height = 130 * d; }
    f.costume = G.cos[i]; poseStep(f, dt, false); costumeStep(f, dt);
    q.setTransform(d, 0, 0, d, 0, 0); q.clearRect(0, 0, 120, 130); drawFighter(q, f);
    $('cn' + i).textContent = COSTUMES[G.cos[i]].n;
  }
  G.f = saveG;
}

// ---- main loop ------------------------------------------------------------------
let prev = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - prev) / 1000); prev = now;
  const run = G.playing && !G.paused;
  if (G.inv > 0) G.inv -= dt; if (G.flash > 0) G.flash -= dt;
  if (run) {
    if (G.mode === 'cracking' || G.mode === 'returning') transition(dt);
    else if (G.mode === 'desktop') G.modeT += dt;
    if (G.outline > 0) G.outline -= dt; if (G.toast && (G.toast.t -= dt) <= 0) G.toast = null;
    camStep(dt);
    if (G.mode !== 'returning') {
      let k = G.mode === 'cracking' ? .2 : 1; if (G.slow > 0) { G.slow -= dt; k = .28; }
      if (G.stop > 0) G.stop -= dt;
      else {
        acc += dt * k;
        while (acc >= STEP) { acc -= STEP; step(STEP); if (G.stop > 0 || !G.playing) { acc = 0; break; } }
        if (!G.playing) showMenu(true, G.champion + ' wins the match!');
      }
    }
  } else { Wind.update(dt); G.time += dt; drawPreviews(dt); }
  if (run) Live.tick(); passThrough(); draw();
}

// ---- mouse ------------------------------------------------------------------------
let ignoring = false, drag = null, held = null;
const inRect = (m, r) => m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;
function fighterAt(m) {
  const q = camPoint(m); return G.playing && !G.paused ? G.f.find(f => !f.tank && bodyDist(f, q.x, q.y) < 24) : null;
}
function passThrough() {
  const want =
    !drag && !held &&
      !(G.mode === 'desktop'
        ? fighterAt(G.mouse) || Live.held || Live.at(G.mouse)
        : G.mode === 'panel'
          ? inRect(G.mouse, G.panel)
          : true);
  if (want !== ignoring) { ignoring = want; host.ignore(want); }
  cv.style.cursor =
    G.mode !== 'panel' && (Live.held ? 1 : fighterAt(G.mouse) || Live.at(G.mouse))
      ? Live.held || held
        ? 'grabbing'
        : 'grab'
      : 'default';
}
addEventListener('mousemove', e => {
  G.mouse = { x: e.clientX, y: e.clientY };
  if (drag) { movePaper(e.clientX - drag.x, e.clientY - drag.y); placeMenu(); }
});
addEventListener('mousedown', e => {
  if (e.button || e.target !== cv) return; const m = (G.mouse = { x: e.clientX, y: e.clientY }), p = G.panel;
  if (G.mode === 'panel' && inRect(m, { x: p.x, y: p.y, w: p.w, h: BAR })) {
    if (m.x > p.x + p.w - 38) return host.close(); if (m.x > p.x + p.w - 70) return host.minimize();
    drag = { x: m.x - p.x, y: m.y - p.y }; return;
  }
  const f = fighterAt(m);
  if (f && (G.mode === 'panel' || G.mode === 'desktop')) {
    host.focusMe(); if (f.hp <= 0) return; if (!f.rag) toRag(f, f.vx, f.vy);
    let best = 1e9; const at = camPoint(m);
    for (const k in f.rag.p) {
      const q = f.rag.p[k], d = Math.hypot(q.x - at.x, q.y - at.y);
      if (d < best) { best = d; f.rag.grab = k; }
    }
    held = f; Snd.play('rope');
  } else if (G.mode === 'desktop') Live.pick(m);
});
addEventListener('mouseup', () => {
  drag = null; Live.release();
  if (held) { if (held.rag) held.rag.grab = null; held = null; }
});

// ---- keyboard -----------------------------------------------------------------------
const K1 = {
  KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd', KeyF: 'atk', KeyG: 'heavy', KeyH: 'sp', KeyQ: 'wep', KeyE: 'rope',
  KeyR: 'grab', Space: 'dash'
};
const K2 = {
  ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Comma: 'atk', Period: 'heavy', Slash: 'sp',
  KeyL: 'wep', KeyK: 'rope', KeyJ: 'grab', Enter: 'dash'
};
function key(e, down) {
  if (e.code === 'F9' || e.code === 'Escape') {
    e.preventDefault(); if (!down || e.repeat) return;
    if (e.code === 'F9' || G.mode === 'desktop') return toggleDesktop();
    if (G.mode === 'panel' && G.playing) { G.paused = !G.paused; showMenu(G.paused, 'Paused'); } return;
  }
  if (!G.playing || G.paused) return;
  const one = K1[e.code], two = K2[e.code], a = one || two; if (a) e.preventDefault();
  if (a) {
    const f = one ? G.f[0] : G.players === 2 ? G.f[1] : G.f[0]; if (!human(f)) return;
    if (down && !e.repeat) { f.inp.hit[a] = 1; if (a === 'atk' || a === 'sp') f.mash = (f.mash || 0) + 1; }
    f.inp[a] = down ? 1 : 0;
  }
  if (down && /^Digit[1-9]$/.test(e.code) && human(G.f[0])) G.f[0].inp.want = +e.code[5] - 1;
}
addEventListener('keydown', e => key(e, true)); addEventListener('keyup', e => key(e, false));

// ---- menu and host -------------------------------------------------------------------
function marks() {
  document.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('on', +b.dataset.level === G.level));
  document.querySelectorAll('[data-w]').forEach(b => b.classList.toggle('on', +b.dataset.w === G.weather));
  Wind.level = WEATHER[G.weather].wind; $('live').textContent = Live.want ? 'Use my screen: on' : 'Use my screen: off';
}
menu.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; b.blur();
  if (b.dataset.mode) { startMatch(+b.dataset.mode); showMenu(false); }
  else if (b.dataset.level) { G.level = +b.dataset.level; marks(); save(); }
  else if (b.dataset.w) { G.weather = +b.dataset.w; marks(); save(); }
  else if (b.dataset.cos) {
    const i = +b.dataset.cos; G.cos[i] = (G.cos[i] + +b.dataset.d + COSTUMES.length) % COSTUMES.length;
    previews[i].cloth = {}; save();
  } else if (b.id === 'resume') { G.paused = false; showMenu(false); }
  else if (b.id === 'sound') b.textContent = Snd.toggle() ? 'Sound on' : 'Sound off';
  else if (b.id === 'live') { Live.want = !Live.want; if (!Live.want) Live.stop(); marks(); save(); }
  else if (b.id === 'keys') {
    const on = $('help').hidden; $('help').hidden = !on; $('looks').hidden = on;
    b.textContent = on ? 'Outfits' : 'Controls';
  }
});
host.onFoot(v => { if (v !== G.foot) { G.foot = v; layout(); placeMenu(); } }); host.onWindows(newWindows);
host.onToggle(toggleDesktop);
host.onFocus(on => {
  G.focused = on;
  if (!on) {
    G.f.forEach(f => { f.inp = newInput(); });
    if (G.mode === 'panel' && G.playing && !G.paused) { G.paused = true; showMenu(true, 'Paused'); }
    if (G.mode === 'desktop' && G.players)
      G.toast = { t: 5, s: 'The computer is fighting for you. Click a fighter to take over again.' };
  }
});
addEventListener('resize', () => { layout(); placeMenu(); });
layout(); marks(); showMenu(true); requestAnimationFrame(frame);
