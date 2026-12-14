import { expect, type Locator, type Page } from '@playwright/test';
import { escolherOpcao, escapeRegex, abrirUnidades } from './rede';

/**
 * Aba **Unidades** (Rede educacional).
 *
 * O cadastro é um assistente de 3 etapas — Informação, Endereço e Turmas e
 * vagas. A unidade nasce com a série definida na última etapa: o produto
 * soma as vagas das séries e bloqueia matrícula quando a série lota.
 */

export interface UnidadeCriada {
  nome: string;
  tipo: string;
  zona: string;
  diretor: string;
  inep: string;
  email: string;
  logradouro: string;
  numero: string;
  anoLetivo: string;
  serie: string;
  turno: string;
  capacidade: number;
}

/**
 * Cria uma unidade pelo assistente e devolve o que foi cadastrado.
 *
 * O toast do produto é "Unidade <nome> cadastrada."
 */
export async function criarUnidade(
  page: Page,
  base: string,
  dados: {
    nome: string;
    tipo?: string;
    zona?: string;
    diretor: string;
    inep: string;
    email?: string;
    logradouro: string;
    numero: string;
    anoLetivo: string;
    serie: string;
    turno: string;
    capacidade?: number;
  }
): Promise<UnidadeCriada> {
  const tipo = dados.tipo ?? 'EMEF';
  const zona = dados.zona ?? 'Urbana';
  const capacidade = dados.capacidade ?? 25;

  await abrirUnidades(page, base);
  await page.getByRole('button', { name: 'Adicionar unidade', exact: true }).click();

  const dlg = page.locator('[role="dialog"]').last();
  await expect(dlg).toBeVisible();

  // ---- Etapa 1: informação ----
  await dlg.getByLabel('Nome *', { exact: true }).fill(dados.nome);
  await dlg.getByLabel('Código INEP', { exact: true }).fill(dados.inep);
  await dlg.getByLabel('Diretor responsável', { exact: true }).fill(dados.diretor);
  if (dados.email) {
    await dlg
      .getByLabel('E-mail institucional', { exact: true })
      .fill(dados.email);
  }

  // Tipo, Zona, Situação e Acessibilidade são comboboxes; os defaults são
  // EMEF / Urbana / Ativa / Não
  const combos = dlg.locator('[role="combobox"]');
  await escolherOpcao(page, combos.nth(0), new RegExp(`^${escapeRegex(tipo)}$`));
  await escolherOpcao(page, combos.nth(1), new RegExp(`^${escapeRegex(zona)}$`));

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();
  await expect(dlg.getByLabel('CEP', { exact: true })).toBeVisible();

  // ---- Etapa 2: endereço ----
  await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill('69200-000');
  await page.waitForTimeout(1200);
  await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill(dados.logradouro);
  await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill(dados.numero);
  await dlg.getByRole('textbox', { name: 'Complemento', exact: true }).fill('');

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();
  await expect(dlg.getByLabel('Ano letivo das turmas *').first()).toBeVisible();

  // ---- Etapa 3: turmas e vagas ----
  await dlg.getByLabel('Ano letivo das turmas *').first().fill(dados.anoLetivo);
  await page.waitForTimeout(400);

  await dlg.getByRole('button', { name: 'Adicionar série', exact: true }).click();
  await page.waitForTimeout(900);

  // a série e o turno são comboboxes do formulário inline da série
  const cbSerie = dlg.locator('[role="combobox"]').filter({ hasText: 'Selecione' }).first();
  await escolherOpcao(page, cbSerie, new RegExp(`^${escapeRegex(dados.serie)}$`));

  const cbTurno = dlg
    .locator('[role="combobox"]')
    .filter({ hasText: /Matutino|Vespertino|Integral|Noturno/ })
    .first();
  await escolherOpcao(page, cbTurno, new RegExp(`^${escapeRegex(dados.turno)}$`));

  await dlg.getByLabel('Capacidade *', { exact: true }).fill(String(capacidade));

  // ---- Concluir ----
  await dlg.getByRole('button', { name: 'Concluir', exact: true }).click();

  const toast = page.getByText(/Unidade .* cadastrada\./).first();
  await expect(toast).toBeVisible({ timeout: 25000 });

  await expect(dlg).toBeHidden({ timeout: 20000 });

  return {
    nome: dados.nome,
    tipo,
    zona,
    diretor: dados.diretor,
    inep: dados.inep,
    email: dados.email ?? '',
    logradouro: dados.logradouro,
    numero: dados.numero,
    anoLetivo: dados.anoLetivo,
    serie: dados.serie,
    turno: dados.turno,
    capacidade,
  };
}

/** Linha da listagem de unidades. */
export function linhaUnidade(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

/** Abre a ficha (diálogo) de uma unidade a partir da listagem. */
export async function abrirFichaUnidade(
  page: Page,
  nome: string
): Promise<Locator> {
  const linha = linhaUnidade(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.click();

  const ficha = page.locator('[role="dialog"]').last();
  await expect(ficha).toBeVisible({ timeout: 20000 });
  return ficha;
}

/**
 * Aplica o filtro avançado de unidades.
 *
 * O diálogo tem Tipo, Zona e Vagas. Cada chamada define o estado inteiro do
 * filtro — o que não for informado volta para "Todos"/"Todas" — porque o
 * botão "Limpar" fecha o diálogo sem aplicar.
 */
export async function filtrarUnidades(
  page: Page,
  filtro: { tipo?: string; zona?: string }
): Promise<void> {
  await page.getByRole('button', { name: 'Filtro avançado' }).click();
  await page.waitForTimeout(900);

  const dlg = page.locator('[role="dialog"]').last();
  const combos = dlg.locator('[role="combobox"]');

  await escolherOpcao(
    page,
    combos.nth(0),
    filtro.tipo
      ? new RegExp(`^${escapeRegex(filtro.tipo)}$`)
      : /^Todos os tipos$/
  );
  await escolherOpcao(
    page,
    combos.nth(1),
    filtro.zona
      ? new RegExp(`^${escapeRegex(filtro.zona)}$`)
      : /^Todas as zonas$/
  );

  await dlg.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await page.waitForTimeout(2000);
}
