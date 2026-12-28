'use strict';
// All sounds are synthesised, so there are no audio files.
const Snd = (() => {
  let ac, out, noise, muted = false;
  const last = {};
  function init() {
    if (ac) return;
    ac = new AudioContext();
    const comp = ac.createDynamicsCompressor();
    out = ac.createGain(); out.gain.value = .45;
    out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(v, dur, at = 0) {
    const g = ac.createGain(), t = ac.currentTime + at;
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(v, t + Math.min(.006, dur / 4));
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    g.connect(out); return g;
  }
  function tone(type, f0, f1, dur, v, at = 0) {
    const o = ac.createOscillator(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(env(v, dur, at)); o.start(t); o.stop(t + dur);
  }
  function hiss(ft, f0, f1, q, dur, v, at = 0) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + at;
    s.buffer = noise; f.type = ft; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    s.connect(f); f.connect(env(v, dur, at)); s.start(t, Math.random()); s.stop(t + dur);
  }
  const r = () => .92 + Math.random() * .16;
  const S = {
    whoosh() { hiss('bandpass', 500 * r(), 1500, 1.2, .14, .35); },
    sword() { hiss('bandpass', 1400 * r(), 5200, 2.5, .2, .55); tone('sine', 2100 * r(), 2900, .16, .03); },
    clang() {
      const k = r();
      [1, 1.48, 2.13, 2.9, 4.1].forEach((m, i) => tone('triangle', 900 * m * k, 890 * m * k, .5 - i * .07, .13));
      hiss('highpass', 4000, 6000, 1, .06, .3);
    },
    punch() { tone('sine', 190 * r(), 48, .14, .9); hiss('lowpass', 2200, 400, 1, .07, .6); },
    heavy() { tone('sine', 140 * r(), 34, .28, 1); hiss('lowpass', 1800, 200, 1, .16, .8); },
    cut() { hiss('bandpass', 3800 * r(), 900, 1.4, .13, .7); tone('sine', 170, 55, .12, .6); },
    pistol() { hiss('lowpass', 5200 * r(), 300, 1, .17, 1); tone('square', 210, 45, .09, .35); },
    mg() { hiss('lowpass', 4200 * r(), 500, 1, .08, .7); tone('square', 170, 60, .05, .22); },
    empty() { tone('square', 1300, 900, .03, .08); },
    reload() { tone('square', 700, 500, .03, .1); tone('square', 900, 700, .03, .1, .12); },
    ricochet() { tone('sine', 2800 * r(), 900, .28, .16); },
    ball() { tone('sine', 420, 980, .18, .3); hiss('bandpass', 900, 2200, 2, .15, .25); },
    boom() { hiss('lowpass', 1500, 60, 1, .7, 1.1); tone('sine', 100, 26, .6, 1); },
    glass() {
      hiss('highpass', 3000, 7000, 1, .25, .4);
      for (let i = 0; i < 6; i++) tone('sine', 2200 + Math.random() * 3600, 2000, .12, .06, Math.random() * .22);
    },
    shatter() {
      S.boom();
      for (let i = 0; i < 3; i++) hiss('highpass', 2600, 8000, 1, .5, .5, i * .07);
      for (let i = 0; i < 22; i++) tone('sine', 1800 + Math.random() * 4600, 1700, .16, .05, Math.random() * .7);
    },
    jump() { hiss('bandpass', 350, 900, 1, .1, .22); },
    land() { tone('sine', 110, 45, .08, .35); },
    dash() { hiss('bandpass', 2400, 500, 1, .18, .45); },
    rope() { hiss('bandpass', 900, 2600, 3, .12, .4); },
    ko() { tone('sine', 110, 24, 1.1, 1.1); hiss('lowpass', 900, 50, 1, 1, .9); },
    thunder() {
      hiss('lowpass', 3200, 70, 1, 2.2, 1.3); hiss('highpass', 2000, 6000, 1, .15, .9); tone('sine', 70, 24, 1.8, 1);
    },
    zap() {
      for (let i = 0; i < 6; i++)
        tone('sawtooth', 300 + Math.random() * 900, 200 + Math.random() * 1500, .07, .16, i * .05);
    },
    fuse() { hiss('highpass', 5000, 8000, 1, .45, .22); },
    cannon() {
      hiss('lowpass', 2400, 45, 1, 1.2, 1.3); tone('sine', 80, 22, 1, 1.2); tone('square', 120, 30, .2, .35);
    },
    clank() {
      tone('square', 420 * r(), 300, .1, .2); tone('triangle', 1250 * r(), 1100, .22, .1);
      hiss('bandpass', 2500, 1500, 3, .07, .35);
    },
    clunk() { tone('sine', 90, 40, .25, .9); tone('square', 200, 80, .1, .3); hiss('lowpass', 1200, 100, 1, .3, .7); },
    knife() { hiss('bandpass', 2600 * r(), 900, 4, .16, .4); },
    shing() {
      hiss('highpass', 6000, 9000, 1, .3, .3); tone('sine', 3200, 3150, .6, .07); tone('sine', 4700, 4680, .5, .05);
    },
    gust() { hiss('bandpass', 300, 900, .7, .7, .3); },
    bell() { [880, 1320, 2217].forEach(f => tone('sine', f, f * .995, .9, .16)); }
  };
  function play(n) {
    if (muted) return;
    init();
    const t = ac.currentTime;
    if (last[n] !== undefined && t - last[n] < .03) return;
    last[n] = t; S[n]();
  }
  // Held sounds: energy charging and the beam.
  function loop(kind) {
    if (muted) return { set() {}, stop() {} };
    init();
    const g = ac.createGain(), o = ac.createOscillator(), o2 = ac.createOscillator(), s = ac.createBufferSource(),
      f = ac.createBiquadFilter();
    const beam = kind === 'beam', eng = kind === 'engine';
    o.type = 'sawtooth'; o2.type = beam || eng ? 'square' : 'sine';
    o.frequency.value = eng ? 38 : beam ? 92 : 110; o2.frequency.value = eng ? 26 : beam ? 47 : 165;
    s.buffer = noise; s.loop = true; f.type = eng ? 'lowpass' : 'bandpass';
    f.frequency.value = eng ? 300 : beam ? 900 : 1400; f.Q.value = .8;
    const og = ac.createGain(); og.gain.value = eng ? .22 : beam ? .3 : .12;
    o.connect(og); o2.connect(og); og.connect(g); s.connect(f); f.connect(g);
    g.gain.setValueAtTime(.0001, ac.currentTime);
    g.gain.linearRampToValueAtTime(eng ? .32 : beam ? .8 : .3, ac.currentTime + .08);
    g.connect(out); o.start(); o2.start(); s.start();
    let dead = false;
    return {
      set(k) {
        if (!dead && eng) { o.frequency.value = 38 + 30 * k; o2.frequency.value = 26 + 20 * k; } else if (!dead) {
          o.frequency.value = 110 + 330 * k; o2.frequency.value = 165 + 560 * k; f.frequency.value = 1400 + 2600 * k;
        }
      },
      stop() {
        if (dead) return; dead = true;
        const t = ac.currentTime;
        g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + .12);
        [o, o2, s].forEach(n => n.stop(t + .15));
      }
    };
  }
  return { play, loop, toggle() { muted = !muted; if (ac) out.gain.value = muted ? 0 : .45; return !muted; } };
})();
