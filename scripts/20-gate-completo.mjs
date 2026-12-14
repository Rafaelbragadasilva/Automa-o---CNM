import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();

// espera o dialogo montar e os botoes de conferencia aparecerem
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 800);

const estado = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    const btn = Array.from(d.querySelectorAll('button')).find((b) => /Aprovar matr/i.test(b.innerText));
    const docs = Array.from(d.querySelectorAll('button')).filter((b) =>
      /Certid.o de nascimento|Cart.o deMaz|vacina|Documento de identifica.o|Comprovante de resid.ncia/i.test(
        t(b)
      )
    );
    return {
      aprovarDesabilitado: btn?.disabled,
      mensagem: t(d).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
      contadores: t(d).match(/\d+ conferidos \d+ diverg.ncias \d+ pendentes/)?.[0] ?? null,
      documentos: docs.map((b) => t(b).slice(0, 45)),
    };
  });

// ---- 1. conferir todos os campos ----
const confer = page.locator('button[aria-label^="Conferir campo"]');
const total = await confer.count();
console.log('botoes "Conferir campo":', total);
for (let i = 0; i < total; i++) {
  await confer.nth(i).click();
  await page.waitForTimeout(180);
}
await settle(page, 1000);
console.log('apos conferir:', JSON.stringify(await estado(), null, 1));

// ---- 2. validar os 4 documentos ----
const NOMES = [
  'Certidão de nascimento',
  'Cartão de vacinação',
  'Documento de identificação do responsável',
  'Comprovante de residência',
];

for (const nome of NOMES) {
  const tab = page
    .locator('[role="dialog"] button')
    .filter({ hasText: new RegExp(nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') })
    .last();
  if (!(await tab.count())) {
    console.log(`!! aba de documento não encontrada: ${nome}`);
    continue;
  }
  await tab.click();
  await page.waitForTimeout(700);

  const validar = page.locator('button[aria-label="Validar documento"]');
  const existe = await validar.count();
  const off = existe ? await validar.first().isDisabled() : null;
  console.log(`\n--- ${nome}: validar existe=${existe} disabled=${off}`);
  if (existe && !off) {
    await validar.first().click();
    await page.waitForTimeout(900);
  }
  console.log('   estado:', JSON.stringify(await estado()));
  await page.screenshot({ path: `qa/screenshots/20-${nome.slice(0, 12).replace(/\W/g, '')}.png` });
}

console.log('\n>>> ESTADO FINAL');
console.log(JSON.stringify(await estado(), null, 1));

// ---- 3. tentar aprovar ----
const aprovar = page.locator('[role="dialog"] button').filter({ hasText: /Aprovar matr/i }).first();
console.log('\naprovar existe:', await aprovar.count(), 'disabled:', await aprovar.isDisabled().catch(() => 'n/a'));

await browser.close();
