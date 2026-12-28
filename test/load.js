'use strict';
// Runs the game in Node, without a window. index.html loads the files of app/ as plain scripts that share one scope;
// a vm context does the same here. Only game.js is left out: it draws, and it needs the page, the mouse and the keys.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const app = path.join(__dirname, '..', 'app');
const files = [...fs.readFileSync(path.join(app, 'index.html'), 'utf8').matchAll(/<script src="(.+?)">/g)]
  .map(m => m[1]).filter(f => f !== 'game.js');

// Random numbers with a seed (mulberry32): the same seed gives the same fight.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A canvas that keeps its pixels when they are written directly, and ignores all drawing.
class ImageData {
  constructor(data, width, height) { Object.assign(this, { data, width, height }); }
}
function canvas() {
  const k = { width: 300, height: 150, style: {} }; let kept = null;
  const empty = (w, h) => new ImageData(new Uint8ClampedArray(w * h * 4), w, h);
  const known = {
    canvas: k, createImageData: empty, putImageData(image) { kept = image; },
    getImageData: (x, y, w, h) => (kept && kept.width === w && kept.height === h ? kept : empty(w, h)),
    createRadialGradient: () => ({ addColorStop() {} })
  };
  const pen = new Proxy(known, { get: (t, name) => (name in t ? t[name] : () => {}) });
  k.getContext = () => pen;
  return k;
}

// load(seed) gives access to everything in the game by its name:  const { G, step } = load(1);
function load(seed = 1) {
  const scope = vm.createContext({ console, performance, ImageData, document: { createElement: canvas } });
  const get = code => vm.runInContext(code, scope);
  get('const Math = globalThis.Math'); // looking up a global is slow in a vm context, a constant is fast
  get('Math').random = seeded(seed);
  for (const file of files.map(f => path.join(app, f)))
    vm.runInContext(fs.readFileSync(file, 'utf8'), scope, { filename: file });
  get('Snd.toggle(); G.W = 1536; G.H = 816; placePanel();');
  return new Proxy({}, {
    get: (_, name) => get(name),
    set(_, name, value) { scope.given = value; get(`${name} = given`); return true; }
  });
}

// two fighters without a computer player, face to face on the floor of the paper
function pair(seed, apart = 40) {
  const g = load(seed), { G } = g, middle = (G.arena.x1 + G.arena.x2) / 2;
  g.startMatch(2); G.intro = 0;
  G.f[0].x = middle - apart / 2; G.f[1].x = middle + apart / 2;
  return g;
}
// two fighters on a desktop with these windows (front to back)
function desktop(seed, windows) {
  const g = load(seed), { G } = g;
  g.startMatch(2); G.intro = 0; G.mode = 'desktop'; g.newWindows(windows);
  return g;
}
function run(g, seconds, each) {
  for (let i = Math.round(seconds / g.STEP); i > 0; i--) { g.step(g.STEP); if (each) each(); }
}
// pressing a key: `hit` lives for one step, the key itself stays down until it is released
function press(f, key) { f.inp.hit[key] = 1; f.inp[key] = 1; }
function release(f, key) { f.inp[key] = 0; }

module.exports = { load, seeded, pair, desktop, run, press, release };
