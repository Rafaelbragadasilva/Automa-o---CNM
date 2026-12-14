import { expect, type Locator, type Page } from '@playwright/test';
import { abrirAba } from '../fixtures';
import { DOCUMENTOS, ultimoDialogo } from './matriculas';
import { abrirAssistente, escolherOpcao, lerResultadoEnvio, localizarAluno, type ResultadoEnvio } from './wizard';

/**
 * Aba **Rematrículas** da Central de Matrículas.
 *
 * Assistente de 3 etapas: Aluno (localizar o aluno já matriculado) →
 * Ano letivo (turma do próximo ano) → Confirmação.
 * O protocolo gerado abre no mesmo painel de conferência das matrículas,
 * com os gates de 11 campos e 4 documentos.
 */

export const REMATRICULAS_PATH = '/provider/educacao/rematriculas';

export async function abrirRematriculas(page: Page, base: string): Promise<void> {
  await abrirAba(
    page,
    base,
    REMATRICULAS_PATH,
    page.getByRole('button', { name: 'Nova rematrícula' })
  );
}

/** Linha da listagem de rematrículas de um aluno. */
export function linhaRematricula(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

/**
 * Envia uma rematrícula e devolve o texto do toast, seja ele de sucesso
 * ("Rematrícula registrada. Protocolo ...") ou de recusa do produto
 * ("Este aluno já tem um pedido em aberto (protocolo ...)").
 */
export async function enviarRematricula(
  page: Page,
  nomeAluno: string
): Promise<ResultadoEnvio> {
  const dlg = await abrirAssistente(page, 'Nova rematrícula');

  // ---- Etapa 1: aluno ----
  await localizarAluno(page, dlg, nomeAluno);
  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1200);

  // ---- Etapa 2: ano letivo ----
  // o combobox só habilita se a unidade do aluno tiver turma no proximo ano
  const turma = dlg.locator('[role="combobox"]').first();
  await expect(turma).toBeVisible({ timeout: 15000 });
  if ((await turma.getAttribute('aria-disabled')) === 'true') {
    const texto = await dlg.innerText();
    throw new Error(
      `A unidade do aluno nao tem turma no proximo ano letivo.\n${texto}`
    );
  }

  await turma.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page.locator('[role="option"]').first().click();
  await page.waitForTimeout(500);

  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1200);

  // ---- Etapa 3: confirmacao ----
  const confirmar = dlg.getByRole('button', { name: 'Confirmar rematrícula' });
  await expect(confirmar).toBeVisible();
  await confirmar.click();

  // o produto pode recusar o pedido (alerta no dialogo ou toast)
  const resultado = await lerResultadoEnvio(page);
  return resultado;
}

/**
 * Cria uma rematrícula para um aluno já matriculado.
 * Devolve o protocolo gerado.
 */
export async function criarRematricula(
  page: Page,
  nomeAluno: string
): Promise<string> {
  const resultado = await enviarRematricula(page, nomeAluno);

  if (resultado.bloqueado || !resultado.protocolo) {
    throw new Error(
      `Rematrícula nao registrada: ${resultado.toast} ${resultado.alerta}`.trim()
    );
  }

  await expect(
    page.locator('[role="dialog"]').filter({ hasText: 'Nova rematrícula' })
  ).toBeHidden({ timeout: 15000 });

  return resultado.protocolo;
}

/**
 * Abre o painel de conference do protocolo.
 *
 * O painel e um dialogo com as abas "Dados e conferencia" e "Historico";
 * o visualizador de documento mora no mesmo dialogo.
 */
export function painelDoProtocolo(page: Page): Locator {
  return page
    .locator('[role="dialog"]')
    .filter({ hasText: 'Dados e conferência' })
    .first();
}

/** Abre o protocolo de um aluno a partir da listagem. */
export async function abrirProtocolo(page: Page, nome: string): Promise<Locator> {
  const linha = linhaRematricula(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.click();

  const painel = painelDoProtocolo(page);
  await expect(painel).toBeVisible({ timeout: 20000 });
  return painel;
}

/** Campos conferiveis do painel (11 na rematrícula). */
export async function camposPendentes(painel: Locator): Promise<string[]> {
  return painel.evaluate((root) =>
    Array.from(root.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .filter((b) => !(b as HTMLButtonElement).disabled)
      .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
  );
}

/** Confere todos os campos que faltam. */
export async function conferirCampos(
  page: Page,
  painel: Locator,
  maxRodadas = 5
): Promise<void> {
  for (let rodada = 1; rodada <= maxRodadas; rodada++) {
    const pendentes = await camposPendentes(painel);
    if (!pendentes.length) break;

    for (const campo of pendentes) {
      const btn = painel.locator(`button[aria-label="Conferir campo ${campo}"]`);
      if (await btn.count()) {
        await btn.first().click();
        await page.waitForTimeout(250);
      }
    }
    await page.waitForTimeout(400);
  }

  const restantes = await camposPendentes(painel);
  expect(restantes, `campos nao conferidos: ${restantes.join(', ')}`).toEqual([]);
}

/**
 * Valida os 4 documentos do painel.
 *
 * As abas de documento e o botao "Validar documento" ficam dentro do
 * painel de detalhe; os nomes das abas repetem nomes de campo
 * ("Certidao de nascimento"), entao o casamento e exato.
 */
export async function validarDocumentos(page: Page, painel: Locator): Promise<void> {
  for (const nome of DOCUMENTOS) {
    const aba = painel.getByRole('button', { name: nome, exact: true });
    await expect(aba, `aba de documento ausente: ${nome}`).toHaveCount(1);
    await aba.click();
    await page.waitForTimeout(700);

    const validar = painel.locator('button[aria-label="Validar documento"]');
    if (await validar.count()) {
      const botao = validar.first();
      if (!(await botao.isDisabled())) {
        await botao.click();
        await page.waitForTimeout(900);
      }
    }
  }
}

/** Aprova a rematrícula (exige os dois gates). Devolve o texto do toast. */
export async function aprovarRematricula(page: Page): Promise<string> {
  const painel = painelDoProtocolo(page);
  const aprovar = painel.getByRole('button', { name: 'Aprovar rematrícula' }).first();
  await expect(aprovar).toBeEnabled({ timeout: 15000 });

  await aprovar.click();

  const conf = ultimoDialogo(page);
  await expect(conf.getByText(/Aprovar a rematrícula\?/i)).toBeVisible();
  await conf.getByRole('button', { name: 'Aprovar rematrícula' }).click();

  const toast = page.getByText(/Rematrícula \S+ aprovada\./i).first();
  await expect(toast).toBeVisible({ timeout: 20000 });
  return (await toast.innerText()).trim();
}

/**
 * Rejeita a rematrícula.
 *
 * O botao "Rejeitar" abre "Devolver solicitação", com tres desfechos
 * (complementacao / rejeicao / cancelamento). O de rejeicao exige o
 * campo "Motivo".
 */
export async function rejeitarRematricula(
  page: Page,
  motivo: string
): Promise<string> {
  const painel = painelDoProtocolo(page);
  await painel.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();

  const conf = ultimoDialogo(page);
  await expect(conf.getByText(/Devolver solicitação/i)).toBeVisible();

  await conf.getByText(/^Rejeitar solicitação$/).first().click();
  await page.waitForTimeout(600);

  const campoMotivo = conf.getByLabel(/^Motivo/);
  await expect(campoMotivo).toBeVisible();
  await campoMotivo.fill(motivo);

  const confirmar = conf.getByRole('button', { name: 'Confirmar rejeição' });
  await expect(confirmar).toBeEnabled();
  await confirmar.click();

  const toast = page.getByText(/Protocolo \S+ rejeitado\./i).first();
  await expect(toast).toBeVisible({ timeout: 20000 });
  return (await toast.innerText()).trim();
}
