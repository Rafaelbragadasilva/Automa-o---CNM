/**
 * Estado dos registros que já existem no tenant Novo Airão: o aluno e a
 * matrícula de teste (só situação/unidade/protocolo — sem nomes).
 *
 * Read-only.
 */
import { openAuthenticated, settle, login } from './session.mjs';

const BASE = (process.env.SASI_URL ?? 'https://cnm-novo-airao.sasi.net/provider/login').replace(
  /\/provider\/login$/,
  ''
);

const { browser, page } = await openAuthenticated();

async function ir(page, rota) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2000);
    if (page.url().includes('/login')) {
      await login(page);
      continue;
    }
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

await ir(page, 'alunos');
const alunos = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const idx = (re) => ths.findIndex((h) => re.test(h));
  const iU = idx(/unidade/i);
  const iS = idx(/situa/i);
  const iT = idx(/turno/i);
  const iM = idx(/matr/i);
  return {
    cabecalho: ths,
    linhas: Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
      const tds = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
      return {
        matricula: iM >= 0 ? tds[iM] : null,
        unidade: iU >= 0 ? tds[iU] : null,
        turno: iT >= 0 ? tds[iT] : null,
        situacao: iS >= 0 ? tds[iS] : null,
      };
    }),
  };
});
console.log('--- ALUNOS ---');
console.log(JSON.stringify(alunos, null, 1));

await ir(page, 'matriculas');
const matriculas = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const idx = (re) => ths.findIndex((h) => re.test(h));
  const iP = idx(/protocolo/i);
  const iS = idx(/status/i);
  const iU = idx(/unidade/i);
  const iR = idx(/solicitado/i);
  return {
    linhas: Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
      const tds = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
      return {
        protocolo: iP >= 0 ? tds[iP] : null,
        solicitado: iR >= 0 ? tds[iR] : null,
        unidade: iU >= 0 ? tds[iU] : null,
        status: iS >= 0 ? tds[iS] : null,
      };
    }),
  };
});
console.log('\n--- MATRICULAS ---');
console.log(JSON.stringify(matriculas, null, 1));

await ir(page, 'responsaveis');
const resp = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const iA = ths.findIndex((h) => /alunos vinculados/i.test(h));
  const iS = ths.findIndex((h) => /situa/i.test(h));
  return {
    cabecalho: ths,
    linhas: Array.from(document.querySelectorAll('table tbody tr')).map((tr) => {
      const tds = Array.from(tr.querySelectorAll('td')).map((td) => t(td));
      return {
        alunosVinculados: iA >= 0 ? tds[iA] : null,
        situacao: iS >= 0 ? tds[iS] : null,
      };
    }),
  };
});
console.log('\n--- RESPONSAVEIS ---');
console.log(JSON.stringify(resp, null, 1));

await browser.close();
