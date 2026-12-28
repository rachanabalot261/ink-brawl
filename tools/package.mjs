// Makes the Windows version, a folder and a zip of it in dist/: npm run package
import { packager } from '@electron/packager';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist');
const { name, version } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

// only the game itself is packed: no tests, tools, pictures or profiles
const needed = file => ['', '/package.json', '/LICENSE', '/app'].includes(file) || file.startsWith('/app/');

const [folder] = await packager({
  dir: root, out: dist, platform: 'win32', arch: 'x64', overwrite: true, prune: false, ignore: file => !needed(file),
  asar: false, // PowerShell has to read app/helper.ps1 as an ordinary file
  appCopyright: 'Copyright (c) 2026 Rachana Balot',
  download: { cacheRoot: path.join(root, 'data', 'download') }
});
console.log(`folder: ${path.relative(root, folder)}`);

// the tar of Windows can write zip files; elsewhere there is only the folder
if (process.platform === 'win32') {
  const zip = path.join(dist, `${name}-${version}-windows-x64.zip`);
  const tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe');
  execFileSync(tar, ['-a', '-c', '-f', zip, '-C', dist, path.basename(folder)], { stdio: 'inherit' });
  console.log(`zip: ${path.relative(root, zip)}`);
}
