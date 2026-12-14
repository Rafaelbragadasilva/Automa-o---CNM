import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const { browser, page } = await openAuthenticated();

const apiCalls = [];
page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/api/')) apiCalls.push(`${r.method()} ${u.replace('https://cnm-borba.sasi.net', '')}`);
});

await settle(page);
apiCalls.length = 0;

console.log('>>> goto /provider/16');
await page.goto('https://cnm-borba.sasi.net/provider/16', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const d = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const all = Array.from(document.querySelectorAll('a')).map((el) => ({
    text: t(el).slice(0, 70),
    href: el.getAttribute('href'),
    visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
    cls: (el.getAttribute('class') || '').slice(0, 60),
  }));
  // candidatos a tab / sub-navegacao
  const tabs = Array.from(document.querySelectorAll('[role="tab"],[aria-selected],button'))
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      text: t(el).slice(0, 60),
      role: el.getAttribute('role'),
      selected: el.getAttribute('aria-selected'),
      visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
    }))
    .filter((x) => x.visible && x.text);
  // inputs (filtros)
  const inputs = Array.from(document.querySelectorAll('input,select')).map((el) => ({
    tag: el.tagName.toLowerCase(),
    type: el.getAttribute('type'),
    name: el.getAttribute('name'),
    id: el.id,
    placeholder: el.getAttribute('placeholder'),
    value: el.value,
    visible: !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length),
  }));
  return { url: location.href, all, tabs, inputs, body: document.body.innerText.replace(/\n{3,}/g, '\n\n') };
});

writeFileSync('qa/dumps/05-provider16.json', JSON.stringify({ ...d, apiCalls }, null, 2));

console.log('URL:', d.url);
console.log('\n=== TODOS <a> (href) ===');
for (const a of d.all) if (a.href) console.log(`"${a.text}" -> ${a.href}${a.visible ? '' : ' [oculto]'}`);
console.log('\n=== TABS/BOTOES ===');
console.log(d.tabs.map((x) => `${x.text}${x.selected !== null ? `[sel=${x.selected}]` : ''}`).join(' | '));
console.log('\n=== INPUTS ===');
console.log(JSON.stringify(d.inputs, null, 1));
console.log('\n=== API CALLS ===');
console.log([...new Set(apiCalls)].join('\n'));
console.log('\n=== BODY (1500) ===');
console.log(d.body.slice(0, 1500));

await page.screenshot({ path: 'qa/screenshots/05-provider16.png', fullPage: true });
await browser.close();
