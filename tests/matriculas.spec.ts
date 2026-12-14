import { test, expect } from './fixtures';
import { SASI, CENTRAL } from './fixtures';
import {
  QA_TAG,
  abrirCentral,
  abrirSolicitacao,
  aprovarMatricula,
  conferirTodosOsCampos,
  criarSolicitacao,
  dadosSinteticos,
  linhaSolicitacao,
  rejeitarSolicitacao,
  validarTodosOsDocumentos,
} from './helpers/matriculas';

/**
 * Automacoes da Central de Matriculas (Cidade na Mão - Borba).
 *
 * Ambiente: https://cnm-borba.sasi.net/provider/educacao/matriculas
 *
 * Os testes gravam de verdade no ambiente (criam, aprovam e rejeitam
 * protocolos). Todos os registros criados carregam o prefixo "QA AUTO"
 * para facilitar a identificacao e a limpeza posterior.
 */

test.describe('Central de Matriculas', () => {
  test.beforeEach(async ({ sasi, page }) => {
    await abrirCentral(page, SASI.base);
  });

  test('cria uma solicitacao de matricula e gera o protocolo', async ({
    sasi,
    page,
  }) => {
    const dados = dadosSinteticos('CREATE');
    const protocolo = await criarSolicitacao(page, dados);

    // protocolo no formato AAAA-NNNNNN
    expect(protocolo).toMatch(/^\d{4}-\d{6}$/);

    // a solicitacao aparece na listagem com o status inicial
    const linha = linhaSolicitacao(page, dados.nome);
    await expect(linha).toBeVisible();
    await expect(linha).toContainText(protocolo);
    await expect(linha).toContainText('Em análise');
    await expect(linha).toContainText(dados.responsavel);
  });

  test('cria e aprova uma matricula', async ({ sasi, page }) => {
    const dados = dadosSinteticos('APPROVE');
    const protocolo = await criarSolicitacao(page, dados);

    await abrirSolicitacao(page, dados.nome);

    // a aba de conferencia abre com os pendentes
    const abaConferencia = page.getByRole('tab', { name: 'Dados e conferência' });
    await expect(abaConferencia).toBeVisible();

    // "Aprovar" naso deve estar liberado antes da conferencia
    const aprovar = page.getByRole('button', { name: 'Aprovar matrícula' }).first();
    await expect(aprovar).toBeDisabled();

    await conferirTodosOsCampos(page);

    // mesmo com os 11 campos conferidos, os documentos pendentes seguram a aprovacao
    await expect(aprovar).toBeDisabled();

    await validarTodosOsDocumentos(page);

    // com campos conferidos e documentos validados, a aprovacao e liberada
    await expect(aprovar).toBeEnabled();

    const toast = await aprovarMatricula(page);
    expect(toast).toContain(protocolo);
    expect(toast).toMatch(/aprovada/i);

    // a listagem passa a mostrar o status aprovado
    const linha = linhaSolicitacao(page, dados.nome);
    await expect(linha).toContainText('Aprovada');
  });

  test('cria e rejeita uma matricula com motivo', async ({ sasi, page }) => {
    const dados = dadosSinteticos('REJECT');
    const protocolo = await criarSolicitacao(page, dados);

    await abrirSolicitacao(page, dados.nome);

    const motivo = `Rejeicao automatizada de teste QA ${QA_TAG}.`;
    const toast = await rejeitarSolicitacao(page, motivo);

    expect(toast).toContain(protocolo);
    expect(toast).toMatch(/rejeitado/i);

    const linha = linhaSolicitacao(page, dados.nome);
    await expect(linha).toContainText('Rejeitada');
  });

  test('o historico do protocolo registra a solicitacao', async ({
    sasi,
    page,
  }) => {
    const dados = dadosSinteticos('HIST');
    await criarSolicitacao(page, dados);

    await abrirSolicitacao(page, dados.nome);

    await page.getByRole('tab', { name: 'Histórico' }).click();

    const dialogo = page.locator('[role="dialog"]').last();
    await expect(dialogo.getByText(/Histórico do protocolo/i)).toBeVisible();
    await expect(dialogo.getByText(/Solicitação registrada pelo console/i)).toBeVisible();
  });
});

/**
 * Regressoes dos achados do teste exploratorio
 * (qa/exploratorio/educacao/relatorio-borba.md).
 *
 * Ambas estao marcadas com test.fail(): o defeito existe hoje, entao o teste
 * precisa falhar para passar. Quando o time corrigir o produto, o teste fica
 * vermelho e exige a remocao da marcacao.
 */
test.describe('Regressoes do relatorio exploratorio', () => {
  test.beforeEach(async ({ sasi, page }) => {
    await abrirCentral(page, SASI.base);
  });

  test.fail(
    'BOR-EXP-001: lista vazia nao deve exibir "1 de 1"',
    async ({ sasi, page }) => {
      await page.goto(`${SASI.base}/provider/educacao/rematriculas`, {
        waitUntil: 'domcontentloaded',
      });
      await page.waitForLoadState('networkidle').catch(() => undefined);

      const corpo = page.locator('body');
      await expect(corpo).toContainText('Nenhuma rematrícula em análise.');

      // Snapshot explicito: `not.toContainText` e' uma assercao negativa e
      // passaria instantaneamente no estado inicial, antes da tabela renderizar.
      // O innerText vem com quebras de linha entre "1" e "de 1", por isso o
      // regex tolera whitespace em vez de comparar a string crua.
      const texto = await corpo.innerText();
      // hoje o produto mostra "1 de 1" mesmo sem registros
      expect(texto).not.toMatch(/1\s+de\s+1/);
    }
  );

  test.fail(
    'BOR-EXP-002: data de nascimento deve sair em dd/mm/aaaa',
    async ({ sasi, page }) => {
      const dados = dadosSinteticos('DATE');
      await criarSolicitacao(page, dados);
      await abrirSolicitacao(page, dados.nome);

      const dialogo = page.locator('[role="dialog"]').last();
      const texto = await dialogo.innerText();

      // hoje o produto mostra a data em ISO (AAAA-MM-DD)
      expect(texto).not.toMatch(/\d{4}-\d{2}-\d{2}/);
      expect(texto).toMatch(/\d{2}\/\d{2}\/\d{4}/);
    }
  );
});
