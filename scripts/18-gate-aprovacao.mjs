import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const estado = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    if (!d) return { semDialogo: true };
    const btn = Array.from(d.querySelectorAll('button')).find((b) => /Aprovar matr/i.test(b.innerText));
    return {
      aprovarDesabilitado: btn?.disabled,
      mensagem: t(d).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
      contadores: t(d).match(/\d+ conferidos \d+ diverg.ncias \d+ pendentes/)?.[0] ?? null,
      // estado dos documentos: "Documento N de 4 · Origem" + situacao
      docAtual: t(d).match(/Documento \d+ de \d+[^\n]*/)?.[0] ?? null,
      situacaoDoc: t(d).match(/Entregue no balcão \(sem arquivo\)|Validado[A-Za-zç]*|Recusado[A-Za-zç]*|Em confer.ncia|Anexado/)?.[0] ?? null,
    };
  });

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

// abre a solicitacao QA AUTO (criada antes)
const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
if (!(await linha.count())) {
  console.log('solicitacao QA AUTO nao encontrada; usando a primeira linha');
}
await (await linha.count() ? linha : page.locator('table tbody tr').first()).click();
await settle(page, 1500);

const det = page.locator('[role="dialog"]');

// confere todos os campos
const confer = det.locator('button[aria-label^="Conferir campo"]');
const total = await confer.count();
for (let i = 0; i < total; i++) {
  await confer.nth(i).click();
  await page.waitForTimeout(120);
}
await settle(page, 1000);
console.log('apos conferir campos:', JSON.stringify(await estado()));

// documentos: quais sao obrigatorios e como validar
console.log('\n>>> estrutura dos documentos');
const docs = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const d = document.querySelector('[role="dialog"]');
  const tabs = Array.from(d.querySelectorAll('button')).filter(
    (b) => /Certid.o de nascimento|Cart.o deentina|Documento de identifica.o|Comprovante de resid.ncia/i.test(t(b))
  );
  return tabs.map((b) => ({ text: t(b), disabled: b.disabled }));
});
console.log(JSON.stringify(docs, null, 1));

// clica em cada aba de documento e tenta validar
for (let i = 0; i < docs.length; i++) {
  console.log(`\n--- documento ${i + 1}: ${docs[i].text} ---`);
  await det.locator('button').filter({ hasText: new RegExp(docs[i].text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }).first().click();
  await page.waitForTimeout(700);
  console.log('estado:', JSON.stringify(await estado()));

  const validar = det.locator('button[aria-label="Validar documento"]');
  console.log('botao validar existe:', await validar.count(), '| disabled:', (await validar.count()) ? await validar.first().isDisabled() : 'n/a');

  if ((await validar.count()) && !(await validar.first().isDisabled())) {
    await validar.first().click();
    await page.waitForTimeout(900);
    console.log('apos validar:', JSON.stringify(await estado()));
  }
  await det.screenshot({ path: `qa/screenshots/18-doc-${i + 1}.png` });
}

console.log('\n>>> ESTADO FINAL');
console.log(JSON.stringify(await estado(), null, 1));
await det.screenshot({ path: 'qa/screenshots/18-final.png' });

await browser.close();
