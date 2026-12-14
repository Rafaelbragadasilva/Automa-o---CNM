import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const collect = async (rota, paginar = true) => {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2500);

  const linhas = [];
  for (let pg = 1; pg <= 8; pg++) {
    const lote = await page.evaluate(() => {
      const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
      return Array.from(document.querySelectorAll('table tbody tr'))
        .map((tr) => t(tr))
        .filter(Boolean);
    });
    linhas.push(...lote);
    if (!paginar) break;
    const prox = page.locator('button[aria-label="Próxima página"]');
    if (!(await prox.count()) || (await prox.isDisabled())) break;
    await prox.click();
    await settle(page, 1200);
  }
  return linhas;
};

// ---- protocolos ----
const protocolos = await collect('matriculas');
console.log(`=== PROTOCOLOS: ${protocolos.length} ===`);
const conta = (lista, rotulo) => {
  const mapa = {};
  for (const l of lista) {
    const marca = l.includes('QA AUTO') ? 'QA AUTO (desta automacao)' : 'preexistente';
    const situacao = rotulo(l);
    const k = `${marca} | ${situacao}`;
    mapa[k] = (mapa[k] ?? 0) + 1;
  }
  return mapa;
};
const statusDe = (l) =>
  l.match(/\b(Em an[aá]lise|Aprovada|Rejeitada|Pendente|Cancelada|Transferida)\b/)?.[1] ?? '(sem status)';

for (const [k, v] of Object.entries(conta(protocolos, statusDe)).sort()) {
  console.log(`  ${String(v).padStart(3)} x  ${k}`);
}

// ---- alunos ----
const alunos = await collect('alunos', false);
console.log(`\n=== ALUNOS: ${alunos.length} ===`);
const situacaoDe = (l) => l.match(/\b(Matriculado|Pr[ée]-cadastro|Pré-cadastro|Ativo|Inativo)\b/)?.[1] ?? '(sem situacao)';
for (const [k, v] of Object.entries(conta(alunos, situacaoDe)).sort()) {
  console.log(`  ${String(v).padStart(3)} x  ${k}`);
}

// ---- responsaveis ----
const resp = await collect('responsaveis', false);
console.log(`\n=== RESPONSAVEIS: ${resp.length} ===`);
for (const r of resp) {
  const nome = r.includes('QA AUTO') ? r.split(' QA AUTO')[0] + ' QA AUTO...' : '(preexistente)';
  const vinculados = r.match(/\b(\d+|—)\s+(?:vinculado|Ativo)/)?.[1] ?? '?';
  console.log(`  ${nome.padEnd(30)} ${r.slice(-40)}`);
}

// ---- unidades ----
const unidades = await collect('unidades', false);
console.log(`\n=== UNIDADES: ${unidades.length} ===`);
for (const u of unidades) console.log(`  ${u.slice(0, 110)}`);

await browser.close();
