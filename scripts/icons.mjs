// Renders app/icon.svg to the PNG and ICO files used by the Windows and Android builds. Needs playwright; run only when the icon changes.
import { createRequire } from 'node:module'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch(), p = await b.newPage(); const svg = readFileSync('app/icon.svg', 'utf8');
const png = async (s, src = svg) => { await p.setViewportSize({ width: s, height: s }); await p.setContent(`<style>*{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${src}`); return p.screenshot({ omitBackground: true }); };
writeFileSync('desktop/icon.png', await png(512));
const sizes = [16, 24, 32, 48, 64, 128, 256], im = []; for (const s of sizes) im.push(await png(s)); const h = Buffer.alloc(6 + 16 * sizes.length); h.writeUInt16LE(1, 2); h.writeUInt16LE(sizes.length, 4); let off = h.length;
sizes.forEach((s, i) => { const o = 6 + 16 * i; h[o] = h[o + 1] = s % 256; h.writeUInt16LE(1, o + 4); h.writeUInt16LE(32, o + 6); h.writeUInt32LE(im[i].length, o + 8); h.writeUInt32LE(off, o + 12); off += im[i].length; }); writeFileSync('desktop/icon.ico', Buffer.concat([h, ...im]));
for (const [d, s] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) { const dir = `android/app/src/main/res/mipmap-${d}`; mkdirSync(dir, { recursive: true }); writeFileSync(dir + '/ic_launcher.png', await png(s)); }
await b.close();
