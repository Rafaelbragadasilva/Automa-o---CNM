import { writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

const { browser, page } = await openAuthenticated();

const captured = [];
page.on('request', (r) => {
  if (r.url().includes('/api/shell-cache')) {
    captured.push({ url: r.url(), method: r.method(), postData: r.postData(), headers: r.headers() });
  }
});
page.on('response', async (r) => {
  if (r.url().includes('/api/shell-cache')) {
    let body = '';
    try {
      body = await r.text();
    } catch (e) {
      body = 'ERRO: ' + e.message;
    }
    captured.push({ responseStatus: r.status(), bodyLen: body.length, body: body.slice(0, 4000) });
  }
});

await page.goto('https://cnm-borba.sasi.net/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 3000);

for (const c of captured) {
  if (c.postData !== undefined) {
    console.log('REQ', c.method, c.url);
    console.log('  headers:', JSON.stringify(c.headers));
    console.log('  postData:', (c.postData || '(vazio)').slice(0, 2000));
  }
  if (c.body !== undefined) {
    console.log('RESP status', c.responseStatus, 'len', c.bodyLen);
    console.log(c.body.slice(0, 3000));
  }
}

writeFileSync('qa/dumps/09-shell-req.json', JSON.stringify(captured, null, 2));
await browser.close();
