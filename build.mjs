// Membundel src/ menjadi docs/app.js (situs GitHub Pages ada di folder docs/)
// lalu memberi versi pada <script src="app.js?v=..."> supaya browser tidak memakai versi lama.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
await build({
  entryPoints: ['src/app.js'],
  outfile: 'docs/app.js',
  bundle: true,
  format: 'esm',
  minify: true,
  target: ['es2020'],
  legalComments: 'none',
  logLevel: 'info',
});
const v = createHash('sha1').update(readFileSync('docs/app.js')).digest('hex').slice(0, 10);
const html = readFileSync('docs/index.html', 'utf8').replace(/src="app\.js(\?v=[^"]*)?"/, `src="app.js?v=${v}"`);
writeFileSync('docs/index.html', html);
console.log('versi', v);
