'use strict';
// Angles: 0 points down, positive swings toward the facing side, PI points up.
const HR = 10, NECK = 14, TOR = 28, UA = 14, LA = 15, UL = 19, LL = 20, PI = Math.PI;
const GRAV = 2100, RUN = 330, JUMP = 790, STEP = 1 / 120;
const WEP = [
  { n: 'Fists', k: 'melee', chain: ['jab', 'cross', 'jab', 'upper'], heavy: 'kick', air: 'akick' },
  {
    n: 'Katana', k: 'melee', blade: 'katana', chain: ['cut1', 'cut2', 'cut1', 'stab'], heavy: 'spin', air: 'acut',
    idle: 'idleS'
  },
  {
    n: 'Twin daggers', k: 'melee', blade: 'dagger', chain: ['d1', 'd2', 'd1', 'd2', 'dfin'], heavy: 'dthrow',
    air: 'dair', idle: 'idleD'
  },
  {
    n: 'Nodachi', k: 'melee', blade: 'nodachi', two: 1, chain: ['n1', 'n2', 'nfin'], heavy: 'iai', air: 'acut',
    idle: 'idleN'
  },
  {
    n: 'Trident', k: 'melee', blade: 'trident', pole: 1, chain: ['t1', 't2', 'tfin'], heavy: 'tsweep', air: 'tair',
    idle: 'idleT'
  },
  { n: 'Pistol', k: 'gun', mag: 10, cd: .2, dmg: 6, len: 20 },
  { n: 'Machine gun', k: 'gun', mag: 40, cd: .075, dmg: 2.2, auto: 1, len: 36 },
  { n: 'Cannon', k: 'cannon' },
  { n: 'Tank', k: 'tank' }
];
const MAG = WEP.map(w => w.mag || 0);
// pose = [lean, front arm upper, lower, back arm upper, lower, front leg upper, lower, back leg upper, lower, blade]
const POSE = {
  idle: [.12, .5, 2.0, .1, 1.9, .35, -.05, -.3, -.55, 2.3],
  idleS: [.1, .6, 1.4, -.3, .6, .4, 0, -.35, -.6, 2.35],
  idleD: [.18, .9, 2.3, .4, 2.1, .45, -.1, -.4, -.7, 0],
  idleN: [.05, .7, 2.3, 0, 0, .45, 0, -.4, -.65, 2.95],
  idleT: [.08, 1.0, 1.6, 0, 0, .4, 0, -.35, -.6, 1.85],
  up: [.12, 2.2, 2.6, -.9, -.4, .95, -.2, -.1, -1, 2.7],
  fall: [.05, 1.9, 2.4, -1.7, -2.1, .55, -.1, -.35, -.8, 2.6],
  block: [-.06, 1.0, 2.7, .8, 2.6, .6, -.3, -.5, -.9, 3.2],
  dash: [.95, -1.0, -1.2, -1.3, -1.5, .7, -.2, -1.0, -1.5, -1.4],
  hurt: [-.5, .9, 1.4, -.6, -.1, .5, .2, -.1, -.5, 1.2],
  charge: [.2, -.2, .75, -.75, .35, .75, -.15, -.7, -.55, 0],
  beam: [.25, 1.45, 1.6, 1.3, 1.6, .85, -.1, -.8, -.75, 0],
  rope: [.1, 3.0, 3.1, .4, 1.1, .4, 0, -.2, -.7, 2.2],
  win: [-.05, 2.7, 3.0, -2.7, -3.0, .25, 0, -.25, -.1, 3.1],
  summon: [-.08, 3.05, 3.1, -.5, .2, .45, 0, -.45, -.6, 2.3],
  tank: [0, 1.1, 2.3, .7, 2.0, .3, 0, -.3, 0, 2.3]
};
// keys: [time, pose]; act: when it can hit; kb: knockback
const ATK = {
  jab: {
    dur: .2, act: [.05, .11], dmg: 4, kb: [130, -20], r: 48, snd: 'punch', sw: 'whoosh', push: 110,
    keys: [[0, [.1, -.4, 1.5, .4, 2, .4, 0, -.4, -.6, 0]], [.04, [.35, 1.5, 1.6, -.3, 1.6, .6, 0, -.6, -.7, 0]]]
  },
  cross: {
    dur: .24, act: [.06, .13], dmg: 5, kb: [160, -30], r: 52, snd: 'punch', sw: 'whoosh', push: 150,
    keys: [[0, [.1, .6, 2, -.6, 1.2, .4, 0, -.4, -.6, 0]], [.05, [.5, .3, 1.8, 1.5, 1.6, .7, 0, -.7, -.8, 0]]]
  },
  upper: {
    dur: .42, act: [.1, .22], dmg: 10, kb: [300, -640], r: 50, snd: 'heavy', sw: 'whoosh', push: 200, big: 1,
    word: 'POW!',
    keys: [[0, [.6, -.3, .9, .2, 1.7, .9, -.5, -.3, -1.2, 0]], [.09, [-.15, 2.4, 3, -.3, .8, .4, .1, -.4, -.5, 0]]]
  },
  kick: {
    dur: .5, act: [.15, .28], dmg: 13, kb: [680, -300], r: 62, snd: 'heavy', sw: 'whoosh', push: 260, big: 1,
    word: 'WHAM!',
    keys: [[0, [.2, .4, 1.9, .2, 1.9, -.5, -1.6, 0, -.2, 0]], [.13, [-.55, -.6, .2, -1, -.5, 1.7, 1.65, -.1, -.1, 0]]]
  },
  akick: {
    dur: .34, act: [.05, .24], dmg: 7, kb: [320, -180], r: 54, snd: 'punch', sw: 'whoosh', push: 0,
    keys: [[0, [-.3, -.5, .4, -1, -.4, 1.35, 1.3, .5, -1.2, 0]]]
  },
  cut1: {
    dur: .28, act: [.07, .16], dmg: 7, kb: [150, -20], r: 84, snd: 'cut', sw: 'sword', push: 160, blade: 1,
    keys: [[0, [-.1, 2.7, 3.2, -.3, .7, .4, 0, -.4, -.6, 3.9]], [.07, [.45, 1, 1.2, -.8, -.2, .8, 0, -.7, -.8, .9]]]
  },
  cut2: {
    dur: .28, act: [.06, .16], dmg: 7, kb: [150, -90], r: 84, snd: 'cut', sw: 'sword', push: 160, blade: 1,
    keys: [[0, [.45, .4, .5, -.8, -.2, .8, 0, -.7, -.8, .2]], [.06, [-.05, 2.2, 2.4, -.5, .3, .5, 0, -.5, -.6, 2.9]]]
  },
  stab: {
    dur: .42, act: [.1, .22], dmg: 12, kb: [560, -220], r: 98, snd: 'cut', sw: 'sword', push: 420, blade: 1, big: 1,
    word: 'SLASH!',
    keys: [[0, [-.1, -.7, .9, .4, 1.6, .3, -.2, -.5, -.8, 1.5]], [.09, [.6, 1.5, 1.57, -1.2, -1, 1, .1, -.9, -1, 1.57]]]
  },
  spin: {
    dur: .58, act: [.16, .42], dmg: 17, kb: [640, -460], r: 92, snd: 'cut', sw: 'sword', push: 380, lift: 420, spin: 1,
    blade: 1, big: 1, word: 'SLICE!',
    keys: [
      [0, [.2, 2.6, 2.9, -.6, 0, .9, -.5, -.2, -1.1, 3.6]], [.15, [.2, 1.6, 1.7, -1.4, -1.4, .9, -.6, -.2, -1.2, 1.7]]
    ]
  },
  acut: {
    dur: .36, act: [.05, .3], dmg: 8, kb: [260, -160], r: 84, snd: 'cut', sw: 'sword', push: 0, spin: 1, blade: 1,
    keys: [[0, [.2, 1.6, 1.7, -1.2, -1.2, .9, -.6, -.2, -1.2, 1.7]]]
  },
  bash: {
    dur: .34, act: [.09, .19], dmg: 8, kb: [460, -200], r: 54, snd: 'heavy', sw: 'whoosh', push: 220, big: 1,
    word: 'BONK!',
    keys: [[0, [-.1, -.3, 1.4, .4, 1.6, .4, 0, -.4, -.6, 0]], [.08, [.5, 1.5, 1.6, 1.3, 1.6, .8, 0, -.7, -.8, 0]]]
  },
  d1: {
    dur: .17, act: [.04, .1], dmg: 3.5, kb: [100, -10], r: 50, snd: 'cut', sw: 'knife', push: 120, blade: 1,
    keys: [[0, [.1, .3, 1.0, .3, 1.6, .4, 0, -.4, -.6, 0]], [.035, [.4, 1.5, 1.7, -.2, 1.3, .6, 0, -.6, -.7, 0]]]
  },
  d2: {
    dur: .17, act: [.04, .1], dmg: 3.5, kb: [100, -10], r: 50, snd: 'cut', sw: 'knife', push: 120, blade: 1, back: 1,
    keys: [[0, [.1, .4, 1.8, .2, .8, .4, 0, -.4, -.6, 0]], [.035, [.4, -.2, 1.2, 1.5, 1.7, .6, 0, -.6, -.7, 0]]]
  },
  dfin: {
    dur: .4, act: [.1, .2], dmg: 10, kb: [420, -380], r: 58, snd: 'cut', sw: 'sword', push: 240, blade: 1, big: 1,
    word: 'X-CUT!',
    keys: [[0, [-.1, 2.7, 3.3, 2.5, 3.2, .5, -.2, -.4, -.8, 0]], [.09, [.55, .7, .4, .6, .5, .8, 0, -.7, -.9, 0]]]
  },
  dthrow: {
    dur: .3, act: [9, 9], fire: [.1, 'knife'], sw: 'knife', push: 0,
    keys: [[0, [-.1, 2.6, 3.1, -.4, .4, .4, 0, -.4, -.6, 0]], [.08, [.45, 1.6, 1.5, -.7, -.3, .6, 0, -.6, -.7, 0]]]
  },
  dair: {
    dur: .34, act: [.05, .28], dmg: 6, kb: [240, -160], r: 56, snd: 'cut', sw: 'knife', push: 0, spin: 1, blade: 1,
    keys: [[0, [.2, 1.6, 1.7, 1.4, 1.6, .9, -.6, -.2, -1.2, 0]]]
  },
  n1: {
    dur: .44, act: [.15, .27], dmg: 11, kb: [240, -60], r: 124, snd: 'cut', sw: 'sword', push: 140, blade: 1,
    keys: [[0, [-.15, 2.7, 3.1, 0, 0, .5, 0, -.5, -.7, 3.7]], [.14, [.55, 1.3, 1.4, 0, 0, .9, 0, -.8, -.9, .7]]]
  },
  n2: {
    dur: .44, act: [.13, .25], dmg: 11, kb: [260, -380], r: 120, snd: 'cut', sw: 'sword', push: 140, blade: 1,
    keys: [[0, [.55, .5, .6, 0, 0, .9, 0, -.8, -.9, .4]], [.12, [-.1, 2.5, 2.8, 0, 0, .5, 0, -.5, -.6, 3.0]]]
  },
  nfin: {
    dur: .62, act: [.24, .34], dmg: 16, kb: [460, -240], r: 130, snd: 'heavy', sw: 'sword', push: 200, blade: 1, big: 1,
    quake: 1, word: 'CRASH!',
    keys: [[0, [-.25, 3.0, 3.3, 0, 0, .6, 0, -.3, -.6, 3.9]], [.22, [.75, 1.0, 1.0, 0, 0, 1.0, -.1, -.9, -1.0, .9]]]
  },
  iai: {
    dur: .75, act: [9, 9], iai: 1, sw: 'shing', push: 0,
    keys: [
      [0, [.5, .2, .9, 0, 0, .9, -.6, -.6, -1.4, -.6]], [.2, [.9, 1.6, 1.6, 0, 0, .9, -.1, -1.1, -1.4, 1.57]],
      [.4, [.3, .9, 1.2, 0, 0, .5, 0, -.5, -.7, 2.6]]
    ]
  },
  t1: {
    dur: .3, act: [.08, .16], dmg: 7, kb: [260, -30], r: 132, snd: 'cut', sw: 'whoosh', push: 150, blade: 1,
    keys: [[0, [0, .6, 1.3, 0, 0, .4, 0, -.4, -.6, 1.5]], [.07, [.45, 1.5, 1.55, 0, 0, .8, 0, -.8, -.9, 1.57]]]
  },
  t2: {
    dur: .3, act: [.08, .16], dmg: 7, kb: [200, -280], r: 128, snd: 'cut', sw: 'whoosh', push: 150, blade: 1,
    keys: [[0, [0, .6, 1.3, 0, 0, .4, 0, -.4, -.6, 1.8]], [.07, [.4, 1.8, 1.85, 0, 0, .8, 0, -.8, -.9, 1.95]]]
  },
  tfin: {
    dur: .55, act: [.12, .42], dmg: 12, kb: [540, -340], r: 122, snd: 'cut', sw: 'sword', push: 200, spin: 1, blade: 1,
    big: 1, word: 'WHIRL!', keys: [[0, [.2, 1.5, 1.6, 0, 0, .9, -.5, -.2, -1.1, 1.57]]]
  },
  tsweep: {
    dur: .5, act: [.14, .26], dmg: 10, kb: [180, -560], r: 128, snd: 'heavy', sw: 'sword', push: 160, blade: 1, big: 1,
    word: 'SWEEP!',
    keys: [[0, [0, 2.2, 2.6, 0, 0, .5, 0, -.5, -.7, 2.6]], [.13, [.6, 1.1, 1.0, 0, 0, 1.0, -.4, -.9, -1.2, .75]]]
  },
  tair: {
    dur: .6, act: [.05, .6], dmg: 10, kb: [200, -300], r: 70, snd: 'heavy', sw: 'whoosh', push: 0, plunge: 1, blade: 1,
    big: 1, word: 'THUD!', keys: [[0, [0, 1.2, .6, 0, 0, .9, -.5, -.2, -1.1, .05]]]
  }
};
const newInput = () => ({
  l: 0, r: 0, u: 0, d: 0, atk: 0, heavy: 0, sp: 0, wep: 0, rope: 0, grab: 0, dash: 0, want: -1, hit: {}
});

function makeFighter(i, name, col, cpu, costume = 0) {
  return {
    i, name, col, cpu, costume, wins: 0, inp: newInput(), ai: { t: 0 }, pose: POSE.idle.slice(), wep: i ? 0 : 1,
    cloth: {}
  };
}
function resetFighter(f, x, y, face) {
  stopLoops(f);
  Object.assign(f, {
    x, y, vx: 0, vy: 0, face, hp: 100, hpShow: 100, en: 50, ground: null, atk: null, atkT: 0, chain: 0, chainT: 0,
    buf: 0, stun: 0, inv: 0,
    dashT: 0, dashCd: 0, jumps: 2, drop: 0, rope: null, charge: 0, beam: null, rag: null, blocking: false, spin: 0,
    ammo: MAG.slice(), reload: 0, shotCd: 0,
    juggle: 0, phase: 0, aim: PI / 2, recoil: 0, flash: 0, trail: null, wepCd: 0, spCd: 0, ghostT: 0, mash: 0, palm: 0,
    flip: 0, combo: 0, comboT: -9,
    char: 0, zap: 0, dizzy: 0, dizzyNext: 0, summon: 0, tank: null, waitTank: null, tankUsed: false, cloth: {}, full: 0,
    frozen: 0, lastSwap: null, elem: f.elem || 0, item: null, hang: null, hangCd: 0
  });
  f.inp = newInput(); f.ai = { t: 0 };
}
function stopLoops(f) { if (f.snd) { f.snd.stop(); f.snd = null; } }
const other = f => G.f[1 - f.i];
const W = f => WEP[f.wep];

function legReach(p) {
  return Math.max(UL * Math.cos(p[5]) + LL * Math.cos(p[6]), UL * Math.cos(p[7]) + LL * Math.cos(p[8]));
}
// two-bone arm reaching for a point; the elbow bends downward
function ik(s, t) {
  const dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy) || 1, D = Math.min(d, UA + LA - .5);
  const a = Math.acos(clamp((UA * UA + D * D - LA * LA) / (2 * UA * D), -1, 1)), b = Math.atan2(dy, dx);
  const e1 = [s[0] + Math.cos(b + a) * UA, s[1] + Math.sin(b + a) * UA],
    e2 = [s[0] + Math.cos(b - a) * UA, s[1] + Math.sin(b - a) * UA];
  return [e1[1] > e2[1] ? e1 : e2, [s[0] + (dx / d) * D, s[1] + (dy / d) * D]];
}
const busyHands = f => f.item || f.hang || f.charge || f.beam || f.tank || f.palm > 0 || f.summon > 0;
function joints(f) {
  if (f.rag) {
    const r = f.rag.p, o = { face: f.face };
    for (const k in r) o[k] = [r[k].x, r[k].y];
    o.sw = Math.atan2((o.hf[0] - o.ef[0]) * f.face, o.hf[1] - o.ef[1]); return o;
  }
  const p = f.pose, s = f.face, air = !f.ground;
  const hip = [f.x, f.y - (air ? 36 : legReach(p))];
  const at = (o, a, l) => [o[0] + Math.sin(a) * l * s, o[1] + Math.cos(a) * l];
  const sh = at(hip, PI - p[0], TOR), h = at(sh, PI - p[0] * .6, NECK);
  const o = { p: hip, s: sh, h };
  o.ef = at(sh, p[1], UA); o.hf = at(o.ef, p[2], LA); o.eb = at(sh, p[3], UA); o.hb = at(o.eb, p[4], LA);
  o.kf = at(hip, p[5], UL); o.ff = at(o.kf, p[6], LL); o.kb = at(hip, p[7], UL); o.fb = at(o.kb, p[8], LL);
  o.face = s; o.sw = p[9];
  const w = W(f);
  if ((w.two || w.pole) && !busyHands(f) && !(f.atk && f.atk.back)) {
    const d = [Math.sin(o.sw) * s, Math.cos(o.sw)], back = w.pole ? 30 : 13;
    [o.eb, o.hb] = ik(o.s, [o.hf[0] - d[0] * back, o.hf[1] - d[1] * back]);
  }
  if (f.hang) hangHands(f, o);
  if (f.spin) {
    const c = Math.cos(f.spin * s), q = Math.sin(f.spin * s), m = [f.x, f.y - 48];
    for (const k of ['p', 's', 'h', 'ef', 'hf', 'eb', 'hb', 'kf', 'ff', 'kb', 'fb']) {
      const x = o[k][0] - m[0], y = o[k][1] - m[1]; o[k] = [m[0] + x * c - y * q, m[1] + x * q + y * c];
    }
    o.sw -= f.spin;
  }
  return squash(f, o);
}
const dirOf = (j, a) => [Math.sin(a) * j.face, Math.cos(a)];
// [tip x, tip y, base x, base y] of the main blade, for the swing trail
function bladeOf(f, j) {
  const w = W(f);
  if (w.blade === 'dagger') {
    const back = f.atk && f.atk.back, e = back ? j.eb : j.ef, h = back ? j.hb : j.hf,
      l = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1, d = [(h[0] - e[0]) / l, (h[1] - e[1]) / l];
    return [h[0] + d[0] * 30, h[1] + d[1] * 30, h[0] + d[0] * 6, h[1] + d[1] * 6];
  }
  const len = w.blade === 'nodachi' ? 100 : w.blade === 'trident' ? 92 : 60, d = dirOf(j, j.sw), h = j.hf;
  return [h[0] + d[0] * len, h[1] + d[1] * len, h[0] + d[0] * (len * .2), h[1] + d[1] * (len * .2)];
}

function drawFigure(c, j, col, outline = true, width = 3.2, head = null) {
  const k = width / 3.2, nx = j.h[0] - j.s[0], ny = j.h[1] - j.s[1], nl = Math.hypot(nx, ny) || 1,
    nk = Math.max(0, nl - HR) / nl, neck = [j.s[0] + nx * nk, j.s[1] + ny * nk];
  const B = [
    [j.s, j.eb, 3, 2.6], [j.eb, j.hb, 2.6, 2.3], [j.p, j.kb, 3.2, 2.9], [j.kb, j.fb, 2.9, 2.5], [j.s, j.p, 3.6, 3.2],
    [j.s, neck, 3, 3], [j.p, j.kf, 3.2, 2.9], [j.kf, j.ff, 2.9, 2.5], [j.s, j.ef, 3, 2.6], [j.ef, j.hf, 2.6, 2.3]
  ];
  // clean, slightly tapered strokes with round joints, like an animated stick figure
  const draw = (extra, fill) => {
    c.fillStyle = fill;
    for (const [a, b, w0, w1] of B) {
      const r0 = (w0 * k) / 2 + extra, r1 = (w1 * k) / 2 + extra, dx = b[0] - a[0], dy = b[1] - a[1],
        d = Math.hypot(dx, dy) || 1, px = -dy / d, py = dx / d;
      c.beginPath(); c.moveTo(a[0] + px * r0, a[1] + py * r0); c.lineTo(b[0] + px * r1, b[1] + py * r1);
      c.lineTo(b[0] - px * r1, b[1] - py * r1); c.lineTo(a[0] - px * r0, a[1] - py * r0); c.closePath(); c.fill();
      c.beginPath(); c.arc(a[0], a[1], r0, 0, TAU); c.fill(); c.beginPath(); c.arc(b[0], b[1], r1, 0, TAU); c.fill();
    }
  };
  const ol = outline === true ? 'rgba(255,255,255,.95)' : outline;
  if (ol) { draw(1.4, ol); c.fillStyle = ol; c.beginPath(); c.arc(j.h[0], j.h[1], HR + 1.4, 0, TAU); c.fill(); }
  draw(0, col);
  c.fillStyle = head || col; c.beginPath(); c.arc(j.h[0], j.h[1], HR - .2, 0, TAU); c.fill();
}
const CHAR = '#2b2420';
function drawFighter(c, f) {
  const j = joints(f), zapped = f.zap > 0 && ((G.time * 22) | 0) & 1;
  let col = f.flash > 0 ? '#ff5a3c' : f.col;
  const white = f.flash > .055;
  if (f.char > 0) col = f.char < 1 ? mix(f.col, CHAR, f.char) : CHAR;
  if (f.inv > 0 && !f.dashT && !(f.atk && f.atk.iai) && ((G.time * 16) | 0) & 1) c.globalAlpha = .45;
  if (f.rope) {
    c.lineCap = 'round';
    for (const [k, w] of [['#fff', 5], ['#7a4a1e', 2.5]]) {
      c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(j.hf[0], j.hf[1]); c.lineTo(f.rope.x, f.rope.y);
      c.stroke();
    }
  }
  drawSmear(c, f);
  drawCostume(c, f, j, 'back');
  if (zapped) drawSkeleton(c, j);
  else if (white) drawFigure(c, j, '#ffffff', '#16161a');
  else drawFigure(c, j, col);
  if (!zapped) drawCostume(c, f, j, 'front');
  if (f.char > 0 && !zapped) drawSooty(c, f, j);
  if (!busyHands(f) && !(f.rag && f.hp <= 0)) drawWeapon(c, f, j);
  if (f.frozen > 0 && !f.rag) drawIce(c, f, j);
  if (f.charge)
    drawOrb(
      c, (j.hf[0] + j.hb[0]) / 2, (j.hf[1] + j.hb[1]) / 2, 5 + 17 * f.charge + Math.sin(G.time * 40) * 1.5, f.elem
    );
  if (f.zap > 0) zigzags(c, j);
  if (f.dizzy > 0)
    for (let k = 0; k < 3; k++) {
      const a = G.time * 6 + (k * TAU) / 3;
      star(c, j.h[0] + Math.cos(a) * 15, j.h[1] - HR - 7 + Math.sin(a) * 4, 4.5, '#ffc21f');
    }
  c.globalAlpha = 1;
}
function mix(a, b, k) {
  const p = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = p(a), B = p(b);
  return 'rgb(' + A.map((v, i) => Math.round(B[i] + (v - B[i]) * (1 - k))).join(',') + ')';
}
function star(c, x, y, r, col) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5, q = i & 1 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = '#16161a'; c.lineWidth = 1.2; c.stroke();
}
// electrocuted: the cartoon X-ray
function drawSkeleton(c, j) {
  const bones = () => {
    c.beginPath();
    for (const l of [['s', 'eb', 'hb'], ['p', 'kb', 'fb'], ['s', 'p'], ['p', 'kf', 'ff'], ['s', 'ef', 'hf']]) {
      c.moveTo(j[l[0]][0], j[l[0]][1]);
      for (let i = 1; i < l.length; i++) c.lineTo(j[l[i]][0], j[l[i]][1]);
    }
  };
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = 'rgba(120,200,255,.6)'; c.lineWidth = 12; bones(); c.stroke();
  c.strokeStyle = '#16161a'; c.lineWidth = 6; bones(); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2.4; bones();
  c.stroke();
  const [x, y] = j.h; c.fillStyle = '#16161a'; c.beginPath(); c.arc(x, y, HR + 2, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y - 1, HR - 1.5, 0, TAU); c.fill(); c.fillRect(x - 4, y + 4, 8, 5);
  c.fillStyle = '#16161a'; for (const d of [-3.6, 3.6]) { c.beginPath(); c.arc(x + d, y - 1, 2.6, 0, TAU); c.fill(); }
  c.fillRect(x - .6, y + 4, 1.2, 5);
}
function zigzags(c, j) {
  c.strokeStyle = '#8fd0ff'; c.lineWidth = 1.8; c.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const p = j[['h', 's', 'p', 'hf', 'ff'][(Math.random() * 5) | 0]];
    let x = p[0] + rnd(-12, 12), y = p[1] + rnd(-12, 12), a = rnd(0, TAU);
    c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 4; i++) { a += rnd(-1.2, 1.2); x += Math.cos(a) * 7; y += Math.sin(a) * 7; c.lineTo(x, y); }
    c.stroke();
  }
}
// burnt: frizzy hair and blinking eyes
function drawSooty(c, f, j) {
  const [x, y] = j.h, s = f.face, k = Math.min(1, f.char);
  c.globalAlpha *= k; c.fillStyle = CHAR; c.beginPath();
  for (let i = 0; i <= 18; i++) {
    const a = PI * .95 + (i / 18) * PI * 1.1, r = HR + (i & 1 ? 3 : 8);
    c.lineTo(x + Math.cos(a) * r, y - 2 + Math.sin(a) * r);
  }
  c.closePath(); c.fill();
  c.fillStyle = CHAR; c.beginPath(); c.arc(x, y, HR - 1, 0, TAU); c.fill();
  const blink = (G.time + f.i) % 2.2 < .12 ? .15 : 1;
  for (const d of [-3.2, 3.4]) {
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + s * 2 + d, y + 1, 2.6, 3.2 * blink, 0, 0, TAU); c.fill();
    c.fillStyle = '#16161a'; c.beginPath(); c.arc(x + s * 3 + d, y + 1.4, 1.2 * blink, 0, TAU); c.fill();
  }
  c.globalAlpha = c.globalAlpha / k;
}
function drawWeapon(c, f, j) {
  const w = W(f),
    line = (x0, y0, x1, y1, wd, k) => {
      c.strokeStyle = k; c.lineWidth = wd; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    };
  c.lineCap = 'round';
  if (w.blade === 'katana' || w.blade === 'nodachi')
    drawBlade(c, j.hf, dirOf(j, j.sw), w.blade === 'nodachi' ? 98 : 60, w.blade === 'nodachi' ? 22 : 13, f);
  else if (w.blade === 'dagger')
    for (const [e, h] of [[j.ef, j.hf], [j.eb, j.hb]]) {
      const l = Math.hypot(h[0] - e[0], h[1] - e[1]) || 1;
      drawBlade(c, h, [(h[0] - e[0]) / l, (h[1] - e[1]) / l], 26, 7, f);
    }
  else if (w.blade === 'trident') {
    const d = dirOf(j, j.sw), h = j.hf, n = [-d[1], d[0]], hx = h[0] + d[0] * 70, hy = h[1] + d[1] * 70;
    line(h[0] - d[0] * 40, h[1] - d[1] * 40, hx, hy, 8, 'rgba(255,255,255,.95)');
    line(h[0] - d[0] * 40, h[1] - d[1] * 40, hx, hy, 4, '#7a4a1e');
    const prong = (o, l) => {
      line(
        hx + n[0] * o, hy + n[1] * o, hx + n[0] * o * 1.1 + d[0] * l, hy + n[1] * o * 1.1 + d[1] * l, 6,
        'rgba(255,255,255,.95)'
      );
      line(hx + n[0] * o, hy + n[1] * o, hx + n[0] * o * 1.1 + d[0] * l, hy + n[1] * o * 1.1 + d[1] * l, 3, '#5b6472');
    };
    line(hx + n[0] * 10, hy + n[1] * 10, hx - n[0] * 10, hy - n[1] * 10, 7, 'rgba(255,255,255,.95)');
    line(hx + n[0] * 10, hy + n[1] * 10, hx - n[0] * 10, hy - n[1] * 10, 3.5, '#5b6472');
    prong(9, 18); prong(-9, 18); prong(0, 26);
    if ((G.time * .7 + f.i) % 3 < .15) star(c, hx + d[0] * 26, hy + d[1] * 26, 4, '#fff');
  } else if (w.k === 'gun') {
    const h = j.hf, e = j.ef,
      a = f.rag
        ? Math.atan2(h[1] - e[1], h[0] - e[0])
        : Math.atan2(Math.cos(gunAngle(f)), Math.sin(gunAngle(f)) * f.face);
    c.save(); c.translate(h[0], h[1]); c.rotate(a); if (Math.cos(a) < 0) c.scale(1, -1);
    const gun = () => {
      c.beginPath();
      if (!w.auto) { c.rect(-2, -6, 20, 6); c.rect(-2, -1, 6, 9); } else {
        c.rect(-14, -7, 34, 8); c.rect(18, -5, 18, 3.5); c.rect(-2, 0, 5, 9); c.rect(8, 0, 6, 13);
      }
    };
    c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 4; gun(); c.stroke();
    c.fillStyle = '#2c2f38'; gun(); c.fill(); c.restore();
  } else if (w.k === 'cannon') {
    // a linstock with a glowing end
    const h = j.hf, d = dirOf(j, 2.5), tx = h[0] + d[0] * 26, ty = h[1] + d[1] * 26;
    line(h[0] - d[0] * 4, h[1] - d[1] * 4, tx, ty, 6, 'rgba(255,255,255,.95)');
    line(h[0] - d[0] * 4, h[1] - d[1] * 4, tx, ty, 2.6, '#7a4a1e');
    c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(tx, ty, 3 + Math.sin(G.time * 30) * .8, 0, TAU); c.fill();
    if (Math.random() < .3) FX.sparks(tx, ty, 1, '#ffb81f', 80);
  }
}
function drawBlade(c, h, d, len, grip, f) {
  const n = [-d[1], d[0]], tip = [h[0] + d[0] * len, h[1] + d[1] * len], bend = len * .07 * (f.face || 1);
  const mid = [h[0] + d[0] * len * .55 + n[0] * bend, h[1] + d[1] * len * .55 + n[1] * bend];
  const curve = (w, k, from = 6) => {
    c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(h[0] + d[0] * from, h[1] + d[1] * from);
    c.quadraticCurveTo(mid[0], mid[1], tip[0], tip[1]); c.stroke();
  };
  curve(len > 30 ? 8 : 7, 'rgba(255,255,255,.95)', -grip); curve(4.4, '#5b6472'); curve(1.5, '#e9eef6', 9);
  c.strokeStyle = '#2b2430'; c.lineWidth = 4; c.beginPath(); c.moveTo(h[0] - d[0] * grip, h[1] - d[1] * grip);
  c.lineTo(h[0] + d[0] * 4, h[1] + d[1] * 4); c.stroke();
  c.strokeStyle = '#c9962a'; c.lineWidth = 3.5; c.beginPath();
  c.moveTo(h[0] + d[0] * 5 + n[0] * 5, h[1] + d[1] * 5 + n[1] * 5);
  c.lineTo(h[0] + d[0] * 5 - n[0] * 5, h[1] + d[1] * 5 - n[1] * 5); c.stroke();
  if ((G.time * .6 + f.i * .7 + len) % 2.6 < .14) star(c, tip[0], tip[1], 4.5, '#fff');
}

const gunAngle = f => f.aim + f.recoil * .5;
const aimVec = f => [Math.sin(f.aim) * f.face, Math.cos(f.aim)];
function chest(f) { return f.tank ? [f.tank.x, f.tank.y - 36] : f.rag ? [f.rag.p.s.x, f.rag.p.s.y] : [f.x, f.y - 54]; }

// ---- ragdoll -------------------------------------------------------------
const BONES = [
  ['p', 's', TOR], ['s', 'h', NECK], ['s', 'ef', UA], ['ef', 'hf', LA], ['s', 'eb', UA], ['eb', 'hb', LA],
  ['p', 'kf', UL], ['kf', 'ff', LL], ['p', 'kb', UL], ['kb', 'fb', LL]
];
function toRag(f, vx, vy, min = .7) {
  const j = joints(f); stopLoops(f);
  f.rag = { p: {}, t: 0, min, grab: null };
  for (const k of ['p', 's', 'h', 'ef', 'hf', 'eb', 'hb', 'kf', 'ff', 'kb', 'fb']) {
    const q = { x: j[k][0], y: j[k][1] }, m = k === 'h' || k === 's' ? 1.15 : k[0] === 'f' || k[0] === 'k' ? .75 : 1;
    q.ox = q.x - (vx * m + rnd(-60, 60)) * STEP; q.oy = q.y - (vy * m + rnd(-60, 60)) * STEP; f.rag.p[k] = q;
  }
  Object.assign(f, {
    atk: null, rope: null, charge: 0, beam: null, dashT: 0, spin: 0, blocking: false, stun: 0, ground: null,
    trail: null, phase: 0, summon: 0, hang: null
  });
}
function pushRag(f, vx, vy) {
  for (const k in f.rag.p) { const q = f.rag.p[k]; q.ox = q.x - vx * STEP; q.oy = q.y - vy * STEP; }
  f.rag.t = 0;
}
function ragStep(f, dt) {
  const r = f.rag, A = G.arena; let sp = 0, impact = 0, ix = 0, iy = 0;
  r.t += dt;
  for (const k in r.p) {
    const q = r.p[k]; let vx = (q.x - q.ox) * .999, vy = (q.y - q.oy) * .999 + GRAV * dt * dt;
    const m = Math.hypot(vx, vy); if (m > 22) { vx *= 22 / m; vy *= 22 / m; }
    q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy; sp += m;
  }
  if (r.grab) { Object.assign(r.p[r.grab], camPoint(G.mouse)); r.t = 0; }
  for (let n = 0; n < 7; n++)
    for (const [a, b, l] of BONES) {
      const p = r.p[a], q = r.p[b], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, e = (d - l) / d / 2;
      const pa = r.grab === a ? 0 : r.grab === b ? 2 : 1, pb = 2 - pa;
      p.x += dx * e * pa; p.y += dy * e * pa; q.x -= dx * e * pb; q.y -= dy * e * pb;
    }
  for (const k in r.p) {
    const q = r.p[k], rad = k === 'h' ? HR : 3, vy = q.y - q.oy, vx = q.x - q.ox;
    for (const p of G.plats)
      if (vy >= 0 && q.oy + rad <= p.y + 5 && q.y + rad > p.y && q.x > p.x1 && q.x < p.x2 && !(r.grab && !p.floor)) {
        if (vy > impact) { impact = vy; ix = q.x; iy = p.y; }
        q.y = p.y - rad; q.oy = q.y + vy * .3; q.ox = q.x - vx * .86;
      }
    if (q.y > A.y2) { q.y = A.y2; q.oy = q.y; }
    if (q.x < A.x1 + rad) {
      q.x = A.x1 + rad; q.ox = q.x + vx * .5;
      if (-vx > impact) { impact = -vx; ix = A.x1; iy = q.y; }
    }
    if (q.x > A.x2 - rad) {
      q.x = A.x2 - rad; q.ox = q.x + vx * .5;
      if (vx > impact) { impact = vx; ix = A.x2; iy = q.y; }
    }
    if (q.y < A.y1 + rad) { q.y = A.y1 + rad; q.oy = q.y + vy * .4; }
  }
  if (impact > 7 && !(r.thud > 0)) {
    r.thud = .2; Snd.play('heavy'); FX.smoke(ix, iy, 8); FX.kick(impact * .5);
    if (impact > 10) {
      FX.mark(ix, iy, 'crack', 26, winAt(ix, iy - 2)); Snd.play('glass'); Wind.blast(ix, iy, 160, 300);
    }
  }
  r.thud = (r.thud || 0) - dt;
  f.x = r.p.p.x; f.y = r.p.p.y + 36; f.vx = (r.p.p.x - r.p.p.ox) / dt; f.vy = (r.p.p.y - r.p.p.oy) / dt;
  if (f.hp > 0 && !r.grab && r.t > r.min && (sp / 11 < 1.2 || r.t > 2.2)) {
    const P = r.p, a = (u, v) => Math.atan2((P[v].x - P[u].x) * f.face, P[v].y - P[u].y);
    f.pose = [
      PI - a('p', 's'), a('s', 'ef'), a('ef', 'hf'), a('s', 'eb'), a('eb', 'hb'), a('p', 'kf'), a('kf', 'ff'),
      a('p', 'kb'), a('kb', 'fb'), f.pose[9]
    ];
    if (f.pose[0] > PI) f.pose[0] -= TAU;
    const low = Math.max(...Object.values(P).map(q => q.y));
    f.rag = null; f.y = low; f.vx = f.vy = 0; f.inv = .7; f.juggle = 0; f.jumps = 2;
    f.x = clamp(f.x, A.x1 + 12, A.x2 - 12);
    if (f.dizzyNext) { f.dizzy = 1.5; f.dizzyNext = 0; }
  }
}

// ---- damage --------------------------------------------------------------
function bodyDist(f, x, y) {
  if (f.tank) { const t = f.tank; return Math.abs(x - t.x) < 64 && y > t.y - 64 && y < t.y ? 0 : 999; }
  if (f.rag) return Math.min(...['h', 's', 'p', 'kf', 'kb'].map(k => Math.hypot(f.rag.p[k].x - x, f.rag.p[k].y - y)));
  return Math.hypot(x - f.x, y - clamp(y, f.y - 84, f.y - 8));
}
function hurt(t, a, h) {
  if (t.hp <= 0 || G.over) return 'miss';
  if (t.tank) { damageObj(t.tank, h.dmg * (h.blade ? .7 : 1), h.x, h.y); if (h.zap) t.zap = .5; return 'hit'; }
  if (t.inv > 0) return 'miss';
  const dir = Math.sign(h.kx) || a.face;
  if (t.blocking && dir === -t.face && !h.unblock) {
    t.hp = Math.max(1, t.hp - h.dmg * .12); t.vx += h.kx * .5; t.en = Math.min(100, t.en + 3);
    Snd.play(W(t).blade || h.blade ? 'clang' : 'punch'); FX.sparks(h.x, h.y, 12, '#ffb81f', 500); G.stop = .05;
    FX.kick(3);
    return 'block';
  }
  if (h.el === 3) h = Object.assign({}, h, { kx: -h.kx * .7 });
  const E = h.el != null ? ELEM[h.el] : null;
  t.juggle++; const dmg = h.dmg * Math.max(.35, 1 - (t.juggle - 1) * .09);
  t.hp -= dmg; t.flash = .1; a.en = Math.min(100, a.en + dmg * .9); t.en = Math.min(100, t.en + dmg * .4);
  a.combo = G.time - (a.comboT || 0) < 1.1 ? (a.combo || 0) + 1 : 1; a.comboT = G.time;
  if (h.char) t.char = 4.5; if (h.zap) t.zap = .6;
  if (h.el === 1) { t.char = Math.max(t.char, h.big ? 4.5 : 1.4); FX.smoke(h.x, h.y, 4, '#ff8a1e', 60, 7); }
  if (h.el === 4) t.zap = Math.max(t.zap, .45);
  if (h.el === 3) t.en = Math.max(0, t.en - 6);
  if (h.snd) Snd.play(h.snd);
  FX.flash(h.x, h.y, h.big ? 34 : 20, E ? E.mid : '#ffc21f');
  FX.sparks(h.x, h.y, h.big ? 18 : 9, E ? E.edge : t.col, h.big ? 620 : 420, Math.atan2(h.ky - 80, h.kx));
  if (h.blade) FX.slash(h.x, h.y, Math.atan2(h.ky, h.kx) + rnd(-.9, .9), h.big ? 46 : 30, a.i ? '#ff8a5c' : '#5aa2ff');
  if (h.big) {
    FX.ring(h.x, h.y, 46); FX.word(h.x, h.y - 40, h.word || 'POW!', a.col); FX.focus(h.x, h.y, 150);
    Wind.blast(h.x, h.y, 220, 420); t.dizzyNext = 1;
  }
  if (!h.quiet) { G.stop = Math.max(G.stop, h.big ? .12 : .06); FX.kick(h.big ? 10 : 4); }
  if (h.big) camPunch(h.x, h.y, 1);
  else if (!h.quiet) camPunch(h.x, h.y, .35);
  if (t.juggle > 11) t.inv = .9;
  const dead = t.hp <= 0;
  if (dead) { t.hp = 0; toRag(t, h.kx * 1.4, Math.min(h.ky, -200) * 1.3); knockout(t, a); }
  else if (t.rag) pushRag(t, h.kx, h.ky - 120);
  else if (h.big) toRag(t, h.kx, h.ky, .5);
  else {
    stopLoops(t);
    Object.assign(t, {
      atk: null, charge: 0, beam: null, rope: null, spin: 0, trail: null, summon: 0, stun: h.stun || .24, face: -dir
    });
    t.vx = h.kx; t.vy = t.ground ? (h.ky < -60 ? h.ky : 0) : h.ky - 60;
    if (t.vy < 0) t.ground = null;
    if (h.el === 2) {
      if (!(t.frozen > 0)) { Snd.play('glass'); FX.sparks(h.x, h.y, 10, '#ffffff', 300); }
      t.frozen = Math.max(t.frozen || 0, h.quiet ? .35 : .8);
    }
  }
  return 'hit';
}

// ---- actions -------------------------------------------------------------
function startAtk(f, name) {
  const a = ATK[name]; f.atk = a; f.atkT = 0; f.atkHit = false; f.atkObj = false; f.swung = false; f.buf = 0;
  f.fired = false; f.iaiHit = null; f.iaiDone = false; f.quaked = false;
  const o = other(f), d = o.x - f.x;
  if (Math.abs(d) < 170) f.face = Math.sign(d) || f.face;
  f.iaiSide = Math.sign(o.x - f.x);
  f.vx = f.ground ? a.push * f.face : f.vx + a.push * .4 * f.face;
  if (a.lift) { f.vy = -a.lift; f.ground = null; }
  if (a.plunge) { f.vy = 1300; f.vx *= .3; }
  if (a.blade) { f.trail = { pts: [], life: .2, max: .2, col: f.i ? '#ff8a5c' : '#5aa2ff' }; FX.trails.push(f.trail); }
  Snd.play(a.sw);
}
function shoot(f, big) {
  const w = W(f);
  if (f.reload > 0 || f.shotCd > 0) return;
  if (f.ammo[f.wep] <= 0) { f.reload = .9; Snd.play('empty'); return; }
  const mg = w.auto, n = big && !mg ? Math.min(3, f.ammo[f.wep]) : 1, j = joints(f), v = aimVec(f);
  const mx = j.hf[0] + v[0] * w.len, my = j.hf[1] + v[1] * w.len - 3;
  for (let i = 0; i < n; i++) {
    const s = mg ? rnd(-.06, .06) : n > 1 ? (i - 1) * .09 : rnd(-.015, .015), c = Math.cos(s), q = Math.sin(s);
    G.shots.push({
      k: 'bullet', x: mx, y: my, vx: (v[0] * c - v[1] * q) * 1500, vy: (v[0] * q + v[1] * c) * 1500, o: f, life: 1.6,
      dmg: w.dmg, past: 0, glass: rnd(50, 420)
    });
  }
  f.ammo[f.wep] -= n; f.shotCd = mg ? w.cd : n > 1 ? .5 : w.cd; f.recoil = mg ? .35 : 1;
  if (!f.ground || n > 1) f.vx -= v[0] * (n > 1 ? 260 : 50);
  Snd.play(mg ? 'mg' : 'pistol'); FX.flash(mx, my, mg ? 15 : 20); FX.kick(n > 1 ? 7 : mg ? 2 : 3.5);
  FX.smoke(mx, my, 1, '#b0b0b8', 30, 4);
  FX.add({
    k: 'shell', x: j.hf[0], y: j.hf[1] - 5, vx: -f.face * rnd(60, 160), vy: rnd(-340, -200), g: 1200, life: 1.1, a: 0,
    w: rnd(-20, 20), col: '#c9962a', floor: (f.ground ? f.ground.y : G.arena.y2) - 2
  });
  if (f.ammo[f.wep] <= 0) f.reload = mg ? 1.3 : .9;
}
function throwKnife(f) {
  const j = joints(f), v = aimVec(f);
  G.shots.push({
    k: 'knife', x: j.hf[0] + v[0] * 10, y: j.hf[1] + v[1] * 10, vx: v[0] * 1150, vy: v[1] * 1150 - 60, g: 260, o: f,
    life: 1.6, dmg: 7, a: 0
  });
}
function fireRope(f) {
  const x0 = f.x, y0 = f.y - 70, A = G.arena; let best = null;
  const dir = f.inp.l ? -1 : f.inp.r ? 1 : 0, dx = dir * .62, dy = -1;
  for (const p of [...G.plats, { y: A.y1, x1: A.x1, x2: A.x2, roof: 1 }]) {
    const t = (p.y - y0) / dy; if (t < 50) continue;
    const x = x0 + dx * t; if (x < p.x1 || x > p.x2) continue;
    if (!best || t < best.t) best = { t, x, y: p.y, p };
  }
  if (!best) {
    best = { x: x0, y: A.y1, p: {} };
    for (const p of G.plats) if (p.y < y0 - 50 && p.y > best.y && x0 > p.x1 && x0 < p.x2) best = { x: x0, y: p.y, p };
  }
  // the window it is tied to: the edge of a window, or a word in it
  const win = best.p.win ?? best.p.own;
  f.rope = { x: best.x, y: best.y, win, len: Math.hypot(best.x - f.x, best.y - (f.y - 66)) * .94 };
  f.ground = null; f.atk = null; Snd.play('rope'); FX.sparks(best.x, best.y, 6, '#7a4a1e', 200);
}
function fireBeam(f) {
  const c = f.charge; f.charge = 0; f.full = 0; stopLoops(f);
  if (c < .3) {
    if (f.en < 10 || f.spCd > 0) return;
    f.en -= 10; f.spCd = .3; f.palm = .22; const v = aimVec(f), p = chest(f);
    const E = ELEM[f.elem || 0];
    G.shots.push({
      k: 'ball', el: f.elem || 0, x: p[0] + v[0] * 34, y: p[1] + v[1] * 34, vx: v[0] * E.spd, vy: v[1] * E.spd, o: f,
      life: 2.2, dmg: E.dmg, r: 9, tail: []
    });
    Snd.play('ball'); f.recoil = .6; FX.ring(p[0] + v[0] * 34, p[1] + v[1] * 34, 30, E.mid, 4); return;
  }
  f.beam = { t: .35 + .75 * c, w: 8 + 20 * c, dmg: 22 + 38 * c, len: 0, tick: 0, cut: null, el: f.elem || 0 };
  f.face = Math.sign(other(f).x - f.x) || f.face; f.ground && (f.vx = 0);
  f.snd = Snd.loop('beam'); Snd.play('boom'); FX.kick(9);
  const g = beamGeo(f); FX.ring(g.x, g.y, 60 + c * 40, ELEM[f.beam.el].mid, 7);
  FX.ring(g.x, g.y, 30 + c * 20, '#fff', 4); Wind.blast(g.x, g.y, 380, 600);
}
function beamGeo(f) {
  const p = chest(f), v = aimVec(f);
  return { x: p[0] + v[0] * 32, y: p[1] + v[1] * 32, vx: v[0], vy: v[1] };
}
function beamStep(f, dt) {
  const b = f.beam, g = beamGeo(f), A = G.arena, o = other(f);
  let max = 9999;
  if (g.vx) max = Math.min(max, ((g.vx > 0 ? A.x2 : A.x1) - g.x) / g.vx);
  if (g.vy) max = Math.min(max, ((g.vy > 0 ? A.y2 : A.y1) - g.y) / g.vy);
  max = Math.max(0, max);
  b.len = Math.min(b.len + 3600 * dt, max); if (b.cut !== null) b.len = Math.min(b.len, b.cut);
  if (G.clash) return;
  b.t -= dt; b.tick -= dt; beamShed(f, b, g, dt);
  if (Live.active && (b.dig = (b.dig || 0) - dt) <= 0) {
    b.dig = .035; const u = rnd(0, b.len);
    Live.hit(g.x + g.vx * u, g.y + g.vy * u, b.w * .8 + 8, g.vx * 620, g.vy * 620 - 120, 2, { burn: b.el === 1 });
  }
  if (Math.random() < dt * 30) Wind.blast(g.x + g.vx * b.len * .5, g.y + g.vy * b.len * .5, 160, 260);
  const c = chest(o), t = (c[0] - g.x) * g.vx + (c[1] - g.y) * g.vy,
    dist = Math.abs((c[0] - g.x) * g.vy - (c[1] - g.y) * g.vx);
  if (t > -10 && t < b.len + 12 && dist < b.w + 24 && b.tick <= 0) {
    b.tick = .07; const last = b.t < .09 && !b.last; if (last) b.last = 1;
    hurt(o, f, {
      dmg: (b.dmg * .07) / .8, kx: g.vx * 260, ky: g.vy * 200 - 40, x: c[0], y: c[1], el: b.el, quiet: 1, snd: 'punch',
      stun: .2, big: last, word: 'BOOM!', char: last && b.dmg > 45
    });
    FX.kick(5);
  }
  if (b.len >= max - 1 && Math.random() < dt * 60) {
    const x = g.x + g.vx * max, y = g.y + g.vy * max; FX.sparks(x, y, 4, ELEM[b.el].edge, 500); FX.smoke(x, y, 1);
    if (!b.burn) {
      b.burn = 1;
      if (b.w > 14) Live.tear(x, y, b.w * 1.6);
      FX.mark(x, y, 'burn', b.w * 2.4, winAt(x - g.vx * 4, y - g.vy * 4));
    }
  }
  if (b.t <= 0) { f.beam = null; stopLoops(f); f.spCd = .4; }
}

// ---- one step of one fighter ----------------------------------------------
function fighterStep(f, dt) {
  const I = f.inp, hit = I.hit, o = other(f), A = G.arena;
  for (const k of [
    'inv', 'dashCd', 'drop', 'reload', 'shotCd', 'flash', 'wepCd', 'spCd', 'palm', 'char', 'zap', 'dizzy', 'summon',
    'hangCd'
  ])
    if (f[k] > 0) { f[k] -= dt; if (k === 'reload' && f[k] <= 0) { f.ammo = MAG.slice(); Snd.play('reload'); } }
  if (f.frozen > 0) { f.frozen -= dt; if (f.frozen <= 0) iceShatter(f); }
  f.recoil *= Math.exp(-14 * dt); f.chainT -= dt; if (f.chainT < 0 && !f.atk) f.chain = 0;
  f.hpShow += (f.hp - f.hpShow) * (1 - Math.exp(-5 * dt));
  if (f.char > 0 && Math.random() < dt * 7) {
    const c = chest(f); FX.smoke(c[0] + rnd(-6, 6), c[1] - 30, 1, '#6a6a72', 25, 5);
  }
  if (f.hp > 0 && f.hp < 25 && !f.tank && Math.random() < dt * .8) {
    const c = chest(f);
    FX.add({
      k: 'drop', x: c[0] - f.face * 12, y: c[1] - 34, vx: -f.face * 40, vy: -60, g: 500, life: .6, col: '#7cc4ff'
    });
  }
  if (f.rag) { ragStep(f, dt); I.hit = {}; return; }
  if (f.tank) { tankDrive(f, I, hit, dt); I.hit = {}; poseStep(f, dt, false); return; }
  if (!f.charge && !f.beam) f.en = Math.min(100, f.en + 7 * dt);
  const cele = G.over && f.hp > 0;
  const c = chest(o); let want = Math.atan2((c[0] - f.x) * f.face, c[1] - (f.y - 56)); if (want < -PI / 2) want += TAU;
  want = clamp(want, PI / 2 - 1.1, PI / 2 + 1.1);
  f.aim += (want - f.aim) * (1 - Math.exp(-(f.beam ? 1.6 : 16) * dt));

  f.blocking = false;
  if (f.hang && (f.stun > 0 || f.beam || f.frozen > 0 || f.dashT > 0 || cele)) letGo(f, f.vx, f.vy);
  if (f.hang) { hangStep(f, I, hit, dt); poseStep(f, dt, false); I.hit = {}; return; }
  if (f.stun > 0) { f.stun -= dt; if (f.stun <= 0) f.juggle = 0; }
  else if (f.beam) { f.vx *= Math.exp(-8 * dt); f.vy = f.ground ? 0 : -15; beamStep(f, dt); }
  else if (f.dashT > 0) {
    f.dashT -= dt; f.vx = f.dashDir * 900; f.vy = 0; f.ghostT -= dt;
    if (f.ghostT <= 0) {
      f.ghostT = .025; FX.ghosts.push({ pts: joints(f), col: f.col, life: .22, max: .22 });
      FX.mline(f.x - f.dashDir * 30, f.y - rnd(15, 80), f.dashDir);
    }
    if (f.dashT <= 0) f.vx = f.dashDir * RUN;
  } else if (f.frozen > 0) { f.vx *= Math.exp(-5 * dt); if (f.charge) { f.charge = 0; stopLoops(f); } }
  else if (!cele) control(f, I, hit, o, dt);
  else { f.vx *= Math.exp(-10 * dt); f.atk = null; f.trail = null; f.rope = null; f.spin = 0; }
  if (!f.rag && !f.tank) { moveStep(f, I, dt, A); if (!(f.frozen > 0)) poseStep(f, dt, cele); }
  I.hit = {};
}
function control(f, I, hit, o, dt) {
  const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
  // power colour: tap Q while holding H (or press Q and H together)
  if (hit.wep && (f.charge || I.sp)) { cycleElem(f); hit.wep = 0; }
  if (hit.sp && f.lastSwap && G.time - f.lastSwap.t < .3 && !f.charge) {
    f.wep = f.lastSwap.prev; f.lastSwap = null; cycleElem(f);
  }
  if (f.wepCd <= 0 && !f.atk && !f.charge && (hit.wep || I.want >= 0)) {
    const w = I.want >= 0 ? I.want : (f.wep + 1) % WEP.length;
    f.lastSwap = I.want < 0 ? { t: G.time, prev: f.wep } : null; I.want = -1;
    if (w !== f.wep) {
      f.wep = w; f.wepCd = .15; f.reload = 0; f.chain = 0;
      if (MAG[w] && f.ammo[w] <= 0) f.reload = .9;
      Snd.play('reload');
      if (human(f)) FX.word(f.x, f.y - 112, WEP[w].n, f.col, 15);
    }
  }
  if (hit.dash && f.dashCd <= 0) {
    f.dashT = .15; f.dashDir = dir || f.face; f.dashCd = .7; f.inv = Math.max(f.inv, .2); f.ghostT = 0;
    f.atk = null; f.spin = 0; f.charge = 0; stopLoops(f); f.rope = null; Snd.play('dash'); FX.smoke(f.x, f.y - 10, 5);
    Wind.blast(f.x, f.y - 40, 120, 300);
    return;
  }
  if (hit.grab && !f.charge && !f.atk) {
    if (f.item) Live.throwIt(f);
    else if (Live.active && !Live.grab(f)) Snd.play('empty');
    return;
  }
  if (f.item) { if (hit.atk || hit.heavy) { Live.throwIt(f); return; } if (hit.sp || hit.rope) Live.drop(f); }
  // lightning: block + energy
  if (hit.sp && I.d && !f.charge && !f.atk) {
    if (f.en >= 40 && !G.storms.some(s => s.f === f)) callLightning(f);
    else Snd.play('empty');
    return;
  }
  if (hit.rope) {
    if (f.rope) { f.rope = null; f.vy = Math.min(f.vy, 0) - 560; f.jumps = 1; Snd.play('jump'); } else if (!f.charge)
      fireRope(f);
  }
  if (f.rope) {
    if (I.u) f.rope.len = Math.max(22, f.rope.len - 420 * dt);
    if (I.d) f.rope.len += 340 * dt;
    f.vx += dir * 900 * dt; if (dir) f.face = dir;
    if (hit.atk || hit.heavy) f.rope = null;
    else return;
  }
  if (f.charge) {
    f.vx *= Math.exp(-9 * dt); if (!f.ground) f.vy = Math.min(f.vy, 60); f.face = Math.sign(o.x - f.x) || f.face;
    if (I.sp) {
      const add = Math.min(dt / 1.15, f.en / 50, 1 - f.charge);
      f.charge += add; f.en -= add * 50; if (f.snd) f.snd.set(f.charge);
      chargeFx(f, dt);
    } else fireBeam(f);
    return;
  }
  if (hit.sp && !f.atk) {
    f.face = Math.sign(o.x - f.x) || f.face;
    if (!human(f) && Math.random() < .5) f.elem = (Math.random() * ELEM.length) | 0;
    if (I.sp) { f.charge = .001; f.snd = Snd.loop('charge'); } else { f.charge = .01; fireBeam(f); }
    return;
  }
  const w = W(f);
  if (f.atk) {
    const a = f.atk; f.atkT += dt; const t = f.atkT;
    if (hit.atk) f.buf = 1; if (hit.heavy) f.buf = 2;
    if (a.spin) f.spin = clamp((t - a.act[0]) / (a.act[1] - a.act[0]), 0, 1) * TAU;
    if (a.fire && !f.fired && t >= a.fire[0]) { f.fired = true; throwKnife(f); }
    if (a.quake && !f.quaked && t >= a.act[0]) {
      f.quaked = true; const x = f.x + f.face * 90; FX.ring(x, f.y, 90, '#16161a', 5);
      FX.smoke(x, f.y, 14, '#9a8f80', 160, 9); FX.kick(12); Wind.blast(x, f.y, 300, 500);
      FX.mark(x, f.y - 2, 'crack', 34, winAt(x, f.y - 3));
    }
    if (a.iai) iaiStep(f, o, t);
    if (t >= a.act[0] && t <= a.act[1] && !f.atkHit) {
      const dx = (o.x - f.x) * f.face, cy = o.rag ? o.rag.p.p.y : o.y - 45;
      if (
        dx > (a.spin ? -a.r : -14) && dx < a.r + 10 &&
        Math.abs(cy - (f.y - 45)) < (a.blade ? 80 : 62) + (a.plunge ? 40 : 0)
      ) {
        f.atkHit = true; const s = a.spin ? Math.sign(o.x - f.x) || f.face : f.face;
        const res = hurt(o, f, {
          dmg: a.dmg, kx: a.kb[0] * s, ky: a.kb[1], x: (f.x + o.x) / 2 + s * 8, y: clamp(f.y - 52, cy - 35, cy + 35),
          snd: a.snd, big: a.big, word: a.word, blade: a.blade
        });
        if (res === 'block') f.vx = -s * 200;
      }
      if (!f.swung) {
        f.swung = true; const v = a.blade ? 330 : 420;
        Live.hit(f.x + f.face * a.r * .6, f.y - 45, a.r * (a.big ? .55 : .35), f.face * v, -160, a.big ? 5 : 2, {
          blade: a.blade, a: f.face * rnd(-.9, .3)
        });
      }
      if (!f.atkObj) {
        const ob = objHit(f.x + f.face * a.r * .6, f.y - 35, f, a.r * .6);
        if (ob) { f.atkObj = true; damageObj(ob, a.dmg, ob.x, f.y - 35); }
      }
    }
    if (f.ground && !a.iai) f.vx *= Math.exp(-6 * dt);
    let done = t > a.dur || (f.buf && t > a.dur * .72 && !a.iai);
    if (a.plunge && f.ground) {
      done = true; FX.ring(f.x, f.y, 60, '#16161a', 4); FX.smoke(f.x, f.y, 10, '#9a8f80', 140, 8); FX.kick(9);
      Snd.play('heavy'); Wind.blast(f.x, f.y, 200, 400);
    }
    if (done) {
      f.atk = null; f.spin = 0; f.trail = null; f.chainT = .35;
      if (f.buf) hit[f.buf === 1 ? 'atk' : 'heavy'] = 1;
    }
    if (f.atk) return;
  }
  if (w.k === 'gun' && (hit.atk || (I.atk && w.auto))) { f.face = Math.sign(o.x - f.x) || f.face; shoot(f, false); }
  else if (w.k === 'gun' && hit.heavy) {
    if (Math.abs(o.x - f.x) < 75 || w.auto) startAtk(f, 'bash');
    else shoot(f, true);
    return;
  } else if (w.k === 'cannon' && (hit.atk || hit.heavy)) useCannon(f);
  else if (w.k === 'tank' && (hit.atk || hit.heavy)) useTank(f);
  else if (w.k === 'melee' && hit.heavy) { startAtk(f, !f.ground && w.heavy === 'kick' ? 'akick' : w.heavy); return; }
  else if (w.k === 'melee' && hit.atk) {
    if (!f.ground) startAtk(f, w.air);
    else { startAtk(f, w.chain[f.chain % w.chain.length]); f.chain++; }
    return;
  }
  if (f.ground && I.d && !hit.u) {
    f.blocking = true; f.vx *= Math.exp(-12 * dt); f.face = Math.sign(o.x - f.x) || f.face;
    return;
  }
  const acc = f.ground ? 14 : 5.5; f.vx += (dir * RUN - f.vx) * (1 - Math.exp(-acc * dt));
  if (w.k === 'gun' && (I.atk || f.recoil > .05)) f.face = Math.sign(o.x - f.x) || f.face;
  else if (dir) f.face = dir;
  if (hit.u) {
    const wl = !f.ground && wallNear(f);
    if (I.d && f.ground && !f.ground.floor) { f.drop = .2; f.ground = null; f.y += 3; }
    else if (wl) {
      f.vy = -JUMP * .95; f.vx = wl * 430; f.face = wl; f.jumps = 1; Snd.play('jump');
      FX.smoke(f.x - wl * 12, f.y - 20, 5);
    } else if (f.jumps > 0) {
      f.sq = .22; f.vy = f.ground ? -JUMP : -JUMP * .88; f.flip = !f.ground ? .4 : 0; f.ground = null; f.jumps--;
      Snd.play('jump'); FX.smoke(f.x, f.y, 5);
    }
  }
  if (!I.u && f.vy < -320) f.vy += 2200 * dt;
}
// Nodachi heavy: dash through the opponent, then the cut lands a moment later.
function iaiStep(f, o, t) {
  if (t >= .2 && t < .37) {
    f.vx = f.face * 1500; f.inv = Math.max(f.inv, .05); f.ghostT -= STEP;
    if (f.ghostT <= 0) {
      f.ghostT = .02; FX.ghosts.push({ pts: joints(f), col: f.col, life: .25, max: .25 });
      FX.mline(f.x - f.face * 20, f.y - rnd(20, 70), f.face);
    }
    if (
      !f.iaiHit && (Math.sign(o.x - f.x) !== f.iaiSide || Math.abs(o.x - f.x) < 30) && Math.abs(o.y - f.y) < 90 &&
      !o.inv
    )
      f.iaiHit = { x0: f.x - f.face * 200, y: o.y - 48 };
  } else if (t >= .37 && t < .4) f.vx = f.face * 200;
  if (t >= .55 && f.iaiHit && !f.iaiDone) {
    f.iaiDone = true; const c = chest(o);
    FX.add({ k: 'cutline', x: c[0], y: c[1], vx: 0, vy: 0, g: 0, life: .35, r: 150, a: rnd(-.25, .25) });
    G.inv = .08; Snd.play('cut'); Snd.play('heavy');
    hurt(o, f, { dmg: 20, kx: f.face * 260, ky: -460, x: c[0], y: c[1], big: 1, word: 'ZAN!', blade: 1, unblock: 1 });
  }
}
function chargeFx(f, dt) {
  const j = joints(f), x = (j.hf[0] + j.hb[0]) / 2, y = (j.hf[1] + j.hb[1]) / 2, k = f.charge;
  if (Math.random() < dt * 90) {
    const a = rnd(0, TAU), d = rnd(45, 95);
    FX.add({
      k: 'suck', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3.6, vy: -Math.sin(a) * d * 3.6,
      g: 0, life: .27, col: ELEM[f.elem || 0].p[0]
    });
  }
  if (Math.random() < dt * 60 * k) {
    const p = j[['h', 's', 'p', 'kf', 'kb', 'ef', 'eb'][(Math.random() * 7) | 0]];
    FX.add({
      k: 'aura', x: p[0] + rnd(-9, 9), y: p[1] + rnd(-4, 8), vx: rnd(-15, 15), vy: -rnd(70, 170), g: 0,
      life: rnd(.25, .45), r: 3 + k * 4, col: ELEM[f.elem || 0].p[Math.random() < .3 ? 1 : 0]
    });
  }
  elemChargeFx(f, x, y, k, dt);
  if (k > .4 && Math.random() < dt * 14)
    FX.add({
      k: 'pebble', x: f.x + rnd(-50, 50), y: f.y - 2, vx: rnd(-10, 10), vy: -rnd(30, 70), g: -10, life: rnd(.8, 1.4),
      r: rnd(1.5, 3.5), a: rnd(0, 3), col: '#5a5a62'
    });
  if (k > .6) FX.kick(2 * k);
  if (Math.random() < dt * 10) Wind.blast(x, y, 280, -260);
  if (k > .97 && !f.full) {
    f.full = 1; FX.ring(x, y, 70, ELEM[f.elem || 0].mid, 6); FX.mark(f.x, f.y - 2, 'crack', 30, winAt(f.x, f.y - 3));
    Snd.play('ball');
  }
}
function wallNear(f) {
  const A = G.arena; if (f.x < A.x1 + 24) return 1; if (f.x > A.x2 - 24) return -1;
  for (const w of G.walls)
    if (f.y - 10 > w.y1 && f.y - 60 < w.y2 && Math.abs(f.x - w.x) < 20) return Math.sign(f.x - w.x) || 1;
  return 0;
}
function moveStep(f, I, dt, A) {
  if (f.ground) {
    const g = f.ground; f.vy = 0; f.y = g.y; f.jumps = 2;
    if (f.x < g.x1 - 5 || f.x > g.x2 + 5 || !G.plats.includes(g)) { f.ground = null; f.jumps = 1; }
  } else f.vy = Math.min(f.vy + GRAV * dt, 1500);
  const px = f.x, py = f.y; f.x += f.vx * dt; f.y += f.vy * dt;
  if (f.stun > 0 && f.ground) f.vx *= Math.exp(-5 * dt);
  if (Math.abs(f.vx) > 650 && !f.dashT && Math.random() < dt * 30)
    FX.mline(f.x - Math.sign(f.vx) * 25, f.y - rnd(20, 70), Math.sign(f.vx));
  if (f.rope) {
    const hx = f.x - f.rope.x, hy = f.y - 66 - f.rope.y, d = Math.hypot(hx, hy);
    if (d > f.rope.len) {
      const nx = hx / d, ny = hy / d, pull = Math.min(d - f.rope.len, 14); f.x -= nx * pull; f.y -= ny * pull;
      const vr = f.vx * nx + f.vy * ny; if (vr > 0) { f.vx -= vr * nx; f.vy -= vr * ny; }
    }
    if (f.y > A.y2) { f.y = A.y2; f.vy = 0; }
  }
  if (f.x < A.x1 + 12) { f.x = A.x1 + 12; f.vx = Math.max(0, f.vx); }
  if (f.x > A.x2 - 12) { f.x = A.x2 - 12; f.vx = Math.min(0, f.vx); }
  if (f.y < A.y1 + 50 && f.vy < 0 && !f.rope) { f.y = A.y1 + 50; f.vy = 0; }
  const onWall = !f.ground && !f.rope && f.vy > 130 && ((f.x <= A.x1 + 13 && I.l) || (f.x >= A.x2 - 13 && I.r));
  if (onWall) { f.vy = 130; if (Math.random() < dt * 20) FX.smoke(f.x, f.y - 30, 1); }
  if (!f.ground && f.vy >= 0 && !f.rope)
    for (const p of G.plats) {
      if (py <= p.y + 3 && f.y >= p.y && f.x >= p.x1 - 4 && f.x <= p.x2 + 4 && (p.floor || f.drop <= 0)) {
        if (p.live) Live.stomp(f, p, f.vy);
        if (f.vy > 350) { Snd.play('land'); FX.smoke(f.x, p.y, 4, '#c9c6c0'); f.sq = -Math.min(.28, f.vy / 3000); }
        f.y = p.y; f.vy = 0; f.ground = p; f.jumps = 2; f.flip = 0; break;
      }
    }
  if (f.y > A.y2) { f.y = A.y2; f.vy = 0; f.ground = G.plats.find(p => p.floor); }
  if (f.ground && f.ground.live) {
    Live.weigh(f, Math.abs(f.vx) > 60 ? 26 : 0); f.y = f.ground.y + Live.dipAt(f.x, f.ground);
  } else if (!f.ground) tryHang(f, I, px, py);
}
function poseStep(f, dt, cele) {
  let t, k = 20; const w = W(f);
  if (f.tank) t = POSE.tank;
  else if (f.atk) { const ks = f.atk.keys; t = ks[0][1]; for (const q of ks) if (f.atkT >= q[0]) t = q[1]; k = 48; }
  else if (f.stun > 0) { t = POSE.hurt; k = 35; }
  else if (f.beam) { t = POSE.beam.slice(); t[1] = f.aim - .1; t[2] = f.aim; t[3] = f.aim - .2; t[4] = f.aim; k = 40; }
  else if (f.charge) t = POSE.charge;
  else if (f.summon > 0) { t = POSE.summon; k = 40; }
  else if (f.hang) { t = hangPose(f); k = 26; }
  else if (f.rope) t = POSE.rope;
  else if (f.dashT > 0) { t = POSE.dash; k = 40; }
  else if (cele && f.ground) {
    t = POSE.win.slice(); t[1] += Math.sin(G.time * 14) * .25; t[3] -= Math.sin(G.time * 14) * .25;
  } else if (f.blocking) { t = POSE.block; k = 35; }
  else if (!f.ground) t = f.vy < 0 ? POSE.up : POSE.fall;
  else if (Math.abs(f.vx) > 40) {
    f.phase += dt * 15 * Math.min(1, Math.abs(f.vx) / RUN + .25);
    const s = Math.sin(f.phase), c = Math.cos(f.phase), q = Math.sign(f.vx) === f.face ? 1 : -1;
    t = [
      .3 * q, -.85 * s, -.85 * s + 1.4, .85 * s, .85 * s + 1.4, .95 * s, .95 * s - .3 - 1.1 * Math.max(0, c * q),
      -.95 * s, -.95 * s - .3 - 1.1 * Math.max(0, -c * q), 2.6
    ];
    k = 30;
    if (w.blade === 'katana') { t[1] = -.5; t[2] = .3; t[9] = -1.2; }
    if (w.blade === 'nodachi') { t[1] = .8; t[2] = 2.4; t[9] = 3.0; }
    if (w.blade === 'trident') { t[1] = 1.0; t[2] = 1.5; t[9] = 1.75; }
  } else {
    t = (w.idle ? POSE[w.idle] : POSE.idle).slice(); const b = Math.sin(G.time * 5 + f.i * 2); t[0] += b * .03;
    t[2] += b * .07; t[4] += b * .07; t[5] += b * .03; t[6] -= b * .03;
  }
  if (
    !f.atk && !f.beam && !f.charge && !f.stun && !f.rope && !f.hang && !cele && !f.tank && !(f.summon > 0) &&
    (w.k === 'gun' || f.palm > 0)
  ) {
    t = t.slice(); const a = f.palm > 0 ? f.aim : gunAngle(f); t[1] = a - .15; t[2] = a;
    if (w.auto || f.palm > 0) { t[3] = a - .5; t[4] = a + .35; }
    k = 40;
  }
  if (f.item) { t = t.slice(); t[1] = 2.75; t[2] = 3.05; t[3] = 2.95; t[4] = 3.3; }
  const e = 1 - Math.exp(-k * dt);
  for (let i = 0; i < 10; i++) f.pose[i] += (t[i] - f.pose[i]) * e;
  if (!f.atk) {
    if (f.flip > 0 && !f.ground) {
      f.flip -= dt; f.spin = (1 - Math.max(0, f.flip) / .4) * TAU;
      if (f.flip <= 0) f.spin = 0;
    } else f.spin = 0;
  }
  if (f.trail && f.atk && f.atkT > f.atk.act[0] * .6) {
    f.trail.life = f.trail.max; f.trail.pts.push(bladeOf(f, joints(f)));
    if (f.trail.pts.length > 22) f.trail.pts.shift();
  }
}
