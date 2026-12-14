import { expect, type Page } from '@playwright/test';

/**
 * Utilidades de listagem da Central: filtro avancado e leitura da
 * paginacao.
 */

/**
 * Aplica o filtro avancado por status.
 *
 * Serve para reproduzir a lista vazia sem depender do volume de dados do
 * ambiente: um status que nao ocorre na aba deixa a listagem sem
 * registros, com a paginacao ainda visivel.
 */
export async function filtrarPorStatus(
  page: Page,
  status: string
): Promise<void> {
  await page.locator('button[aria-label="Filtro avançado"]').click();
  await page.waitForTimeout(800);

  const dlg = page.locator('[role="dialog"]').last();
  const cbStatus = dlg.locator('[role="combobox"]').nth(1);
  await cbStatus.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${escapeRegex(status)}$`) })
    .first()
    .click();
  await page.waitForTimeout(300);

  await dlg.getByRole('button', { name: 'Aplicar' }).click();
  await page.waitForTimeout(1500);
}

/** Texto da area de paginacao ("Mostrando 1–1 de 1" e "1 de 1"). */
export async function textoPaginacao(page: Page): Promise<string> {
  return page.evaluate(() => {
    const t = (el: Element) =>
      ((el as HTMLElement).innerText || el.textContent || '')
        .trim()
        .replace(/\s+/g, ' ');
    const candidatos = Array.from(document.querySelectorAll('div'))
      .map(t)
      .filter((x) => /Mostrando|\bde\s+\d+\b/.test(x) && x.length < 80);
    return candidatos.join(' | ');
  });
}

/** Quantidade de linhas da tabela de listagem. */
export async function totalDeLinhas(page: Page): Promise<number> {
  return page.locator('table tbody tr').count();
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
