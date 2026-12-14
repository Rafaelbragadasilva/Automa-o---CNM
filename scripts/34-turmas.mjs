/**
 * Unidades e turmas: o que existe hoje (contagens e estrutura, sem PII).
 *
 * Segue a convencao do projeto: nada de CPF/nome de aluno em disco.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

let auth = null;
page.on('request', (r) => {
  if (r.url().includes('/rest/v1/edu_turmas') || r.url().includes('/rest/v1/edu_unidades')) {
    const h = r.headers();
    auth = { apikey: h['apikey'], authorization: h['authorization'] };
  }
});

await page.goto(`${BASE}/provider/educacao/unidades`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const rest = await page.evaluate(async (a) => {
  const base = 'https://gwrklbvzuhyaslkgxoxh.supabase.co/rest/v1';
  const h = { apikey: a?.apikey, Authorization: a?.authorization, 'Content-Type': 'application/json' };
  const get = async (path) => {
    const r = await fetch(`${base}${path}`, { headers: h });
    return { status: r.status, body: await r.text() };
  };
  const unidades = await get('/edu_unidades?select=id,nome&order=nome.asc');
  const turmas = await get('/edu_turmas?select=id,nome,ano_letivo,turno,unidade_id,serie&order=id');
  const periodos = await get('/edu_periodos?select=id,tipo,ano_letivo,inicio,fim&order=ano_letivo.desc');
  const alunos = await get('/edu_alunos_v?select=situacao,unidade_id,ano_letivo,serie,turno&limit=1000');
  return { unidades, turmas, periodos, alunos };
}, auth);

const linhas = (json) => {
  try { return JSON.parse(json); } catch { return null; }
};

console.log('--- UNIDADES (id + nome) ---');
console.log(JSON.stringify(linhas(rest.unidades.body), null, 1));

console.log('\n--- TURMAS ---');
console.log(JSON.stringify(linhas(rest.turmas.body), null, 1));

console.log('\n--- PERIODOS ---');
console.log(JSON.stringify(linhas(rest.periodos.body), null, 1));

const alunos = linhas(rest.alunos.body) ?? [];
const contagem = (arr, chave) =>
  arr.reduce((acc, a) => {
    const k = String(a[chave] ?? '(null)');
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
console.log('\n--- ALUNOS: contagem por situacao / unidade / ano (sem PII) ---');
console.log(JSON.stringify({
  total: alunos.length,
  por_situacao: contagem(alunos, 'situacao'),
  por_unidade: contagem(alunos, 'unidade_id'),
  por_ano_letivo: contagem(alunos, 'ano_letivo'),
}, null, 1));

console.log('\n--- PAGINA UNIDADES: TEXTO ---');
console.log((await page.locator('body').innerText()).replace(/\n{2,}/g, '\n').slice(0, 900));

await browser.close();
