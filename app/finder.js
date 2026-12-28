'use strict';
// Finds words and icons in a picture by their shape. It never knows what they say.
// 1. The main colour of each small tile is its background.
// 2. A tile that is filled by an icon has the colour of the icon now; it gets the colour around the icon instead.
// 3. Pixels that differ from the background are "ink". Runs of ink that touch are joined into shapes (union-find).
// 4. Shapes with the size of a word or an icon are kept.
// These are generators: they pause after every few rows, so the game decides how much of the work fits into one frame.
const TILE = 32, INK = 38, SEAM = 14, GRID = 4, THING = 160;
function* findShapes(D, W, H) {
  const bg = yield* tileColours(D, W, H); yield* sinkThings(D, W, H, bg);
  const all = yield* inkShapes(D, W, H, bg), out = [];
  for (const { x1, x2, y1, y2, n } of all) {
    const w = x2 - x1 + 1, h = y2 - y1 + 1, fill = n / (w * h);
    if (w < 7 || h < 6 || w > 420 || h > 170 || fill < .1 || n < 24 || w > h * 26 || h > w * 5) continue;
    out.push({ x: x1, y: y1, w, h, kind: h >= 16 && w < h * 1.8 ? 'icon' : 'word' });
  }
  // parts inside of a larger thing belong to it, like the two closed halves of a B in an icon
  const large = out.filter(b => b.w > 20 && b.h > 20);
  return out.filter(
    a => !large.some(b => b !== a && a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h)
  );
}

// the most common colour (4 bits per channel) of every tile, averaged over the pixels that have it
function* tileColours(D, W, H) {
  const bw = Math.ceil(W / TILE), bh = Math.ceil(H / TILE), bg = new Uint8Array(bw * bh * 3), n = new Uint16Array(4096);
  const coarse = i => ((D[i] >> 4) << 8) | ((D[i + 1] >> 4) << 4) | (D[i + 2] >> 4);
  for (let by = 0; by < bh; by++) {
    for (let bx = 0; bx < bw; bx++) {
      const seen = [], x0 = bx * TILE, y0 = by * TILE, x1 = Math.min(W, x0 + TILE), y1 = Math.min(H, y0 + TILE);
      let best = 0, bk = 0;
      for (let y = y0; y < y1; y += 2)
        for (let x = x0; x < x1; x += 2) {
          const k = coarse((y * W + x) * 4);
          if (!n[k]) seen.push(k);
          if (++n[k] > best) { best = n[k]; bk = k; }
        }
      let r = 0, g = 0, b = 0, m = 0;
      for (let y = y0; y < y1; y += 2)
        for (let x = x0; x < x1; x += 2) {
          const i = (y * W + x) * 4;
          if (coarse(i) === bk) { r += D[i]; g += D[i + 1]; b += D[i + 2]; m++; }
        }
      const q = (by * bw + bx) * 3; bg[q] = r / m; bg[q + 1] = g / m; bg[q + 2] = b / m;
      for (const k of seen) n[k] = 0;
    }
    yield;
  }
  return bg;
}
const colourGap = (bg, p, q) =>
  Math.abs(bg[q] - bg[p]) + Math.abs(bg[q + 1] - bg[p + 1]) + Math.abs(bg[q + 2] - bg[p + 2]);
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// A background is large and a thing is small. So when the colour of a tile ends within 160 px, it belongs to an icon or
// a button, and its tiles get the colour that is most common around them.
function* sinkThings(D, W, H, bg) {
  const bw = Math.ceil(W / TILE), bh = Math.ceil(H / TILE), seen = new Uint8Array(bw * bh);
  const area = colourArea(D, W, H, bg);
  for (let t = 0; t < seen.length; t++) {
    if (t % bw === 0) yield;
    if (seen[t]) continue;
    const isle = [t], shore = []; seen[t] = 1; // the tiles next to each other with this colour, and those around them
    for (const a of isle)
      for (const [dx, dy] of SIDES) {
        const nx = (a % bw) + dx, ny = ((a / bw) | 0) + dy, b = ny * bw + nx;
        if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
        if (colourGap(bg, a * 3, b * 3) > SEAM) shore.push(b * 3);
        else if (!seen[b]) { seen[b] = 1; isle.push(b); }
      }
    if (isle.length > (THING / TILE) ** 2 || !shore.length || !area.isSmall(t)) continue;
    let sea = [];
    for (const p of shore) {
      const same = shore.filter(q => colourGap(bg, p, q) <= 3 * SEAM); if (same.length > sea.length) sea = same;
    }
    const mean = [0, 1, 2].map(k => sea.reduce((sum, p) => sum + bg[p + k], 0) / sea.length);
    for (const a of isle) bg.set(mean, a * 3);
  }
}
// Walks over every 4th pixel that has the colour of a tile, until there are no more or until it gets too far.
function colourArea(D, W, H, bg) {
  const bw = Math.ceil(W / TILE), gw = Math.ceil(W / GRID), gh = Math.ceil(H / GRID), mark = new Uint32Array(gw * gh);
  return {
    isSmall(t) {
      const c = t * 3, cells = TILE / GRID, gx0 = (t % bw) * cells, gy0 = ((t / bw) | 0) * cells, todo = [];
      const same = (gx, gy) => {
        if (gx < 0 || gy < 0 || gx >= gw || gy >= gh) return false;
        const i = (gy * W + gx) * GRID * 4, near = k => Math.abs(D[i + k] - bg[c + k]) < INK;
        return near(0) && near(1) && near(2);
      };
      for (let k = 0; k < cells * cells && !todo.length; k++) {
        const gx = gx0 + (k % cells), gy = gy0 + ((k / cells) | 0); if (same(gx, gy)) todo.push([gx, gy]);
      }
      let x1 = gw, x2 = 0, y1 = gh, y2 = 0;
      while (todo.length) {
        const [gx, gy] = todo.pop(); if (!same(gx, gy) || mark[gy * gw + gx] === t + 1) continue;
        mark[gy * gw + gx] = t + 1;
        x1 = Math.min(x1, gx); x2 = Math.max(x2, gx); y1 = Math.min(y1, gy); y2 = Math.max(y2, gy);
        if ((x2 - x1) * GRID > THING || (y2 - y1) * GRID > THING) return false;
        for (const [dx, dy] of SIDES) todo.push([gx + dx, gy + dy]);
      }
      return true;
    }
  };
}

// Runs of ink in each row, joined with the runs they touch in the two rows above.
function* inkShapes(D, W, H, bg) {
  const bw = Math.ceil(W / TILE), bh = Math.ceil(H / TILE), near = new Int16Array(15);
  const X0 = [], X1 = [], Y0 = [], Y1 = [], N = [], par = [];
  const find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  const join = (a, b) => {
    a = find(a); b = find(b);
    if (a === b) return;
    if (b < a) [a, b] = [b, a];
    par[b] = a; N[a] += N[b]; X0[a] = Math.min(X0[a], X0[b]); X1[a] = Math.max(X1[a], X1[b]);
    Y0[a] = Math.min(Y0[a], Y0[b]); Y1[a] = Math.max(Y1[a], Y1[b]);
  };
  let p1 = [], p2 = [];
  for (let y = 0; y < H; y++) {
    const runs = [], by = (y / TILE) | 0; let s = -1, last = -9, cnt = 0;
    const close = () => {
      if (s < 0) return;
      const id = par.length; par.push(id); X0.push(s); X1.push(last); Y0.push(y); Y1.push(y); N.push(cnt);
      for (const P of [p1, p2]) for (const q of P) { if (q[0] > last + 1) break; if (q[1] >= s - 1) join(id, q[2]); }
      runs.push([s, last, id]); s = -1; cnt = 0;
    };
    for (let bx = 0; bx < bw; bx++) {
      let nn = 0; const own = (by * bw + bx) * 3;
      near[nn++] = bg[own]; near[nn++] = bg[own + 1]; near[nn++] = bg[own + 2];
      // a tile on the seam between two panels also knows its neighbours' backgrounds
      for (const [ax, ay] of SIDES) {
        const cx = bx + ax, cy = by + ay;
        if (cx < 0 || cy < 0 || cx >= bw || cy >= bh) continue;
        const q = (cy * bw + cx) * 3;
        if (colourGap(bg, own, q) > SEAM) { near[nn++] = bg[q]; near[nn++] = bg[q + 1]; near[nn++] = bg[q + 2]; }
      }
      for (let x = bx * TILE, xe = Math.min(W, x + TILE), i = (y * W + x) * 4; x < xe; x++, i += 4) {
        let ink = true;
        for (let k = 0; k < nn; k += 3) {
          const t = k ? SEAM : INK;
          if (
            Math.abs(D[i] - near[k]) < t && Math.abs(D[i + 1] - near[k + 1]) < t && Math.abs(D[i + 2] - near[k + 2]) < t
          ) { ink = false; break; }
        }
        if (!ink) continue;
        if (s >= 0 && x - last > 3) close();
        if (s < 0) s = x;
        last = x; cnt++;
      }
    }
    close(); p2 = p1; p1 = runs;
    if (y % 12 === 0) yield;
  }
  const all = [];
  for (let a = 0; a < par.length; a++)
    if (par[a] === a) all.push({ x1: X0[a], x2: X1[a], y1: Y0[a], y2: Y1[a], n: N[a] });
  return all;
}
