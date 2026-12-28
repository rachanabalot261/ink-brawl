'use strict';
// Hanging by the hands from anything with an edge: words, icons, windows, ledges.
const HANG = 106; // from the hands to the feet, arms stretched
function hangFind(f) {
  return (
    G.plats.find(p => p === f.hang.p) ||
      G.plats.find(p => !p.floor && Math.abs(p.y - f.hang.y) < 12 && f.hang.x > p.x1 - 12 && f.hang.x < p.x2 + 12)
  );
}
function tryHang(f, I, px, py) {
  if (
    f.ground || f.rope || f.item || f.atk || f.beam || f.charge || f.stun > 0 || f.dashT > 0 || f.drop > 0 ||
    f.hangCd > 0 || f.hp <= 0 || f.vy < -260 || !I.u
  )
    return false;
  const a = py - HANG, b = f.y - HANG;
  for (const p of G.plats) {
    if (p.floor || p.tank || f.x < p.x1 - 12 || f.x > p.x2 + 12 || p.y < Math.min(a, b) - 9 || p.y > Math.max(a, b) + 9)
      continue;
    if (p.y + HANG > G.arena.y2 - 4) continue;
    f.hang = {
      p, x: clamp(f.x, p.x1 + 3, p.x2 - 3), y: p.y, a: clamp((f.x - p.x1) / 1e4 + f.vx / 700, -.7, .7), v: f.vx / 90,
      t: 0, climb: 0, step: 0, dip: 0
    };
    f.vx = f.vy = 0; f.jumps = 1; f.flip = 0; f.spin = 0; Snd.play('clunk');
    FX.smoke(f.hang.x, p.y, 2, '#c9c6c0', 30, 4); Live.weigh(f, 170);
    return true;
  }
  return false;
}
function letGo(f, vx, vy) { f.hang = null; f.hangCd = .3; f.vx = vx; f.vy = vy; f.ground = null; }
function hangStep(f, I, hit, dt) {
  const h = f.hang, p = hangFind(f), dir = (I.r ? 1 : 0) - (I.l ? 1 : 0); if (!p) { letGo(f, h.v * 60, 0); return; }
  h.p = p; h.y = p.y; h.t += dt; Live.weigh(f, 0); h.dip = Live.dipAt(h.x, p);
  // the window went down so far that the legs would be in the floor
  if (!h.climb && p.y + HANG > G.arena.y2) { letGo(f, 0, 0); f.y = Math.min(f.y, G.arena.y2); return; }
  if (h.climb) {
    // pull up, then swing the legs over
    h.climb += dt / .34; const k = Math.min(1, h.climb), up = Math.min(1, k * 1.35), e = up * up * (3 - 2 * up);
    f.y = p.y + h.dip + HANG * (1 - e); f.x += (h.x - f.x) * .15;
    if (k >= 1) {
      f.hang = null; f.hangCd = .15; f.y = p.y; f.x = h.x; f.vx = f.vy = 0; f.ground = p; f.jumps = 2; f.sq = -.1;
      Snd.play('land');
    }
    return;
  }
  if (hit.u && h.t > .12) { h.climb = .001; Snd.play('jump'); Live.weigh(f, 90); return; }
  if (I.d) { f.drop = .25; letGo(f, h.v * 60, 60); return; }
  if (hit.dash) {
    const d = dir || f.face; f.face = d; letGo(f, d * 520, -430); f.flip = .4; Snd.play('jump'); hit.dash = 0;
    return;
  }
  if (hit.atk || hit.heavy || hit.sp || hit.rope || hit.grab) { letGo(f, h.v * 60, -120); return; }
  // hand over hand; the body swings with every reach
  if (dir) {
    f.face = dir; h.step += dt * 9; const pull = .45 + .55 * Math.max(0, Math.sin(h.step));
    h.x += dir * 190 * pull * dt; h.v -= dir * 1.6 * dt * Math.cos(h.step);
  }
  h.v += (-26 * Math.sin(h.a) - 1.5 * h.v + dir * 3 + Wind.at(h.x, p.y + 60)[0] * .006) * dt;
  h.a = clamp(h.a + h.v * dt, -1.1, 1.1);
  if (h.x < p.x1 - 2 || h.x > p.x2 + 2) {
    // reach across a gap to the next word, or stop at the end
    const n = G.plats.find(
      q =>
        q !== p && !q.floor && Math.abs(q.y - p.y) < 16 &&
          (dir > 0 ? q.x1 > p.x2 - 4 && q.x1 - p.x2 < 60 : q.x2 < p.x1 + 4 && p.x1 - q.x2 < 60)
    );
    if (n && dir) {
      h.p = n; h.x = dir > 0 ? n.x1 + 4 : n.x2 - 4; h.y = n.y; Snd.play('clunk'); Live.weigh(f, 80);
    } else h.x = clamp(h.x, p.x1, p.x2);
  }
  f.x = h.x + Math.sin(h.a) * 34; f.y = h.y + h.dip + HANG - 30 * (1 - Math.cos(h.a)); f.vx = f.vy = 0;
}
function hangPose(f) {
  const h = f.hang, k = h.climb;
  if (k)
    return k < .55 ? [.25, 2.6, 2.9, 2.6, 2.9, 1.0, -.3, .2, -.9, 2.6] : [.7, .5, .3, .4, .2, 1.7, .1, .1, -.9, 2.3];
  const s = Math.sin(h.step) * .35, w = -h.a * f.face, q = clamp(-h.v * .12 * f.face, -.5, .5);
  return [w * .5, 3, 3, 3, 3, .18 + s + q + w * .5, -.12 + s + q * 1.6, -.06 - s + q + w * .5, -.5 - s + q * 1.6, 2.6];
}
// pin the hands to the thing being held
function hangHands(f, o) {
  const h = f.hang, y = h.y + h.dip + 1; if (h.climb > .6) return; const r = Math.sin(h.step);
  // arms pulled long and straight by the weight, elbows slightly out
  const arm = (x, y, out) => { const m = [(o.s[0] + x) / 2 + out, (o.s[1] + y) / 2 + 1]; return [m, [x, y]]; };
  [o.ef, o.hf] = arm(h.x + f.face * (13 + 5 * r), y - (r > .5 ? (r - .5) * 8 : 0), f.face * 5);
  [o.eb, o.hb] = arm(h.x - f.face * (13 + 5 * r), y - (r < -.5 ? (-r - .5) * 8 : 0), -f.face * 5);
}
