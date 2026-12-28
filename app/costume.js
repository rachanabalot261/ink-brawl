'use strict';
// Outfits. Each colour pair is [player 1, player 2], so the same outfit still tells the two apart.
const HAIR = '#1d1814';
const COSTUMES = [
  { n: 'Plain' },
  {
    n: 'Samurai', band: 1, hair: 'topknot',
    robe: { len: 3, seg: 7.5, reach: .55, col: ['rgba(40,70,150,.4)', 'rgba(150,40,40,.4)'] }, trim: '#f4f0e4',
    sleeves: { n: 3, seg: 7 }, tails: { n: 7, seg: 6.5, w: 3.6 }
  },
  {
    n: 'Ronin', hat: 1, hair: 'cap', pony: { n: 6, seg: 6.5, strands: 5, w: 6, nape: 1 },
    robe: { len: 5, seg: 8, reach: 1, col: ['rgba(95,80,60,.36)', 'rgba(60,80,95,.36)'] }, trim: ['#4a3a2a', '#2a3a4a'],
    sleeves: { n: 3, seg: 8 }, scarf: { n: 9, seg: 8, w: [5, 2.5], col: ['#b03a2e', '#1e8449'] }
  },
  {
    n: 'Ninja', hood: ['#1f262e', '#3b1d1d'], scarf: { n: 11, seg: 8, w: [4.5, 2], col: ['#c0392b', '#2471a3'] },
    wraps: 1
  },
  {
    n: 'Spiked helmet', helmet: ['#5b636e', '#8a6d2f'],
    plume: { n: 5, seg: 6, w: [4.5, 1.5], col: ['#c0392b', '#1f5fa8'] }, armor: ['#6b4a2b', '#4a4f57'],
    cape: { n: 6, seg: 9, w: [9, 16], col: ['rgba(140,30,30,.85)', 'rgba(30,60,140,.85)'] }
  },
  {
    n: 'Wuxia hero', hair: 'bun', pony: { n: 10, seg: 6.5, strands: 7, w: 8 },
    robe: { len: 5, seg: 8.2, reach: 1, col: ['rgba(190,215,245,.42)', 'rgba(245,200,220,.42)'] },
    trim: ['#2e6fd0', '#d02e6a'], sleeves: { n: 4, seg: 9 },
    ribbon: { n: 8, seg: 8.5, w: [2.6, 1.2], col: ['#2e6fd0', '#d02e6a'] }, sash: ['#2e6fd0', '#d02e6a']
  },
  {
    n: 'Monk', robe: { len: 5, seg: 8, reach: 1, col: ['rgba(224,138,30,.45)', 'rgba(120,60,180,.4)'] },
    trim: ['#8c3d12', '#3d128c'], sleeves: { n: 3, seg: 8 }, beads: ['#6b3e1e', '#3e1e6b']
  }
];
const pickC = (v, i) => (Array.isArray(v) ? v[i] : v);
function legAt(a, b, c, u, ox) {
  const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), d = u * (l1 + l2);
  const p =
    d <= l1
      ? [a[0] + ((b[0] - a[0]) * d) / l1, a[1] + ((b[1] - a[1]) * d) / l1]
      : [b[0] + ((c[0] - b[0]) * (d - l1)) / l2, b[1] + ((c[1] - b[1]) * (d - l1)) / l2];
  return [p[0] + ox, p[1]];
}
function robeFrame(j, s) {
  const ux = j.p[0] - j.s[0], uy = j.p[1] - j.s[1], ul = Math.hypot(ux, uy) || 1; let nx = -uy / ul, ny = ux / ul;
  if (nx * s < 0) { nx = -nx; ny = -ny; }
  return { nx, ny, ux: ux / ul, uy: uy / ul };
}
const headTop = j => [j.h[0], j.h[1] - HR];
const knotAt = (j, s) => [j.h[0] - s * (HR - .5), j.h[1] - 3.5];
function costumeStep(f, dt) {
  const C = COSTUMES[f.costume || 0]; if (C.n === 'Plain') return;
  const j = joints(f), s = f.face, cl = f.cloth, [hx, hy] = j.h;
  if (C.tails) {
    const [kx, ky] = knotAt(j, s);
    chainStep((cl.tA ||= []), kx - s * 2, ky - 1, C.tails.seg, dt, {
      n: C.tails.n, seed: 1, g: 520, drag: .09, resp: 1.2
    });
    chainStep((cl.tB ||= []), kx - s * 2, ky + 2, C.tails.seg * .85, dt, {
      n: C.tails.n, seed: 2.6, g: 560, drag: .09, resp: 1.2
    });
  }
  if (C.pony) {
    const p = C.pony.nape ? [hx - s * HR * .75, hy + 3] : [hx - s * 7, hy - HR + 3];
    chainStep((cl.hair ||= []), p[0], p[1], C.pony.seg, dt, { n: C.pony.n, seed: 10, g: 760, drag: .07, resp: .9 });
  }
  if (C.scarf)
    chainStep((cl.scarf ||= []), j.s[0] - s * 3, j.s[1] - 3, C.scarf.seg, dt, {
      n: C.scarf.n, seed: 2, g: 700, drag: .07, resp: 1
    });
  if (C.ribbon)
    chainStep((cl.ribbon ||= []), hx - s * 7, hy - HR + 1, C.ribbon.seg, dt, {
      n: C.ribbon.n, seed: 3, g: 500, drag: .09, resp: 1.2
    });
  if (C.plume)
    chainStep((cl.plume ||= []), hx, hy - HR - 15, C.plume.seg, dt, {
      n: C.plume.n, seed: 4, g: 420, drag: .08, resp: 1
    });
  if (C.cape)
    chainStep((cl.cape ||= []), j.s[0] - s * 4, j.s[1] + 2, C.cape.seg, dt, {
      n: C.cape.n, seed: 5, drag: .05, resp: .8
    });
  if (C.sleeves) {
    chainStep((cl.slF ||= []), j.ef[0], j.ef[1], C.sleeves.seg, dt, {
      n: C.sleeves.n, seed: 6, g: 650, drag: .08, resp: .8
    });
    chainStep((cl.slB ||= []), j.eb[0], j.eb[1], C.sleeves.seg, dt, {
      n: C.sleeves.n, seed: 7, g: 650, drag: .08, resp: .8
    });
  }
  if (C.robe) {
    const r = C.robe, F = robeFrame(j, s), L = r.len;
    chainStep((cl.rF ||= []), j.p[0] + F.nx * 7, j.p[1] + F.ny * 7, r.seg, dt, {
      n: L + 1, seed: 8, drag: .06, resp: .55, fs: .14, follow: k => legAt(j.p, j.kf, j.ff, (k / L) * r.reach, s * 4)
    });
    chainStep((cl.rB ||= []), j.p[0] - F.nx * 7, j.p[1] - F.ny * 7, r.seg, dt, {
      n: L + 1, seed: 9, drag: .06, resp: .55, fs: .14, follow: k => legAt(j.p, j.kb, j.fb, (k / L) * r.reach, -s * 4)
    });
  }
}
const P2 = q => [q.x, q.y], lerp2 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
// a trim line: a faint dark edge with the coloured lining on top
function trimLine(c, P, col, w = 1.8) {
  c.strokeStyle = 'rgba(20,20,30,.4)'; c.lineWidth = w + 1.2; c.beginPath(); smoothOpen(c, P); c.stroke();
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); smoothOpen(c, P); c.stroke();
}
// a braided cord: overlapping slanted ovals along the chain
function drawBraid(c, ch, w, col, edge) {
  if (!ch || ch.length < 2) return;
  const S = [];
  for (let i = 0; i < ch.length - 1; i++) {
    const a = ch[i], b = ch[i + 1], d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(d / 2.4));
    for (let k = 0; k < n; k++)
      S.push([a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, Math.atan2(b.y - a.y, b.x - a.x)]);
  }
  c.lineWidth = .7; c.strokeStyle = edge;
  S.forEach(([x, y, a], k) => {
    const u = k / S.length, ww = w * (1 - .35 * u); c.fillStyle = col; c.beginPath();
    c.ellipse(x, y, ww * .62, ww * .36, a + (k & 1 ? .6 : -.6), 0, TAU); c.fill(); c.stroke();
  });
  const e = ch[ch.length - 1], p = ch[ch.length - 2], a = Math.atan2(e.y - p.y, e.x - p.x);
  c.strokeStyle = col; c.lineWidth = 1; c.beginPath();
  for (const o of [-.5, 0, .5]) { c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(a + o) * 5, e.y + Math.sin(a + o) * 5); }
  c.stroke();
}
// flowing hair: a soft mass plus thin strands with a little sheen
function drawStrands(c, ch, n, w, burnt) {
  if (!ch || ch.length < 2) return;
  ribbon(c, ch, w, 1.4, burnt ? '#2b2420' : HAIR);
  const m = ch.length;
  for (let k = 0; k < n; k++) {
    const o = (k / (n - 1) - .5) * w * .8, P = [];
    for (let i = 0; i < m; i++) {
      const a = ch[Math.max(0, i - 1)], b = ch[Math.min(m - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y,
        d = Math.hypot(dx, dy) || 1, off = o * (1 - (i / (m - 1)) * .7) + Math.sin(i * .9 + k * 1.7 + Wind.t * 2) * .5;
      P.push([ch[i].x - (dy / d) * off, ch[i].y + (dx / d) * off]);
    }
    c.strokeStyle = k % 3 === 1 ? 'rgba(110,95,85,.7)' : HAIR; c.lineWidth = k % 3 === 1 ? .7 : 1.2; c.beginPath();
    smoothOpen(c, P); c.stroke();
  }
}
function hairCap(c, hx, hy, s) {
  c.save(); c.beginPath(); c.arc(hx, hy, HR + .6, 0, TAU); c.clip();
  c.fillStyle = HAIR; c.beginPath(); c.ellipse(hx - s * 3.5, hy - 5.5, HR * 1.05, HR * .72, -s * .25, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(120,105,95,.55)'; c.lineWidth = .7; c.beginPath();
  for (const k of [-4, 0, 4]) {
    c.moveTo(hx + s * (3 + k * .3), hy - HR + 1);
    c.quadraticCurveTo(hx - s * (2 - k * .4), hy - HR + 1.5, hx - s * (8 - k * .2), hy - 2 + k * .4);
  }
  c.stroke(); c.restore();
}
function drawCostume(c, f, j, layer) {
  const C = COSTUMES[f.costume || 0], s = f.face, i = f.i, cl = f.cloth, burnt = f.char > 1;
  if (C.n === 'Plain') return;
  const col = v => (burnt ? 'rgba(43,36,32,.75)' : pickC(v, i)), [hx, hy] = j.h;
  c.lineCap = c.lineJoin = 'round';
  if (layer === 'back') {
    if (C.cape) ribbon(c, cl.cape, C.cape.w[0], C.cape.w[1], col(C.cape.col), 'rgba(0,0,0,.4)');
    if (C.pony) drawStrands(c, cl.hair, C.pony.strands, C.pony.w, burnt);
    if (C.tails) {
      const k = burnt ? '#77736e' : '#fbfaf6'; drawBraid(c, cl.tB, C.tails.w * .9, k, 'rgba(60,60,70,.55)');
      drawBraid(c, cl.tA, C.tails.w, k, 'rgba(60,60,70,.55)');
    }
    if (C.ribbon) ribbon(c, cl.ribbon, C.ribbon.w[0], C.ribbon.w[1], col(C.ribbon.col), 'rgba(0,0,0,.35)');
    if (C.scarf) ribbon(c, cl.scarf, C.scarf.w[0], C.scarf.w[1], col(C.scarf.col), 'rgba(0,0,0,.4)');
    return;
  }
  const trim = C.trim ? (burnt ? '#5a524c' : pickC(C.trim, i)) : null;
  // see-through robe with a lined hem, a crossed collar and soft folds
  if (C.robe && cl.rF && cl.rB && cl.rF.length > 1) {
    const F = robeFrame(j, s), robe = col(C.robe.col), rF = cl.rF.map(P2), rB = cl.rB.map(P2),
      sF = [j.s[0] + F.nx * 6, j.s[1] + F.ny * 6], sB = [j.s[0] - F.nx * 6, j.s[1] - F.ny * 6];
    c.beginPath(); smoothClosed(c, [sF, ...rF, ...rB.slice().reverse(), sB]);
    c.fillStyle = robe; c.fill(); c.strokeStyle = 'rgba(20,20,30,.35)'; c.lineWidth = .9; c.stroke();
    c.strokeStyle = 'rgba(20,20,30,.13)'; c.lineWidth = 1;
    for (const u of [.33, .66]) {
      const P = rF.map((q, k) => lerp2(q, rB[k], u)); c.beginPath(); smoothOpen(c, P); c.stroke();
    }
    const bx = j.p[0] - F.ux * 5, by = j.p[1] - F.uy * 5;
    if (trim) {
      trimLine(c, [rF[rF.length - 1], lerp2(rF[rF.length - 1], rB[rB.length - 1], .5), rB[rB.length - 1]], trim, 2);
      trimLine(c, [sF, lerp2(sF, [bx - F.nx * 3, by - F.ny * 3], .5), [bx - F.nx * 3, by - F.ny * 3]], trim, 1.8);
      trimLine(c, [sB, lerp2(sB, [bx + F.nx * 3, by + F.ny * 3], .5), [bx + F.nx * 3, by + F.ny * 3]], trim, 1.8);
    }
    c.strokeStyle = C.sash ? col(C.sash) : burnt ? '#2b2420' : 'rgba(30,30,40,.8)'; c.lineWidth = 3.4; c.beginPath();
    c.moveTo(bx + F.nx * 8, by + F.ny * 8); c.lineTo(bx - F.nx * 8, by - F.ny * 8); c.stroke();
    c.lineWidth = 1.6; c.beginPath(); c.moveTo(bx - F.nx * 6, by - F.ny * 6);
    c.quadraticCurveTo(bx - F.nx * 9, by + 6, bx - F.nx * 10 - Wind.x * .01, by + 11); c.stroke();
  }
  // wide hanging sleeves with a lined cuff
  if (C.sleeves && cl.slF)
    for (const [e, h, ch] of [[j.ef, j.hf, cl.slF], [j.eb, j.hb, cl.slB]]) {
      if (!ch || ch.length < 2) continue;
      const wr = lerp2(e, h, .7), tail = ch.map(P2), under = lerp2(j.s, e, .5); under[1] += 3;
      c.beginPath(); smoothClosed(c, [j.s, e, wr, ...tail.slice(1).reverse(), under]);
      c.fillStyle = col(C.robe ? C.robe.col : '#ccc'); c.fill(); c.strokeStyle = 'rgba(20,20,30,.35)'; c.lineWidth = .9;
      c.stroke();
      if (trim) trimLine(c, [wr, lerp2(wr, tail[tail.length - 1], .5), tail[tail.length - 1]], trim, 1.6);
    }
  if (C.armor) {
    const F = robeFrame(j, s), bx = j.p[0] - F.ux * 4, by = j.p[1] - F.uy * 4;
    c.strokeStyle = col(C.armor); c.lineWidth = 4.5; c.beginPath(); c.moveTo(bx + F.nx * 8, by + F.ny * 8);
    c.lineTo(bx - F.nx * 8, by - F.ny * 8); c.stroke();
    c.fillStyle = col(C.armor); c.beginPath();
    c.ellipse(j.s[0] + F.nx * 2.5, j.s[1] + 2, 7, 4, Math.atan2(F.uy, F.ux) + PI / 2, 0, TAU); c.fill();
    c.strokeStyle = '#16161a'; c.lineWidth = 1; c.stroke();
  }
  if (C.wraps) {
    c.strokeStyle = 'rgba(240,240,240,.9)'; c.lineWidth = 1.3;
    for (const [e, h] of [[j.ef, j.hf], [j.eb, j.hb]])
      for (const u of [.35, .6, .85]) {
        const x = e[0] + (h[0] - e[0]) * u, y = e[1] + (h[1] - e[1]) * u; c.beginPath(); c.moveTo(x - 2.5, y - 1.5);
        c.lineTo(x + 2.5, y + 1.5); c.stroke();
      }
  }
  if (C.beads) {
    c.fillStyle = col(C.beads);
    for (let k = 0; k <= 8; k++) {
      const a = .25 + (k / 8) * (PI - .5); c.beginPath();
      c.arc(j.s[0] + Math.cos(a) * 7, j.s[1] - 2 + Math.sin(a) * 6, 1.6, 0, TAU); c.fill();
    }
  }
  // hair
  if (C.hair && !burnt) hairCap(c, hx, hy, s);
  if (C.hair === 'topknot' && !burnt) {
    // folded topknot, tied with a white cord
    c.save(); c.translate(hx - s * 1.5, hy - HR + .5); c.rotate(s * .12);
    c.strokeStyle = HAIR; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * 1, -5, s * 7, -4.5);
    c.stroke();
    c.strokeStyle = '#f4f0e4'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(s * .6, -3.4); c.lineTo(s * 1.8, -.6);
    c.stroke(); c.restore();
  }
  if (C.hair === 'bun' && !burnt) {
    const bx = hx - s * 5, by = hy - HR + .5;
    c.fillStyle = HAIR; c.beginPath(); c.arc(bx, by, 4.6, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(120,105,95,.6)'; c.lineWidth = .7; c.beginPath(); c.arc(bx, by, 2.8, .4, 2.6); c.stroke();
    c.strokeStyle = '#c9962a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - s * 7, by - 3);
    c.lineTo(bx + s * 6, by + 2.5); c.stroke();
    c.fillStyle = '#d8371a'; c.beginPath(); c.arc(bx - s * 7, by - 3, 1.4, 0, TAU); c.fill();
  }
  // the twisted white headband, knotted at the back
  if (C.band) {
    const y = hy - 3.5, w = Math.sqrt(HR * HR - 12.25) + 1.2, white = burnt ? '#77736e' : '#fbfaf6';
    const path = () => { c.beginPath(); c.moveTo(hx - w, y + .6); c.quadraticCurveTo(hx, y - 1.4, hx + w, y + .6); };
    c.strokeStyle = 'rgba(30,30,40,.8)'; c.lineWidth = 5; path(); c.stroke(); c.strokeStyle = white; c.lineWidth = 3.5;
    path(); c.stroke();
    c.strokeStyle = 'rgba(150,150,165,.9)'; c.lineWidth = .8; c.beginPath();
    for (let x = -w + 1.6; x < w - 1; x += 2.4) {
      const yy = y + .6 - 2 * (1 - (x / w) ** 2) * .5; c.moveTo(hx + x - .9, yy - 1.5); c.lineTo(hx + x + .9, yy + 1.5);
    }
    c.stroke();
    if (!burnt) { c.fillStyle = '#d8371a'; c.beginPath(); c.arc(hx + s * 4.5, y - .3, 1.5, 0, TAU); c.fill(); }
    const [kx, ky] = knotAt(j, s);
    c.fillStyle = white; c.strokeStyle = 'rgba(60,60,70,.75)'; c.lineWidth = .8;
    for (const [dx, dy, r] of [[-2.6, -2.2, -.5], [-2.2, 2.3, .5]]) {
      c.beginPath(); c.ellipse(kx + s * dx, ky + dy, 3, 1.7, s * r, 0, TAU); c.fill(); c.stroke();
    }
    c.beginPath(); c.arc(kx - s * .6, ky, 1.8, 0, TAU); c.fill(); c.stroke();
  }
  if (C.hood) {
    c.fillStyle = col(C.hood); c.beginPath(); c.arc(hx, hy, HR + 1.4, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(hx + s * 1 - 6.5, hy - 3.5, 13, 5, 2.5); c.fill();
    c.fillStyle = '#16161a';
    for (const d of [0, 4.5]) { c.beginPath(); c.arc(hx + s * (2 + d), hy - 1, 1.2, 0, TAU); c.fill(); }
    c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = .8; c.beginPath();
    c.arc(hx - s * 2, hy - 2, HR - 2, PI * 1.1, PI * 1.6); c.stroke();
  }
  if (C.hat) {
    c.save(); c.translate(hx, hy - 3); c.rotate(-s * .08); c.fillStyle = burnt ? '#3a3028' : '#d9b66b';
    c.strokeStyle = '#7a5a22'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(-28, 0); c.quadraticCurveTo(0, -6, 28, 0); c.quadraticCurveTo(3, -14, 0, -17);
    c.quadraticCurveTo(-3, -14, -28, 0); c.closePath(); c.fill(); c.stroke();
    c.lineWidth = .7; c.beginPath();
    for (const x of [-20, -13, -6, 6, 13, 20]) { c.moveTo(x, -1.5); c.quadraticCurveTo(x * .4, -9, x * .08, -16); }
    c.stroke(); c.restore();
    c.strokeStyle = '#7a5a22'; c.lineWidth = .8; c.beginPath(); c.moveTo(hx - 8, hy - 3);
    c.quadraticCurveTo(hx + s * 1, hy + 10, hx + 8, hy - 3); c.stroke();
  }
  if (C.helmet) {
    c.fillStyle = col(C.helmet); c.strokeStyle = '#16161a'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(hx, hy - 1, HR + 1.6, PI, TAU); c.closePath(); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1; c.beginPath();
    c.arc(hx, hy - 1, HR - 1.5, PI * 1.15, PI * 1.45); c.stroke();
    c.strokeStyle = '#16161a'; c.lineWidth = 1.2;
    c.fillStyle = '#c9a227'; c.beginPath(); c.moveTo(hx - 2.2, hy - HR - 2); c.lineTo(hx, hy - HR - 15);
    c.lineTo(hx + 2.2, hy - HR - 2); c.closePath(); c.fill(); c.stroke();
    if (C.plume) ribbon(c, cl.plume, C.plume.w[0], C.plume.w[1], col(C.plume.col), 'rgba(0,0,0,.35)');
  }
}
