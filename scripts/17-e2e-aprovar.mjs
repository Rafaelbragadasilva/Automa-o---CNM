import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';
import { makeCpf, formatCpf, makePhone } from '../tests/helpers/cpf.ts';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';
const STAMP = process.env.STAMP ?? '0101';
const NOME = `QA AUTO Aluno ${STAMP}`;
const RESP = `QA AUTO Responsavel ${STAMP}`;
const CPF = formatCpf(makeCpf('529982247'));

const netlog = [];
const { browser, page } = await openAuthenticated();

page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/rest/v1/')) {
    netlog.push(`${r.method()} ${u.replace('https://gwrklbvzuhyaslkgxoxh.supabase.co', '[sb]').split('?')[0]}`);
  }
});

await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

// ============ 1. CRIAR ============
console.log('>>> 1. abrindo wizard');
await page.getByRole('button', { name: 'Nova solicitação' }).click();
await settle(page, 1200);
const dlg = page.locator('[role="dialog"]');

console.log('>>> etapa 1');
await dlg.getByLabel('Nome completo').fill(NOME);
await dlg.getByLabel('CPF do aluno').fill(CPF);
await dlg.getByLabel('Data de nascimento').fill('2014-05-20');
await dlg.getByLabel('Nome do responsável').fill(RESP);
await dlg.getByLabel('Telefone').fill(makePhone('92', '981234567'));
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1000);

console.log('>>> etapa 2');
await dlg.getByLabel(/^Logradouro/).fill('Rua QA Automatizado');
await dlg.getByLabel(/^Número/).fill('100');
await dlg.getByLabel(/^Bairro/).fill('QA Centro');
await dlg.getByLabel(/^CEP$/).fill('69000000');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1000);

console.log('>>> etapa 3 (documentos - opcional)');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1000);

console.log('>>> etapa 4 (vaga)');
// combobox "Unidade pretendida"
const unidade = dlg.locator('[role="combobox"]').first();
await unidade.click();
await page.waitForTimeout(500);
const opcoesUnidade = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="option"]')).map((e) =>
    (e.innerText || '').trim().replace(/\s+/g, ' ')
  )
);
console.log('opcoes de unidade:', JSON.stringify(opcoesUnidade));
await page.locator('[role="option"]').first().click();
await settle(page, 800);

// "Serie e turno" habilita apos escolher unidade
const serie = dlg.locator('[role="combobox"]').nth(1);
await serie.click();
await page.waitForTimeout(500);
const opcoesSerie = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="option"]')).map((e) =>
    (e.innerText || '').trim().replace(/\s+/g, ' ')
  )
);
console.log('opcoes de serie/turno:', JSON.stringify(opcoesSerie));
await page.locator('[role="option"]').first().click();
await settle(page, 800);

await dlg.screenshot({ path: 'qa/screenshots/17-etapa4-preenchida.png' });

console.log('>>> ENVIAR');
netlog.length = 0;
await dlg.getByRole('button', { name: 'Enviar solicitação' }).click();
await settle(page, 2500);

console.log('NET na criacao:');
console.log([...new Set(netlog)].join('\n'));

const toast = await page.evaluate(() =>
  Array.from(document.querySelectorAll('[role="status"],[role="alert"],[data-sonner-toast]'))
    .map((e) => (e.innerText || '').trim().replace(/\s+/g, ' '))
    .filter(Boolean)
);
console.log('TOAST:', JSON.stringify(toast, null, 1));
await page.screenshot({ path: 'qa/screenshots/17-pos-criacao.png', fullPage: true });

// ============ 2. CONFERIR + APROVAR ============
console.log('\n>>> 2. abrindo a solicitação criada');
const linha = page.locator('table tbody tr').filter({ hasText: NOME }).first();
if (!(await linha.count())) {
  console.log('!! solicitação criada não apareceu na lista');
  await browser.close();
  process.exit(0);
}
await linha.click();
await settle(page, 1500);

const det = page.locator('[role="dialog"]');

// conta pendentes
const antes = await page.evaluate(() => {
  const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  const d = document.querySelector('[role="dialog"]');
  const btn = Array.from(d.querySelectorAll('button')).find((b) =>
    /Aprovar matr/i.test(b.innerText)
  );
  return {
    status: t(d).match(/Em an[aá]lise|Aprovada|Rejeitada|Cancelada/)?.[0] ?? null,
    aprovarDesabilitado: btn?.disabled,
    mensagem: t(d).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
  };
});
console.log('ANTES:', JSON.stringify(antes));

// clica "Conferir campo" em TODOS os campos
const conferBtns = det.locator('button[aria-label^="Conferir campo"]');
const total = await conferBtns.count();
console.log('botoes "Conferir campo":', total);

for (let i = 0; i < total; i++) {
  await conferBtns.nth(i).click();
  await page.waitForTimeout(150);
}
await settle(page, 1200);

const depois = await page.evaluate(() => {
  const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
  const d = document.querySelector('[role="dialog"]');
  const btn = Array.from(d.querySelectorAll('button')).find((b) => /Aprovar matr/i.test(b.innerText));
  return {
    aprovarDesabilitado: btn?.disabled,
    mensagem: t(d).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
    contadores: t(d).match(/\d+ conferidos \d+ diverg.ncias \d+ pendentes/)?.[0] ?? null,
  };
});
console.log('DEPOIS DE CONFERIR:', JSON.stringify(depois));
await det.screenshot({ path: 'qa/screenshots/17-conferido.png' });

// ============ 3. APROVAR ============
console.log('\n>>> 3. APROVAR');
netlog.length = 0;
const aprovar = det.getByRole('button', { name: /Aprovar matr/i });
if (await aprovar.count()) {
  if (await aprovar.isDisabled()) {
    console.log('!! Aprovar continua desabilitado');
  } else {
    await aprovar.click();
    await settle(page, 2500);
    console.log('NET na aprovacao:');
    console.log([...new Set(netlog)].join('\n'));
    const t2 = await page.evaluate(() => {
      const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
      const d = document.querySelector('[role="dialog"]');
      return d ? t(d).slice(0, 600) : '(dialogo fechado)';
    });
    console.log('APOS APROVAR:', t2);
    await page.screenshot({ path: 'qa/screenshots/17-aprovado.png', fullPage: true });
  }
}

await browser.close();
