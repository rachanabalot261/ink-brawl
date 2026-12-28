// Ink Brawl: window, global F9 key, and the link to the open-windows helper.
const { app, BrowserWindow, desktopCapturer, globalShortcut, ipcMain, screen } = require('electron');
const path = require('node:path');
const { startHelper } = require('./helper.js');

// The tests set INK_QUIET: the page is drawn in memory and never shown, no key is taken from other programs, and the
// game looks neither at the open windows nor at the screen.
const quiet = !!process.env.INK_QUIET;

// Settings stay in the project folder; the packaged game uses the usual place in AppData.
if (quiet || !app.isPackaged) app.setPath('userData', path.join(__dirname, '..', 'data', quiet ? 'test' : 'game'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win = null, helper = null, desktop = false, area = null, foot = 0, lastWindows = [];
const send = (channel, value) => { if (win && !win.isDestroyed()) win.webContents.send(channel, value); };
const focus = () => { if (win && !quiet) win.focus(); };

// The window also covers the taskbar, so its icons can join the fight. `foot` is the
// taskbar's height, and its top edge is the floor. One pixel short, so Windows never treats
// it as a fullscreen app when the taskbar is hidden.
function placeWindow() {
  const d = screen.getPrimaryDisplay(), a = d.workArea;
  foot = Math.max(0, d.bounds.y + d.bounds.height - a.y - a.height);
  area = { x: a.x, y: a.y, width: a.width, height: a.height + foot };
  win.setBounds({ x: area.x, y: area.y, width: area.width, height: area.height - 1 });
  sendWindows();
}

function sendWindows() {
  send('foot', foot);
  send('windows', lastWindows.map(([id, x, y, w, h]) => {
    const r = screen.screenToDipRect(null, { x, y, width: w, height: h });
    return { id, x: r.x - area.x, y: r.y - area.y, w: r.width, h: r.height };
  }));
}

function createWindow() {
  win = new BrowserWindow({
    frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false, hasShadow: false,
    show: false, title: 'Ink Brawl', backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, offscreen: quiet
    }
  });
  placeWindow();
  win.setMenu(null);
  // The page is the game and nothing else: no other address, no new windows, and one permission, the screen picture
  // for the desktop mode. Camera, microphone and all the rest are refused.
  const page = win.webContents, allowed = permission => permission === 'display-capture';
  page.on('will-navigate', e => e.preventDefault());
  page.setWindowOpenHandler(() => ({ action: 'deny' }));
  page.session.setPermissionRequestHandler((wc, permission, answer) => answer(allowed(permission)));
  page.session.setPermissionCheckHandler((wc, permission) => allowed(permission));
  page.on('did-finish-load', sendWindows);
  // without its page the window would be invisible, on top of everything, and impossible to close
  page.on('render-process-gone', () => app.quit());
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => { if (!quiet) win.show(); });
  win.on('focus', () => send('focus', true));
  win.on('blur', () => send('focus', false));
  win.on('closed', () => { win = null; });
  screen.on('display-metrics-changed', () => win && placeWindow());
}

function listenToPage() {
  ipcMain.on('ignore', (e, on) => win && win.setIgnoreMouseEvents(!!on, { forward: true }));
  ipcMain.on('desktop', (e, on) => {
    if (!win) return;
    desktop = !!on;
    win.setAlwaysOnTop(desktop, 'screen-saver');
    if (!desktop) win.setContentProtection(false);
    if (helper && helper.stdin.writable) helper.stdin.write(desktop ? 'fast\n' : 'slow\n');
    focus();
  });
  // The page asks for this only while the fight is on the desktop. The game hides itself from
  // screen capture first, so it sees your screen and not its own drawings.
  ipcMain.handle('screen-source', async () => {
    if (!win || !desktop || quiet) return null;
    win.setContentProtection(true);
    const d = screen.getPrimaryDisplay(), k = d.scaleFactor;
    const list = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const s = list.find(s => s.display_id === String(d.id)) || (list.length === 1 ? list[0] : null);
    return s && {
      id: s.id, ox: area.x - d.bounds.x, oy: area.y - d.bounds.y, sw: d.bounds.width, sh: d.bounds.height,
      pw: Math.round(d.bounds.width * k), ph: Math.round(d.bounds.height * k)
    };
  });
  ipcMain.on('focus-me', focus);
  ipcMain.on('minimize', () => win && !quiet && win.minimize());
  ipcMain.on('close', () => app.quit());
}

function start() {
  createWindow(); listenToPage();
  if (quiet) return;
  const ok = globalShortcut.register('F9', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    send('toggle');
  });
  if (!ok) console.error('F9 is used by another program; it will only work while the game is focused');
  helper = startHelper(process.pid, list => { lastWindows = list; sendWindows(); });
}

// one game at a time: a second start only brings the first window to the front
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win && !quiet) { win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => { globalShortcut.unregisterAll(); if (helper) helper.kill(); });
  app.whenReady().then(start);
}
