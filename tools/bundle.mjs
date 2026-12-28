// Packs the game into one self-contained file: dist/diggers.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const font = readFileSync(new URL('../assets/press-start-2p-latin-400-normal.woff2', import.meta.url)).toString('base64');
const js = ['config', 'levels', 'world', 'game', 'input', 'audio', 'sprites', 'render', 'main']
  .map((n) => read(`js/${n}.js`).replace(/^import .*;$/gm, '').replace(/^export /gm, '')).join('\n');
const html = read('index.html')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>\n${read('css/style.css').replace('../assets/press-start-2p-latin-400-normal.woff2', `data:font/woff2;base64,${font}`)}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">\n${js}</script>`);
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/diggers.html', import.meta.url), html);
