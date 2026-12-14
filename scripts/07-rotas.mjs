
import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';
const ROUTES = [
  '/provider/educacao/matriculas',
  '/provider/educacao/rematriculas',
  '/provider/educacao/transferencias',
  '/provider/educacao/unidades',
  '/provider/educacao/alunos',
  '/provider/educacao/responsaveis',
];

const { browser, page } = await openAuthenticated();
await settle(page);

const api = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/api/')) api.push(`${r.method()} ${u.replace(BASE, '')}`);
});

for (const route of ROUTES) {
  api.length = 0;
  console.log('\n\n########## ' + route + ' ##########');
  await page.goto(BASE + route, { waitUntil: 'domcontentloaded' });
  await settle(page, 2000);

  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const desc = (el) => ({
      tag: el.tagName.toLowerCase(),
      text: t(el).slice(0, 80),
      role: el.getAttribute('role'),
      name: el.getAttribute('name'),
      id: el.id,
      placeholder: el.getAttribute('placeholder'),
      type: el.getAttribute('type'),
      disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      cls: (el.getAttribute('class') || '').slice(0, 70),
    });
    return {
      url: location.href,
      body: document.body.innerText.replace(/\n{3,}/g, '\n\n'),
      buttons: Array.from(document.querySelectorAll('button')).filter(vis).map(desc),
      inputs: Array.from(document.querySelectorAll('input,select,textarea')).filter(vis).map(desc),
      links: Array.from(document.querySelectorAll('a')).filter(vis).map(desc),
      tabs: Array.from(document.querySelectorAll('[role="tab"]')).map(desc),
    };
  });

  const slug = route.split('/').pop();
  writeFileSync(`qa/dumps/07-${slug}.json`, JSON.stringify({ ...d, api: [...new Set(api)] }, null, 2));
  await page.screenshot({ path: `qa/screenshots/07-${slug}.png`, fullPage: true });

  console.log('URL final:', d.url);
  console.log('--- BODY ---\n' + d.body.slice(0, 2200));
  console.log('--- BOTOES ---\n' + d.buttons.map((b) => `${b.text}${b.disabled ? '(desabilitado)' : ''}`).join(' | '));
  console.log('--- INPUTS ---\n' + d.inputs.map((b) => `${b.tag}[${b.type ?? ''}]${b.name ?? ''}/${b.id ?? ''} ph="${b.placeholder ?? ''}"`).join('\n'));
  console.log('--- API ---\n' + [...new Set(api)].join('\n'));
}

await browser.close();
