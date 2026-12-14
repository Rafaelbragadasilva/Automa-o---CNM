import { test, expect } from './fixtures';
import { SASI } from './fixtures';
import {
  abrirAlunos,
  abrirResponsaveis,
  dadosRede,
  tagAlfabetico,
} from './helpers/rede';
import {
  abrirFichaAluno,
  criarAluno,
  filtrarAlunos,
  linhaAluno,
} from './helpers/rede-alunos';
import {
  abaAlunosVinculados,
  abrirFichaResponsavel,
  linhaResponsavel,
} from './helpers/rede-responsaveis';

/**
 * Aba **Alunos** (Rede educacional) — https://cnm-borba.sasi.net/provider/educacao/alunos
 *
 * O cadastro é um assistente de 5 etapas (Pessoal, Responsável, Endereço,
 * Matrícula, Benefícios). Ele grava de verdade e, ao concluir, **abre um
 * pedido de matrícula na Central** — o aluno nasce como "Pré-cadastro" e a
 * vaga só é ocupada quando o pedido for aprovado.
 *
 * Diferente do assistente da Central de Matrículas, este cria a ficha do
 * responsável em *Responsáveis* e o vincula ao aluno como responsável
 * principal. É a diferença de comportamento que a suíte documenta.
 */

test.describe('Alunos', () => {
  test.setTimeout(300_000);

  test.beforeEach(async ({ page }) => {
    await abrirAlunos(page, SASI.base);
  });

  /** Cadastra um aluno QA AUTO pelo assistente. */
  async function criarAlunoQA(page: import('@playwright/test').Page, tag: string) {
    const dados = dadosRede(tag);
    return criarAluno(page, SASI.base, {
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
  }

  test('cria um aluno e a listagem e a ficha mostram o pre-cadastro', async ({
    page,
  }) => {
    const aluno = await criarAlunoQA(page, tagAlfabetico());

    // o pedido de matricula foi aberto na Central
    expect(aluno.protocolo).toMatch(/^\d{4}-\d{6}$/);

    // a listagem tem 20 registros por pagina: o aluno novo so aparece
    // depois da busca pelo nome
    await page.getByPlaceholder('Buscar por nome do aluno').first().fill(aluno.nome);
    await page.waitForTimeout(2200);

    const linha = linhaAluno(page, aluno.nome);
    await expect(linha).toBeVisible({ timeout: 20000 });

    // matricula no formato AAAA.NNNNN e situacao de pre-cadastro
    await expect(linha).toContainText(/\d{4}\.\d{5}/);
    await expect(linha).toContainText('Pré-cadastro');
    await expect(linha).not.toContainText('Matriculado');

    // a ficha do aluno
    const ficha = await abrirFichaAluno(page, aluno.nome);
    await expect(ficha.getByText(aluno.nome).first()).toBeVisible();
    await expect(ficha.getByText('Pré-cadastro').first()).toBeVisible();
    await expect(ficha.getByText('Matrícula', { exact: true })).toBeVisible();
    await expect(ficha.getByText('CPF', { exact: true })).toBeVisible();
    await expect(ficha.getByText('Situação', { exact: true })).toBeVisible();
  });

  test('o cadastro do aluno cria a ficha do responsavel com o vinculo principal', async ({
    page,
  }) => {
    const aluno = await criarAlunoQA(page, tagAlfabetico());

    await abrirResponsaveis(page, SASI.base);
    await page.getByPlaceholder('Buscar por nome ou CPF').first().fill(aluno.responsavel);
    await page.waitForTimeout(2200);

    const linha = linhaResponsavel(page, aluno.responsavel);
    await expect(linha).toBeVisible({ timeout: 20000 });
    await expect(linha).toContainText('1 aluno');

    const ficha = await abrirFichaResponsavel(page, aluno.responsavel);
    await abaAlunosVinculados(page, ficha);

    // o aluno aparece vinculado e como responsavel principal (o <p> da linha
    // do vinculo; o <label> do formulario tem o mesmo texto)
    await expect(ficha.getByText(aluno.nome)).toBeVisible();
    await expect(
      ficha.locator('p').filter({ hasText: /Responsável principal/ }).first()
    ).toBeVisible();
  });

  test('a busca por nome encontra o aluno e o filtro por unidade restringe a listagem', async ({
    page,
  }) => {
    const aluno = await criarAlunoQA(page, tagAlfabetico());

    // ---- busca ----
    await page.getByPlaceholder('Buscar por nome do aluno').first().fill(aluno.nome);
    await page.waitForTimeout(2200);
    await expect(linhaAluno(page, aluno.nome)).toHaveCount(1);

    await page.getByPlaceholder('Buscar por nome do aluno').first().fill('');
    await page.waitForTimeout(1800);

    // ---- filtro por unidade ----
    await filtrarAlunos(page, { unidade: 'EMEF Rio Madeira' });

    const unidades = await page.locator('table tbody tr').evaluateAll((linhas) =>
      linhas.map((tr) => {
        const tds = tr.querySelectorAll('td');
        return ((tds[2]?.textContent ?? '') as string).trim();
      })
    );

    // toda linha do filtro pertence a unidade escolhida
    expect(unidades.length).toBeGreaterThan(0);
    expect(unidades.every((u) => u === 'EMEF Rio Madeira')).toBe(true);

    // o pre-cadastro do QA AUTO nao entra: ele ainda nao tem turma
    await expect(linhaAluno(page, aluno.nome)).toHaveCount(0);
  });
});
