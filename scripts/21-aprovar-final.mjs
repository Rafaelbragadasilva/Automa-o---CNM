import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').filter({ hasText: 'QA AUTO Aluno' }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 800);

const estado = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    const btn = Array.from(d.querySelectorAll('button')).find((b) => /Aprovar matr/i.test(b.innerText));
    const campos = Array.from(d.querySelectorAll('button[aria-label^="Conferir campo"]')).map((b) => ({
      campo: (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''),
      pressed: b.getAttribute('aria-pressed'),
      disabled: b.disabled === true,
    }));
    const divs = Array.from(d.querySelectorAll('button[aria-label^="Apontar diverg"]')).map((b) => ({
      campo: (b.getAttribute('aria-label') || '').replace('Apontar divergência em ', ''),
      pressed: b.getAttribute('aria-pressed'),
    }));
    return {
      aprovarDesabilitado: btn?.disabled,
      mensagem: t(d).match(/\d+ campo\(s\) obrigat.rio\(s\) sem conferir/)?.[0] ?? null,
      contadores: t(d).match(/\d+ conferidos \d+ diverg.ncias \d+ pendentes/)?.[0] ?? null,
      campos,
      divergencias: divs.filter((x) => x.pressed === 'true').map((x) => x.campo),
    };
  });

// ---- 1. conferir campos, repetindo ate todos ficarem pressed ----
for (let round = 1; round <= 4; round++) {
  const st = await estado();
  const pendentes = st.campos.filter((c) => c.pressed !== 'true' && !c.disabled);
  console.log(`\n[rodada ${round}] ${st.contadores} | ${st.mensagem ?? ''}`);
  console.log('  pendentes:', pendentes.map((c) => c.campo).join(', ') || '(nenhum)');
  if (!pendentes.length) break;

  for (const p of pendentes) {
    const btn = page.locator(`button[aria-label="Conferir campo ${p.campo}"]`);
    if (await btn.count()) {
      await btn.first().click();
      await page.waitForTimeout(250);
    }
  }
  await settle(page, 800);
}

console.log('\n=== APOS CONFERIR ===');
console.log(JSON.stringify(await estado(), null, 1));

// ---- 2. validar documentos que ainda nao estao validados ----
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
    console.log(`!! aba não encontrada: ${nome}`);
    continue;
  }
  await tab.click();
  await page.waitForTimeout(700);
  const validar = page.locator('button[aria-label="Validar documento"]');
  const off = (await validar.count()) ? await validar.first().isDisabled() : null;
  const situacao = await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    return t(d).match(/Documento \d+ de \d+ · \S+ \S+ \S+/)?.[0] ?? null;
  });
  console.log(`\n${nome} | validar disabled=${off} | ${situacao}`);
  if (off === false) {
    await validar.first().click();
    await page.waitForTimeout(900);
    console.log('   -> validado');
  }
}

console.log('\n=== ESTADO FINAL ===');
console.log(JSON.stringify(await estado(), null, 1));
await page.screenshot({ path: 'qa/screenshots/21-final.png', fullPage: true });

// ---- 3. aprovar ----
const aprovar = page.locator('[role="dialog"] button').filter({ hasText: /Aprovar matr/i }).first();
const pode = (await aprovar.count()) && !(await aprovar.isDisabled());
console.log('\n>>> pode aprovar?', pode);

if (pode) {
  const net = [];
  page.on('request', (r) => {
    if (r.url().includes('/rest/v1/')) net.push(`${r.method()} ${r.url().split('/rest/v1/')[1].split('?')[0]}`);
  });
  await aprovar.click();
  await settle(page, 3000);
  console.log('NET:', [...new Set(net)].join('\n'));
  const depois = await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const d = document.querySelector('[role="dialog"]');
    return d ? t(d).slice(0, 400) : '(dialogo fechado)';
  });
  console.log('APOS APROVAR:', depois);
  await page.screenshot({ path: 'qa/screenshots/21-aprovado.png', fullPage: true });
}

await browser.close();
