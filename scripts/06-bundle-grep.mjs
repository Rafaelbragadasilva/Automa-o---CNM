import { openAuthenticated, settle } from './session.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

mkdirSync('qa/bundles', { recursive: true });

const { browser, page } = await openAuthenticated();
await settle(page);

const scripts = await page.evaluate(() =>
  Array.from(document.querySelectorAll('script[src]')).map((s) => s.src)
);
console.log('bundles na pagina:', scripts.length);

const base = 'https://cnm-borba.sasi.net';
const allText = [];

for (const src of scripts) {
  const url = src.startsWith('http') ? src : base + src;
  try {
    const res = await page.request.get(url);
    const txt = await res.text();
    const name = url.split('/').pop().split('?')[0];
    writeFileSync(`qa/bundles/${name}`, txt);
    allText.push({ name, url, len: txt.length, txt });
  } catch (e) {
    console.log('falhou', url, e.message);
  }
}

const kws = ['Central de Matr', 'Rede Educacional', 'matriculas', 'matrícula', 'Rematr', 'rematr', 'rede-educacional', 'unidades', 'responsaveis', 'vagas'];

console.log('\n=== MATCHES POR BUNDLE ===');
const hits = {};
for (const b of allText) {
  for (const k of kws) {
    const i = b.txt.toLowerCase().indexOf(k.toLowerCase());
    if (i !== -1) {
      hits[b.name] = hits[b.name] || new Set();
      hits[b.name].add(k);
    }
  }
}
for (const [name, ks] of Object.entries(hits)) console.log(name, '->', [...ks].join(', '));

// extrai contexto das rotas de matricula
console.log('\n=== CONTEXTO (rotas/paths) ===');
const seen = new Set();
for (const b of allText) {
  const re = /["'`]((?:\/[a-z0-9_\-\/:]+){1,6})["'`]/gi;
  let m;
  while ((m = re.exec(b.txt))) {
    const p = m[1];
    if (/matric|educac|rede|aluno|unidade|turma|vaga|respons|period/i.test(p)) {
      if (!seen.has(p)) {
        seen.add(p);
        console.log(`${b.name}: ${p}`);
      }
    }
  }
}

writeFileSync('qa/dumps/06-routes.txt', [...seen].join('\n'));
console.log('\ntotal de paths candidatos:', seen.size);
await browser.close();
