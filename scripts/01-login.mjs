import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { env } from './env.mjs';

const URL = env('SASI_URL', 'https://cnm-borba.sasi.net/provider/login');
const EMAIL = env('SASI_EMAIL');
const PASS = env('SASI_PASS');

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  locale: 'pt-BR',
  timezoneId: 'America/Manaus',
  viewport: { width: 1600, height: 1000 },
});
const page = await context.newPage();

page.on('response', (r) => {
  const u = r.url();
  if (r.status() >= 400 && !u.match(/\.(png|jpg|jpeg|svg|woff2?|css)$/)) {
    console.log(`[HTTP ${r.status()}]`, u.slice(0, 160));
  }
});

console.log('>>> goto', URL);
await page.goto(URL, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(3000);

console.log('url apos goto:', page.url());
console.log('title:', await page.title());

const controls = await page.evaluate(() =>
  Array.from(document.querySelectorAll('input,select,textarea,button')).map((el) => ({
    tag: el.tagName.toLowerCase(),
    type: el.getAttribute('type'),
    name: el.getAttribute('name'),
    id: el.id,
    placeholder: el.getAttribute('placeholder'),
    text: (el.textContent || '').trim().slice(0, 60),
    visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
  }))
);
console.log('--- CONTROLES ---');
console.log(JSON.stringify(controls, null, 2));

await page.screenshot({ path: 'qa/screenshots/01-login.png', fullPage: true });
await browser.close();
