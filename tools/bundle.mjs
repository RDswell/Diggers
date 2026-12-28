// Packs the game into one self-contained file: dist/diggers.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const js = ['config', 'world', 'game', 'input', 'render', 'main']
  .map((n) => read(`js/${n}.js`).replace(/^import .*;$/gm, '').replace(/^export /gm, '')).join('\n');
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${read('css/style.css')}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">\n${js}</script>`);
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/diggers.html', import.meta.url), html);
