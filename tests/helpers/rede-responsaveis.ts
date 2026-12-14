import { expect, type Locator, type Page } from '@playwright/test';
import { escolherOpcao, abrirResponsaveis } from './rede';

/**
 * Aba **Responsáveis** (Rede educacional).
 *
 * O cadastro é um formulário de uma etapa (não um assistente). Depois de
 * salvar, o próprio diálogo vira a ficha do responsável, com as abas
 * *Dados* e *Alunos vinculados*.
 *
 * Atenção ao nome dos botões: o `getByRole` casa por **substring**, então
 * `{ name: 'Vincular' }` também pega "Desvincular" e vice-versa. Aqui todo
 * nome de botão é usado com `exact: true`.
 */

export interface ResponsavelCriado {
  nome: string;
  cpf: string;
  telefone: string;
  email: string;
}

/**
 * Cadastra um responsável pelo formulário de uma etapa.
 *
 * O toast do produto é "Responsável <nome> cadastrado." Ao final, devolve
 * a ficha do responsável já aberta na aba *Alunos vinculados*.
 */
export async function criarResponsavel(
  page: Page,
  base: string,
  dados: {
    nome: string;
    cpf: string;
    telefone: string;
    email?: string;
    nascimento?: string;
    logradouro?: string;
    numero?: string;
    cep?: string;
    cidade?: string;
  }
): Promise<{ dados: ResponsavelCriado; ficha: Locator }> {
  await abrirResponsaveis(page, base);
  await page
    .getByRole('button', { name: 'Cadastrar responsável', exact: true })
    .click();

  const dlg = page.locator('[role="dialog"]').last();
  await expect(dlg).toBeVisible();

  await dlg.getByLabel('Nome completo *', { exact: true }).fill(dados.nome);
  await dlg.getByLabel('CPF *', { exact: true }).fill(dados.cpf);
  await dlg.getByLabel('Telefone', { exact: true }).fill(dados.telefone);
  if (dados.email) {
    await dlg.getByLabel('E-mail', { exact: true }).fill(dados.email);
  }
  if (dados.nascimento) {
    await dlg
      .getByRole('textbox', { name: 'Data de nascimento', exact: true })
      .fill(dados.nascimento);
  }
  if (dados.logradouro) {
    await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill(dados.logradouro);
  }
  if (dados.numero) {
    await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill(dados.numero);
  }
  if (dados.cep) {
    await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill(dados.cep);
    await page.waitForTimeout(1000);
  }
  if (dados.cidade) {
    await dlg.getByLabel('Cidade', { exact: true }).fill(dados.cidade);
  }

  await dlg.getByRole('button', { name: 'Salvar', exact: true }).click();

  const toast = page.getByText(/Responsável .* cadastrado\./).first();
  await expect(toast).toBeVisible({ timeout: 25000 });

  // o dialogo vira a ficha do responsavel
  const ficha = fichaResponsavel(page);
  await expect(ficha.getByRole('tab', { name: 'Alunos vinculados' })).toBeVisible({
    timeout: 20000,
  });

  return {
    dados: {
      nome: dados.nome,
      cpf: dados.cpf,
      telefone: dados.telefone,
      email: dados.email ?? '',
    },
    ficha,
  };
}

/**
 * Ficha do responsável.
 *
 * O locator é filtrado pelo texto "Alunos vinculados" em vez de usar
 * `.last()`: a confirmação de desvinculo abre por cima e sequestraria o
 * `.last()`, quebrando as asserções do painel.
 */
export function fichaResponsavel(page: Page): Locator {
  return page
    .locator('[role="dialog"]')
    .filter({ hasText: 'Alunos vinculados' })
    .first();
}

/** Linha da listagem de responsáveis. */
export function linhaResponsavel(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

/** Células da linha de um responsável, na ordem das colunas. */
export async function celulasResponsavel(
  page: Page,
  nome: string
): Promise<string[]> {
  return linhaResponsavel(page, nome).evaluate((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) =>
      ((td as HTMLElement).innerText || '').trim().replace(/\s+/g, ' ')
    )
  );
}

/** Abre a ficha (diálogo) de um responsável a partir da listagem. */
export async function abrirFichaResponsavel(
  page: Page,
  nome: string
): Promise<Locator> {
  const linha = linhaResponsavel(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.locator('td').first().click();

  const ficha = fichaResponsavel(page);
  await expect(ficha).toBeVisible({ timeout: 20000 });
  return ficha;
}

/** Vai para a aba *Alunos vinculados* da ficha. */
export async function abaAlunosVinculados(page: Page, ficha: Locator) {
  await ficha.getByRole('tab', { name: 'Alunos vinculados' }).click();
  await page.waitForTimeout(1000);
}

/**
 * Vincula um aluno ao responsável.
 *
 * O fluxo é: buscar o aluno pelo nome, escolher o resultado, marcar
 * "Responsável principal" (opcional) e confirmar em *Vincular*.
 *
 * O vínculo criado pelo formulário **não** é principal: a linha mostra
 * "Tornar principal". Já o vínculo criado pelo assistente de Alunos é
 * principal desde o início.
 */
export async function vincularAluno(
  page: Page,
  ficha: Locator,
  nomeAluno: string,
  opcoes: { parentesco?: string; principal?: boolean } = {}
): Promise<void> {
  await ficha.getByPlaceholder('Buscar aluno pelo nome').first().fill(nomeAluno);
  await page.waitForTimeout(2200);

  const resultado = page.locator('[role="option"]').filter({ hasText: nomeAluno }).first();
  const alvo =
    (await resultado.count()) > 0
      ? resultado
      : page.locator('li').filter({ hasText: nomeAluno }).first();

  await expect(alvo, `aluno "${nomeAluno}" não apareceu na busca`).toBeVisible({
    timeout: 20000,
  });
  await alvo.click();
  await page.waitForTimeout(900);

  if (opcoes.parentesco) {
    await escolherOpcao(
      page,
      ficha.locator('[role="combobox"]').first(),
      new RegExp(`^${opcoes.parentesco}$`)
    );
  }

  if (opcoes.principal) {
    const marcar = ficha.getByRole('checkbox').first();
    await expect(marcar).toBeVisible();
    if ((await marcar.getAttribute('aria-checked')) !== 'true') {
      await marcar.click();
      await page.waitForTimeout(400);
    }
  }

  const vincular = ficha.getByRole('button', { name: 'Vincular', exact: true });
  await expect(vincular).toBeEnabled({ timeout: 15000 });
  await vincular.click();
  await page.waitForTimeout(2500);
}

/**
 * Desvincula um aluno do responsável.
 *
 * O botão *Desvincular* da linha abre uma confirmação; o botão de
 * confirmação tem o mesmo nome, por isso o escopo do último diálogo.
 */
export async function desvincularAluno(
  page: Page,
  ficha: Locator,
  nomeAluno: string
): Promise<void> {
  const desvincular = ficha
    .getByRole('button', { name: 'Desvincular', exact: true })
    .first();
  await expect(desvincular).toBeVisible({ timeout: 15000 });
  await desvincular.click();
  await page.waitForTimeout(1000);

  const confirmacao = page.locator('[role="dialog"]').last();
  await expect(confirmacao.getByText(/Desvincular aluno\?/)).toBeVisible();
  await confirmacao
    .getByRole('button', { name: 'Desvincular', exact: true })
    .click();
  await page.waitForTimeout(2500);
}

/** Texto do painel de *Alunos vinculados*. */
export async function textoPainelVinculados(ficha: Locator): Promise<string> {
  return ficha.innerText();
}
