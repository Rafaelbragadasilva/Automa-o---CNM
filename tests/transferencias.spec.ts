import { test, expect } from './fixtures';
import { SASI } from './fixtures';
import { criarAlunoMatriculado, type AlunoMatriculado } from './helpers/alunos';
import {
  abrirProtocolo,
  abrirTransferencias,
  criarTransferencia,
  enviarTransferencia,
  linhaTransferencia,
} from './helpers/transferencias';
import { filtrarPorStatus, textoPaginacao, totalDeLinhas } from './helpers/listas';

/**
 * Automacoes da aba **Transferencias** da Central de Matriculas
 * (Cidade na Mão - Borba).
 *
 * Ambiente: https://cnm-borba.sasi.net/provider/educacao/transferencias
 *
 * Como na rematrícula, o assistente só existe para aluno já cadastrado:
 * os testes criam e aprovam uma matrícula "QA AUTO" antes de abrir o pedido.
 * A transferência exige unidade de destino, turma na unidade de destino e
 * motivo.
 */

test.describe('Transferências', () => {
  test.setTimeout(300_000);

  test.beforeEach(async ({ page }) => {
    await abrirTransferencias(page, SASI.base);
  });

  async function prepararAluno(
    page: import('@playwright/test').Page,
    tag: string
  ): Promise<AlunoMatriculado> {
    const aluno = await criarAlunoMatriculado(page, SASI.base, tag);
    await abrirTransferencias(page, SASI.base);
    return aluno;
  }

  test('cria uma transferência para aluno cadastrado', async ({ page }) => {
    const aluno = await prepararAluno(page, 'TRANSF');

    const protocolo = await criarTransferencia(page, aluno.nome, {
      observacao: 'QA AUTO — transferencia automatizada.',
    });

    expect(protocolo).toMatch(/^\d{4}-\d{6}$/);

    // a transferencia aparece na listagem com o status inicial
    const linha = linhaTransferencia(page, aluno.nome);
    await expect(linha).toBeVisible({ timeout: 20000 });
    await expect(linha).toContainText(protocolo);
    await expect(linha).toContainText('Em análise');
    await expect(linha).toContainText(aluno.responsavel);

    // o painel traz o bloco da transferencia: origem, destino e serie
    const painel = await abrirProtocolo(page, aluno.nome);
    await expect(painel.getByText('Transferência', { exact: true })).toBeVisible();
    await expect(
      painel.getByText('Unidade de origem', { exact: true })
    ).toBeVisible();
    await expect(
      painel.getByText('Unidade de destino', { exact: true })
    ).toBeVisible();
    await expect(painel.getByText(aluno.unidade, { exact: true })).toBeVisible();
  });

  test('recusa um segundo pedido em aberto para o mesmo aluno', async ({
    page,
  }) => {
    const aluno = await prepararAluno(page, 'TRANSFUNIQ');

    await criarTransferencia(page, aluno.nome);

    // mesmo tipo: o produto recusa no proprio dialogo
    const segunda = await enviarTransferencia(page, aluno.nome);

    expect(segunda.bloqueado).toBe(true);
    expect(segunda.alerta).toMatch(
      /já existe uma solicitação em aberto deste tipo/i
    );
  });
});

/**
 * Regressoes do teste exploratorio
 * (qa/exploratorio/educacao/relatorio-borba.md).
 */
test.describe('Regressões da aba Transferências', () => {
  test.setTimeout(120_000);

  test.beforeEach(async ({ page }) => {
    await abrirTransferencias(page, SASI.base);
  });

  test.fail(
    'BOR-EXP-001: lista vazia nao deve exibir "1 de 1"',
    async ({ page }) => {
      // "Cancelada" nao ocorre na aba: o filtro leva a uma lista sem registros
      await filtrarPorStatus(page, 'Cancelada');

      await expect(
        page.getByRole('button', { name: 'Nova transferência' })
      ).toBeVisible();
      expect(await totalDeLinhas(page)).toBe(0);

      const texto = await textoPaginacao(page);

      // hoje o produto mostra "1 de 1" mesmo sem registros
      expect(texto).not.toMatch(/\b1\s+de\s+1\b/);
    }
  );
});
