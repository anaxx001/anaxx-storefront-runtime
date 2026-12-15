// Parse-check the trimmed bundle the way the store will load it as a module.
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('src/wig/starter-lean.ts', 'utf8');
const body = src.match(/STARTER_LEAN_CUTS[^=]*=\s*\[([\s\S]*?)\n\];/)[1];
const cuts = JSON.parse('[' + body.replace(/,\s*$/, '') + ']');

let out = fs.readFileSync('public/wig-starter/assets/index-eeFaJRRL.js', 'utf8');
for (const [a, b] of cuts) out = out.replace(a, b);

const mod = new vm.SourceTextModule(out);
console.log('module parses OK, cuts applied:', cuts.length, 'bytes', out.length);
