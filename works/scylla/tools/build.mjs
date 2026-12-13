// Сборка: dist/index.html (одна страница со всем внутри) и dist/render.mjs (рендер в node).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'dist'), { recursive: true });
const app = await build({ entryPoints: [join(root, 'src/main.ts')], bundle: true, format: 'iife', write: false, minify: true, target: 'es2020' });
const html = readFileSync(join(root, 'index.html'), 'utf8').replace('<!--APP-->', `<script>${app.outputFiles[0].text}</script>`);
writeFileSync(join(root, 'dist/index.html'), html);
await build({ entryPoints: [join(root, 'tools/render.ts')], bundle: true, platform: 'node', format: 'esm', outfile: join(root, 'dist/render.mjs'), target: 'node20' });
await build({ entryPoints: [join(root, 'tools/stats.ts')], bundle: true, platform: 'node', format: 'esm', outfile: join(root, 'dist/stats.mjs'), target: 'node20' });
console.log('dist/index.html', (html.length / 1024).toFixed(0), 'КБ; dist/render.mjs');
