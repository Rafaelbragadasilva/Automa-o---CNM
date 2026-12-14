import { writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

const { browser, page } = await openAuthenticated();

const log = [];
page.on('response', async (r) => {
  const u = r.url();
  if (/\.(png|jpg|jpeg|svg|gif|woff2?|css|ico|webmanifest)$/.test(u)) return;
  const rec = { status: r.status(), method: r.request().method(), url: u };
  const ct = (r.headers()['content-type'] || '');
  if (ct.includes('json')) {
    try {
      const t = await r.text();
      rec.bodyLen = t.length;
      rec.bodyPreview = t.slice(0, 600);
    } catch (e) {
      rec.bodyPreview = 'ERR ' + e.message;
    }
  }
  log.push(rec);
});

await page.goto('https://cnm-borba.sasi.net/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 3000);

console.log('=== TODAS AS REQUISICOES ===');
for (const r of log) {
  console.log(`${r.status} ${r.method} ${r.url.replace('https://cnm-borba.sasi.net', '')}`);
  if (r.bodyPreview) console.log(`    ${r.bodyPreview.slice(0, 300)}`);
}

writeFileSync('qa/dumps/10-reqs.json', JSON.stringify(log, null, 2));
await browser.close();
