'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const dist = path.join(root, 'dist');
const www = path.join(root, 'www');

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/index.html is missing. The web build has to be in dist/ before staging.');
  process.exit(1);
}

fs.rmSync(www, { recursive: true, force: true });
fs.cpSync(dist, www, { recursive: true });

const required = [
  'index.html',
  'ikemen.wasm',
  'content.zip',
  'wasm_exec.js',
  'fs-shim.js',
  'main.js',
  'touch.js',
  'loader.js',
  'fullscreen.js',
  'peerjs.min.js',
  'lobby.js',
  'menu.js',
  'menu/faces/ricardo.png',
  'menu/stages/livingroom.jpg',
  'version.txt',
];
for (const rel of required) {
  const p = path.join(www, rel);
  if (!fs.existsSync(p)) {
    console.error(`www/${rel} was not staged`);
    process.exit(1);
  }
}
for (const rel of ['ikemen.wasm', 'content.zip']) {
  if (fs.statSync(path.join(www, rel)).size < 1024 * 1024) {
    console.error(`www/${rel} is too small. It may be a placeholder instead of the real file.`);
    process.exit(1);
  }
}

console.log('Staged dist/ into www/');
