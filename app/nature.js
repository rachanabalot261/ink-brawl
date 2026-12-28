'use strict';
// Wind: a gentle steady breeze plus occasional gusts. Leaves fall, settle and get lifted again.
const Wind = {
  level: 55, x: 0, t: 0, env: 0, gt: -1, gn: 3, gd: 2, gk: 1, gdir: 1, blasts: [], leaves: [], lines: [], spawn: 0,
  update(dt) {
    this.t += dt; const t = this.t, L = this.level;
    if (this.gt < 0) {
      this.gn -= dt;
      if (this.gn <= 0 && L > 15) {
        this.gt = 0; this.gd = rnd(1.6, 3.2); this.gk = rnd(.6, 1.2); this.gdir = Math.random() < .8 ? 1 : -1;
      }
    } else { this.gt += dt; if (this.gt >= this.gd) { this.gt = -1; this.gn = rnd(3.5, 8); } }
    this.env = this.gt < 0 ? 0 : Math.sin((PI * this.gt) / this.gd) ** 2 * this.gk;
    this.x = L * (.4 + .12 * Math.sin(t * .23) + .06 * Math.sin(t * 1.3)) + this.gdir * L * 1.8 * this.env;
    for (const b of this.blasts) b.t += dt;
    this.blasts = this.blasts.filter(b => b.t < .5);
  },
  at(x, y) {
    let wx = this.x, wy = 0;
    for (const b of this.blasts) {
      const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) + 1;
      if (d < b.r) { const k = b.p * (1 - d / b.r) * (1 - b.t / .5); wx += (dx / d) * k; wy += (dy / d) * k; }
    }
    return [wx, wy];
  },
  // p > 0 pushes away, p < 0 pulls in
  blast(x, y, r, p) {
    if (this.blasts.length > 40) this.blasts.shift();
    this.blasts.push({ x, y, r, p, t: 0 });
    if (p > 350 && Math.random() < .6) {
      const a = rnd(0, TAU);
      this.line(null, x + Math.cos(a) * 40, y + Math.sin(a) * 30, Math.cos(a) > 0 ? 1 : -1, rnd(50, 80));
    }
  },
  surface(A, l) {
    let y = A.y2;
    for (const p of G.plats || []) if (l.x >= p.x1 && l.x <= p.x2 && p.y >= l.y - 4 && p.y < y) y = p.y;
    return y;
  },
  scenery(dt, A, count) {
    const t = this.t;
    while (this.leaves.length < count) this.leaves.push(this.leaf(A, true));
    if (this.leaves.length > count) this.leaves.length = count;
    for (const l of this.leaves) {
      const [wx, wy] = this.at(l.x, l.y);
      if (l.rest != null) {
        const sy = this.surface(A, l);
        if (Math.abs(sy - l.rest) > 2) { l.rest = null; continue; }
        l.y = sy - 1; l.restT += dt;
        l.vx += (wx * .3 - l.vx) * 3 * dt; if (Math.abs(wx) < 90) l.vx *= Math.exp(-5 * dt);
        l.x += l.vx * dt; l.a += (Math.round(l.a / PI) * PI - l.a) * 5 * dt + l.vx * .01 * dt;
        l.flip += (0 - l.flip) * 4 * dt;
        if (Math.abs(wx) > l.lift) { l.rest = null; l.vy = -rnd(70, 170); l.vx = wx * .6; l.va = rnd(-5, 5); }
        else if (l.restT > l.stay) { l.fade -= dt; if (l.fade <= 0) Object.assign(l, this.leaf(A, false)); }
        if (l.x < A.x1 - 40 || l.x > A.x2 + 40) Object.assign(l, this.leaf(A, false));
        continue;
      }
      l.vx += (wx - l.vx) * 1.2 * dt + Math.sin(t * 2.2 + l.ph) * 70 * dt;
      l.vy += (wy * .6 + 55 - l.vy) * 1.3 * dt + Math.cos(t * 2.2 + l.ph) * 40 * dt;
      l.x += l.vx * dt; l.y += l.vy * dt; l.a += (l.va + l.vx * .004) * dt;
      l.flip += dt * (1.5 + Math.abs(l.vx) * .008);
      const sy = this.surface(A, l);
      if (l.y >= sy - 1 && l.vy > 0) { l.rest = sy; l.restT = 0; l.y = sy - 1; l.vy = 0; }
      if (l.x < A.x1 - 40 || l.x > A.x2 + 40 || l.y < A.y1 - 80) Object.assign(l, this.leaf(A, false));
    }
    // wind lines only show during gusts, a few at a time
    if (this.env > .3 && this.level > 15) {
      this.spawn -= dt * this.env * 2.2;
      if (this.spawn <= 0) {
        this.spawn = rnd(.45, .9);
        const d = this.x >= 0 ? 1 : -1, y = rnd(A.y1 + 60, A.y2 - 50),
          x = rnd(A.x1 + 40, A.x2 - 220) + (d < 0 ? 180 : 0);
        this.line(null, x, y, d, rnd(110, 170));
        if (Math.random() < .45) this.line(null, x + rnd(-30, 30), y + rnd(14, 22), d, rnd(70, 110));
      }
    }
    for (const w of this.lines) w.t += dt;
    this.lines = this.lines.filter(w => w.t < w.dur);
  },
  leaf(A, anywhere) {
    const d = this.x >= 0 ? 1 : -1, top = Math.random() < .5;
    return {
      x: anywhere || top ? rnd(A.x1, A.x2) : d > 0 ? A.x1 - 30 : A.x2 + 30,
      y: anywhere ? rnd(A.y1, A.y2 - 40) : top ? A.y1 - 20 : rnd(A.y1, A.y1 + (A.y2 - A.y1) * .5),
      vx: this.x * .5, vy: 20, a: rnd(0, TAU), va: rnd(-2.5, 2.5), flip: rnd(0, TAU), ph: rnd(0, TAU), s: rnd(5, 8),
      rest: null, restT: 0, stay: rnd(5, 12), lift: rnd(110, 200), fade: 1,
      col: ['#6aa84f', '#93c47d', '#e69138', '#cc4125', '#f1c232', '#f4a7b9'][(Math.random() * 6) | 0]
    };
  },
  line(_, x, y, dir, len) {
    if (this.lines.length < 10)
      this.lines.push({
        x, y, dir, len, t: 0, dur: rnd(1, 1.5), ph: rnd(0, TAU), curl: rnd(6, 9), tilt: rnd(-.06, .06)
      });
  },
  drawLeaves(c) {
    for (const l of this.leaves) {
      c.save(); c.globalAlpha = Math.max(0, Math.min(1, l.fade)); c.translate(l.x, l.y); c.rotate(l.a);
      c.scale(1, l.rest != null ? .4 : .3 + .7 * Math.abs(Math.cos(l.flip)));
      c.fillStyle = l.col; c.beginPath(); c.moveTo(-l.s, 0);
      c.bezierCurveTo(-l.s * .4, -l.s * .8, l.s * .5, -l.s * .7, l.s, 0);
      c.bezierCurveTo(l.s * .5, l.s * .7, -l.s * .4, l.s * .8, -l.s, 0); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = .8; c.beginPath(); c.moveTo(-l.s * 1.35, 0);
      c.lineTo(l.s * .85, 0); c.stroke(); c.restore();
    }
  },
  // the swoosh with a curl at the end, like the wind emoji
  drawLines(c) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const w of this.lines) {
      const k = w.t / w.dur, head = Math.min(1, k * 1.8), tail = Math.max(0, (k - .35) * 1.6);
      if (head <= tail) continue;
      const pt = u => {
        if (u < .75) {
          const v = u / .75;
          return [w.x + w.dir * w.len * v, w.y + Math.sin(v * PI * 1.5 + w.ph) * 3 + w.tilt * w.len * v];
        }
        const e = [w.x + w.dir * w.len, w.y + Math.sin(PI * 1.5 + w.ph) * 3 + w.tilt * w.len],
          th = ((u - .75) / .25) * PI * 1.6;
        return [e[0] + Math.sin(th) * w.curl * w.dir, e[1] - w.curl + Math.cos(th) * w.curl];
      };
      const P = []; for (let i = 0; i <= 40; i++) P.push(pt(tail + ((head - tail) * i) / 40));
      const a = Math.sin((Math.min(1, k * 3) * PI) / 2) * (1 - Math.max(0, k - .7) / .3);
      c.strokeStyle = `rgba(255,255,255,${.6 * a})`; c.lineWidth = 3.4; c.beginPath(); smoothOpen(c, P); c.stroke();
      c.strokeStyle = `rgba(115,125,145,${.75 * a})`; c.lineWidth = 1.4; c.beginPath(); smoothOpen(c, P); c.stroke();
    }
  }
};
// Smooth curves through points (no jagged corners).
function smoothOpen(c, P) {
  c.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length - 1; i++)
    c.quadraticCurveTo(P[i][0], P[i][1], (P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2);
  const L = P[P.length - 1]; c.lineTo(L[0], L[1]);
}
function smoothClosed(c, P) {
  const n = P.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(P[n - 1], P[0]);
  c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const q = m(P[i], P[(i + 1) % n]); c.quadraticCurveTo(P[i][0], P[i][1], q[0], q[1]); }
  c.closePath();
}
// A hanging chain of cloth points. The first point is pinned to the body.
// resp: how strongly the wind moves it; the ripple travels down the cloth like real fabric.
function chainStep(ch, ax, ay, len, dt, opt) {
  if (!ch.length || Math.hypot(ch[0].x - ax, ch[0].y - ay) > 80) {
    ch.length = 0;
    for (let i = 0; i < opt.n; i++) ch.push({ x: ax, y: ay + i * len, ox: ax, oy: ay + i * len });
  }
  ch[0].x = ch[0].ox = ax; ch[0].y = ch[0].oy = ay;
  const g = (opt.g ?? 900) * dt * dt, resp = opt.resp ?? 1, drag = opt.drag ?? .05, seed = opt.seed || 0, n = ch.length;
  for (let i = 1; i < n; i++) {
    const q = ch[i], [wx, wy] = Wind.at(q.x, q.y), fw = Math.min(1.6, Math.abs(wx) / 140), tip = i / n;
    let vx = (q.x - q.ox) * .985, vy = (q.y - q.oy) * .985 + g;
    vx += (wx * resp * dt - vx) * drag; vy += (wy * resp * dt - vy) * drag * .5;
    vy += Math.sin(Wind.t * (6 + fw * 4) - i * .85 + seed) * fw * .05 * resp * tip;
    vx += Math.cos(Wind.t * 4.7 - i * .7 + seed) * fw * .02 * resp * tip;
    q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy;
    if (opt.follow) { const t = opt.follow(i); if (t) { q.x += (t[0] - q.x) * opt.fs; q.y += (t[1] - q.y) * opt.fs; } }
  }
  for (let it = 0; it < 3; it++)
    for (let i = 1; i < n; i++) {
      const a = ch[i - 1], b = ch[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - len) / d;
      if (i === 1) { b.x -= dx * e; b.y -= dy * e; } else {
        a.x += dx * e * .5; a.y += dy * e * .5; b.x -= dx * e * .5; b.y -= dy * e * .5;
      }
    }
}
// A strip of cloth along a chain, tapering from w0 to w1, with smooth edges.
function ribbonPath(c, pts, w0, w1) {
  const L = [], R = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y,
      d = Math.hypot(dx, dy) || 1, w = (w0 + ((w1 - w0) * i) / (n - 1)) / 2;
    L.push([pts[i].x - (dy / d) * w, pts[i].y + (dx / d) * w]);
    R.push([pts[i].x + (dy / d) * w, pts[i].y - (dx / d) * w]);
  }
  const e = pts[n - 1], p = pts[n - 2], dl = Math.hypot(e.x - p.x, e.y - p.y) || 1,
    tip = [e.x + ((e.x - p.x) / dl) * w1 * .4, e.y + ((e.y - p.y) / dl) * w1 * .4];
  c.beginPath(); smoothClosed(c, L.concat([tip], R.reverse()));
}
function ribbon(c, pts, w0, w1, fill, stroke) {
  if (!pts || pts.length < 2) return;
  ribbonPath(c, pts, w0, w1); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = .9; c.stroke(); }
}
