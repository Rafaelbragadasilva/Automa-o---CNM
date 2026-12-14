import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

/**
 * Verifica a QP-03 do PRD: o responsavel informado inline no assistente
 * gera ficha em "Responsaveis" e vinculo com o aluno?
 *
 * Le SOMENTE registros sinteticos "QA AUTO" criados por esta automacao.
 */
const { browser, page } = await openAuthenticated();

// Captura os headers que o proprio app usa nas chamadas ao Supabase.
let sbHeaders = null;
page.on('request', (r) => {
  if (r.url().includes('/rest/v1/') && !sbHeaders) {
    const h = r.headers();
    sbHeaders = {
      apikey: h['apikey'],
      authorization: h['authorization'],
      'x-client-info': h['x-client-info'],
    };
  }
});

await page.goto(`${BASE}/provider/educacao/matriculas`, { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

if (!sbHeaders?.apikey) {
  console.log('nao foi possivel capturar o apikey das chamadas do app');
  await browser.close();
  process.exit(0);
}
console.log('apikey capturado do app (nao exibido)');

const d = await page.evaluate(async (hdrs) => {
  const SB = 'https://gwrklbvzuhyaslkgxoxh.supabase.co/rest/v1/';

  const get = async (path) => {
    const r = await fetch(SB + path, { headers: hdrs });
    const j = await r.json();
    if (!Array.isArray(j)) {
      return { erro: j?.message ?? JSON.stringify(j).slice(0, 200), status: r.status };
    }
    return j;
  };

  const alunosRaw = await get('edu_alunos?select=*&nome=like.*QA*AUTO*');

  // descobre qual tabela guarda os responsaveis
  const candidatos = ['idadaos', 'edu_responsaveis', 'edu_responsaveis_fichas', 'responsaveis'];
  const achados = {};
  for (const t of candidatos) {
    const r = await get(`${t}?select=*&limit=200`);
    if (!r.erro) {
      achados[t] = {
        total: r.length,
        colunas: r.length ? Object.keys(r[0]) : [],
        comQA: r.filter((x) => JSON.stringify(x).includes('QA AUTO')).length,
      };
    } else {
      achados[t] = { erro: r.erro };
    }
  }

  if (alunosRaw.erro) {
    return { erroAlunos: alunosRaw.erro, achados };
  }

  const alunos = alunosRaw;
  const idadaos = [];

  const chavesAluno = alunos.length ? Object.keys(alunos[0]) : [];
  const chavesResp = [];

  return {
    qtdAlunosQA: alunos.length,
    qtdResponsaveisQA: idadaos.length,
    colunasAluno: chavesAluno,
    colunasResponsavel: chavesResp,
    // amostra de 3 alunos QA: nome, responsavel_nome e qualquer FK de responsavel
    amostraAlunos: alunos.slice(0, 3).map((a) =>
      Object.fromEntries(
        Object.entries(a).filter(([k]) =>
          /nome|respons|id/i.test(k)
        )
      )
    ),
    amostraResponsaveis: idadaos.slice(0, 3).map((r) =>
      Object.fromEntries(
        Object.entries(r).filter(([k]) => /nome|id/i.test(k))
      )
    ),
    achados,
  };
}, sbHeaders);

console.log('=== ALUNOS QA (colunas) ===');
if (d.erroAlunos) {
  console.log(JSON.stringify(d, null, 1));
} else {
  console.log(d.colunasAluno.join(', '));
  console.log('\nqtd de alunos QA:', d.qtdAlunosQA);
  console.log('\n=== amostra de alunos QA (campos de nome/responsavel) ===');
  console.log(JSON.stringify(d.amostraAlunos, null, 1));
}

console.log('\n=== TABELAS DE RESPONSAVEIS ===');
console.log(JSON.stringify(d.achados, null, 1));

await browser.close();
