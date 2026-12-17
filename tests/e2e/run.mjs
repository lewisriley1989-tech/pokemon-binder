// End-to-end runner: serves the app, opens it in Chromium, runs every *.spec.mjs.
// External hosts are blocked; TCGdex and Frankfurter are answered from tests/fixtures.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../../', import.meta.url).pathname;
const fixtures = join(root, 'tests/fixtures');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '');
  const file = join(root, path || 'index.html');
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;

// 1x1 PNG used for every card image.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

export async function mockNetwork(page, opts = {}) {
  const state = { tcgdexDown: false, ...opts };
  await page.route(url => !url.href.startsWith(base), async route => {
    const url = new URL(route.request().url());
    if (url.hostname === 'api.frankfurter.app') return route.fulfill({ json: { rates: { GBP: 0.85 } } });
    if (url.hostname === 'assets.tcgdex.net') return route.fulfill({ body: PNG, contentType: 'image/png' });
    if (url.hostname === 'api.tcgdex.net') {
      if (state.tcgdexDown) return route.abort();
      const name = 'tcgdex' + url.pathname.replace('/v2/en', '').replace(/\//g, '_') + (url.search ? '_' + new URLSearchParams(url.search).toString().replace(/[^a-z0-9]/gi, '_') : '') + '.json';
      const f = join(fixtures, name);
      if (existsSync(f)) return route.fulfill({ body: await readFile(f), contentType: 'application/json' });
      return route.fulfill({ status: 404, json: { error: 'no fixture ' + name } });
    }
    return route.abort();
  });
  return state;
}

const only = process.argv[2];
const specs = (await readdir(new URL('.', import.meta.url))).filter(f => f.endsWith('.spec.mjs') && (!only || f.includes(only)));
const browser = await chromium.launch();
let failed = 0, passed = 0;
for (const f of specs) {
  const { default: tests } = await import(new URL(f, import.meta.url));
  for (const t of tests) {
    const ctx = await browser.newContext({ viewport: t.viewport || { width: 390, height: 844 } });
    ctx.setDefaultTimeout(5000);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      const net = await mockNetwork(page, t.network);
      await t.run(page, { base, net });
      if (errors.length) throw new Error('page error: ' + errors.join('; '));
      passed++; console.log(`ok   ${f} › ${t.name}`);
    } catch (e) {
      failed++; console.log(`FAIL ${f} › ${t.name}\n     ${e.message.split('\n').slice(0, 6).join('\n     ')}`);
    }
    await ctx.close();
  }
}
await browser.close(); server.close();
console.log(`e2e: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
