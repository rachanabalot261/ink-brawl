'use strict';
// The live screen. While the fight is on the desktop, the game looks at the picture of the
// screen a few times a second and finds words and icons by their shape. It never reads what
// they say, and the picture is never saved or sent anywhere. Everything torn loose is a copy
// drawn on top: the real screen is untouched.
const Live = {
  want: true, ok: false, video: null, stream: null, info: null, items: [], loose: [], holes: [], craters: [],
  job: null, next: 0, img: null, lastSig: null, scans: 0, ms: 0, chosen: [], grace: 0, token: 0, F: null, pool: [],
  ready: null, asking: false, fresh: false,

  held: null, aims: new Map(), aimT: 0,
  get active() { return this.ok && G.mode === 'desktop'; },
  async start() {
    if (!this.want || this.ok) return; const token = ++this.token;
    try {
      const info = await host.screenSource(); if (!info) throw new Error('no screen source');
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          mandatory: {
            chromeMediaSource: 'desktop', chromeMediaSourceId: info.id, maxFrameRate: 20, minWidth: 640,
            maxWidth: info.pw, maxHeight: info.ph
          }
        }
      });
      if (token !== this.token) { stream.getTracks().forEach(t => t.stop()); return; }
      const v = document.createElement('video'); v.muted = true; v.srcObject = stream; await v.play();
      if (token !== this.token) { stream.getTracks().forEach(t => t.stop()); return; }
      Object.assign(this, {
        info, stream, video: v, ok: true, next: 0, lastSig: null, F: null, ready: null, asking: false, fresh: true
      });
    } catch (e) { console.warn('live screen unavailable: ' + e.message); if (token === this.token) this.stop(); }
  },
  stop() {
    this.token++; if (this.stream) this.stream.getTracks().forEach(t => t.stop());
    Object.assign(this, {
      ok: false, stream: null, video: null, job: null, img: null, lastSig: null, F: null, ready: null, pool: []
    });
    this.clear(); this.items = []; this.chosen = [];
  },
  clear() {
    this.held = null; this.aims.clear(); this.loose = []; this.holes = []; this.craters = [];
    for (const f of G.f) f.item = null;
  },

  // ---- looking at the screen, a few milliseconds per frame so the fight never stutters ----
  tick() {
    if (!this.active) return;
    const now = performance.now();
    if (!this.job) {
      if (!this.ready) { if (now >= this.next && !this.asking && this.video.videoWidth) this.ask(); return; }
      const f = this.ready; this.ready = null; this.job = this.scan(f); this.ms = 0;
    }
    const t0 = now; let r;
    do r = this.job.next();
    while (!r.done && performance.now() - t0 < 3.5);
    this.ms += performance.now() - t0;
    if (r.done) { this.job = null; this.next = performance.now() + 220; }
  },
  // copy one frame of the screen in a background worker, so the fight does not wait for it
  ask() {
    if (!this.worker) {
      this.worker = new Worker('grab-worker.js');
      this.worker.onerror = e => { console.warn('screen worker: ' + e.message); this.stop(); };
      this.worker.onmessage = e => {
        const m = e.data;
        if (m.token !== this.token) return;
        this.asking = false;
        if (m.err) { console.warn('screen frame: ' + m.err); this.next = performance.now() + 1000; } else
          this.ready = { b: new Uint8ClampedArray(m.b), w: m.w, h: m.h, stride: m.stride };
      };
    }
    try {
      const v = new VideoFrame(this.video), p = this.pool.pop(), buf = p && p.buffer; this.asking = true;
      this.worker.postMessage({ v, buf, token: this.token }, buf ? [v, buf] : [v]);
    } catch (e) { this.asking = false; this.next = performance.now() + 1000; }
  },
  src(x, y, w, h) {
    const k = this.video.videoWidth / this.info.sw;
    return [(x + this.info.ox) * k, (y + this.info.oy) * k, w * k, h * k];
  },
  *scan(f) {
    const W = Math.round(G.W), H = Math.round(G.H), D = new Uint8ClampedArray(W * H * 4), B0 = f.b,
      k = f.w / this.info.sw, half = k > 1 ? Math.round(k / 2) : 0, moved = this.grace;
    for (let y = 0; y < H; y++) {
      const y0 = Math.min(f.h - 1, Math.round((y + this.info.oy) * k)) * f.stride,
        y1 = Math.min(f.h - 1, Math.round((y + this.info.oy) * k) + half) * f.stride;
      for (let x = 0, o = y * W * 4; x < W; x++, o += 4) {
        const xa = Math.min(f.w - 1, Math.round((x + this.info.ox) * k)), xb = Math.min(f.w - 1, xa + half) * 4,
          x0 = xa * 4;
        for (let c = 0; c < 3; c++)
          D[o + c] = (B0[y0 + x0 + c] + B0[y0 + xb + c] + B0[y1 + x0 + c] + B0[y1 + xb + c]) >> 2;
        D[o + 3] = 255;
      }
      if (y % 40 === 0) yield;
    }
    this.size = [W, H];
    // nothing changed since last time: done
    let same = this.lastSig && this.img && this.img.length === D.length;
    if (same) {
      const P = this.img;
      for (let y = 0; y < H && same; y += 3)
        for (let i = (y * W + (y % 5)) * 4, e = (y + 1) * W * 4; i < e; i += 20)
          if (Math.abs(D[i] - P[i]) + Math.abs(D[i + 1] - P[i + 1]) + Math.abs(D[i + 2] - P[i + 2]) > 30) {
            same = false; break;
          }
    }
    this.img = D; yield;
    this.checkHoles(W, H);
    if (same) { this.pool.push(f.b); return; } this.lastSig = 1; yield;
    const out = [];
    for (const it of yield* findShapes(D, W, H)) {
      const cx = it.x + it.w / 2, cy = it.y + it.h / 2;
      if (
        this.holes.some(q => cx > q.x - 3 && cx < q.x + q.w + 3 && cy > q.y - 3 && cy < q.y + q.h + 3) ||
        this.craters.some(q => Math.hypot(q.x - cx, q.y - cy) < q.r)
      )
        continue;
      it.own = winAt(cx, cy); out.push(it); if (out.length >= 1500) break;
    }
    // a window moved meanwhile: look again
    if (moved !== this.grace) { this.pool.push(f.b); this.lastSig = null; return; }
    if (this.F) this.pool.push(this.F.b); this.F = f; this.items = out; this.scans++; buildArena();
    if (this.fresh && out.length) { this.fresh = false; G.outline = 1.8; }
  },
  // when the real screen changes under a gap (scrolling, typing, another window), the gap goes away
  checkHoles(W, H) {
    if (performance.now() < this.grace) return;
    const D = this.img, gone = [];
    for (const q of this.holes) {
      const s = this.sig(D, W, H, q); if (!q.sig) { q.sig = s; continue; }
      let d = 0;
      for (let i = 0; i < s.length; i++) d += Math.abs(s[i] - q.sig[i]);
      if (d / s.length > 14) { if (++q.miss > 1) gone.push(q); } else q.miss = 0;
    }
    if (gone.length) { this.holes = this.holes.filter(q => !gone.includes(q)); this.lastSig = null; }
  },
  sig(D, W, H, q) {
    const s = [];
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 12; i++) {
        const x = clamp(Math.round(q.x + (q.w * (i + .5)) / 12), 0, W - 1),
          y = clamp(Math.round(q.y + (q.h * (j + .5)) / 6), 0, H - 1), k = (y * W + x) * 4;
        s.push((D[k] + D[k + 1] + D[k + 2]) / 3);
      }
    return s;
  },
  windowMoved(id, dx, dy) {
    for (const L of [this.items, this.holes, this.craters, this.loose.filter(p => p.spring).map(p => p.spring.it)])
      for (const q of L) if (q.own === id) { q.x += dx; q.y += dy; }
    this.grace = performance.now() + 500; this.lastSig = null; this.F = null;
  },

  // ---- lines of words and icons become things to stand on ----
  plats(have) {
    if (!this.active) return [];
    const rows = [],
      its = this.items
        .concat(this.loose.filter(p => p.spring).map(p => p.spring.it))
        .filter(i => i.y > 95 && i.y < G.arena.y2 - 46)
        .sort((a, b) => a.x - b.x);
    for (const i of its) {
      const r = rows.find(
        r =>
          i.x - r.x2 < 18 && i.x - r.x2 > -6 && r.own === i.own &&
            Math.min(r.y + r.h, i.y + i.h) - Math.max(r.y, i.y) > Math.min(r.h, i.h) * .5
      );
      if (r) {
        r.x2 = Math.max(r.x2, i.x + i.w); const e = Math.max(r.y + r.h, i.y + i.h); r.y = Math.min(r.y, i.y);
        r.h = e - r.y;
      } else rows.push({ x1: i.x, x2: i.x + i.w, y: i.y, h: i.h, own: i.own });
    }
    const was = this.chosen,
      score = r =>
        Math.min(260, r.x2 - r.x1) +
        r.h * 5 +
        (was.some(p => Math.abs(p.y - r.y) < 5 && p.x1 < r.x2 && p.x2 > r.x1) ? 400 : 0);
    const pick = [];
    for (const r of rows
      .filter(r => r.x2 - r.x1 > 24)
      .map(r => [score(r), r])
      .sort((a, b) => b[0] - a[0])
      .map(q => q[1])) {
      if (pick.length >= 40) break;
      if ([...have, ...pick].some(p => Math.abs(p.y - r.y) < 66 && p.x1 < r.x2 + 10 && p.x2 > r.x1 - 10)) continue;
      const w = G.wins.find(w => w.id === r.own);
      pick.push({
        id: 'live' + r.own + ':' + Math.round(r.x1) + ':' + Math.round(r.y), live: true, own: r.own,
        rel: r.y - (w ? w.y : 0), x1: r.x1, x2: r.x2, y: r.y
      });
    }
    return (this.chosen = pick);
  },

  // ---- tearing things off the screen ----
  cut(x, y, w, h) {
    // the real pixels of one spot, at full sharpness
    const F = this.F, d = (F ? F.w : this.video.videoWidth) / this.info.sw, k = document.createElement('canvas'),
      cw = (k.width = Math.max(1, Math.round(w * d))), ch = (k.height = Math.max(1, Math.round(h * d))),
      g = k.getContext('2d', { willReadFrequently: true });
    if (!F) { g.drawImage(this.video, ...this.src(x, y, w, h), 0, 0, cw, ch); return g; }
    const I = g.createImageData(cw, ch), sx = Math.round((x + this.info.ox) * d),
      sy = Math.round((y + this.info.oy) * d), a = Math.max(0, -sx), e = Math.min(cw, F.w - sx);
    for (let j = 0; j < ch; j++) {
      const q = sy + j;
      if (q < 0 || q >= F.h || e <= a) continue;
      const o = q * F.stride + (sx + a) * 4; I.data.set(F.b.subarray(o, o + (e - a) * 4), (j * cw + a) * 4);
    }
    g.putImageData(I, 0, 0); return g;
  },
  lift(it, vx, vy, opt = {}) {
    const n = this.items.indexOf(it); if (n < 0 || !this.video) return null; this.items.splice(n, 1);
    const P = 2, x = it.x - P, y = it.y - P, w = it.w + P * 2, h = it.h + P * 2, g = this.cut(x, y, w, h),
      cw = g.canvas.width, ch = g.canvas.height, I = g.getImageData(0, 0, cw, ch), D = I.data;
    // work out the background from the rim
    const rim = [];
    for (let i = 0; i < cw; i += 2) rim.push(i, (ch - 1) * cw + i);
    for (let j = 0; j < ch; j += 2) rim.push(j * cw, j * cw + cw - 1);
    const med = [0, 1, 2].map(c => {
      const v = rim.map(p => D[p * 4 + c]).sort((a, b) => a - b);
      return v[v.length >> 1];
    });
    const flat =
      rim.filter(
        p => Math.abs(D[p * 4] - med[0]) + Math.abs(D[p * 4 + 1] - med[1]) + Math.abs(D[p * 4 + 2] - med[2]) < 40
      ).length >
      rim.length * .7;
    const BG = flat ? null : new Uint8ClampedArray(cw * ch * 4), bgAt = (i, c) => (flat ? med[c] : BG[i * 4 + c]);
    if (!flat)
      for (let j = 0; j < ch; j++)
        for (let i = 0; i < cw; i++) {
          const u = i / (cw - 1 || 1), v = j / (ch - 1 || 1), o = (j * cw + i) * 4;
          for (let c = 0; c < 3; c++)
            BG[o + c] =
              (D[j * cw * 4 + c] * (1 - u) +
                D[(j * cw + cw - 1) * 4 + c] * u +
                D[i * 4 + c] * (1 - v) +
                D[((ch - 1) * cw + i) * 4 + c] * v) /
              2;
          BG[o + 3] = 255;
        }
    const diff = i =>
      Math.max(
        Math.abs(D[i * 4] - bgAt(i, 0)), Math.abs(D[i * 4 + 1] - bgAt(i, 1)), Math.abs(D[i * 4 + 2] - bgAt(i, 2))
      );
    let lum = 0, ln = 0;
    if (it.kind === 'word')
      for (let i = 0; i < cw * ch; i++) {
        const a = clamp((diff(i) - 10) / 50, 0, 1); D[i * 4 + 3] = a * 255;
        if (a > .8) { lum += D[i * 4] + D[i * 4 + 1] + D[i * 4 + 2]; ln += 3; }
      }
    else {
      // icons: only clear the background that reaches the edge, so their insides stay whole
      const seen = new Uint8Array(cw * ch), st = rim.slice();
      while (st.length) {
        const i = st.pop();
        if (seen[i] || diff(i) > 26) continue;
        seen[i] = 1; const cx = i % cw;
        if (cx) st.push(i - 1);
        if (cx < cw - 1) st.push(i + 1);
        if (i >= cw) st.push(i - cw);
        if (i < cw * (ch - 1)) st.push(i + cw);
      }
      for (let i = 0; i < cw * ch; i++)
        if (seen[i]) D[i * 4 + 3] = 0;
        else { lum += D[i * 4] + D[i * 4 + 1] + D[i * 4 + 2]; ln += 3; }
    }
    g.putImageData(I, 0, 0);
    if (opt.burn) {
      g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(38,22,14,.82)'; g.fillRect(0, 0, cw, ch); lum = 0;
    }
    const hole = { x, y, w, h, own: it.own, col: `rgb(${med})`, patch: null, sig: null, miss: 0, n: 1 };
    if (!flat) {
      const k = document.createElement('canvas'); k.width = cw; k.height = ch;
      k.getContext('2d').putImageData(new ImageData(BG, cw, ch), 0, 0); hole.patch = k;
    }
    if (this.img && !this.job) hole.sig = this.sig(this.img, ...this.size, hole);
    this.holes.push(hole);
    const p = this.piece(g.canvas, x + w / 2, y + h / 2, w, h, vx, vy, lum / (ln || 1) < 128);
    Object.assign(p, { kind: it.kind, hole, burnt: !!opt.burn });
    if (!opt.quiet && Math.random() < .6) FX.smoke(p.x, p.y, 1, '#b9b9c2', 40, 4);
    return p;
  },
  // add a thin outline so dark words still show on dark windows
  piece(cv, x, y, w, h, vx, vy, dark) {
    const d = cv.width / w, k = document.createElement('canvas'), m = Math.ceil(3 * d); k.width = cv.width + m * 2;
    k.height = cv.height + m * 2; const g = k.getContext('2d');
    g.shadowColor = dark ? '#ffffff' : '#16161a'; g.shadowBlur = 2.2 * d; g.drawImage(cv, m, m); g.drawImage(cv, m, m);
    g.shadowBlur = 0; g.drawImage(cv, m, m);
    const p = {
      cv: k, x, y, w, h, vx, vy, a: 0, va: rnd(-6, 6) * clamp(40 / w, .15, 1), m: clamp((w * h) / 1300, .3, 5), t: 0,
      still: 0, k: 'piece', hot: 0, own: null
    };
    this.loose.push(p);
    if (this.loose.length > 90) {
      const o = this.loose.find(q => q.k === 'piece' && !q.by && !q.home && !q.spring && !q.mouse);
      if (o) this.goHome(o);
    }
    return p;
  },
  burn(p) {
    if (p.burnt) return;
    p.burnt = true; const g = p.cv.getContext('2d'); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(28,18,12,.78)'; g.fillRect(0, 0, p.cv.width, p.cv.height);
  },
  // a blade cuts a word or icon clean in two
  slice(p, a) {
    if (p.k !== 'piece' || p.spring || p.by || p.w < 14 || (p.cuts || 0) > 1) return;
    const cv = p.cv, L = cv.width + cv.height,
      half = s => {
        const k = document.createElement('canvas'); k.width = cv.width; k.height = cv.height;
        const g = k.getContext('2d'); g.translate(cv.width / 2, cv.height / 2); g.rotate(a); g.beginPath();
        g.rect(-L, s > 0 ? 0 : -L, L * 2, L); g.clip(); g.rotate(-a); g.drawImage(cv, -cv.width / 2, -cv.height / 2);
        return k;
      };
    const nx = -Math.sin(a), ny = Math.cos(a), q = Object.assign({}, p, { cv: half(-1) }); p.cv = half(1);
    p.cuts = q.cuts = (p.cuts || 0) + 1;
    if (p.hole) p.hole.n++;
    p.vx += nx * 130; p.vy += ny * 130; q.vx -= nx * 130; q.vy -= ny * 130; q.va = -p.va || 2; this.loose.push(q);
  },
  dist(q, x, y) { return Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)); },
  // knock loose what is near a point; returns how many came off
  hit(x, y, r, vx, vy, max = 3, opt = {}) {
    if (!this.active) return 0; let n = 0;
    for (const p of this.loose)
      if (!p.by && !p.home && Math.hypot(p.x - x, p.y - y) < r + Math.min(p.w, 60) / 2) {
        this.unhook(p); p.vx += (vx * .5) / Math.sqrt(p.m); p.vy += (vy * .5) / Math.sqrt(p.m); p.still = 0;
        if (opt.burn) this.burn(p);
      }
    for (const it of this.items
      .map(q => [this.dist(q, x, y), q])
      .filter(q => q[0] < r)
      .sort((a, b) => a[0] - b[0])
      .slice(0, max)
      .map(q => q[1])) {
      const k = 1 / Math.sqrt(clamp((it.w * it.h) / 1300, .5, 5)),
        p = this.lift(it, vx * k * rnd(.6, 1.1), vy * k * rnd(.6, 1.1) - rnd(40, 160), opt);
      if (!p) continue;
      n++; if (opt.blade) this.slice(p, opt.a + rnd(-.3, .3));
    }
    if (n) buildArena(); return n;
  },
  blast(x, y, R, burn) {
    if (!this.active) return; this.tear(x, y, clamp(R * .5, 26, 62));
    for (const p of this.loose)
      if (p.k === 'piece' && !p.by && !p.home) {
        const dx = p.x - x, dy = p.y - y - 20, d = Math.hypot(dx, dy) || 1;
        if (d < R * 1.8) {
          this.unhook(p); const k = ((1 - d / (R * 1.8)) * 900) / Math.sqrt(p.m); p.vx += (dx / d) * k;
          p.vy += (dy / d) * k - 200; p.still = 0;
        }
      }
    const near = this.items
      .map(q => [this.dist(q, x, y), q])
      .filter(q => q[0] < R)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 16);
    for (const [d, it] of near) {
      const cx = it.x + it.w / 2 - x, cy = it.y + it.h / 2 - y, n = Math.hypot(cx, cy) || 1,
        k = ((1 - (d / R) * .6) * 720) / Math.sqrt(clamp((it.w * it.h) / 1300, .5, 5));
      this.lift(it, (cx / n) * k, (cy / n) * k - 260, { burn: burn && d < R * .55 });
    }
    buildArena();
  },
  // a blast rips out a chunk of the picture itself, whatever is there
  tear(x, y, r) {
    if (!this.active || this.craters.some(q => Math.hypot(q.x - x, q.y - y) < r * .7)) return;
    x = clamp(x, r * .4, G.W - r * .4); y = clamp(y, r * .4, G.H - r * .4);
    const g = this.cut(x - r, y - r, r * 2, r * 2), d = g.canvas.width / (r * 2), n = 9, rim = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(-.2, .2), q = r * rnd(.68, 1); rim.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
    for (let i = 0; i < n; i++) {
      const T = [[0, 0], rim[i], rim[(i + 1) % n]], mx = (T[1][0] + T[2][0]) / 3, my = (T[1][1] + T[2][1]) / 3,
        x0 = Math.min(...T.map(q => q[0])), y0 = Math.min(...T.map(q => q[1])), w = Math.max(...T.map(q => q[0])) - x0,
        h = Math.max(...T.map(q => q[1])) - y0;
      const k = document.createElement('canvas'); k.width = Math.ceil(w * d) + 2; k.height = Math.ceil(h * d) + 2;
      const c2 = k.getContext('2d'); c2.beginPath();
      T.forEach(q => c2.lineTo((q[0] - x0) * d + 1, (q[1] - y0) * d + 1)); c2.closePath(); c2.save(); c2.clip();
      c2.drawImage(g.canvas, -(x0 + r) * d + 1, -(y0 + r) * d + 1); c2.restore();
      c2.strokeStyle = 'rgba(255,255,255,.7)'; c2.lineWidth = d; c2.stroke();
      const v = rnd(260, 620), a = Math.atan2(my, mx);
      this.loose.push({
        cv: k, x: x + x0 + w / 2, y: y + y0 + h / 2, w, h, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 260, a: 0,
        va: rnd(-9, 9), m: 1, t: 0, still: 0, k: 'shard', life: rnd(2.5, 4.5)
      });
    }
    this.craters.push({ x, y, r, rim, own: winAt(x, y), life: 16 }); if (this.craters.length > 14) this.craters.shift();
    this.items = this.items.filter(q => Math.hypot(q.x + q.w / 2 - x, q.y + q.h / 2 - y) > r * .75);
    this.lastSig = null;
  },

  // ---- picking up and throwing ----
  // choose by direction: hold up, down or a side to aim; otherwise the closest thing in front
  nearest(f, reach) {
    const I = f.inp, cx = f.x, cy = f.y - 45,
      score = (q, x, y, w, h) => {
        const dx = Math.max(x - cx, 0, cx - x - w), dy = Math.max(y - cy, 0, cy - y - h), d = Math.hypot(dx, dy);
        if (d > reach || w > 300) return 1e9;
        const mx = x + w / 2 - cx, my = y + h / 2 - cy, n = Math.hypot(mx, my) || 1, ax = (I.r ? 1 : 0) - (I.l ? 1 : 0),
          ay = (I.d ? 1 : 0) - (I.u ? 1 : 0), an = Math.hypot(ax, ay);
        return (
          d * (an ? 1.9 - (1.6 * (mx * ax + my * ay)) / n / an : mx * f.face > 0 ? .8 : 1.2) +
          (my > 40 && ay <= 0 ? 60 : 0) -
          Math.min(w * h, 1600) / 60
        );
      };
    let best = null, bs = 1e8;
    for (const p of this.loose)
      if (p.k === 'piece' && !p.by && !p.home && !p.mouse && p.fade === undefined) {
        const v = score(p, p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        if (v < bs) { bs = v; best = p; }
      }
    for (const q of this.items) { const v = score(q, q.x, q.y, q.w, q.h); if (v < bs) { bs = v; best = q; } }
    return best;
  },
  grab(f) {
    if (!this.active || f.item) return false; let p = this.nearest(f, 270); if (!p) return false;
    if (p.k !== 'piece') { p = this.lift(p, 0, 0); if (!p) return false; buildArena(); }
    this.unhook(p); Object.assign(p, { by: f, hot: 0, still: 0, va: 0, t: 0, reel: true }); f.item = p;
    f.face = Math.sign(p.x - f.x) || f.face; Snd.play('rope'); FX.ring(p.x, p.y, 26, '#1e6bff', 3);
    return true;
  },
  drop(f) { const p = f.item; if (!p) return; f.item = null; p.by = null; p.vx = f.vx * .5; p.vy = -120; },
  throwIt(f) {
    const p = f.item;
    if (!p) return;
    f.item = null; p.by = null; p.reel = false; const o = other(f), t = chest(o), I = f.inp;
    if (I.d) {
      p.x = f.x + f.face * (18 + p.w / 2); Object.assign(p, { vx: 0, vy: 0, va: 0, hot: 0, still: 0 });
      Snd.play('clunk');
      return;
    } // put it down
    f.face = Math.sign(o.x - f.x) || f.face; p.x = f.x + f.face * 10;
    const v = 1250 - p.m * 90, dx = t[0] - p.x, dy = t[1] - p.y, T = clamp(Math.hypot(dx, dy) / v, .08, .9);
    Object.assign(p, {
      vx: dx / T, vy: dy / T - 850 * T, va: f.face * rnd(5, 12) * clamp(60 / p.w, .3, 1), hot: 1.4, own: f, t: 0,
      still: 0
    });
    const n = Math.hypot(p.vx, p.vy); if (n > 1500) { p.vx *= 1500 / n; p.vy *= 1500 / n; }
    f.palm = .2; Snd.play('whoosh'); FX.mline(p.x, p.y, f.face);
  },
  // ---- the mouse can pick things up too, while the game has your keyboard ----
  at(m) {
    if (!this.active || !G.focused || !G.playing || G.paused) return null;
    return (
      this.loose.find(
          p =>
            p.k === 'piece' && !p.by && !p.home && p.fade === undefined && Math.abs(m.x - p.x) < p.w / 2 + 4 &&
              Math.abs(m.y - p.y) < p.h / 2 + 4
        ) ||
        this.items.find(q => m.x > q.x - 3 && m.x < q.x + q.w + 3 && m.y > q.y - 3 && m.y < q.y + q.h + 3) || null
    );
  },
  pick(m) {
    let p = this.at(m); if (!p) return; if (p.k !== 'piece') { p = this.lift(p, 0, 0); if (!p) return; buildArena(); }
    this.unhook(p); Object.assign(p, { mouse: true, hot: 0, still: 0, own: null, gx: m.x - p.x, gy: m.y - p.y });
    this.held = p; Snd.play('clunk');
  },
  release() {
    const p = this.held;
    if (!p) return;
    this.held = null; p.mouse = false; p.t = 0; const v = Math.hypot(p.vx, p.vy);
    if (v > 1700) { p.vx *= 1700 / v; p.vy *= 1700 / v; }
    if (v > 300) { p.hot = 1.4; p.own = null; p.va = rnd(-8, 8); Snd.play('whoosh'); }
  },

  // ---- weight: words and icons sag under a fighter, spring back, and can snap off ----
  unhook(p) { if (p.spring) { p.spring = null; p.a0 = 0; this.dirty = true; } },
  weigh(f, push) {
    if (!this.active) return; const h = f.hang, x = h ? h.x : f.x, g = h ? h.p : f.ground; if (!g || !g.live) return;
    let p = this.loose.find(
      p => p.spring && Math.abs(p.spring.it.y - g.y) < 14 && x > p.spring.it.x - 5 && x < p.spring.it.x + p.w + 5
    );
    if (!p) {
      const it = this.items.find(q => Math.abs(q.y - g.y) < 14 && x > q.x - 5 && x < q.x + q.w + 5 && q.w <= 420);
      if (!it) return;
      const keep = { x: it.x, y: it.y, w: it.w, h: it.h, kind: it.kind, own: it.own };
      p = this.lift(it, 0, 0, { quiet: true });
      if (!p) return;
      p.va = 0; p.spring = { it: keep, y: 0, v: 0, load: 0, a: 0, strain: 0 };
    }
    p.spring.v += push; p.spring.load = .05; p.spring.at = clamp((x - p.spring.it.x) / p.spring.it.w - .5, -.5, .5);
    p.spring.hang = !!h;
  },
  stomp(f, g, v) {
    const was = f.ground; f.ground = g; this.weigh(f, Math.min(260, v * .32)); f.ground = was;
    if (v > 1050) {
      const p = this.loose.find(
        p => p.spring && p.spring.load > 0 && Math.abs(p.spring.it.y - g.y) < 14 && Math.abs(p.x - f.x) < p.w / 2 + 6
      );
      if (p && p.w < 200) this.snap(p);
    }
  },
  snap(p) {
    const s = p.spring;
    if (!s) return;
    this.unhook(p); p.vx = rnd(-40, 40); p.vy = 80; p.va = s.at * 8; p.still = 0; Snd.play('clank');
    FX.sparks(p.x, p.y, 8, '#8a8a92', 260);
  },
  dipAt(x, g) {
    if (!this.active || !g.live) return 0;
    const p = this.loose.find(
      p => p.spring && Math.abs(p.spring.it.y - g.y) < 14 && x > p.spring.it.x - 5 && x < p.spring.it.x + p.w + 5
    );
    return p ? p.spring.y + Math.sin(p.spring.a) * (x - p.x) : 0;
  },
  springStep(p, dt) {
    const s = p.spring, on = s.load > 0; s.load -= dt;
    if (!this.holes.includes(p.hole)) { this.unhook(p); p.fade = .25; return; }
    s.v += ((on ? (s.hang ? 7 : 5) : 0) - s.y) * 420 * dt - s.v * 11 * dt; s.y = clamp(s.y + s.v * dt, -12, 20);
    s.a += ((on ? s.at * clamp(26 / s.it.w, .03, .35) * 1.6 : 0) - s.a) * Math.min(1, 14 * dt);
    if (on && s.hang) s.strain += dt;
    else s.strain = Math.max(0, s.strain - dt * 2);
    const lim = clamp(2.5 + s.it.w / 40, 3, 7), shake = s.strain > lim - 1.2 ? rnd(-1.5, 1.5) : 0;
    p.x = s.it.x + s.it.w / 2 + shake; p.y = s.it.y + s.it.h / 2 + s.y; p.a = s.a;
    if (s.strain > lim) { this.snap(p); return; }
    if (!on && Math.abs(s.y) < .3 && Math.abs(s.v) < 4 && Math.abs(s.a) < .004) {
      p.done = 1; this.holes = this.holes.filter(h => h !== p.hole); this.items.push(s.it);
    }
  },
  goHome(p) {
    if (p.home || p.fade !== undefined || p.spring || p.mouse) return;
    if (p.hole && this.holes.includes(p.hole)) (Object.assign(p, { home: 0, from: [p.x, p.y, p.a] }), (p.home = .001));
    else p.fade = .4;
  },

  step(dt) {
    if (G.mode !== 'desktop') return;
    for (const f of G.f) {
      if (f.item && (f.rag || f.hp <= 0 || f.stun > 0 || f.frozen > 0 || f.tank)) this.drop(f);
      // a body thrown hard smashes through whatever it meets
      if (f.rag) {
        const q = f.rag.p.s, vx = (q.x - q.ox) / STEP, vy = (q.y - q.oy) / STEP; f.smash = (f.smash || 0) - dt;
        if (f.smash <= 0 && Math.hypot(vx, vy) > 420) { f.smash = .05; this.hit(q.x, q.y, 16, vx * .7, vy * .7, 1); }
      }
    }
    const base = G.base.filter(p => !p.live);
    for (const p of this.loose) {
      if (p.by && p.by.item !== p) p.by = null;
      p.t += dt; if (p.life !== undefined) p.life -= dt; if (p.fade !== undefined) p.fade -= dt;
      if (p.by) {
        const j = joints(p.by), tx = (j.hf[0] + j.hb[0]) / 2, ty = j.h[1] - HR - p.h / 2 - 7, dx = tx - p.x,
          dy = ty - p.y, d = Math.hypot(dx, dy);
        if (p.reel && d > 26) {
          p.v = Math.min(1700, (p.v || 250) + 5200 * dt); const m = Math.min(d, p.v * dt); p.x += (dx / d) * m;
          p.y += (dy / d) * m; p.a += dt * 7 * Math.sign(dx || 1);
        } else {
          if (p.reel) {
            p.reel = false; p.v = 0; p.a = Math.atan2(Math.sin(p.a), Math.cos(p.a)); Snd.play('clunk'); p.by.sq = -.12;
          }
          p.x += dx * .3; p.y += dy * .3; p.a += (Math.sin(G.time * 9) * .04 - p.a) * .12;
        }
        continue;
      }
      if (p.mouse) {
        const q = 1 - Math.exp(-30 * dt), nx = p.x + (G.mouse.x - p.gx - p.x) * q,
          ny = p.y + (G.mouse.y - p.gy - p.y) * q;
        p.vx += ((nx - p.x) / dt - p.vx) * .12; p.vy += ((ny - p.y) / dt - p.vy) * .12; p.x = nx; p.y = ny;
        p.a += (clamp(p.vx / 2500, -.5, .5) - p.a) * .1; continue;
      }
      if (p.spring) { this.springStep(p, dt); continue; }
      if (p.home) {
        // back to where it belongs
        p.home = Math.min(1, p.home + dt * 2.2); const h = p.hole, e = p.home * p.home * (3 - 2 * p.home);
        if (!this.holes.includes(h)) { p.home = 0; p.fade = .3; continue; }
        p.x = p.from[0] + (h.x + h.w / 2 - p.from[0]) * e; p.y = p.from[1] + (h.y + h.h / 2 - p.from[1]) * e;
        p.a = p.from[2] * (1 - e); continue;
      }
      const ow = Wind.at(p.x, p.y), oy = p.y; p.vx += (ow[0] * .5 - p.vx) * (p.still ? 0 : .25) * dt;
      p.vy = Math.min(p.vy + 1700 * dt, 1500);
      p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.hot > 0) p.hot -= dt;
      const hh = (Math.abs(Math.cos(p.a)) * p.h) / 2 + (Math.abs(Math.sin(p.a)) * p.w) / 2;
      if ((p.x < 6 && p.vx < 0) || (p.x > G.W - 6 && p.vx > 0)) {
        p.vx *= -.4; p.x = clamp(p.x, 6, G.W - 6);
        if (p.hot > 0) this.land(p);
      }
      if (p.vy >= 0)
        for (const g of base)
          if (
            p.x >= g.x1 && p.x <= g.x2 &&
            ((p.y + hh >= g.y && oy + hh <= g.y + 6 + p.vy * dt) || (g.floor && p.y + hh >= g.y))
          ) {
            if (p.vy > 260 && p.m > .8) { Snd.play('land'); FX.smoke(p.x, g.y, 2, '#c9c6c0'); }
            if (p.hot > 0) this.land(p);
            p.y = g.y - hh; p.vy = p.vy > 140 ? -p.vy * .3 : 0; p.vx *= p.vy ? .75 : Math.exp(-7 * dt);
            const flat = Math.round(p.a / PI) * PI; p.va = p.vy ? p.va * .5 : 0;
            p.a += (flat - p.a) * Math.min(1, 9 * dt);
            if (!p.vy) p.still += dt;
            break;
          } else if (g === base[base.length - 1]) p.still = 0;
      if (p.hot > 0)
        for (const o of p.own ? [other(p.own)] : G.f) {
          // did the throw connect?
          const t = chest(o);
          if (
            p.hot > 0 && Math.abs(p.x - t[0]) < p.w * .4 + 16 && p.y > t[1] - 40 - p.h / 2 && p.y < t[1] + 52 + p.h / 2
          ) {
            const big = p.m > 1.3,
              res = hurt(o, other(o), {
                dmg: Math.min(16, 5 + 4.5 * Math.sqrt(p.m)), kx: Math.sign(p.vx) * (240 + 130 * p.m),
                ky: big ? -330 : -140, x: p.x, y: p.y, snd: big ? 'heavy' : 'punch', big,
                word: p.kind === 'icon' ? 'CLICK!' : 'BONK!'
              });
            if (res !== 'miss') { p.vx *= -.3; p.vy = -300; p.hot = 0; this.slice(p, rnd(0, PI)); }
          }
        }
      // feet kick things along
      for (const f of G.f)
        if (
          !f.rag && Math.abs(f.vx) > 120 && Math.abs(p.x - f.x) < p.w / 2 + 8 && Math.abs(p.y - f.y) < 26 &&
          p.still > .05
        ) { p.vx = (f.vx * 1.1) / Math.sqrt(p.m); p.vy = -rnd(80, 220); p.va = f.vx * .02; p.still = 0; }
      if (p.k === 'piece' && p.still > 14) this.goHome(p);
    }
    for (const p of this.loose)
      if (p.home >= 1 && !p.done) {
        p.done = 1;
        if (--p.hole.n <= 0) { this.holes = this.holes.filter(h => h !== p.hole); this.lastSig = null; }
      }
    if (this.dirty) { this.dirty = false; buildArena(); }
    this.aimT -= dt;
    if (this.aimT <= 0) {
      this.aimT = .06; this.aims.clear();
      if (this.active)
        for (const f of G.f)
          if (human(f) && !f.item && !f.rag && !f.tank && f.hp > 0) {
            const q = this.nearest(f, 270);
            if (q) this.aims.set(f, q);
          }
    }
    this.loose = this.loose.filter(p => !p.done && !(p.life <= 0) && !(p.fade <= 0));
    const n = this.craters.length;
    for (const q of this.craters) q.life -= dt;
    this.craters = this.craters.filter(q => q.life > 0);
    if (this.craters.length < n) this.lastSig = null;
  },
  land(p) { p.hot = 0; this.hit(p.x, p.y, 10, p.vx * .4, -120, 1); FX.sparks(p.x, p.y, 5, '#8a8a92', 260); },

  // ---- drawing ----
  drawUnder(c) {
    for (const h of this.holes) {
      if (h.patch) c.drawImage(h.patch, h.x, h.y, h.w, h.h);
      else { c.fillStyle = h.col; c.fillRect(h.x, h.y, h.w, h.h); }
    }
    for (const q of this.craters) {
      c.save(); c.globalAlpha = Math.min(1, q.life / 1.5); c.translate(q.x, q.y); c.beginPath();
      q.rim.forEach(r => c.lineTo(r[0], r[1])); c.closePath();
      const g = c.createRadialGradient(0, 0, 0, 0, 0, q.r); g.addColorStop(0, '#07070a'); g.addColorStop(1, '#23232b');
      c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.lineJoin = 'round';
      c.stroke(); c.restore();
    }
    if (G.outline > 0 && this.items.length) {
      c.save(); c.globalAlpha = Math.min(1, G.outline) * .7; c.strokeStyle = '#1e6bff'; c.lineWidth = 1.2;
      c.beginPath();
      for (const i of this.items) c.rect(i.x - 2, i.y - 2, i.w + 4, i.h + 4);
      c.stroke(); c.restore();
    }
  },
  drawLoose(c, held) {
    if (held) {
      for (const f of G.f)
        if (f.item && f.item.reel) {
          const j = joints(f), p = f.item, dx = p.x - j.hf[0], dy = p.y - j.hf[1], n = Math.hypot(dx, dy) || 1,
            w = Math.sin(G.time * 50) * Math.min(14, n * .08);
          c.lineCap = 'round';
          for (const [k, lw] of [['#fff', 4.5], ['#7a4a1e', 2.2]]) {
            c.strokeStyle = k; c.lineWidth = lw; c.beginPath(); c.moveTo(j.hf[0], j.hf[1]);
            c.quadraticCurveTo(j.hf[0] + dx / 2 - (dy / n) * w, j.hf[1] + dy / 2 + (dx / n) * w, p.x, p.y); c.stroke();
          }
        }
      for (const [f, q] of this.aims) {
        if (f.item) continue;
        const P = q.k === 'piece', x = (P ? q.x - q.w / 2 : q.x) - 5, y = (P ? q.y - q.h / 2 : q.y) - 5, w = q.w + 10,
          h = q.h + 10;
        c.lineWidth = 4; c.strokeStyle = '#fff'; c.beginPath(); c.roundRect(x, y, w, h, 6); c.stroke(); c.lineWidth = 2;
        c.strokeStyle = f.i ? '#d8371a' : '#1e6bff'; c.stroke();
      }
    }
    for (const p of this.loose) {
      if (!!p.by !== held) continue; const m = p.k === 'piece' ? 3 : 0;
      c.save();
      c.globalAlpha = Math.min(
        1, p.life !== undefined ? p.life * 2 : 1, p.fade !== undefined ? Math.max(0, p.fade / .4) : 1
      );
      c.translate(p.x, p.y); c.rotate(p.a); c.drawImage(p.cv, -p.w / 2 - m, -p.h / 2 - m, p.w + m * 2, p.h + m * 2);
      c.restore();
    }
  }
};
