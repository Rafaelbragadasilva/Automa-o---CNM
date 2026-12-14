import { expect, type Locator, type Page } from '@playwright/test';
import { abrirAba } from '../fixtures';
import { abrirAssistente, lerResultadoEnvio, localizarAluno, type ResultadoEnvio } from './wizard';

/**
 * Aba **Transferências** da Central de Matrículas.
 *
 * Assistente de 3 etapas: Aluno (localizar o aluno já cadastrado) →
 * Transferência (unidade de destino, turma de destino, motivo, observação) →
 * Confirmação. O painel do protocolo é o mesmo das matrículas.
 */

export const TRANSFERENCIAS_PATH = '/provider/educacao/transferencias';

export async function abrirTransferencias(page: Page, base: string): Promise<void> {
  await abrirAba(
    page,
    base,
    TRANSFERENCIAS_PATH,
    page.getByRole('button', { name: 'Nova transferência' })
  );
}

/** Linha da listagem de transferências de um aluno. */
export function linhaTransferencia(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

export interface OpcoesTransferencia {
  /** Unidade de destino escolhida (vazio = primeira disponivel). */
  unidadeDestino?: string;
  /** Motivo escolhido (vazio = primeiro disponivel). */
  motivo?: string;
  observacao?: string;
}

/**
 * Envia uma transferencia e devolve o texto do toast, seja ele de sucesso
 * ("Transferência registrada. Protocolo ...") ou de recusa do produto
 * ("Este aluno já tem um pedido em aberto (protocolo ...)").
 */
export async function enviarTransferencia(
  page: Page,
  nomeAluno: string,
  opcoes: OpcoesTransferencia = {}
): Promise<ResultadoEnvio> {
  const dlg = await abrirAssistente(page, 'Nova transferência');

  // ---- Etapa 1: aluno ----
  await localizarAluno(page, dlg, nomeAluno);
  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1200);

  // ---- Etapa 2: destino ----
  // a ordem dos comboboxes e: unidade de destino, turma de destino, motivo
  const unidadeDestino = dlg.locator('[role="combobox"]').nth(0);
  const turmaDestino = dlg.locator('[role="combobox"]').nth(1);
  const motivo = dlg.locator('[role="combobox"]').nth(2);

  await expect(unidadeDestino).toBeVisible({ timeout: 15000 });

  await unidadeDestino.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const unidades = await page.locator('[role="option"]').allInnerTexts();
  const destino =
    opcoes.unidadeDestino && unidades.includes(opcoes.unidadeDestino)
      ? opcoes.unidadeDestino
      : unidades[0];
  if (!destino) {
    throw new Error(`Nenhuma unidade de destino disponivel. Opcoes: ${unidades.join(' | ')}`);
  }
  await page.locator('[role="option"]').filter({ hasText: destino }).first().click();
  await page.waitForTimeout(1200);

  // a turma do destino so habilita depois de escolhida a unidade
  await expect(turmaDestino).toBeEnabled({ timeout: 15000 });
  await turmaDestino.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const turmas = await page.locator('[role="option"]').allInnerTexts();
  if (!turmas.length) {
    throw new Error(
      `A unidade de destino "${destino}" nao tem turma cadastrada. ` +
        'Cadastre uma em Rede educacional > Unidades.'
    );
  }
  await page.locator('[role="option"]').first().click();
  await page.waitForTimeout(500);

  await motivo.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const motivos = await page.locator('[role="option"]').allInnerTexts();
  const motivoEscolhido =
    opcoes.motivo && motivos.includes(opcoes.motivo) ? opcoes.motivo : motivos[0];
  if (!motivoEscolhido) {
    throw new Error(`Nenhum motivo disponivel. Opcoes: ${motivos.join(' | ')}`);
  }
  await page.locator('[role="option"]').filter({ hasText: motivoEscolhido }).first().click();
  await page.waitForTimeout(500);

  if (opcoes.observacao) {
    await dlg.getByLabel('Observação').fill(opcoes.observacao);
  }

  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1200);

  // ---- Etapa 3: confirmacao ----
  const enviar = dlg.getByRole('button', { name: 'Enviar transferência' });
  await expect(enviar).toBeVisible();
  await enviar.click();

  // o produto pode recusar o pedido (alerta no dialogo ou toast)
  return await lerResultadoEnvio(page);
}

/**
 * Cria uma transferencia para um aluno ja cadastrado.
 * Devolve o protocolo gerado.
 */
export async function criarTransferencia(
  page: Page,
  nomeAluno: string,
  opcoes: OpcoesTransferencia = {}
): Promise<string> {
  const resultado = await enviarTransferencia(page, nomeAluno, opcoes);

  if (resultado.bloqueado || !resultado.protocolo) {
    throw new Error(
      `Transferência não registrada: ${resultado.toast} ${resultado.alerta}`.trim()
    );
  }

  await expect(
    page.locator('[role="dialog"]').filter({ hasText: 'Nova transferência' })
  ).toBeHidden({ timeout: 15000 });

  return resultado.protocolo;
}

/** Painel de conferencia do protocolo de transferencia. */
export function painelDoProtocolo(page: Page): Locator {
  return page
    .locator('[role="dialog"]')
    .filter({ hasText: 'Dados e conferência' })
    .first();
}

/** Abre o protocolo de um aluno a partir da listagem. */
export async function abrirProtocolo(page: Page, nome: string): Promise<Locator> {
  const linha = linhaTransferencia(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.click();

  const painel = painelDoProtocolo(page);
  await expect(painel).toBeVisible({ timeout: 20000 });
  return painel;
}
