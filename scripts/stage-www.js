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
  'sprites/ricardo.png',
  'sprites/jake.png',
  'sprites/brandon.png',
  'sprites/hunter.png',
  'sprites/sprites.json',
];
for (const rel of required) {
  if (!fs.existsSync(path.join(www, rel))) {
    console.error(`www/${rel} was not staged`);
    process.exit(1);
  }
}

console.log('Staged dist/ into www/');
