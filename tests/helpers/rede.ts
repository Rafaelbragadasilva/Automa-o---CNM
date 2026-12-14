import { expect, type Locator, type Page } from '@playwright/test';
import { abrirAba } from '../fixtures';
import { formatCpf, makeCpf } from './cpf';

/**
 * Base comum das abas da **Rede educacional** (módulo Educação):
 * Unidades, Alunos e Responsáveis.
 *
 * Essas três abas são o CRUD da rede municipal. O resto do projeto
 * automatiza a Central de Matrículas (matrícula, rematrícula e
 * transferência), que é outro módulo.
 *
 * Os registros criados carregam o prefixo `QA AUTO`, para a limpeza
 * posterior. O ambiente é compartilhado, então tudo é único por execução.
 */

/** Caminhos das abas. */
export const UNIDADES_PATH = '/provider/educacao/unidades';
export const ALUNOS_PATH = '/provider/educacao/alunos';
export const RESPONSAVEIS_PATH = '/provider/educacao/responsaveis';

/** Prefixo de tudo que esta automação cria. */
export const QA_TAG = 'QA AUTO';

export async function abrirUnidades(page: Page, base: string): Promise<void> {
  await abrirAba(
    page,
    base,
    UNIDADES_PATH,
    page.getByRole('button', { name: 'Adicionar unidade', exact: true })
  );
}

export async function abrirAlunos(page: Page, base: string): Promise<void> {
  await abrirAba(
    page,
    base,
    ALUNOS_PATH,
    page.getByRole('button', { name: 'Cadastrar aluno', exact: true })
  );
}

export async function abrirResponsaveis(page: Page, base: string): Promise<void> {
  await abrirAba(
    page,
    base,
    RESPONSAVEIS_PATH,
    page.getByRole('button', { name: 'Cadastrar responsável', exact: true })
  );
}

let contador = 0;

/**
 * Sufixo único em **letras**.
 *
 * O assistente de Alunos recusa nome com dígito ("Informe nome e sobrenome,
 * só com letras."), então o sufixo não pode ser numérico como o das
 * matrículas da Central. O contador garante unicidade dentro da execução.
 */
export function tagAlfabetico(): string {
  contador += 1;
  let n = (Date.now() % 1e9) + contador * 7919;
  let out = '';
  for (let i = 0; i < 5; i++) {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

let semente = Date.now() % 100_000_000;

/** Base de 9 dígitos para o CPF: única dentro da execução. */
function proximaSemente(): string {
  semente = (semente + 1) % 100_000_000;
  return String(semente).padStart(8, '0');
}

/** CPF sintético novo (dígitos verificadores válidos, sem pessoa real). */
export function novoCpf(): string {
  return formatCpf(makeCpf('3' + proximaSemente()));
}

export interface DadosRede {
  /** Nome do aluno. */
  nome: string;
  /** Nome do responsável. */
  responsavel: string;
  cpfAluno: string;
  cpfResponsavel: string;
  telefone: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cep: string;
  cidade: string;
}

/**
 * Dados sintéticos das três abas.
 *
 * Os CPFs têm dígitos verificadores válidos, mas não correspondem a
 * nenhuma pessoa real. O nome do responsável é sempre distinto do nome do
 * aluno: o produto recusa o cadastro quando os nomes coincidem.
 */
export function dadosRede(tag: string): DadosRede {
  return {
    nome: `${QA_TAG} Aluno ${tag}`,
    responsavel: `${QA_TAG} Responsavel ${tag}`,
    cpfAluno: formatCpf(makeCpf('1' + proximaSemente())),
    cpfResponsavel: formatCpf(makeCpf('2' + proximaSemente())),
    telefone: '(92) 90000-0000',
    logradouro: `Rua ${QA_TAG} ${tag}`,
    numero: '123',
    bairro: `Bairro ${QA_TAG}`,
    cep: '69200-000',
    cidade: 'Borba',
  };
}

/**
 * Escolhe uma opção de combobox pelo texto.
 *
 * O menu de opções vive fora do diálogo (portal do Radix), por isso o
 * `page` é necessário. O casamento é exato para não confundir opções
 * parecidas ("1º ano" x "11º ano").
 */
export async function escolherOpcao(
  page: Page,
  cb: Locator,
  filtro: RegExp
): Promise<string> {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();

  const alvo = opcoes.find((o) => filtro.test(o.trim()));
  if (!alvo) {
    throw new Error(
      `Nenhuma opção casa com ${filtro}. Opções: ${opcoes.join(' | ')}`
    );
  }

  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${escapeRegex(alvo.trim())}$`) })
    .first()
    .click();
  await page.waitForTimeout(500);
  return alvo.trim();
}

export function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
