import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle, dumpControls } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const { browser, page } = await openAuthenticated();
await settle(page);

// Clicar no modulo Educacao
console.log('>>> clicando em Educação');
await page.getByText('Educação', { exact: true }).first().click();
await settle(page, 2000);

console.log('url:', page.url());
const body = await page.evaluate(() => document.body.innerText.replace(/\n{3,}/g, '\n\n'));
console.log('--- BODY apos Educacao ---');
console.log(body.slice(0, 3000));

const dump = await dumpControls(page);
console.log('--- BOTOES ---');
console.log(dump.buttons.map((b) => b.text).join(' | '));
console.log('--- LINKS ---');
console.log(dump.links.map((l) => l.text).join(' | '));

writeFileSync('qa/dumps/03-educacao.json', JSON.stringify({ ...dump, body }, null, 2));
await page.screenshot({ path: 'qa/screenshots/03-educacao.png', fullPage: true });
await browser.close();
