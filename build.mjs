// Membundel src/ menjadi docs/app.js (situs GitHub Pages ada di folder docs/)
import { build } from 'esbuild';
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
