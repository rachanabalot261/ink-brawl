'use strict';
// Measures the running game, hidden, on the invented test desktop: npm run bench, or npm run bench -- 1200 700
const { app } = require('electron'), os = require('node:os'), { open } = require('../test/app/stage.js');
const [width = 1920, height = 1080] = process.argv.slice(2).map(Number).filter(n => n > 0), SECONDS = 30;

const at = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];
const ms = v => v.toFixed(1).padStart(5) + ' ms';
const line = (name, list) => {
  const [median, most, longest] = [at(list, .5), at(list, .99), Math.max(...list)].map(ms);
  console.log(`  ${name.padEnd(28)} median ${median}   99 % ${most}   longest ${longest}`);
};

(async () => {
  const { js, wait, until, desktop } = await open({ width, height });
  console.log(`Electron ${process.versions.electron}, ${os.cpus()[0].model.trim()}, page of ${width} x ${height}`);
  // from now on every frame is timed: rules, drawing commands and, on the desktop, a piece of the word finder
  await js(`frames = []; {
    const real = frame; frame = now => { const t = performance.now(); real(now); frames.push(performance.now() - t); };
  } G.level = 2; startMatch(0); showMenu(false)`);
  await wait(SECONDS * 1000); const paper = await js('frames.splice(0)');

  // the word finder: the same picture again and again, each time from the beginning
  await desktop();
  await js(`finder = { slices: [], pictures: [] }; {
    const tick = Live.tick; let n = 0;
    Live.tick = function () {
      const scans = this.scans, t = performance.now(); tick.call(this); const took = performance.now() - t;
      if (this.job || this.scans > scans) { finder.slices.push(took); n++; }
      if (this.scans > scans) { finder.pictures.push([this.ms, n]); n = 0; this.lastSig = null; this.next = 0; }
    };
  } toggleDesktop()`);
  await until('G.mode === "desktop"', 60);
  await js('frames.length = finder.slices.length = finder.pictures.length = 0'); await wait(SECONDS * 1000);
  const { slices, pictures } = await js('finder'), desk = await js('frames.splice(0)');

  console.log(`\nWord finder, ${pictures.length} pictures of the test desktop`);
  line('its time in one frame', slices); line('one whole picture', pictures.map(p => p[0]));
  console.log(`  spread over ${at(pictures.map(p => p[1]), .5)} frames (median)`);
  console.log('\nOne frame of the game, JavaScript only (the time of the graphics card is not in it)');
  line(`on paper, ${paper.length} frames`, paper); line(`on the desktop, ${desk.length} frames`, desk);
  app.exit(0);
})().catch(e => { console.error(e); app.exit(1); });
