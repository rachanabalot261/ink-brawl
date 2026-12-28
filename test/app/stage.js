'use strict';
// Opens the real game inside Electron, but hidden (INK_QUIET): for the app test, the pictures and the measurements.
process.env.INK_QUIET = '1';
const { app, BrowserWindow, screen } = require('electron'), fs = require('node:fs'), path = require('node:path');
const { seeded } = require('../load.js');
require('../../app/main.js');
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open({ width = 1200, height = 700, zoom = 1 } = {}) {
  await app.whenReady();
  const win = BrowserWindow.getAllWindows()[0], page = win.webContents, problems = [];
  page.on('console-message', e => { if (e.level !== 'info' && e.level !== 'debug') problems.push(e.message); });
  if (page.isLoading()) await new Promise(r => page.once('did-finish-load', r));
  screen.removeAllListeners('display-metrics-changed'); // the game would go back to the size of the real screen
  page.setZoomFactor(zoom); win.setBounds({ x: 0, y: 0, width: width * zoom, height: height * zoom });
  const js = code => page.executeJavaScript(code);
  const standIn = fs.readFileSync(path.join(__dirname, 'stand-in.js'), 'utf8');
  while (await js('G.W + "x" + G.H') !== `${width}x${height}`) await wait(20);
  await js(`G.panel = null; layout(); placeMenu(); Snd.toggle(); ${standIn}; 0`);
  const stage = {
    win, page, problems, js, wait,
    // holds a key for some milliseconds, or until a condition in the page is true
    async key(keyCode, held = 60) {
      page.sendInputEvent({ type: 'keyDown', keyCode });
      await (typeof held === 'number' ? wait(held) : stage.until(held));
      page.sendInputEvent({ type: 'keyUp', keyCode });
    },
    mouse(type, x, y) {
      page.sendInputEvent({ type, x: Math.round(x * zoom), y: Math.round(y * zoom), button: 'left', clickCount: 1 });
    },
    // until a condition in the page is true, but not longer than some seconds
    async until(code, seconds = 10) {
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(30))
        if (await js(`!!(${code})`)) return;
      throw new Error(`waited ${seconds} s for: ${code}`);
    },
    // Stops the clock of the game. From now on tick(n) shows n frames of 1/60 s, and fight(seed) starts a fight between
    // two computer players that is always the same for the same seed.
    async byHand() {
      await js(`(async () => {
        const paint = requestAnimationFrame, seeded = ${seeded}, look = draw; requestAnimationFrame = () => 0;
        await new Promise(r => paint(r)); // the last frame that the game has already asked for
        // drawing gets random numbers of its own, so the fight is the same with and without it
        const art = seeded(1);
        draw = () => { const rules = Math.random; Math.random = art; look(); Math.random = rules; };
        tick = n => {
          for (; n > 0; n--) frame(prev + 1000 / 60);
          return new Promise(r => paint(() => paint(() => r())));
        };
        fight = seed => {
          Math.random = seeded(seed); prev = acc = 0; Object.assign(CAM, { ready: false, z: 1, punch: 0 });
          Object.assign(G, { time: 0, stop: 0, slow: 0, inv: 0, flash: 0, level: 2, weather: 1 });
          Object.assign(Wind, { level: WEATHER[1].wind, t: 0, env: 0, gt: -1, gn: 3, spawn: 0 });
          Object.assign(Wind, { blasts: [], leaves: [], lines: [] });
          Live.clear(); Object.assign(Live, { chosen: [], aimT: 0 });
          startMatch(0); buildArena(); showMenu(false);
        };
      })()`);
    },
    // puts the invented desktop behind the game, and returns its picture
    async desktop() {
      const d = new BrowserWindow({ show: false, frame: false, webPreferences: { offscreen: true, sandbox: true } });
      d.setBounds(win.getBounds()); // a new window is never larger than the screen, but it can grow afterwards
      await d.loadFile(path.join(__dirname, 'desktop.html')); d.webContents.setZoomFactor(zoom); await wait(400);
      const picture = (await d.webContents.capturePage()).toPNG();
      const windows = await d.webContents.executeJavaScript('windows()'); d.destroy();
      await js(`standIn("${picture.toString('base64')}", ${JSON.stringify(windows)})`);
      return picture;
    }
  };
  return stage;
}
module.exports = { open, wait };
