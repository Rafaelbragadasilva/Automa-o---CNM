import { writeFileSync, mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/bundles2', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const antes = await page.evaluate(() =>
  Array.from(document.querySelectorAll('script[src]')).map((s) => s.src)
);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 1500);

const depois = await page.evaluate(() =>
  Array.from(document.querySelectorAll('script[src]')).map((s) => s.src)
);
const novos = depois.filter((s) => !antes.includes(s));
console.log('scripts novos ao abrir o dialogo:', novos.length);
novos.forEach((s) => console.log('  ', s.split('/').pop().split('?')[0]));

// baixa todos os chunks (novos e antigos) e procura o handler
const todos = [...new Set([...antes, ...novos])];
const achados = [];

for (const src of todos) {
  const url = src.startsWith('http') ? src : BASE + src;
  const nome = url.split('/').pop().split('?')[0];
  let txt = '';
  try {
    const res = await page.request.get(url);
    txt = await res.text();
  } catch {
    continue;
  }
  if (!/Aprovar matr/i.test(txt)) continue;
  achados.push(nome);
  writeFileSync(`qa/bundles2/${nome}`, txt);

  // contexto em torno das ocorrencias
  let i = -1;
  let n = 0;
  while ((i = txt.indexOf('Aprovar matr', i + 1)) !== -1 && n < 6) {
    console.log(`\n--- ${nome} @${i} ---`);
    console.log(txt.slice(Math.max(0, i - 700), i + 400).replace(/\s+/g, ' '));
    n++;
  }
}

console.log('\nbundles com "Aprovar matr":', achados.join(', ') || '(nenhum)');
await browser.close();
