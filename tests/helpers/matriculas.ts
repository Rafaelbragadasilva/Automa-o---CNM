import { expect, type Locator, type Page } from '@playwright/test';
import { formatCpf, makeCpf } from './cpf';

export const CENTRAL_PATH = '/provider/educacao/matriculas';

/** Prefixo de tudo que este projeto cria, para deixar o rastro em homologacao. */
export const QA_TAG = 'QA AUTO';

export interface DadosAluno {
  nome: string;
  cpf: string;
  nascimento: string;
  responsavel: string;
  telefone: string;
  logradouro: string;
  numero: string;
  bairro?: string;
  cep?: string;
}

/** Serie e turno de uma vaga pretendida ("4º ano" / "Integral"). */
export interface VagaEscolhida {
  serie: string;
  turno: string;
  anoLetivo: string;
}

/**
 * Gera dados sinteticos unicos por execucao.
 * O CPF e' real em termos de digitos verificadores, mas nao corresponde a
 * nenhuma pessoa - e' o mesmo criterio usado pelos registros "QA TESTE" da equipe.
 *
 * O nome leva um sufixo unico: o ambiente e compartilhado e o assistente de
 * rematrícula/transferencia localiza o aluno por nome — nomes fixos
 * fariam a busca devolver alunos de execucoes anteriores.
 */
export function dadosSinteticos(tag: string): DadosAluno {
  const semente = String(
    (Date.now() % 1_000_000_000).toString().padStart(9, '0')
  ).slice(0, 9);
  const ddd = '92';
  const numero = String((Number(semente) % 90_000_000) + 10_000_000);
  const sufixo = semente.slice(-5);

  return {
    nome: `${QA_TAG} Aluno ${tag} ${sufixo}`,
    cpf: formatCpf(makeCpf(semente)),
    nascimento: '2014-05-20',
    responsavel: `${QA_TAG} Responsavel ${tag} ${sufixo}`,
    telefone: `(${ddd}) ${numero.slice(0, 5)}-${numero.slice(5)}`,
    logradouro: `Rua QA Automatizado ${tag} ${sufixo}`,
    numero: '100',
    bairro: 'QA Centro',
    cep: '69000000',
  };
}

/** Espera a tela da Central de Matriculas carregar. */
export async function abrirCentral(page: Page, base: string) {
  await page.goto(`${base}${CENTRAL_PATH}`, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await expect(
    page.getByRole('button', { name: 'Nova solicitação' })
  ).toBeVisible();
}

/** Ultimo dialogo aberto (o de confirmacao empilha sobre o de detalhe). */
export function ultimoDialogo(page: Page): Locator {
  return page.locator('[role="dialog"]').last();
}

/**
 * Cria uma solicitacao de matricula via assistente de 4 etapas.
 * Retorna o protocolo gerado.
 *
 * `escolherVaga` permite escolher a serie/turno na etapa 4 (o padrao e a
 * primeira opcao com vaga livre). Devolve a serie e o turno escolhidos.
 */
export async function criarSolicitacao(
  page: Page,
  dados: DadosAluno,
  escolherVaga?: (dlg: Locator) => Promise<VagaEscolhida>
): Promise<string> {
  await page.getByRole('button', { name: 'Nova solicitação' }).click();

  const dlg = page.locator('[role="dialog"]').first();
  await expect(dlg).toBeVisible();

  // ---- Etapa 1: Dados pessoais ----
  await dlg.getByLabel(/^Nome completo/).fill(dados.nome);
  await dlg.getByLabel(/^CPF do aluno/).fill(dados.cpf);
  await dlg.getByLabel(/^Data de nascimento/).fill(dados.nascimento);
  await dlg.getByLabel(/^Nome do responsável/).fill(dados.responsavel);
  await dlg.getByLabel(/^Telefone/).fill(dados.telefone);
  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // ---- Etapa 2: Endereco ----
  await expect(dlg.getByLabel(/^Logradouro/)).toBeVisible();
  await dlg.getByLabel(/^Logradouro/).fill(dados.logradouro);
  await dlg.getByLabel(/^Número/).fill(dados.numero);
  if (dados.bairro) await dlg.getByLabel(/^Bairro/).fill(dados.bairro);
  if (dados.cep) await dlg.getByLabel(/^CEP$/).fill(dados.cep);
  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // ---- Etapa 3: Documentos (opcional) ----
  await expect(dlg.getByText(/Documentos de identificação/i)).toBeVisible();
  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // ---- Etapa 4: Vaga pretendida ----
  if (escolherVaga) {
    await escolherVaga(dlg);
  } else {
    const unidade = dlg.locator('[role="combobox"]').first();
    await expect(unidade).toBeEnabled();
    await unidade.click();
    await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
    await page.locator('[role="option"]').first().click();

    // "Serie e turno" so habilita depois de escolhida a unidade
    const serie = dlg.locator('[role="combobox"]').nth(1);
    await expect(serie).toBeEnabled();
    await serie.click();
    await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
    await page.locator('[role="option"]').first().click();
  }

  // ---- Enviar ----
  await dlg.getByRole('button', { name: 'Enviar solicitação' }).click();

  const toast = page
    .getByText(/Solicitação enviada\. Protocolo (\S+) gerado/i)
    .first();
  await expect(toast).toBeVisible({ timeout: 20000 });

  const texto = await toast.innerText();
  const protocolo = texto.match(/Protocolo (\S+) gerado/i)?.[1];
  if (!protocolo) throw new Error(`Nao foi possivel extrair o protocolo do toast: ${texto}`);

  await expect(dlg).toBeHidden({ timeout: 15000 });
  return protocolo;
}

/** Localiza a linha da solicitacao pelo nome do aluno. */
export function linhaSolicitacao(page: Page, nome: string): Locator {
  return page.locator('table tbody tr').filter({ hasText: nome }).first();
}

/** Abre o detalhe de uma solicitacao. */
export async function abrirSolicitacao(page: Page, nome: string) {
  const linha = linhaSolicitacao(page, nome);
  await expect(linha).toBeVisible({ timeout: 20000 });
  await linha.click();

  await expect(
    page.locator('button[aria-label^="Conferir campo"]').first()
  ).toBeVisible({ timeout: 20000 });
}

/**
 * Confere todos os campos da aba "Dados e conferencia".
 *
 * Um unico clique as vezes nao registra (o botao e um toggle e o re-render
 * pode perder o evento). Por isso o laco sobe por `aria-pressed` e repete
 * os que ficaram pendentes.
 */
export async function conferirTodosOsCampos(page: Page, maxRodadas = 5) {
  for (let rodada = 1; rodada <= maxRodadas; rodada++) {
    const pendentes = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
        .filter((b) => b.getAttribute('aria-pressed') !== 'true')
        .filter((b) => !(b as HTMLButtonElement).disabled)
        .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
    );

    if (!pendentes.length) break;

    for (const campo of pendentes) {
      const btn = page.locator(`button[aria-label="Conferir campo ${campo}"]`);
      if (await btn.count()) {
        await btn.first().click();
        await page.waitForTimeout(200);
      }
    }
    await page.waitForTimeout(400);
  }

  const restantes = await page.evaluate(() =>
    Array.from(document.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
  );
  expect(restantes, `campos nao conferidos: ${restantes.join(', ')}`).toEqual([]);
}

/** Documentos que o painel de conferencia exige tratar. */
export const DOCUMENTOS = [
  'Certidão de nascimento',
  'Cartão de vacinação',
  'Documento de identificação do responsável',
  'Comprovante de residência',
];

/**
 * Valida os documentos do painel de conferencia.
 *
 * A aprovacao fica bloqueada enquanto houver documento "sem validar ou recusar",
 * mesmo com todos os campos conferidos.
 */
export async function validarTodosOsDocumentos(page: Page) {
  for (const nome of DOCUMENTOS) {
    const aba = page
      .locator('[role="dialog"] button')
      .filter({ hasText: new RegExp(escapeRegex(nome), 'i') })
      .last();

    if (!(await aba.count())) {
      throw new Error(`Aba de documento não encontrada: ${nome}`);
    }
    await aba.click();
    await page.waitForTimeout(600);

    const validar = page.locator('button[aria-label="Validar documento"]');
    if (await validar.count()) {
      const botao = validar.first();
      if (!(await botao.isDisabled())) {
        await botao.click();
        await page.waitForTimeout(800);
      }
    }
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Aprova a matricula: exige todos os campos conferidos, dispara a
 * confirmacao e valida o desfecho.
 */
export async function aprovarMatricula(page: Page): Promise<string> {
  const aprovar = page.getByRole('button', { name: 'Aprovar matrícula' }).first();
  await expect(aprovar).toBeEnabled({ timeout: 15000 });

  await aprovar.click();

  const conf = ultimoDialogo(page);
  await expect(conf.getByText(/Aprovar a matrícula\?/i)).toBeVisible();
  await conf.getByRole('button', { name: 'Aprovar matrícula' }).click();

  const toast = page.getByText(/Matrícula \S+ aprovada\./i).first();
  await expect(toast).toBeVisible({ timeout: 20000 });
  return (await toast.innerText()).trim();
}

/**
 * Rejeita a solicitacao. O desfecho "Rejeitar solicitacao" exige um Motivo.
 */
export async function rejeitarSolicitacao(
  page: Page,
  motivo: string
): Promise<string> {
  await page.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();

  const conf = ultimoDialogo(page);
  await expect(conf.getByText(/Devolver solicitação/i)).toBeVisible();

  // escolhe o desfecho
  await conf.getByText(/^Rejeitar solicitação$/).first().click();

  // o campo "Motivo" (obrigatorio) aparece ao escolher o desfecho
  const campoMotivo = conf.locator('textarea');
  await expect(campoMotivo).toBeVisible();
  await campoMotivo.fill(motivo);

  const confirmar = conf.locator('button').filter({ hasText: /^Confirmar/ }).last();
  await expect(confirmar).toBeEnabled();
  await confirmar.click();

  const toast = page.getByText(/Protocolo \S+ rejeitado\./i).first();
  await expect(toast).toBeVisible({ timeout: 20000 });
  return (await toast.innerText()).trim();
}
