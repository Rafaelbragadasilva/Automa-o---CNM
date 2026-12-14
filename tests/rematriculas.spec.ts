import { test, expect } from './fixtures';
import { SASI } from './fixtures';
import {
  ANO_SEGUINTE,
  criarAlunoMatriculado,
  garantirTurma,
  type AlunoMatriculado,
} from './helpers/alunos';
import {
  abrirProtocolo,
  abrirRematriculas,
  aprovarRematricula,
  camposPendentes,
  conferirCampos,
  criarRematricula,
  enviarRematricula,
  linhaRematricula,
  painelDoProtocolo,
  rejeitarRematricula,
  validarDocumentos,
} from './helpers/rematriculas';
import { filtrarPorStatus, textoPaginacao, totalDeLinhas } from './helpers/listas';
import { abrirTransferencias, enviarTransferencia } from './helpers/transferencias';

/**
 * Automacoes da aba **Rematriculas** da Central de Matriculas
 * (Cidade na Mão - Borba).
 *
 * Ambiente: https://cnm-borba.sasi.net/provider/educacao/rematriculas
 *
 * O assistente de rematrícula só existe para aluno já matriculado: os
 * testes criam e aprovam uma matrícula "QA AUTO" antes de abrir o pedido.
 * A rematrícula exige uma turma da série do aluno no ano letivo seguinte;
 * o helper `garantirTurma` cria essa turma quando ela não existe.
 *
 * Todos os registros carregam o prefixo "QA AUTO" para a limpeza posterior.
 */

test.describe('Rematrículas', () => {
  // cada teste cria o proprio aluno: o ambiente e compartilhado e o produto
  // recusa um segundo pedido em aberto para o mesmo aluno
  test.setTimeout(300_000);

  test.beforeEach(async ({ page }) => {
    await abrirRematriculas(page, SASI.base);
  });

  /** Aluno matriculado + turma do ano seguinte pronta para a rematrícula. */
  async function prepararAluno(
    page: import('@playwright/test').Page,
    tag: string
  ): Promise<AlunoMatriculado> {
    const aluno = await criarAlunoMatriculado(page, SASI.base, tag);
    await garantirTurma(
      page,
      SASI.base,
      aluno.unidade,
      aluno.serie,
      aluno.turno,
      ANO_SEGUINTE
    );
    await abrirRematriculas(page, SASI.base);
    return aluno;
  }

  test('cria uma rematrícula para aluno já matriculado', async ({ page }) => {
    const aluno = await prepararAluno(page, 'REMAT');

    const protocolo = await criarRematricula(page, aluno.nome);

    // protocolo no formato AAAA-NNNNNN
    expect(protocolo).toMatch(/^\d{4}-\d{6}$/);

    // a rematrícula aparece na listagem com o status inicial
    const linha = linhaRematricula(page, aluno.nome);
    await expect(linha).toBeVisible({ timeout: 20000 });
    await expect(linha).toContainText(protocolo);
    await expect(linha).toContainText('Em análise');
    await expect(linha).toContainText(aluno.responsavel);

    // o painel traz o bloco de renovação: unidade, ano letivo e séries
    const painel = await abrirProtocolo(page, aluno.nome);
    await expect(painel.getByText('Renovação de matrícula')).toBeVisible();
    // "2027" aparece no ano letivo (dd) e dentro dos rótulos das séries:
    // o assertion precisa mirar o valor do ano, não qualquer texto
    await expect(
      painel.getByRole('definition').filter({ hasText: ANO_SEGUINTE }).first()
    ).toBeVisible();
    await expect(painel.getByText(aluno.serie, { exact: true }).first()).toBeVisible();
    await expect(painel.getByText('Série em 2026')).toBeVisible();
    await expect(painel.getByText('Série pretendida em 2027')).toBeVisible();
  });

  test('a conferência da rematrícula tem os dois gates', async ({ page }) => {
    const aluno = await prepararAluno(page, 'GATES');

    await criarRematricula(page, aluno.nome);
    const painel = await abrirProtocolo(page, aluno.nome);

    // os 11 campos conferiveis (o painel renderiza os botoes aos poucos)
    await expect
      .poll(async () => (await camposPendentes(painel)).length, {
        timeout: 20000,
        message: 'o painel nao renderizou os campos conferiveis',
      })
      .toBeGreaterThan(0);

    // sem conferir, a aprovação está travada
    const aprovar = painel
      .getByRole('button', { name: 'Aprovar rematrícula' })
      .first();
    await expect(aprovar).toBeDisabled();

    await conferirCampos(page, painel);

    // campos conferidos, documentos pendentes: ainda travada
    await expect(aprovar).toBeDisabled();

    await validarDocumentos(page, painel);

    // com os dois gates cumpridos, a aprovação libera
    await expect(aprovar).toBeEnabled({ timeout: 15000 });
  });

  test('cria e aprova uma rematrícula', async ({ page }) => {
    const aluno = await prepararAluno(page, 'APPROVE');

    const protocolo = await criarRematricula(page, aluno.nome);
    const painel = await abrirProtocolo(page, aluno.nome);

    await conferirCampos(page, painel);
    await validarDocumentos(page, painel);

    const toast = await aprovarRematricula(page);
    expect(toast).toContain(protocolo);
    expect(toast).toMatch(/aprovada/i);

    // a listagem passa a mostrar o status aprovado
    const linha = linhaRematricula(page, aluno.nome);
    await expect(linha).toContainText('Aprovada', { timeout: 20000 });
  });

  test('cria e rejeita uma rematrícula com motivo', async ({ page }) => {
    const aluno = await prepararAluno(page, 'REJECT');

    const protocolo = await criarRematricula(page, aluno.nome);
    const painel = await abrirProtocolo(page, aluno.nome);

    await conferirCampos(page, painel);
    await validarDocumentos(page, painel);

    const motivo = 'Rejeicao automatizada de teste QA AUTO.';
    const toast = await rejeitarRematricula(page, motivo);

    expect(toast).toContain(protocolo);
    expect(toast).toMatch(/rejeitado/i);

    const linha = linhaRematricula(page, aluno.nome);
    await expect(linha).toContainText('Rejeitada', { timeout: 20000 });

    // o motivo fica no histórico do protocolo
    await painel.getByRole('tab', { name: 'Histórico' }).click();
    await page.waitForTimeout(800);
    await expect(painel.getByText(/Histórico do protocolo/i)).toBeVisible();
  });

  test('recusa um segundo pedido em aberto para o mesmo aluno', async ({
    page,
  }) => {
    const aluno = await prepararAluno(page, 'UNIQUE');

    await criarRematricula(page, aluno.nome);

    // mesmo tipo: o produto recusa no proprio dialogo
    const segunda = await enviarRematricula(page, aluno.nome);

    expect(segunda.bloqueado).toBe(true);
    expect(segunda.alerta).toMatch(
      /já existe uma solicitação em aberto deste tipo/i
    );
  });

  test('recusa uma transferência quando o aluno já tem rematrícula aberta', async ({
    page,
  }) => {
    const aluno = await prepararAluno(page, 'CROSS');

    const protocolo = await criarRematricula(page, aluno.nome);

    // tipo diferente: o produto recusa com o protocolo do pedido aberto
    await abrirTransferencias(page, SASI.base);
    const transferencia = await enviarTransferencia(page, aluno.nome);

    expect(transferencia.bloqueado).toBe(true);
    expect(transferencia.toast).toMatch(/já tem um pedido em aberto/i);
    expect(transferencia.toast).toContain(protocolo);
  });
});

/**
 * Regressoes do teste exploratorio
 * (qa/exploratorio/educacao/relatorio-borba.md).
 *
 * A lista de rematrículas deixou de estar vazia quando a automação passou
 * a gravar pedidos; a regressão usa o filtro de status para chegar no
 * mesmo estado (sem registros) sem depender do volume de dados.
 */
test.describe('Regressões da aba Rematrículas', () => {
  test.setTimeout(120_000);

  test.beforeEach(async ({ page }) => {
    await abrirRematriculas(page, SASI.base);
  });

  test.fail(
    'BOR-EXP-001: lista vazia nao deve exibir "1 de 1"',
    async ({ page }) => {
      // "Cancelada" nao ocorre na aba: o filtro leva a uma lista sem registros
      await filtrarPorStatus(page, 'Cancelada');

      await expect(page.getByRole('button', { name: 'Nova rematrícula' })).toBeVisible();
      expect(await totalDeLinhas(page)).toBe(0);

      const texto = await textoPaginacao(page);

      // hoje o produto mostra "1 de 1" mesmo sem registros
      expect(texto).not.toMatch(/\b1\s+de\s+1\b/);
    }
  );
});
