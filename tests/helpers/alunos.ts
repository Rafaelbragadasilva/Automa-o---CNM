import { expect, type Locator, type Page } from '@playwright/test';
import { abrirAba } from '../fixtures';
import {
  abrirSolicitacao,
  aprovarMatricula,
  conferirTodosOsCampos,
  criarSolicitacao,
  dadosSinteticos,
  validarTodosOsDocumentos,
  type VagaEscolhida,
} from './matriculas';

/**
 * Alunos e turmas — os insumos das abas Rematrículas e Transferências.
 *
 * Rematrícula e transferência só existem para aluno **já matriculado**: o
 * assistente localiza o aluno no cadastro e reaproveita os dados. Por isso
 * os helpers criam a matrícula, aprovam (11 campos + 4 documentos) e só
 * então devolvem o aluno pronto para o novo pedido.
 */

export const UNIDADE = 'EMEF Rio Madeira';
export const ANO_ALUNO = '2026';
export const ANO_SEGUINTE = '2027';

export interface AlunoMatriculado extends VagaEscolhida {
  nome: string;
  cpf: string;
  responsavel: string;
  protocolo: string;
  unidade: string;
}

/**
 * Escolhe a serie/turno com vaga livre no ano do aluno.
 *
 * O assistente lista as turmas da unidade no formato
 * "4º ano · Integral · 2026 — 25 vagas"; as lotadas aparecem como
 * "3º ano · Matutino · 2026 — lotada" (ou "— 0 vagas") e nao aceitam
 * matricula.
 *
 * Duas coisas importam aqui:
 *
 * - "0 vagas" casa com o filtro de vagas, mas a turma esta lotada: o
 *   produto recusa com "Turma lotada. Escolha outra serie ou turno".
 * - a suite cria e **aprova** matriculas, e cada aprovacao ocupa uma vaga.
 *   Preferir a turma com mais vagas livres espalha as matriculas pela rede
 *   em vez de esgotar sempre a primeira.
 */
async function escolherVagaComVagaLivre(
  dlg: Locator,
  page: Page
): Promise<VagaEscolhida> {
  const unidade = dlg.locator('[role="combobox"]').first();
  await expect(unidade).toBeEnabled();
  await unidade.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page
    .locator('[role="option"]')
    .filter({ hasText: UNIDADE })
    .first()
    .click();

  // "Serie e turno" so habilita depois de escolhida a unidade
  const serie = dlg.locator('[role="combobox"]').nth(1);
  await expect(serie).toBeEnabled();
  await serie.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });

  const opcoes = await page.locator('[role="option"]').allInnerTexts();

  // so conta como vaga livre a turma com pelo menos uma vaga
  const comVagas = opcoes
    .map((o) => ({
      texto: o.trim(),
      vagas: Number(o.match(/(\d+)\s+vagas/i)?.[1] ?? 0),
    }))
    .filter((o) => o.vagas > 0);

  // preferimos o ano do aluno (2026); sem ele, qualquer ano com vaga
  const doAno = comVagas.filter((o) => o.texto.includes(ANO_ALUNO));
  const candidatas = doAno.length ? doAno : comVagas;

  if (!candidatas.length) {
    throw new Error(
      `Nenhuma turma com vaga livre em ${UNIDADE}. Opcoes: ${opcoes.join(' | ')}`
    );
  }

  // a turma com mais vagas livres primeiro
  const escolhida = [...candidatas].sort((a, b) => b.vagas - a.vagas)[0]?.texto;
  if (!escolhida) {
    throw new Error(
      `Nenhuma turma com vaga livre em ${UNIDADE}. Opcoes: ${opcoes.join(' | ')}`
    );
  }

  await page.locator('[role="option"]').filter({ hasText: escolhida }).first().click();

  // "4º ano · Integral · 2026 — 25 vagas"
  const partes = escolhida.split('·').map((p) => p.trim());
  const ano = (partes[2] ?? '').match(/\d{4}/)?.[0] ?? ANO_ALUNO;

  return {
    serie: partes[0] ?? '',
    turno: partes[1] ?? '',
    anoLetivo: ano,
  };
}

/**
 * Cria uma matricula, aprova e devolve o aluno matriculado.
 *
 * O nome carrega o prefixo "QA AUTO" (dadosSinteticos), o que permite
 * limpar tudo depois filtrando por esse prefixo.
 */
export async function criarAlunoMatriculado(
  page: Page,
  base: string,
  tag: string
): Promise<AlunoMatriculado> {
  // a matricula e criada na aba Matriculas da Central
  await abrirAba(
    page,
    base,
    '/provider/educacao/matriculas',
    page.getByRole('button', { name: 'Nova solicitação' })
  );

  const dados = dadosSinteticos(tag);

  let vaga: VagaEscolhida | undefined;

  const protocolo = await criarSolicitacao(page, dados, async (dlg) => {
    vaga = await escolherVagaComVagaLivre(dlg, page);
    return vaga;
  });

  if (!vaga) throw new Error('A vaga pretendida nao foi escolhida.');

  // aprova: 11 campos conferidos + 4 documentos validados
  await abrirSolicitacao(page, dados.nome);
  await conferirTodosOsCampos(page);
  await validarTodosOsDocumentos(page);
  await aprovarMatricula(page);

  // a listagem precisa refletir a aprovacao antes de seguir
  const linha = page.locator('table tbody tr').filter({ hasText: dados.nome }).first();
  await expect(linha).toContainText('Aprovada', { timeout: 20000 });

  return {
    nome: dados.nome,
    cpf: dados.cpf,
    responsavel: dados.responsavel,
    protocolo,
    unidade: UNIDADE,
    serie: vaga.serie,
    turno: vaga.turno,
    anoLetivo: vaga.anoLetivo,
  };
}

/**
 * Garante que exista uma turma da serie/turno no ano letivo pedido.
 *
 * A rematrícula exige uma turma do **proximo** ano letivo na unidade do
 * aluno; sem ela o assistente trava em "A unidade do aluno ainda nao tem
 * turmas em <ano>". A turma nao tem campo livre de nome, entao a limpeza
 * posterior e pelo par (unidade, ano letivo, serie, turno).
 *
 * Devolve true se a turma foi criada agora.
 */
export async function garantirTurma(
  page: Page,
  base: string,
  unidade: string,
  serie: string,
  turno: string,
  anoLetivo: string
): Promise<boolean> {
  await abrirAba(
    page,
    base,
    '/provider/educacao/unidades',
    page.getByRole('button', { name: 'Adicionar unidade' })
  );

  await page.getByText(unidade, { exact: true }).first().click();
  await page
    .locator('button, [role="tab"]')
    .filter({ hasText: 'Turmas e vagas' })
    .first()
    .click();
  await page.waitForTimeout(1500);

  const ficha = page.locator('[role="dialog"]').last();
  const texto = await ficha.innerText();

  // o painel agrupa as turmas por ano letivo: "Ano letivo 2027", depois as
  // linhas, e repete o cabecalho para o proximo ano
  const grupos = texto.split(/Ano letivo (\d{4})/);
  for (let i = 1; i < grupos.length; i += 2) {
    const ano = grupos[i];
    const corpo = grupos[i + 1] ?? '';
    if (ano === anoLetivo && corpo.includes(serie) && corpo.includes(turno)) {
      return false; // ja existe
    }
  }

  // ---- cria a turma ----
  await page.getByRole('button', { name: 'Nova turma' }).click();
  const form = page.locator('[role="dialog"]').last();
  await form.waitFor({ state: 'visible' });

  await form.getByLabel('Ano letivo *').fill(anoLetivo);

  const cbTurno = form.locator('[role="combobox"]').nth(0);
  await cbTurno.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${escapeRegex(turno)}$`) })
    .first()
    .click();

  const cbSerie = form.locator('[role="combobox"]').nth(1);
  await cbSerie.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${escapeRegex(serie)}$`) })
    .first()
    .click();

  await form.getByLabel('Capacidade *').fill('25');
  await form.getByRole('button', { name: 'Salvar' }).click();
  await page.waitForTimeout(2500);

  return true;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
