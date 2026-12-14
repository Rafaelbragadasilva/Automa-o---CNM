import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';
import { makeCpf, formatCpf, makePhone } from '../tests/helpers/cpf.ts';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

const dialogStructure = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const scope = (sel) => Array.from(dlg.querySelectorAll(sel)).filter(vis);
    return {
      title: t(dlg.querySelector('h1,h2,h3,[role="heading"]') || dlg).slice(0, 120),
      labels: scope('label').map((el) => ({ for: el.getAttribute('for'), text: t(el).slice(0, 60) })),
      fields: scope('input,select,textarea,[role="combobox"],[role="checkbox"],[role="switch"]').map((el) => ({
        tag: el.tagName.toLowerCase(),
        type: el.getAttribute('type'),
        id: el.id,
        role: el.getAttribute('role'),
        placeholder: el.getAttribute('placeholder'),
        required:
          el.getAttribute('aria-required') === 'true' ||
          el.required === true ||
          (el.id && dlg.querySelector(`label[for="${el.id}"]`)?.textContent?.includes('*')),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
        options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => o.text.trim()) : undefined,
      })),
      buttons: scope('button').map((el) => ({
        text: t(el).slice(0, 50),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      })),
      text: t(dlg).slice(0, 1200),
    };
  });

/** Abre um combobox (shadcn) e devolve as opcoes. */
async function comboOptions(page, id) {
  await page.locator(`#${id}`).click();
  await page.waitForTimeout(400);
  const opts = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    return Array.from(document.querySelectorAll('[role="option"]')).map((el) => t(el));
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  return opts;
}

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

// ---------- abre o wizard ----------
await page.getByRole('button', { name: 'Nova solicitação' }).click();
await settle(page, 1200);

const dlg = page.locator('[role="dialog"]');

// ---------- opcoes dos comboboxes da etapa 1 ----------
console.log('########## COMBOBOXES ETAPA 1 ##########');
for (const [nome, id] of [['Sexo', '_r_4_'], ['Cor/raça', '_r_6_'], ['PCD', '_r_b_'], ['Parentesco', '_r_e_']]) {
  const opts = await comboOptions(page, id);
  console.log(`${nome} (${id}): ${JSON.stringify(opts)}`);
}

// ---------- percorre as etapas ----------
const cpf = formatCpf(makeCpf('529982247'));
console.log('\nCPF sintetico de teste:', cpf);


async function fillStep1() {
  await dlg.locator('#_r_1_').fill('QA TESTE Aluno Automatizado');
  await dlg.locator('#_r_2_').fill(cpf);
  await dlg.locator('#_r_3_').fill('2015-03-14');
  await dlg.locator('#_r_d_').fill('QA TESTE Responsavel Automatizado');
  await dlg.locator('#_r_g_').fill(makePhone('92', '981234567'));
  await page.waitForTimeout(400);
}

await fillStep1();
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1200);

for (let step = 2; step <= 4; step++) {
  const s = await dialogStructure();
  writeFileSync(`qa/dumps/14-wizard-etapa${step}.json`, JSON.stringify(s, null, 2));
  console.log(`\n########## ETAPA ${step} ##########`);
  console.log('TITULO:', s?.title);
  console.log('LABELS:\n' + s?.labels.map((l) => `  ${l.text}${l.for ? ' -> ' + l.for : ''}`).join('\n'));
  console.log('FIELDS:\n' + s?.fields.map((f) => '  ' + JSON.stringify(f)).join('\n'));
  console.log('BOTOES: ' + s?.buttons.map((b) => `${b.text}${b.disabled ? '[off]' : ''}`).join(' | '));
  console.log('TEXTO:\n' + s?.text.slice(0, 900));
  await dlg.screenshot({ path: `qa/screenshots/14-wizard-etapa${step}.png` });

  if (step < 4) {
    const cont = dlg.getByRole('button', { name: /Continuar|Avançar|Próximo/i }).first();
    if (await cont.count()) {
      await cont.click();
      await settle(page, 1200);
    }
  }
}

await browser.close();
