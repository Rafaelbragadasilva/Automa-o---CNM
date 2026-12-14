import { test, expect } from './fixtures';
import { SASI } from './fixtures';
import {
  abrirAlunos,
  abrirResponsaveis,
  dadosRede,
  novoCpf,
  tagAlfabetico,
} from './helpers/rede';
import { criarAluno } from './helpers/rede-alunos';
import {
  abaAlunosVinculados,
  abrirFichaResponsavel,
  celulasResponsavel,
  criarResponsavel,
  desvincularAluno,
  linhaResponsavel,
  vincularAluno,
} from './helpers/rede-responsaveis';

/**
 * Aba **Responsáveis** (Rede educacional) — https://cnm-borba.sasi.net/provider/educacao/responsaveis
 *
 * O cadastro é um formulário de uma etapa. Depois de salvar, o diálogo vira
 * a ficha do responsável, com a aba *Alunos vinculados* — onde o vínculo é
 * criado e desfeito.
 *
 * O vínculo criado pelo formulário **não** nasce como principal: a linha
 * mostra "Tornar principal". Já o vínculo criado pelo assistente de Alunos é
 * principal desde o início.
 */

test.describe('Responsáveis', () => {
  test.setTimeout(300_000);

  test.beforeEach(async ({ page }) => {
    await abrirResponsaveis(page, SASI.base);
  });

  test('cria um responsavel e a listagem mostra o novo responsavel', async ({
    page,
  }) => {
    const tag = tagAlfabetico();
    const dados = dadosRede(tag);

    const { dados: resp, ficha } = await criarResponsavel(page, SASI.base, {
      nome: `QA AUTO Responsavel ${tag}`,
      cpf: dados.cpfResponsavel,
      telefone: dados.telefone,
      email: `qa.auto.resp.${tag.toLowerCase()}@borba.am.gov.br`,
      nascimento: '1985-03-10',
      logradouro: dados.logradouro,
      numero: dados.numero,
      cep: '69200-000',
      cidade: 'Borba',
    });

    // a ficha continua aberta sobre a listagem: fecha para ler a listagem
    await ficha.getByRole('button', { name: 'Close' }).click();
    await page.waitForTimeout(1200);

    // a listagem e paginada: busca pelo nome do responsavel
    await page.getByPlaceholder('Buscar por nome ou CPF').first().fill(resp.nome);
    await page.waitForTimeout(2200);

    const celulas = await celulasResponsavel(page, resp.nome);
    expect(celulas).toHaveLength(6);

    // RESPONSAVEL | CPF | ALUNOS VINCULADOS | TELEFONE | SITUACAO | acoes
    expect(celulas[0]).toContain(resp.nome);
    expect(celulas[1]).toMatch(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/);
    // nenhum aluno vinculado ainda
    expect(celulas[2]).toMatch(/^(—|–|-)?$/);
    // o produto exibe o telefone sem mascara
    expect(celulas[3]).toMatch(/^\d{11}$/);
    expect(celulas[4]).toBe('Ativo');

    // aba Dados da ficha
    const ficha2 = await abrirFichaResponsavel(page, resp.nome);
    await ficha2.getByRole('tab', { name: 'Dados', exact: true }).click();
    await expect(ficha2.getByText(resp.cpf, { exact: true })).toBeVisible();
    await expect(ficha2.getByText('Cadastro feito', { exact: true })).toBeVisible();
    await expect(ficha2.getByText('App SASI', { exact: true })).toBeVisible();
  });

  test('vincula um aluno ao responsavel e desfaz o vinculo', async ({ page }) => {
    const tag = tagAlfabetico();
    const dados = dadosRede(tag);

    // um aluno QA AUTO, criado pelo assistente de Alunos
    await abrirAlunos(page, SASI.base);
    const aluno = await criarAluno(page, SASI.base, {
      nome: dados.nome,
      cpf: dados.cpfAluno,
      responsavel: dados.responsavel,
      cpfResponsavel: dados.cpfResponsavel,
      telefone: dados.telefone,
      logradouro: dados.logradouro,
      numero: dados.numero,
      bairro: dados.bairro,
      cep: dados.cep,
      cidade: dados.cidade,
    });

    // um responsavel novo, pelo formulario
    await abrirResponsaveis(page, SASI.base);
    const { ficha } = await criarResponsavel(page, SASI.base, {
      nome: `QA AUTO Responsavel ${tag}`,
      cpf: novoCpf(),
      telefone: dados.telefone,
      email: `qa.auto.resp.${tag.toLowerCase()}@borba.am.gov.br`,
      logradouro: dados.logradouro,
      numero: dados.numero,
      cep: '69200-000',
      cidade: 'Borba',
    });

    // ---- vincula ----
    await abaAlunosVinculados(page, ficha);
    await vincularAluno(page, ficha, aluno.nome, {
      parentesco: 'Mãe',
      principal: true,
    });

    await expect(ficha.getByText(/1 aluno/).first()).toBeVisible();
    await expect(ficha.getByText(aluno.nome)).toBeVisible();

    // a linha do vinculo marca o responsavel como principal (o <p> da linha;
    // o <label> do formulario tem o mesmo texto)
    await expect(
      ficha.locator('p').filter({ hasText: /Responsável principal/ }).first()
    ).toBeVisible();

    // a listagem reflete o vinculo
    await ficha.getByRole('button', { name: 'Close' }).click();
    await page.waitForTimeout(1200);
    await abrirResponsaveis(page, SASI.base);
    await page.getByPlaceholder('Buscar por nome ou CPF').first().fill(
      `QA AUTO Responsavel ${tag}`
    );
    await page.waitForTimeout(2200);
    const celulas = await celulasResponsavel(page, `QA AUTO Responsavel ${tag}`);
    expect(celulas[2]).toBe('1 aluno');

    // ---- desvincula ----
    const ficha2 = await abrirFichaResponsavel(page, `QA AUTO Responsavel ${tag}`);
    await abaAlunosVinculados(page, ficha2);
    await desvincularAluno(page, ficha2, aluno.nome);

    await expect(ficha2.getByText(/0 aluno/).first()).toBeVisible();
    await expect(ficha2.getByText(/Nenhum aluno vinculado/)).toBeVisible();
  });
});
