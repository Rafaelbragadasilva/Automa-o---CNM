import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Passos em comum dos assistentes de Rematrícula e Transferência.
 *
 * Os dois têm o mesmo desenho de 3 etapas — Aluno, Ano letivo/Transferência
 * e Confirmação — e a primeira etapa é sempre "localizar o aluno já
 * cadastrado".
 */

/** Abre um assistente ("Nova rematrícula" / "Nova transferência"). */
export async function abrirAssistente(
  page: Page,
  botao: string
): Promise<Locator> {
  await page.getByRole('button', { name: botao }).first().click();
  const dlg = page.locator('[role="dialog"]').first();
  await expect(dlg).toBeVisible();
  return dlg;
}

/**
 * Localiza o aluno no cadastro e confirma a seleção.
 *
 * A busca é `ilike %termo%` com limite de 8 resultados; o teste usa nomes
 * únicos (prefixo "QA AUTO" + tag), então a lista traz um item só.
 */
export async function localizarAluno(
  page: Page,
  dlg: Locator,
  nome: string
): Promise<void> {
  const busca = dlg.getByPlaceholder('Buscar por nome do aluno');
  await busca.fill(nome);
  await page.waitForTimeout(1500);

  const opcoes = dlg.locator('li').filter({ hasText: nome });
  await expect(opcoes.first()).toBeVisible({ timeout: 15000 });
  await opcoes.first().locator('button').click();
  await page.waitForTimeout(800);

  // o cartao do aluno precisa aparecer antes de avancar
  await expect(dlg.getByText('Situação', { exact: true })).toBeVisible();
  // o nome aparece na lista de resultados e no cartao: pega o primeiro
  await expect(dlg.getByText(nome, { exact: true }).first()).toBeVisible();
}

/** Le o cartao do aluno selecionado (etapa 1). */
export async function cartaoDoAluno(
  dlg: Locator
): Promise<{ matricula: string; unidade: string; serie: string; turno: string; situacao: string }> {
  const texto = await dlg.innerText();
  const pega = (rotulo: string) =>
    texto.match(new RegExp(`${rotulo}\\s*\\n([^\\n]+)`, 'i'))?.[1]?.trim() ?? '';

  return {
    matricula: pega('Matrícula'),
    unidade: pega('Unidade'),
    serie: pega('Série atual'),
    turno: pega('Turno'),
    situacao: pega('Situação'),
  };
}

/** Opcoes de um combobox do assistente (abre e le). */
export async function opcoesCombobox(
  page: Page,
  cb: Locator
): Promise<string[]> {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  return opcoes;
}

/** Escolhe a primeira opcao que casa com o texto. */
export async function escolherOpcao(
  page: Page,
  texto: RegExp | string
): Promise<void> {
  const locator =
    typeof texto === 'string'
      ? page.locator('[role="option"]').filter({ hasText: texto })
      : page.locator('[role="option"]').filter({ hasText: texto });

  const alvo = locator.first();
  await alvo.waitFor({ state: 'visible', timeout: 15000 });
  await alvo.click();
  await page.waitForTimeout(500);
}

/** Resultado do envio de um pedido. */
export interface ResultadoEnvio {
  /** Texto do toast (fora do dialogo). */
  toast: string;
  /** Texto do alerta exibido dentro do dialogo. */
  alerta: string;
  /** Protocolo gerado, quando houve sucesso. */
  protocolo?: string;
  /** O produto recusou o pedido (pedido em aberto do mesmo aluno). */
  bloqueado: boolean;
}

/**
 * Le o resultado do envio de um pedido.
 *
 * O produto tem duas formas de recusar um pedido:
 *
 * - mesmo tipo: alerta dentro do dialogo, "Já existe uma solicitação em
 *   aberto deste tipo para o aluno";
 * - tipo diferente: toast, "Este aluno já tem um pedido em aberto
 *   (protocolo ...)".
 */
export async function lerResultadoEnvio(page: Page): Promise<ResultadoEnvio> {
  await page.waitForTimeout(2500);

  // toasts vivem fora do dialogo; o aviso de periodo definido vive dentro
  const toasts = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        '[role="status"], [role="alert"], [data-radix-toast-viewport]'
      )
    )
      .filter((el) => !el.closest('[role="dialog"]'))
      .map((el) => ((el as HTMLElement).innerText || '').trim())
      .filter((t) => t.length > 0)
  );

  const alertas = await page
    .locator('[role="dialog"] [role="alert"]')
    .allInnerTexts()
    .then((lista) => lista.map((t) => t.trim()).filter(Boolean));

  const toast = [...new Set(toasts)].join(' | ');
  const alerta = [...new Set(alertas)].join(' | ');
  const combinado = `${toast} ${alerta}`;

  return {
    toast,
    alerta,
    protocolo: combinado.match(/protocolo\s+(\d{4}-\d{6})/i)?.[1],
    bloqueado:
      /já existe uma solicitação em aberto|já tem um pedido em aberto/i.test(
        combinado
      ),
  };
}
