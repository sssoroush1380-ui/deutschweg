// Bundles app/src into app/app.js, app/app.css and app/fonts. Add --serve for a local server on port 8080.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, extname, normalize } from 'node:path';
mkdirSync('app/fonts', { recursive: true });
let css = '';
const face = (fam, pkg, sub, w, range) => { const f = `${pkg}-${sub}-${w}-normal.woff2`; copyFileSync(`node_modules/@fontsource/${pkg}/files/${f}`, `app/fonts/${f}`); css += `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(fonts/${f}) format("woff2");unicode-range:${range}}\n`; };
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212', EXT = 'U+0100-02BA,U+1E00-1EFF', AR = 'U+0600-06FF,U+0750-077F,U+200C-200E,U+2010-2011,U+FB50-FDFF,U+FE70-FEFC';
for (const w of [400, 500, 600, 700]) { face('Barlow', 'barlow', 'latin', w, LAT); face('Barlow', 'barlow', 'latin-ext', w, EXT); }
for (const w of [400, 600]) face('Vazirmatn', 'vazirmatn', 'arabic', w, AR);
face('Barlow Condensed', 'barlow-condensed', 'latin', 600, LAT);
writeFileSync('app/app.css', css + readFileSync('app/src/app.css', 'utf8'));
await build({ entryPoints: ['app/src/main.jsx'], bundle: true, minify: true, outfile: 'app/app.js', jsx: 'automatic', jsxImportSource: 'preact', target: ['chrome80'], logLevel: 'info' });
if (process.argv.includes('--serve')) {
  const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
  createServer((q, r) => { const p = normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^(\.\.[/\\])+/, ''); try { const b = readFileSync(join('app', p === '/' ? 'index.html' : p)); r.writeHead(200, { 'content-type': T[extname(p)] || 'text/html' }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(+process.env.PORT || 8080, () => console.log('http://localhost:' + (process.env.PORT || 8080)));
}
