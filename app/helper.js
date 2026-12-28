'use strict';
// Starts helper.ps1, which reports the open windows: a number and a rectangle for each, from front to back.
const { spawn } = require('node:child_process'), path = require('node:path');

// The output arrives in pieces of any length. Only the newest complete line counts.
function lineReader(onWindows) {
  let rest = '';
  return piece => {
    const lines = (rest + piece).split('\n'); rest = lines.pop();
    const line = lines.filter(l => l.startsWith('[')).pop(); if (!line) return;
    try { onWindows(JSON.parse(line)); } catch (e) { console.error('helper line', e.message); }
  };
}

function startHelper(gamePid, onWindows) {
  const windows = process.env.SystemRoot || 'C:\\Windows', script = path.join(__dirname, 'helper.ps1');
  const child = spawn(
    path.join(windows, 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'),
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, String(gamePid)],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
  );
  child.stdout.on('data', lineReader(onWindows));
  child.stderr.on('data', d => console.error('helper:', String(d)));
  child.stdin.on('error', () => {});
  child.on('error', e => console.error('helper failed', e.message));
  return child;
}
module.exports = { startHelper, lineReader };
