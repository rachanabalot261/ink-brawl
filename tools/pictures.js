'use strict';
// Records the frames for the pictures in the README: npm run pictures. Then tools/make_pictures.py puts them together.
// The game runs hidden and by hand, frame by frame, so nothing of the real screen can get into a picture.
const { app } = require('electron'), fs = require('node:fs'), path = require('node:path');
const { open } = require('../test/app/stage.js'), frames = path.join(__dirname, '..', 'data', 'frames');
const save = (name, png) => fs.writeFileSync(path.join(frames, name), png);

// a fight on paper, computer against computer: 20 pictures per second, twice as large as the game
async function fight({ js, page, wait }, { seed, from, seconds }) {
  await js(`fight(${seed}); { const look = draw; draw = () => {}; tick(${from}); draw = look; } 0`);
  const [x, y, width, height] = await js('[G.panel.x, G.panel.y, G.panel.w, G.panel.h].map(v => v * 2)');
  let png = null;
  for (let i = 0; i < seconds * 20; i++) {
    await js('tick(3)'); const last = png;
    // now and then the window still shows the frame before: then look again
    for (let tries = 0; tries < 5; tries++) {
      png = (await page.capturePage({ x, y, width, height })).toPNG(); if (!last || !png.equals(last)) break;
      await wait(30);
    }
    save(`fight-${String(i).padStart(3, '0')}.png`, png);
  }
}

// One moment on the invented desktop. The words and icons that the game has found there are marked in blue.
async function desktop({ js, page, wait, desktop }, { seed, at }) {
  save('desktop-behind.png', await desktop()); await js('toggleDesktop()');
  while (!(await js('Live.scans'))) { await js('tick(1)'); await wait(15); }
  // no second look at the screen: it would come at another moment in every run
  await js(`Live.next = Infinity; fight(${seed}); G.toast = null; tick(${at - 1}); G.outline = 2; tick(1)`);
  save('desktop-game.png', (await page.capturePage()).toPNG());
}

(async () => {
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const stage = await open({ width: 1080, height: 640, zoom: 2 }); await stage.byHand();
  await fight(stage, { seed: 602, from: 428, seconds: 8.2 });
  await desktop(stage, { seed: 108, at: 510 });
  console.log(`${fs.readdirSync(frames).length} pictures in data/frames`); app.exit(0);
})().catch(e => { console.error(e); app.exit(1); });
