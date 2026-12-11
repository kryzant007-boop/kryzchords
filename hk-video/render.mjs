// Usage: node render.mjs frames <outdir> <f0> <f1> [step] [nsub]  |  node render.mjs chars <outdir>
import { chromium } from 'playwright';
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.dirname(new URL(import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.otf': 'font/otf' };
const srv = http.createServer((q, s) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(p, (e, d) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); s.end(d); }); }).listen(0);
const port = srv.address().port;
const [mode, out, a, b, step = '1', nsub = '2'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const VW = +(process.env.VW || 720), VH = +(process.env.VH || 720);
const pg = await br.newPage({ viewport: { width: VW, height: VH } });
pg.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text().slice(0, 300)); });
pg.on('pageerror', (e) => { console.log('[pageerror]', e.message); process.exit(1); });
await pg.goto(`http://localhost:${port}/${process.env.PAGE || 'index.html'}`); await pg.waitForFunction('window.ready === true', null, { timeout: 120000 });
const save = async (name) => { const d = await pg.evaluate(() => window.grab()); fs.writeFileSync(path.join(out, name), Buffer.from(d.split(',')[1], 'base64')); };
if (mode === 'chars') {
  for (const v of [0, 1, 2]) { await pg.evaluate((v) => window.renderCharacters(v), v); await save(`chars_${v}.png`); }
  const sk = await pg.evaluate(() => window.skins()); fs.writeFileSync(path.join(out, 'skin_girl.png'), Buffer.from(sk[0].split(',')[1], 'base64')); fs.writeFileSync(path.join(out, 'skin_boy.png'), Buffer.from(sk[1].split(',')[1], 'base64'));
} else {
  const list = a.includes(',') ? a.split(',').map(Number) : null;
  const frames = list || []; if (!list) for (let f = +a; f <= +b; f += +step) frames.push(f);
  for (const f of frames) { const t0 = Date.now(); await pg.evaluate(([f, n]) => window.renderAt(f, n), [f, +nsub]); await save(`f${String(f).padStart(4, '0')}.png`); console.log('frame', f, Date.now() - t0, 'ms'); }
}
await br.close(); srv.close();
