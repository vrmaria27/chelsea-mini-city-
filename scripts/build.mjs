// Production build: bundles src/main.ts and copies static files to dist/ (relative paths, so any static host/subpath works).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true });
const result = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: true,
  sourcemap: true,
  format: 'iife',
  target: ['es2020', 'chrome100', 'safari15', 'firefox100'],
  outfile: 'dist/main.js',
  metafile: true,
  logLevel: 'info',
});
writeFileSync('dist/.nojekyll', '');
// Cache-busting: the page asks for main.js?v=<content hash>, so a browser (including the Quest's) that kept an
// older main.js fetches the new one as soon as it loads the new page.
const hash = createHash('sha256').update(readFileSync('dist/main.js')).digest('hex').slice(0, 10);
const html = readFileSync('dist/index.html', 'utf8');
if (!html.includes('src="./main.js"')) throw new Error('index.html: main.js script tag not found');
writeFileSync('dist/index.html', html.replace('src="./main.js"', `src="./main.js?v=${hash}"`));
const bytes = Object.values(result.metafile.outputs).reduce((n, o) => n + o.bytes, 0);
console.log(`Built dist/ (${(bytes / 1024).toFixed(1)} KiB incl. source map)`);
