import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle, dumpControls } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const { browser, page } = await openAuthenticated();

console.log('url apos login:', page.url());
console.log('title:', await page.title());

await settle(page);

const dump = await dumpControls(page);
const bodyText = await page.evaluate(() =>
  document.body.innerText.replace(/\n{3,}/g, '\n\n').slice(0, 4000)
);

writeFileSync(
  'qa/dumps/02-pos-login.json',
  JSON.stringify({ ...dump, bodyText }, null, 2)
);

console.log('--- BODY ---');
console.log(bodyText);
console.log('--- LINKS ---');
console.log(dump.links.map((l) => `${l.text} :: ${l.href}`).join('\n'));
console.log('--- BOTOES ---');
console.log(dump.buttons.map((b) => b.text).join(' | '));

await page.screenshot({ path: 'qa/screenshots/02-pos-login.png', fullPage: true });
await browser.close();
