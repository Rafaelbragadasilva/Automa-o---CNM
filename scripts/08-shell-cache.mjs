import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/dumps', { recursive: true });

const { browser, page } = await openAuthenticated();

let shell = null;
page.on('response', async (r) => {
  if (r.url().includes('/api/shell-cache')) {
    try {
      shell = await r.json();
    } catch {}
  }
});

await page.goto('https://cnm-borba.sasi.net/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

if (!shell) {
  console.log('shell-cache nao capturado no load; forcando via request');
  const res = await page.request.post('https://cnm-borba.sasi.net/api/shell-cache');
  shell = await res.json();
}

writeFileSync('qa/dumps/08-shell-cache.json', JSON.stringify(shell, null, 2));

console.log('=== TOP-LEVEL KEYS ===');
console.log(Object.keys(shell).join('\n'));

const walk = (obj, path = '', depth = 0) => {
  if (depth > 4 || !obj || typeof obj !== 'object') return;
  for (const [k, v] of Object.entries(obj)) {
    const p = path ? `${path}.${k}` : k;
    if (Array.isArray(v)) {
      console.log(`${p}  [array len=${v.length}]`);
      if (v.length && typeof v[0] === 'object') {
        console.log(`${p}[0].keys = ${Object.keys(v[0]).join(', ')}`);
      }
    } else if (v && typeof v === 'object') {
      console.log(`${p}  {obj}`);
      walk(v, p, depth + 1);
    }
  }
};

console.log('\n=== ESTRUTURA ===');
walk(shell);

const find = (obj, key, out = [], path = '') => {
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    const p = path ? `${path}.${k}` : k;
    if (k.toLowerCase().includes(key)) out.push(p);
    find(v, key, out, p);
  }
  return out;
};
console.log('\n=== PATHS QUE CONTEMEM "matric" ===');
console.log([...new Set(find(shell, 'matric'))].join('\n'));

await browser.close();
