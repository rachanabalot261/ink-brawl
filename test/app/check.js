'use strict';
// The app test: starts the real game inside Electron, hidden, and plays it with real mouse and key events.
// Run it with "npm run test:app". It never looks at the screen; the desktop mode runs on an invented desktop.
const { app, BrowserWindow, screen } = require('electron');
const assert = require('node:assert/strict'), path = require('node:path'), { spawn } = require('node:child_process');
const { startHelper } = require('../../app/helper.js'), { open, wait } = require('./stage.js');
const root = path.join(__dirname, '..', '..'), windowsOnly = process.platform === 'win32';
const checks = [], check = (name, run) => checks.push({ name, run });
const ended = child => new Promise(r => { if (child.exitCode !== null) r(); child.once('exit', r); });
const within = (seconds, promise, what) => Promise.race([
  promise, wait(seconds * 1000).then(() => { throw new Error(`${what} took longer than ${seconds} s`); })
]);

check('the menu opens with its three ways to play', async ({ js }) => {
  assert.deepEqual(await js('[menu.hidden, $("resume").hidden]'), [false, true]);
  assert.equal(await js('document.querySelectorAll("[data-mode]").length'), 3);
});

check('the page is locked in: no Node, other address, new window, network or camera', async ({ js, page }) => {
  const prefs = page.getLastWebPreferences();
  assert.deepEqual([prefs.contextIsolation, prefs.nodeIntegration, prefs.sandbox], [true, false, true]);
  assert.equal(await js('typeof require + typeof process'), 'undefinedundefined');
  const address = page.getURL(); await js('location.href = "https://example.com/"; 0'); await wait(300);
  assert.equal(page.getURL(), address); assert.equal(await js('window.open("https://example.com/") === null'), true);
  assert.equal(await js('fetch("https://example.com/").then(() => "sent", () => "blocked")'), 'blocked');
  assert.equal(await js('navigator.permissions.query({ name: "camera" }).then(p => p.state)'), 'denied');
});

check('two computer players fight for some seconds, and the picture shows it', async ({ js, until }) => {
  await js(`document.querySelector('[data-mode="0"]').click(); 0`); assert.equal(await js('menu.hidden'), true);
  const start = await js('G.f.map(f => f.x)'); await until('G.time > 4', 30);
  const now = await js('G.f.map(f => ({ x: f.x, ok: [f.x, f.y, f.hp, f.en].every(Number.isFinite) }))');
  assert.ok(now.every((f, i) => f.ok && f.x !== start[i]));
  const dark = await js(`(() => {
    const d = c.getImageData(0, 0, cv.width, cv.height).data; let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255 && d[i] + d[i + 1] + d[i + 2] < 120) n++;
    return n;
  })()`);
  assert.ok(dark > 2000, `${dark} dark pixels`);
});

check('Esc pauses, and the button goes on', async ({ js, key }) => {
  await key('Escape'); assert.deepEqual(await js('[G.paused, menu.hidden]'), [true, false]);
  const time = await js('G.f[0].x + G.f[1].x'); await wait(300); assert.equal(await js('G.f[0].x + G.f[1].x'), time);
  await js('$("resume").click(); 0'); assert.deepEqual(await js('[G.paused, menu.hidden]'), [false, true]);
});

check('player 1 walks with D and jumps with W, player 2 walks with the arrow keys', async ({ js, key, until }) => {
  await js(`document.querySelector('[data-mode="2"]').click(); 0`); await until('G.intro <= 0');
  const [a, b] = await js('G.f.map(f => f.x)');
  await key('D', `G.f[0].x > ${a + 40}`); await key('Left', `G.f[1].x < ${b - 40}`);
  await key('W', 'G.f[0].y < G.arena.y2 - 5');
});

check('the mouse grabs a fighter where it is drawn', async ({ js, mouse, until }) => {
  await js(`G.f.forEach((f, i) => { f.x = G.arena.x1 + 60 + i * 60; }); drawn = () => {
    const m = camCentre(), f = G.f[0]; return [(f.x - CAM.x) * CAM.z + m[0], (f.y - 50 - CAM.y) * CAM.z + m[1]];
  }; 0`);
  await wait(1500); // the camera comes close, so the fighter is drawn at another place than where it stands
  await until('Math.hypot(drawn()[0] - G.f[0].x, drawn()[1] - G.f[0].y + 50) > 25'); const at = await js('drawn()');
  mouse('mouseMove', ...at); mouse('mouseDown', ...at); await until('held === G.f[0] && G.f[0].rag.grab');
  mouse('mouseUp', ...at); await until('!held && !G.f[0].rag', 20);
});

check('F9 breaks out: windows and words become the arena, and F9 goes back', async ({ js, key, until, desktop }) => {
  await desktop(); await key('F9'); await until('G.mode === "desktop" && Live.items.length > 0', 40);
  const found = await js(`({
    words: Live.items.filter(i => i.kind === 'word').length, icons: Live.items.filter(i => i.kind === 'icon').length,
    windows: new Set(G.base.filter(p => p.win).map(p => p.win)).size, lines: G.base.filter(p => p.live).length
  })`);
  assert.ok(found.words > 80 && found.icons >= 9 && found.windows === 3 && found.lines > 5, JSON.stringify(found));
  // tear one word off the letter: it leaves a gap in the colour of the page
  const gap = await js(`(() => {
    Live.lift(Live.items.find(i => i.own === 3 && i.w > 60 && i.y > 250), 0, 0); return Live.holes.at(-1).col;
  })()`);
  assert.equal(gap, 'rgb(255,255,255)');
  await key('F9'); await until('G.mode === "panel"');
  assert.equal(await js('Live.ok || Live.loose.length > 0'), false);
});

check('a second start only wakes the first game', async () => {
  const woken = new Promise(r => app.once('second-instance', r));
  const second = spawn(process.execPath, [root], { stdio: 'ignore' });
  await within(20, Promise.all([ended(second), woken]), 'the second start');
});

if (windowsOnly) {
  check('the helper reports a window and its move, as numbers only, and ends when its input closes', async () => {
    const w = new BrowserWindow({ show: false, frame: false, focusable: false, skipTaskbar: true, title: 'Test' });
    const place = (x, y) => w.setBounds({ x, y, width: 400, height: 300 });
    place(-6000, -6000); w.showInactive(); // far outside of the screen
    let list = []; const helper = startHelper(0, l => { list = l; });
    const sees = async seconds => {
      const r = screen.dipToScreenRect(null, w.getBounds()), want = [r.x, r.y, r.width, r.height];
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(50))
        if (list.some(l => want.every((v, i) => Math.abs(v - l[i + 1]) <= 4))) return true;
      return false;
    };
    assert.ok(await sees(40), 'the window is in the list');
    place(-5800, -5900); assert.ok(await sees(10), 'its move as well');
    assert.ok(list.every(l => l.length === 5 && l.every(Number.isInteger)), 'only numbers');
    w.destroy(); helper.stdin.end(); await within(15, ended(helper), 'the end of the helper');
  });

  check('the helper also ends when the game is killed', async () => {
    const code = `const { startHelper } = require(${JSON.stringify(path.join(root, 'app', 'helper.js'))});
      const h = startHelper(0, () => console.log(h.pid)); setInterval(() => {}, 1000);`;
    const game = spawn(process.execPath, ['-e', code], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
    const pid = +(await within(40, new Promise(r => game.stdout.once('data', r)), 'the start of the helper'));
    const alive = () => { try { return process.kill(pid, 0); } catch { return false; } };
    assert.ok(pid > 0 && alive()); game.kill('SIGKILL');
    for (const end = Date.now() + 30000; alive() && Date.now() < end;) await wait(50); // usually it needs 0.1 s
    assert.equal(alive(), false);
  });
}

check('nothing went wrong on the way', async ({ problems }) => {
  // the two blocked attempts above are reported by the page; everything else would be a fault
  assert.deepEqual(problems.filter(p => !p.includes('Content Security Policy') && !p.includes('example.com')), []);
});

check('when the page dies, the game ends and does not stay behind as an invisible window', async ({ page }) => {
  const end = new Promise(r => app.once('will-quit', e => { e.preventDefault(); r(); }));
  page.forcefullyCrashRenderer(); await within(15, end, 'the end of the game');
});

(async () => {
  const stage = await open(); let failed = 0;
  for (const { name, run } of checks)
    try { await within(90, run(stage), 'the check'); console.log(`ok    ${name}`); }
    catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message}`); }
  console.log(`${checks.length - failed} of ${checks.length} checks passed`); app.exit(failed ? 1 : 0);
})();
