'use strict';
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2;
// Particles, floating words, trails, and marks left on paper or windows.
const FX = {
  p: [], words: [], trails: [], ghosts: [], marks: [], shake: 0,
  clear() { this.p = []; this.words = []; this.trails = []; this.ghosts = []; this.marks = []; this.shake = 0; },
  add(o) { if (this.p.length < 700) { o.max = o.life; this.p.push(o); } },
  kick(n) { this.shake = Math.max(this.shake, n); },
  sparks(x, y, n, col, sp = 420, dir = null) {
    for (let i = 0; i < n; i++) {
      const a = dir === null ? rnd(0, TAU) : dir + rnd(-.7, .7), v = rnd(.3, 1) * sp;
      this.add({
        k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 700, life: rnd(.15, .4), w: rnd(1.5, 3), col
      });
    }
  },
  smoke(x, y, n, col = '#8a8a92', sp = 70, r = 7) {
    for (let i = 0; i < n; i++)
      this.add({
        k: 'smoke', x: x + rnd(-5, 5), y: y + rnd(-4, 4), vx: rnd(-sp, sp), vy: rnd(-sp, sp * .2), g: -60,
        life: rnd(.3, .8), r: rnd(.6, 1.3) * r, col
      });
  },
  ring(x, y, r, col = '#16161a', w = 4) { this.add({ k: 'ring', x, y, vx: 0, vy: 0, g: 0, life: .28, r, w, col }); },
  flash(x, y, r, col = '#ffc21f') {
    this.add({ k: 'star', x, y, vx: 0, vy: 0, g: 0, life: .09, r, a: rnd(0, TAU), col });
  },
  boom(x, y, r) {
    this.ring(x, y, r * 1.5, '#ff7a1a', 7); this.ring(x, y, r, '#fff', 4);
    for (let i = 0; i < 26; i++) {
      const a = rnd(0, TAU), v = rnd(.2, 1) * r * 5;
      this.add({
        k: 'smoke', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: -120, life: rnd(.25, .65), r: rnd(.12, .3) * r,
        col: ['#ffd23c', '#ff8a1e', '#e8421a', '#55555c'][i & 3]
      });
    }
    this.sparks(x, y, 18, '#ff8a1e', 700); this.kick(12);
  },
  slash(x, y, a, r, col) { this.add({ k: 'slash', x, y, vx: 0, vy: 0, g: 0, life: .22, r, a, col }); },
  focus(x, y, r) {
    const rays = [];
    for (let i = 0; i < 34; i++) rays.push([rnd(0, TAU), rnd(.01, .035), rnd(.45, .8)]);
    this.add({ k: 'focus', x, y, vx: 0, vy: 0, g: 0, life: .16, r, rays });
  },
  mline(x, y, dir) {
    this.add({ k: 'mline', x, y, vx: 0, vy: 0, g: 0, life: .18, r: rnd(25, 50), dir, col: 'rgba(110,115,130,.8)' });
  },
  word(x, y, s, col = '#e2401c', size = 26) { this.words.push({ x, y, s, col, size, t: 0, a: rnd(-.25, .25) }); },
  mark(x, y, kind, size, owner) {
    const spokes = [];
    for (let i = 0, n = kind === 'burn' ? 0 : 5 + ((Math.random() * 5) | 0); i < n; i++) {
      const a = (i / n) * TAU + rnd(-.3, .3), pts = [];
      for (let j = 1; j <= 3; j++) {
        const q = a + rnd(-.22, .22);
        pts.push([((Math.cos(q) * size * j) / 3) * rnd(.8, 1.2), ((Math.sin(q) * size * j) / 3) * rnd(.8, 1.2)]);
      }
      spokes.push(pts);
    }
    this.marks.push({ x, y, kind, size, spokes, owner, life: 22 });
    if (this.marks.length > 70) this.marks.shift();
  },
  step(dt) {
    for (const p of this.p) {
      p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === 'smoke') { p.vx *= 1 - 3 * dt; p.vy *= 1 - 3 * dt; }
      if (p.k === 'debris') {
        p.a += p.w * dt; const fl = G.arena.y2;
        if (p.y > fl && p.vy > 0) { p.y = fl; p.vy *= -.3; p.vx *= .6; }
      }
      if (p.k === 'shell') {
        p.a += p.w * dt;
        if (p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -.4; p.vx *= .5; }
      }
    }
    this.p = this.p.filter(p => p.life > 0);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter(w => w.t < .7);
    for (const t of this.trails) t.life -= dt;
    this.trails = this.trails.filter(t => t.life > 0);
    for (const t of this.ghosts) t.life -= dt;
    this.ghosts = this.ghosts.filter(t => t.life > 0);
    for (const m of this.marks) m.life -= dt;
    this.marks = this.marks.filter(m => m.life > 0);
    this.shake *= Math.exp(-9 * dt);
  },
  drawMarks(c) {
    for (const m of this.marks) {
      const a = Math.min(1, m.life / 3);
      c.save(); c.translate(m.x, m.y); c.globalAlpha = a;
      if (m.kind === 'burn') {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, m.size);
        g.addColorStop(0, 'rgba(20,14,10,.75)'); g.addColorStop(.5, 'rgba(50,28,14,.45)');
        g.addColorStop(1, 'rgba(60,40,20,0)');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, m.size, 0, TAU); c.fill();
      } else {
        c.lineCap = 'round';
        for (const [col, w] of [['rgba(255,255,255,.85)', 2.6], ['rgba(25,25,35,.8)', 1.1]]) {
          c.strokeStyle = col; c.lineWidth = w; c.beginPath();
          for (const s of m.spokes) { c.moveTo(0, 0); for (const [x, y] of s) c.lineTo(x, y); }
          c.stroke();
        }
        if (m.kind === 'knife') {
          c.restore(); c.save(); c.translate(m.x, m.y); c.globalAlpha = a; c.rotate(m.size); c.lineCap = 'round';
          c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(-14, 0); c.lineTo(0, 0); c.stroke();
          c.strokeStyle = '#5b6472'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, 0); c.stroke();
          c.strokeStyle = '#2b2430'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-15, 0); c.lineTo(-8, 0); c.stroke();
          c.strokeStyle = '#c9962a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-7, -4); c.lineTo(-7, 4); c.stroke();
        }
        if (m.kind === 'hole') { c.fillStyle = '#16161a'; c.beginPath(); c.arc(0, 0, 3.4, 0, TAU); c.fill(); }
      }
      c.restore();
    }
  },
  drawBack(c) {
    for (const t of this.trails) {
      const n = t.pts.length; if (n < 2) continue;
      for (let i = 1; i < n; i++) {
        const a = t.pts[i - 1], b = t.pts[i];
        c.globalAlpha = (((i / n) * t.life) / t.max) * .75; c.fillStyle = t.col;
        c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(b[2], b[3]); c.lineTo(a[2], a[3]); c.fill();
      }
    }
    c.globalAlpha = 1;
    for (const g of this.ghosts) { c.globalAlpha = (g.life / g.max) * .35; drawFigure(c, g.pts, g.col, false); }
    c.globalAlpha = 1;
  },
  drawFront(c) {
    c.lineCap = 'round';
    for (const p of this.p) {
      const k = p.life / p.max;
      c.globalAlpha = Math.min(1, k * 1.6); c.strokeStyle = c.fillStyle = p.col;
      if (p.k === 'spark') {
        c.lineWidth = p.w; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .03, p.y - p.vy * .03); c.stroke();
      } else if (p.k === 'smoke') {
        c.globalAlpha = k * .75; c.beginPath(); c.arc(p.x, p.y, p.r * (1.7 - k * .7), 0, TAU); c.fill();
      } else if (p.k === 'ring') {
        c.lineWidth = p.w * k + .5; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - k * k), 0, TAU); c.stroke();
      } else if (p.k === 'star') {
        c.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = p.a + (i / 16) * TAU, r = i & 1 ? p.r * .42 : p.r;
          c.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        }
        c.fill();
      } else if (p.k === 'shell') {
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillRect(-3.5, -1.5, 7, 3); c.restore();
      } else if (p.k === 'slash') {
        const R = p.r * (1.15 - k * .35); c.save(); c.translate(p.x, p.y); c.rotate(p.a);
        c.globalAlpha = Math.min(1, k * 2.2);
        c.beginPath(); c.arc(0, 0, R, -1.25, 1.25); c.arc(R * .3, 0, R * .86, 1.05, -1.05, true); c.closePath();
        c.fillStyle = p.col; c.fill();
        c.beginPath(); c.arc(0, 0, R * .97, -1.1, 1.1); c.arc(R * .36, 0, R * .78, .95, -.95, true); c.closePath();
        c.fillStyle = '#fff'; c.fill(); c.restore();
      } else if (p.k === 'focus') {
        c.fillStyle = '#16161a'; c.globalAlpha = Math.min(1, k * 2) * .85; c.beginPath();
        for (const [a, w, r0] of p.rays) {
          const r1 = p.r * 1.7, q = p.r * r0 * (1 + (1 - k) * .4);
          c.moveTo(p.x + Math.cos(a - w) * r1, p.y + Math.sin(a - w) * r1);
          c.lineTo(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q);
          c.lineTo(p.x + Math.cos(a + w) * r1, p.y + Math.sin(a + w) * r1);
        }
        c.fill();
      } else if (p.k === 'cutline') {
        const L = p.r * Math.min(1, (1 - k) * 6); c.save(); c.translate(p.x, p.y); c.rotate(p.a);
        c.globalAlpha = Math.min(1, k * 3);
        c.fillStyle = '#16161a'; c.beginPath(); c.moveTo(-L, 0); c.lineTo(0, -5); c.lineTo(L, 0); c.lineTo(0, 5);
        c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-L * .9, 0); c.lineTo(0, -1.8); c.lineTo(L * .9, 0);
        c.lineTo(0, 1.8); c.fill(); c.restore();
      } else if (p.k === 'mline') {
        c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.dir * p.r * (.4 + k), p.y); c.stroke();
      } else if (p.k === 'aura') {
        c.globalAlpha = k * .75; const s = p.r * (.6 + k * .6); c.beginPath(); c.moveTo(p.x, p.y - s * 2.3);
        c.quadraticCurveTo(p.x + s * 1.1, p.y - s * .2, p.x, p.y + s);
        c.quadraticCurveTo(p.x - s * 1.1, p.y - s * .2, p.x, p.y - s * 2.3); c.fill();
      } else if (p.k === 'pebble' || p.k === 'debris') {
        c.save(); c.translate(p.x + (p.k === 'pebble' ? rnd(-.8, .8) : 0), p.y); c.rotate(p.a || 0);
        c.fillRect(-p.r, -p.r * .7, p.r * 2, p.r * 1.4); c.restore();
      } else if (p.k === 'drop') {
        c.beginPath(); c.moveTo(p.x, p.y - 7); c.quadraticCurveTo(p.x + 4.5, p.y + 1, p.x, p.y + 3);
        c.quadraticCurveTo(p.x - 4.5, p.y + 1, p.x, p.y - 7); c.fill(); c.strokeStyle = '#2a6fb0'; c.lineWidth = 1;
        c.stroke();
      } else if (p.k === 'suck') {
        c.lineWidth = 2; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .05, p.y - p.vy * .05); c.stroke();
      }
    }
    c.globalAlpha = 1; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const w of this.words) {
      const s = w.t < .08 ? (w.t / .08) * 1.3 : 1.3 - Math.min(.3, (w.t - .08) * 3);
      c.save(); c.translate(w.x, w.y - w.t * 40); c.rotate(w.a); c.scale(s, s);
      c.globalAlpha = clamp((.7 - w.t) * 4, 0, 1);
      c.font = `900 ${w.size}px "Segoe Print","Segoe UI",sans-serif`;
      c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(w.s, 0, 0); c.fillStyle = w.col; c.fillText(w.s, 0, 0);
      c.restore();
    }
    c.globalAlpha = 1;
  }
};
