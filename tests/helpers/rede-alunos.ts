import { expect, type Locator, type Page } from '@playwright/test';
import { escolherOpcao, escapeRegex, abrirAlunos } from './rede';

/**
 * Aba **Alunos** (Rede educacional).
 *
 * O cadastro é um assistente de 5 etapas — Pessoal, Responsável, Endereço,
 * Matrícula e Benefícios. Diferente do assistente da Central de Matrículas,
 * este **cria a ficha do responsável** em *Responsáveis* e o vincula ao
 * aluno como responsável principal (o texto do produto diz isso na etapa 2).
 *
 * Ao concluir, o produto abre um pedido de matrícula na Central: o aluno
 * nasce como "Pré-cadastro" e a vaga só é ocupada quando o pedido for
 * aprovado.
 */

export interface AlunoCriado {
  nome: string;
  cpf: string;
  responsavel: string;
  cpfResponsavel: string;
  /** Protocolo do pedido de matrícula aberto na Central. */
  protocolo: string;
  unidade: string;
  anoLetivo: string;
  serie: string;
  turno: string;
}

/** Lê as opções de um combobox sem escolher nenhuma. */
async function lerOpcoes(page: Page, cb: Locator): Promise<string[]> {
  await cb.click();
  await page
    .locator('[role="option"]')
    .first()
    .waitFor({ state: 'visible', timeout: 4000 })
    .catch(() => undefined);
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  return opcoes.map((o) => o.trim()).filter(Boolean);
}

/**
 * Escolhe a vaga pretendida na etapa Matrícula.
 *
 * Os comboboxes são encadeados: a unidade habilita o ano letivo, o ano
 * habilita a série e a série habilita o turno. O ano é escolhido pelo
 * primeiro que tiver série disponível — nem toda unidade tem turma em todo
 * ano letivo.
 */
async function escolherVagaNaRede(
  page: Page,
  dlg: Locator
): Promise<{ unidade: string; anoLetivo: string; serie: string; turno: string }> {
  const combos = dlg.locator('[role="combobox"]');

  // ---- unidade ----
  const unidades = await lerOpcoes(page, combos.nth(0));
  const unidade =
    unidades.find((u) => !/todas as unidades/i.test(u)) ?? unidades[0] ?? '';
  if (!unidade) throw new Error('Nenhuma unidade disponivel para a matricula.');
  await escolherOpcao(page, combos.nth(0), new RegExp(`^${escapeRegex(unidade)}$`));
  await page.waitForTimeout(700);

  // ---- ano letivo: o primeiro que tiver série ----
  const anos = await lerOpcoes(page, combos.nth(1));
  let anoLetivo = '';
  let series: string[] = [];
  for (const ano of anos) {
    await escolherOpcao(page, combos.nth(1), new RegExp(`^${escapeRegex(ano)}$`));
    await page.waitForTimeout(800);
    series = await lerOpcoes(page, combos.nth(2));
    const uteis = series.filter((s) => !/todas as séries/i.test(s));
    if (uteis.length) {
      anoLetivo = ano;
      series = uteis;
      break;
    }
  }
  if (!anoLetivo) {
    throw new Error(
      `Nenhum ano letivo com série para a unidade ${unidade}. Anos: ${anos.join(' | ')}`
    );
  }

  // ---- série ----
  const serie = series[0] ?? '';
  if (!serie) {
    throw new Error(`Nenhuma série disponível para ${unidade} em ${anoLetivo}.`);
  }
  await escolherOpcao(page, combos.nth(2), new RegExp(`^${escapeRegex(serie)}$`));
  await page.waitForTimeout(700);

  // ---- turno ----
  const turnos = await lerOpcoes(page, combos.nth(3));
  const turno = turnos[0] ?? '';
  if (!turno) {
    throw new Error(`Nenhum turno disponível para ${serie} em ${anoLetivo}.`);
  }
  await escolherOpcao(page, combos.nth(3), new RegExp(`^${escapeRegex(turno)}$`));

  return { unidade, anoLetivo, serie, turno };
}

/**
 * Cadastra um aluno pelo assistente de 5 etapas.
 *
 * O toast do produto é "Aluno <nome> cadastrado. Pedido de matrícula
 * 2026-0000NN aberto na Central."
 */
export async function criarAluno(
  page: Page,
  base: string,
  dados: {
    nome: string;
    cpf: string;
    responsavel: string;
    cpfResponsavel: string;
    telefone: string;
    logradouro: string;
    numero: string;
    bairro?: string;
    cep: string;
    cidade: string;
    nascimento?: string;
  }
): Promise<AlunoCriado> {
  await abrirAlunos(page, base);
  await page.getByRole('button', { name: 'Cadastrar aluno', exact: true }).click();

  const dlg = page.locator('[role="dialog"]').last();
  await expect(dlg).toBeVisible();

  // ---- Etapa 1: pessoal ----
  await dlg.getByLabel('Nome completo *', { exact: true }).fill(dados.nome);
  await dlg.getByLabel('CPF do aluno *', { exact: true }).fill(dados.cpf);
  await dlg
    .getByRole('textbox', { name: 'Data de nascimento', exact: true })
    .fill(dados.nascimento ?? '2015-05-10');
  await dlg
    .getByRole('textbox', { name: 'Cidade natal', exact: true })
    .fill(dados.cidade);

  const combos = dlg.locator('[role="combobox"]');
  await escolherOpcao(page, combos.nth(0), /^Feminino$|^Masculino$/);
  await escolherOpcao(page, combos.nth(1), /^Parda$|^Branca$|^Preta$|^Indígena$|^Amarela$/);

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();

  // ---- Etapa 2: responsável ----
  await expect(dlg.getByLabel('CPF do responsável *', { exact: true })).toBeVisible();
  await dlg.getByLabel('CPF do responsável *', { exact: true }).fill(dados.cpfResponsavel);
  await dlg.getByLabel('Nome do responsável *', { exact: true }).fill(dados.responsavel);
  await dlg.getByLabel('Telefone', { exact: true }).fill(dados.telefone);
  await escolherOpcao(page, dlg.locator('[role="combobox"]').first(), /^Mãe$|^Pai$|^Avó$|^Avô$|^Tutor legal$/);

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();

  // ---- Etapa 3: endereço ----
  await expect(dlg.getByLabel('Logradouro *', { exact: true })).toBeVisible();
  await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill(dados.cep);
  await page.waitForTimeout(1200);
  await dlg.getByLabel('Logradouro *', { exact: true }).fill(dados.logradouro);
  await dlg.getByLabel('Número', { exact: true }).fill(dados.numero);
  if (dados.bairro) {
    await dlg.getByLabel('Bairro / comunidade', { exact: true }).fill(dados.bairro);
  }
  await dlg.getByLabel('Cidade', { exact: true }).fill(dados.cidade);

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();

  // ---- Etapa 4: matrícula ----
  await expect(dlg.getByLabel('Unidade pretendida *', { exact: true })).toBeVisible();
  const vaga = await escolherVagaNaRede(page, dlg);

  await dlg.getByRole('button', { name: 'Próximo', exact: true }).click();

  // ---- Etapa 5: benefícios ----
  await expect(dlg.getByRole('button', { name: 'Concluir', exact: true })).toBeVisible();
  await dlg.getByRole('button', { name: 'Concluir', exact: true }).click();

  const toast = page
    .getByText(/Aluno .* cadastrado\. Pedido de matrícula (\S+) aberto na Central\./)
    .first();
  await expect(toast).toBeVisible({ timeout: 30000 });

  const texto = await toast.innerText();
  const protocolo = texto.match(/matrícula (\S+) aberto/i)?.[1] ?? '';
  if (!/^\d{4}-\d{6}$/.test(protocolo)) {
    throw new Error(`Protocolo inesperado no toast: ${texto}`);
  }

  await expect(dlg).toBeHidden({ timeout: 20000 });

  return {
    nome: dados.nome,
    cpf: dados.cpf,
    responsavel: dados.responsavel,
    cpfResponsavel: dados.cpfResponsavel,
    protocolo,
    ...vaga,
  };
}

/** Linha da listagem de alunos. */
export function linhaAluno(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

/** Abre a ficha (diálogo) de um aluno a partir da listagem. */
export async function abrirFichaAluno(page: Page, nome: string): Promise<Locator> {
  const linha = linhaAluno(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.locator('td').first().click();

  const ficha = page.locator('[role="dialog"]').last();
  await expect(ficha).toBeVisible({ timeout: 20000 });
  return ficha;
}

/**
 * Aplica o filtro avançado de alunos (Unidade e Série / etapa).
 *
 * Cada chamada define o estado inteiro do filtro — o que não for informado
 * volta para "Todas" —, porque o botão "Limpar" fecha o diálogo sem
 * aplicar.
 */
export async function filtrarAlunos(
  page: Page,
  filtro: { unidade?: string; serie?: string }
): Promise<void> {
  await page.getByRole('button', { name: 'Filtro avançado' }).click();
  await page.waitForTimeout(900);

  const dlg = page.locator('[role="dialog"]').last();
  const combos = dlg.locator('[role="combobox"]');

  await escolherOpcao(
    page,
    combos.nth(0),
    filtro.unidade
      ? new RegExp(`^${escapeRegex(filtro.unidade)}$`)
      : /^Todas as unidades$/
  );
  await escolherOpcao(
    page,
    combos.nth(1),
    filtro.serie
      ? new RegExp(`^${escapeRegex(filtro.serie)}$`)
      : /^Todas as séries$/
  );

  await dlg.getByRole('button', { name: 'Aplicar', exact: true }).click();
  await page.waitForTimeout(2000);
}
