import { test, expect } from './fixtures';
import { SASI } from './fixtures';
import { abrirUnidades, dadosRede, escapeRegex, tagAlfabetico } from './helpers/rede';
import {
  abrirFichaUnidade,
  criarUnidade,
  filtrarUnidades,
  linhaUnidade,
} from './helpers/rede-unidades';

/**
 * Aba **Unidades** (Rede educacional) — https://cnm-borba.sasi.net/provider/educacao/unidades
 *
 * O cadastro é um assistente de 3 etapas (Informação, Endereço, Turmas e
 * vagas) e grava de verdade: cada teste cria uma unidade "QA AUTO" com uma
 * série/turma, que fica no ambiente para a limpeza posterior.
 */

test.describe('Unidades', () => {
  test.setTimeout(240_000);

  test.beforeEach(async ({ page }) => {
    await abrirUnidades(page, SASI.base);
  });

  /** Cria uma unidade QA AUTO com uma série. */
  async function criarUnidadeQA(page: import('@playwright/test').Page, tag: string) {
    const dados = dadosRede(tag);
    return criarUnidade(page, SASI.base, {
      nome: `QA AUTO Unidade ${tag}`,
      diretor: `QA AUTO Diretor ${tag}`,
      inep: String(10000000 + (Date.now() % 9000000)),
      email: `qa.auto.unidade.${tag.toLowerCase()}@borba.am.gov.br`,
      logradouro: dados.logradouro,
      numero: dados.numero,
      anoLetivo: '2027',
      serie: '1º ano',
      turno: 'Matutino',
      capacidade: 25,
    });
  }

  test('cria uma unidade com série e a listagem mostra a nova unidade', async ({
    page,
  }) => {
    const unidade = await criarUnidadeQA(page, tagAlfabetico());

    const linha = linhaUnidade(page, unidade.nome);
    await expect(linha).toBeVisible({ timeout: 20000 });

    // tipo, zona, diretor, ocupacao e situacao
    await expect(linha).toContainText('EMEF');
    await expect(linha).toContainText('Urbana');
    await expect(linha).toContainText(unidade.diretor);
    await expect(linha).toContainText('0 / 25');
    await expect(linha).toContainText('0%');
    await expect(linha).toContainText('Ativa');
  });

  test('a ficha da unidade tem as tres abas e mostra a turma criada', async ({
    page,
  }) => {
    const unidade = await criarUnidadeQA(page, tagAlfabetico());

    const ficha = await abrirFichaUnidade(page, unidade.nome);

    await expect(ficha.getByRole('tab', { name: 'Dados', exact: true })).toBeVisible();
    await expect(
      ficha.getByRole('tab', { name: 'Ocupação', exact: true })
    ).toBeVisible();
    await expect(
      ficha.getByRole('tab', { name: 'Turmas e vagas', exact: true })
    ).toBeVisible();

    // aba Dados
    await expect(ficha.getByText(unidade.diretor, { exact: true })).toBeVisible();
    await expect(
      ficha.getByText(new RegExp(escapeRegex(unidade.inep)))
    ).toBeVisible();

    // aba Turmas e vagas
    await ficha.getByRole('tab', { name: 'Turmas e vagas', exact: true }).click();
    await expect(ficha.getByText(unidade.serie, { exact: true })).toBeVisible();
    await expect(ficha.getByText(unidade.turno, { exact: true })).toBeVisible();
    await expect(ficha.getByText('25', { exact: true }).first()).toBeVisible();
    await expect(ficha.getByText(/0 de 25 vagas ocupadas/)).toBeVisible();
  });

  test('a busca por nome e o filtro por tipo e zona localizam a unidade', async ({
    page,
  }) => {
    const unidade = await criarUnidadeQA(page, tagAlfabetico());

    // ---- busca ----
    await page.getByPlaceholder('Buscar unidade').first().fill('QA AUTO');
    await page.waitForTimeout(2200);
    await expect(linhaUnidade(page, unidade.nome)).toHaveCount(1);

    await page.getByPlaceholder('Buscar unidade').first().fill('');
    await page.waitForTimeout(1800);

    // ---- filtro por tipo compativel ----
    await filtrarUnidades(page, { tipo: 'EMEF' });
    await expect(linhaUnidade(page, unidade.nome)).toBeVisible({ timeout: 20000 });

    // ---- filtro por zona compativel ----
    await filtrarUnidades(page, { zona: 'Urbana' });
    await expect(linhaUnidade(page, unidade.nome)).toBeVisible({ timeout: 20000 });

    // ---- filtro por tipo incompativel ----
    await filtrarUnidades(page, { tipo: 'EJA' });
    await expect(linhaUnidade(page, unidade.nome)).toHaveCount(0);
  });
});
