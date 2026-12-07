import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const source = new URL('../site/', import.meta.url);
const output = new URL('../dist', import.meta.url);
rmSync(output, { recursive: true, force: true });
cpSync(source, output, { recursive: true });

const bundled = await build({
  absWorkingDir: fileURLToPath(source), entryPoints: ['app.js'], bundle: true,
  format: 'iife', write: false, charset: 'utf8'
});
const template = readFileSync(new URL('index.html', source), 'utf8');
const css = readFileSync(new URL('style.css', source), 'utf8');
const offline = template
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>' + css + '</style>')
  .replace('<script type="module" src="app.js"></script>', '')
  .replace('</body>', () => '<script>' + bundled.outputFiles[0].text + '</script></body>');
writeFileSync(new URL('../dist/offline.html', import.meta.url), offline);
