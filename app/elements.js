'use strict';
// Power colours. Hold H to charge, tap Q while holding to switch.
const ELEM = [
  {
    n: 'Spirit', glow: '60,140,255', hi: '#d6f0ff', mid: '#5fb2ff', edge: '#1e5fe0', dark: '#1747b8',
    p: ['#3f97ff', '#cfe9ff'], spd: 640, dmg: 8
  },
  {
    n: 'Fire', glow: '255,110,25', hi: '#fff3c4', mid: '#ffb02e', edge: '#f05a14', dark: '#a8280a',
    p: ['#ff7a1a', '#ffd23c'], spd: 600, dmg: 8
  },
  {
    n: 'Ice', glow: '120,210,255', hi: '#ffffff', mid: '#c4f0ff', edge: '#5ec8f0', dark: '#2a8fbf',
    p: ['#9be3ff', '#ffffff'], spd: 520, dmg: 7
  },
  {
    n: 'Void', glow: '130,50,210', hi: '#efd9ff', mid: '#a35cff', edge: '#5a1fb0', dark: '#16082a',
    p: ['#8a3cf0', '#d9b8ff'], spd: 560, dmg: 7
  },
  {
    n: 'Thunder', glow: '255,205,30', hi: '#ffffff', mid: '#fff07a', edge: '#f2b705', dark: '#9a6f00',
    p: ['#ffd60a', '#fffbe0'], spd: 900, dmg: 9
  }
];
const rgbaE = (E, a) => `rgba(${E.glow},${a})`;
function cycleElem(f) {
  f.elem = ((f.elem || 0) + 1) % ELEM.length; const E = ELEM[f.elem];
  if (human(f)) FX.word(f.x, f.y - 112, E.n, E.edge, 16);
  Snd.play('shing');
  if (f.charge) { const j = joints(f); FX.ring((j.hf[0] + j.hb[0]) / 2, (j.hf[1] + j.hb[1]) / 2, 44, E.mid, 4); }
}
function bolt(c, x, y, a, len, n, w, col, glow) {
  const P = [[x, y]];
  for (let s = 0; s < n; s++) {
    a += rnd(-.8, .8); x += (Math.cos(a) * len) / n; y += (Math.sin(a) * len) / n; P.push([x, y]);
  }
  for (const [k, lw] of [[glow, w * 2.6], [col, w]]) {
    c.strokeStyle = k; c.lineWidth = lw; c.beginPath();
    P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke();
  }
}
function drawOrb(c, x, y, r, e = 0) {
  const E = ELEM[e] || ELEM[0], t = G.time;
  c.lineCap = c.lineJoin = 'round';
  let g = c.createRadialGradient(x, y, r * .3, x, y, r * 3.2);
  g.addColorStop(0, rgbaE(E, .5)); g.addColorStop(.45, rgbaE(E, .16)); g.addColorStop(1, rgbaE(E, 0));
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.2, 0, TAU); c.fill();
  if (e === 1) {
    // flame tongues that lick upward
    for (const [sc, k] of [[1, rgbaE(E, .75)], [.7, E.mid]])
      for (let i = 0; i < 9; i++) {
        const a = (i * TAU) / 9 + t * 1.6, ca = Math.cos(a), sa = Math.sin(a),
          L = r * sc * (1.45 + .45 * Math.sin(t * 19 + i * 2.3)), px = -sa, py = ca;
        const bx = x + ca * r * .8, by = y + sa * r * .8, tx = x + ca * L, ty = y + sa * L - r * .45 * sc;
        c.fillStyle = k; c.beginPath(); c.moveTo(bx + px * r * .3, by + py * r * .3);
        c.quadraticCurveTo(tx + px * r * .1, ty + py * r * .1 + r * .2, tx, ty);
        c.quadraticCurveTo(tx - px * r * .1, ty - py * r * .1 + r * .2, bx - px * r * .3, by - py * r * .3); c.fill();
      }
  } else if (e === 2) {
    // ice crystals
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6 + t * .5, ca = Math.cos(a), sa = Math.sin(a), L = r * (1.7 + .12 * Math.sin(t * 3 + i)),
        w = r * .2;
      c.fillStyle = 'rgba(232,250,255,.92)'; c.strokeStyle = E.edge; c.lineWidth = Math.max(.7, r * .05);
      c.beginPath(); c.moveTo(x + ca * r * .6 - sa * w, y + sa * r * .6 + ca * w); c.lineTo(x + ca * L, y + sa * L);
      c.lineTo(x + ca * r * .6 + sa * w, y + sa * r * .6 - ca * w); c.closePath(); c.fill(); c.stroke();
    }
    if (Math.random() < .5) star(c, x + rnd(-2, 2) * r, y + rnd(-2, 2) * r, Math.max(2, r * .22), '#fff');
  } else if (e === 3) {
    // a dark core with a spinning ring and arms pulling in
    c.strokeStyle = rgbaE(E, .55); c.lineWidth = Math.max(1, r * .22); c.beginPath();
    c.ellipse(x, y, r * 1.9, r * .55, t * .8, 0, TAU); c.stroke();
    c.strokeStyle = E.hi; c.lineWidth = Math.max(.7, r * .05); c.stroke();
    c.strokeStyle = 'rgba(90,31,176,.6)'; c.lineWidth = Math.max(1, r * .07);
    for (let k = 0; k < 5; k++) {
      c.beginPath();
      for (let s = 0; s <= 12; s++) {
        const u = s / 12, a = (k * TAU) / 5 - t * 3 + u * 2.2, R = r * (2.3 - 1.3 * u);
        s ? c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R) : c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
      }
      c.stroke();
    }
  } else if (e === 4) {
    // lightning crackles
    for (let k = 0; k < 4; k++)
      bolt(c, x, y, rnd(0, TAU), r * rnd(1.4, 2.4), 4, Math.max(1, r * .08), E.hi, rgbaE(E, .6));
  } else {
    // spirit: rays and spinning rings
    c.strokeStyle = rgbaE(E, .55); c.lineWidth = Math.max(.8, r * .06); c.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = t * 1.7 + (i * TAU) / 12, l = r * (1.9 + .6 * Math.sin(t * 13 + i * 2));
      c.moveTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.1);
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    }
    c.stroke();
  }
  g =
    e === 3
      ? c.createRadialGradient(x, y, 0, x, y, r)
      : c.createRadialGradient(x - r * .25, y - r * .25, 0, x, y, r * 1.05);
  if (e === 3) {
    g.addColorStop(0, '#05010a'); g.addColorStop(.6, E.dark); g.addColorStop(.85, E.mid); g.addColorStop(1, E.hi);
  } else {
    g.addColorStop(0, '#ffffff'); g.addColorStop(.35, E.hi); g.addColorStop(.72, E.mid); g.addColorStop(1, E.edge);
  }
  c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  if (e === 0)
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = k === 1 ? 'rgba(255,255,255,.85)' : rgbaE(E, .7); c.lineWidth = Math.max(.8, r * .08);
      c.beginPath();
      c.ellipse(x, y, r * .78, r * (.3 + k * .13), t * (5 + k * 2.3) * (k % 2 ? -1 : 1) + k * 2, 0, PI * 1.2);
      c.stroke();
    }
  c.strokeStyle = E.dark; c.lineWidth = Math.max(.7, r * .05); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
}
// A ball with a smooth comet tail.
function drawBallShot(c, s) {
  const E = ELEM[s.el || 0], P = s.tail.concat([[s.x, s.y]]), n = P.length;
  if (n >= 3)
    for (const [sc, a0, col] of [[1.9, .5, null], [.8, .75, E.hi]]) {
      const L = [], R = [];
      for (let i = 0; i < n; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1],
          d = Math.hypot(dx, dy) || 1, w = s.r * sc * (i / (n - 1)) ** 1.3;
        L.push([P[i][0] - (dy / d) * w, P[i][1] + (dx / d) * w]);
        R.push([P[i][0] + (dy / d) * w, P[i][1] - (dx / d) * w]);
      }
      const g = c.createLinearGradient(P[0][0], P[0][1], s.x, s.y);
      g.addColorStop(0, rgbaE(E, 0)); g.addColorStop(1, col ? col : rgbaE(E, a0));
      c.globalAlpha = col ? a0 : 1; c.fillStyle = g; c.beginPath(); smoothClosed(c, L.concat(R.reverse())); c.fill();
      c.globalAlpha = 1;
    }
  drawOrb(c, s.x, s.y, s.r, s.el || 0);
}
// The beam: layered glowing bands with wavy edges, energy streaks rushing along it, and a spiral.
function drawBeamFx(c, f) {
  const b = f.beam, g = beamGeo(f), e = b.el || 0, E = ELEM[e], T = G.time, w = b.w * clamp(b.t / .12, .15, 1),
    len = b.len;
  const nx = -g.vy, ny = g.vx, N = Math.max(2, Math.ceil(len / 7)), ex = g.x + g.vx * len, ey = g.y + g.vy * len;
  if (len > 4) {
    const prof = (u, ph) =>
      (u < 40 ? .55 + .45 * Math.sin(((u / 40) * PI) / 2) : 1) *
      (1 + .13 * Math.sin(u * .055 - T * 48 + ph) + .07 * Math.sin(u * .16 + T * 33 + ph * 2));
    const body = (sc, ph) => {
      const top = [], bot = [];
      for (let i = 0; i <= N; i++) {
        const u = (len * i) / N, ww = (w * sc * prof(u, ph)) / 2, x = g.x + g.vx * u, y = g.y + g.vy * u;
        top.push([x + nx * ww, y + ny * ww]); bot.push([x - nx * ww, y - ny * ww]);
      }
      c.beginPath(); smoothClosed(c, top.concat([[ex + g.vx * w * sc * .45, ey + g.vy * w * sc * .45]], bot.reverse()));
    };
    const layers =
      e === 3
        ? [[2.8, rgbaE(E, .12)], [1.9, rgbaE(E, .22)], [1.35, E.mid], [1, E.edge], [.62, E.dark], [.3, '#05010a']]
        : [[2.8, rgbaE(E, .12)], [1.9, rgbaE(E, .22)], [1.35, E.edge], [1, E.mid], [.6, E.hi], [.28, '#ffffff']];
    layers.forEach(([sc, k], i) => { c.fillStyle = k; body(sc, i * 1.3); c.fill(); });
    c.lineCap = 'round';
    for (let k = 0; k < 10; k++) {
      const u0 = ((T * 2200 + k * 137) % (len + 60)) - 60, l = 30 + (k % 3) * 12; if (u0 + l < 0) continue;
      const a = Math.max(0, u0), b2 = Math.min(len, u0 + l), off = Math.sin(k * 2.3 + T * 3) * w * .3;
      c.strokeStyle = e === 3 ? 'rgba(217,184,255,.75)' : 'rgba(255,255,255,.8)'; c.lineWidth = Math.max(1, w * .08);
      c.beginPath(); c.moveTo(g.x + g.vx * a + nx * off, g.y + g.vy * a + ny * off);
      c.lineTo(g.x + g.vx * b2 + nx * off, g.y + g.vy * b2 + ny * off); c.stroke();
    }
    for (const [ph, col] of [[0, e === 3 ? E.hi : 'rgba(255,255,255,.85)'], [PI, E.edge]]) {
      const P = [];
      for (let u = 0; u <= len; u += 5) {
        const o = Math.sin(u * .045 - T * 34 + ph) * w * .75;
        P.push([g.x + g.vx * u + nx * o, g.y + g.vy * u + ny * o]);
      }
      if (P.length > 2) {
        c.strokeStyle = col; c.lineWidth = Math.max(1, w * .06); c.beginPath(); smoothOpen(c, P); c.stroke();
      }
    }
    if (e === 4)
      for (let k = 0; k < 3; k++) {
        const u = rnd(0, len), sd = Math.random() < .5 ? 1 : -1;
        bolt(
          c, g.x + g.vx * u + nx * w * .5 * sd, g.y + g.vy * u + ny * w * .5 * sd,
          Math.atan2(ny * sd, nx * sd) + rnd(-.6, .6), w * rnd(.8, 1.6), 3, Math.max(1, w * .05), E.hi, rgbaE(E, .5)
        );
      }
    // spray where it hits
    c.strokeStyle = E.hi; c.lineWidth = Math.max(1, w * .07);
    for (let k = 0; k < 7; k++) {
      const a = Math.atan2(-g.vy, -g.vx) + rnd(-1.3, 1.3), l = w * rnd(.8, 2); c.beginPath();
      c.moveTo(ex + Math.cos(a) * w * .5, ey + Math.sin(a) * w * .5);
      c.lineTo(ex + Math.cos(a) * l, ey + Math.sin(a) * l); c.stroke();
    }
    drawOrb(c, ex, ey, w * (1 + .1 * Math.sin(T * 50)), e);
  }
  drawOrb(c, g.x, g.y, w * 1.15, e);
}
// little bits that fly off the beam
function beamShed(f, b, g, dt) {
  const e = b.el || 0, E = ELEM[e];
  if (Math.random() < dt * 45) {
    const u = rnd(0, b.len), off = rnd(-1, 1) * b.w * .6, x = g.x + g.vx * u - g.vy * off,
      y = g.y + g.vy * u + g.vx * off;
    if (e === 1) {
      FX.add({
        k: 'aura', x, y, vx: rnd(-20, 20), vy: -rnd(80, 160), g: 0, life: .35, r: 3 + b.w * .12,
        col: E.p[Math.random() < .4 ? 1 : 0]
      });
      if (Math.random() < .3) FX.smoke(x, y - 10, 1, '#6a5a52', 25, 5);
    } else if (e === 2)
      FX.add({ k: 'spark', x, y, vx: rnd(-60, 60), vy: rnd(-60, 20), g: 220, life: .45, w: 1.6, col: '#ffffff' });
    else if (e === 3) {
      const a = rnd(0, TAU), d = rnd(30, 60);
      FX.add({
        k: 'suck', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 4, vy: -Math.sin(a) * d * 4,
        g: 0, life: .25, col: E.mid
      });
    } else if (e === 4) FX.sparks(x, y, 1, E.mid, 380);
    else
      FX.add({
        k: 'aura', x, y, vx: rnd(-20, 20), vy: -rnd(40, 100), g: 0, life: .3, r: 3, col: E.p[Math.random() < .3 ? 1 : 0]
      });
  }
}
function elemChargeFx(f, x, y, k, dt) {
  const e = f.elem || 0, E = ELEM[e];
  if (e === 1 && Math.random() < dt * 12 * k) FX.smoke(x + rnd(-10, 10), y - 30, 1, '#7a6a60', 25, 5);
  if (e === 2 && Math.random() < dt * 20)
    FX.add({
      k: 'spark', x: f.x + rnd(-35, 35), y: f.y - 2, vx: rnd(-20, 20), vy: -rnd(20, 60), g: 50, life: .5, w: 1.4,
      col: '#bff0ff'
    });
  if (e === 3 && Math.random() < dt * 30) {
    const a = rnd(0, TAU), d = rnd(60, 110);
    FX.add({
      k: 'suck', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3.5, vy: -Math.sin(a) * d * 3.5,
      g: 0, life: .28, col: '#16082a'
    });
  }
  if (e === 4 && Math.random() < dt * 25) FX.sparks(x + rnd(-22, 22), y + rnd(-22, 22), 1, E.mid, 320);
}
// frozen in a block of ice
function drawIce(c, f, j) {
  const pts = ['h', 's', 'p', 'ef', 'hf', 'eb', 'hb', 'kf', 'ff', 'kb', 'fb'].map(k => j[k]);
  const x1 = Math.min(...pts.map(p => p[0])) - 10, x2 = Math.max(...pts.map(p => p[0])) + 10,
    y1 = Math.min(...pts.map(p => p[1])) - HR - 6, y2 = Math.max(...pts.map(p => p[1])) + 3;
  const k = Math.min(1, f.frozen * 4), J = q => Math.sin(q * 12.9898 + f.i * 78.233) * 3;
  c.save(); c.globalAlpha *= k;
  const P = [
    [x1 + J(1), y1 + 4 + J(2)], [(x1 + x2) / 2 + J(3), y1 + J(4)], [x2 + J(5), y1 + 6], [x2 + 2, (y1 + y2) / 2 + J(6)],
    [x2 + J(7), y2], [x1 + J(8), y2], [x1 - 2, (y1 + y2) / 2 + J(9)]
  ];
  const g = c.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, 'rgba(235,252,255,.62)');
  g.addColorStop(1, 'rgba(140,210,245,.48)');
  c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = g;
  c.fill(); c.strokeStyle = '#6fc6ee'; c.lineWidth = 1.4; c.stroke();
  c.strokeStyle = 'rgba(111,198,238,.7)'; c.lineWidth = .8; c.beginPath(); c.moveTo(P[1][0], P[1][1]);
  c.lineTo((x1 + x2) / 2 + J(10) * 2, (y1 + y2) / 2); c.lineTo(P[4][0], P[4][1]);
  c.moveTo((x1 + x2) / 2 + J(10) * 2, (y1 + y2) / 2); c.lineTo(P[6][0], P[6][1]); c.stroke();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x1 + 5, y1 + 14);
  c.lineTo(x1 + 14, y1 + 6); c.moveTo(x1 + 5, y1 + 24); c.lineTo(x1 + 9, y1 + 20); c.stroke();
  c.restore();
}
function iceShatter(f) {
  const c = chest(f);
  for (let k = 0; k < 14; k++)
    FX.add({
      k: 'debris', x: c[0] + rnd(-15, 15), y: c[1] + rnd(-30, 40), vx: rnd(-260, 260), vy: -rnd(100, 380), g: 1400,
      life: rnd(.5, .9), r: rnd(2, 4.5), a: rnd(0, 3), w: rnd(-10, 10), col: '#bfeeff'
    });
  Snd.play('glass');
}
