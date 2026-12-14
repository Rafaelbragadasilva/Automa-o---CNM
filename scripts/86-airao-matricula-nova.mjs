/**
 * Execução: cria UMA matrícula nova no tenant Novo Airão.
 *
 * A matrícula é a solicitação na Central (4 etapas do assistente). Este
 * script cria a solicitação e a confere na listagem; NÃO aprova — aprovação
 * ocupa vaga de verdade e é uma decisão do solicitante.
 *
 * GRAVA: 1 solicitação de matrícula + 1 pré-cadastro de aluno.
 *
 * Uso: SASI_URL=https://cnm-novo-airao.sasi.net/provider/login node scripts/86-airao-matricula-nova.mjs
 */
import { openAuthenticated } from './session.mjs';
import { UNIDADE, cpfCompleto, formatarCpf } from './airao-dados.mjs';
import { criarMatricula } from './airao-ui.mjs';

const TAG = 'AIR6';

const aluno = {
  tag: TAG,
  nome: `QA AUTO Aluno ${TAG}`,
  cpf: formatarCpf(cpfCompleto('300000006')),
  responsavel: `QA AUTO Responsavel ${TAG}`,
  cpfResponsavel: formatarCpf(cpfCompleto('400000006')),
  telefone: '(92) 900000006',
  nascimento: '2016-06-16',
  logradouro: `Rua QA AUTO ${TAG}`,
  numero: '106',
  bairro: `Bairro QA AUTO ${TAG}`,
  cep: '69200-000',
  cidade: 'Borba',
};

const { browser, page } = await openAuthenticated();

console.log('=== NOVA MATRICULA (tenant Novo Airao) ===');
console.log(`aluno: ${aluno.nome}`);
console.log(`unidade: ${UNIDADE.nome} | ${UNIDADE.serie} ${UNIDADE.turno} | ${UNIDADE.anoMatricula}`);

let protocolo = '';
try {
  const r = await criarMatricula(
    page,
    aluno,
    UNIDADE.nome,
    UNIDADE.serie,
    UNIDADE.turno,
    UNIDADE.anoMatricula
  );
  protocolo = r.protocolo;
  console.log(`  protocolo: ${protocolo}`);
} catch (e) {
  console.log(`  FALHOU: ${String(e).slice(0, 800)}`);
  await page.screenshot({ path: `qa/screenshots/86-airao-erro-matricula.png` }).catch(() => {});
}

if (protocolo) {
  // verificacao (leitura): a solicitacao aparece na Central?
  await page.goto(`${process.env.SASI_URL.replace(/\/provider\/login$/, '')}/provider/educacao/matriculas`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(3000);

  const busca = page.getByPlaceholder('Buscar por nome do aluno');
  if (await busca.count()) {
    await busca.first().fill(aluno.nome);
    await page.waitForTimeout(2500);
  }

  const linha = page.locator('table tbody tr').filter({ hasText: aluno.nome }).first();
  if (await linha.count()) {
    const texto = (await linha.innerText()).replace(/\s+/g, ' ').trim();
    console.log(`  linha na Central: ${texto.slice(0, 240)}`);
  } else {
    console.log('  (a solicitacao nao apareceu na listagem)');
  }
}

await browser.close();
