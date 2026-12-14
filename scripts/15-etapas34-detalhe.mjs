import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';
import { makeCpf, formatCpf, makePhone } from '../tests/helpers/cpf.ts';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';

/** Estrutura do dialogo: labels/campos/botoes. Sem valores preenchidos. */
const dialogStructure = () =>
  page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const scope = (sel) => Array.from(dlg.querySelectorAll(sel)).filter(vis);
    return {
      labels: scope('label').map((el) => ({ for: el.getAttribute('for'), text: t(el).slice(0, 60) })),
      fields: scope('input,select,textarea,[role="combobox"],[role="checkbox"],[role="switch"],[role="radio"]').map(
        (el) => ({
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute('type'),
          role: el.getAttribute('role'),
          placeholder: el.getAttribute('placeholder'),
          aria: el.getAttribute('aria-label'),
          required:
            el.getAttribute('aria-required') === 'true' ||
            el.required === true ||
            (el.id && dlg.querySelector(`label[for="${el.id}"]`)?.textContent?.includes('*')),
          options: el.tagName === 'SELECT' ? Array.from(el.options).map((o) => o.text.trim()) : undefined,
        })
      ),
      buttons: scope('button').map((el) => ({
        text: t(el).slice(0, 50),
        disabled: el.disabled === true || el.getAttribute('aria-disabled') === 'true',
      })),
      text: t(dlg).slice(0, 1200),
    };
  });

const { browser, page } = await openAuthenticated();
await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

await page.getByRole('button', { name: 'Nova solicitação' }).click();
await settle(page, 1200);
const dlg = page.locator('[role="dialog"]');

// etapa 1
await dlg.getByLabel('Nome completo').fill('QA TESTE Aluno Automatizado');
await dlg.getByLabel('CPF do aluno').fill(formatCpf(makeCpf('529982247')));
await dlg.getByLabel('Nome do responsável').fill('QA TESTE Responsavel Automatizado');
await dlg.getByLabel('Telefone').fill(makePhone('92', '981234567'));
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1000);

// etapa 2 - preenche o minimo (logradouro)
await dlg.getByLabel('Logradouro').fill('Rua QA Teste');
await dlg.getByLabel('Número').fill('123');
await dlg.getByRole('button', { name: 'Continuar' }).click();
await settle(page, 1000);

for (const step of [3, 4]) {
  const s = await dialogStructure();
  writeFileSync(`qa/dumps/15-etapa${step}.json`, JSON.stringify(s, null, 2));
  console.log(`\n########## ETAPA ${step} ##########`);
  console.log('LABELS:\n' + s?.labels.map((l) => `  ${l.text}`).join('\n'));
  console.log('FIELDS:\n' + s?.fields.map((f) => '  ' + JSON.stringify(f)).join('\n'));
  console.log('BOTOES: ' + s?.buttons.map((b) => `${b.text}${b.disabled ? '[off]' : ''}`).join(' | '));
  console.log('TEXTO:\n' + s?.text.slice(0, 900));
  await dlg.screenshot({ path: `qa/screenshots/15-etapa${step}.png` });

  const cont = dlg.getByRole('button', { name: /Continuar|Avançar/i }).first();
  if (await cont.count()) {
    await cont.click();
    await settle(page, 1000);
  }
}

// fecha o wizard sem enviar
await dlg.getByRole('button', { name: 'Cancelar' }).click().catch(async () => {
  await page.keyboard.press('Escape');
});
await settle(page, 800);

// ---------- DETALHE DE UM PROTOCOLO ----------
console.log('\n\n########## DETALHE DO PROTOCOLO ##########');

const linha = page.locator('table tbody tr').first();
if (await linha.count()) {
  await linha.click();
  await settle(page, 1500);

  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    // Mascara CPF nos textos extraidos
    const m = (s) => String(s).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '***.***.***-**');
    const dlg = document.querySelector('[role="dialog"]');
    const scope = dlg ? dlg : document.body;
    return {
      temDialogo: !!dlg,
      titulo: dlg ? m(t(dlg.querySelector('h1,h2,h3,[role="heading"]') || dlg).slice(0, 120)) : null,
      tabs: Array.from(scope.querySelectorAll('[role="tab"]'))
        .filter(vis)
        .map((el) => ({ text: m(t(el)).slice(0, 40), selected: el.getAttribute('aria-selected') })),
      botoes: Array.from(scope.querySelectorAll('button'))
        .filter(vis)
        .map((el) => ({ text: m(t(el)).slice(0, 40), disabled: el.disabled === true }))
        .filter((b) => b.text),
      labels: Array.from(scope.querySelectorAll('label'))
        .filter(vis)
        .map((el) => m(t(el)).slice(0, 60)),
      // valores exibidos, mascarados
      valores: Array.from(scope.querySelectorAll('dd,td,[data-slot="form-item"]'))
        .filter(vis)
        .map((el) => m(t(el)).slice(0, 80))
        .filter(Boolean)
        .slice(0, 60),
    };
  });

  writeFileSync('qa/dumps/15-detalhe-protocolo.json', JSON.stringify(d, null, 2));
  console.log('TEM DIALOGO:', d.temDialogo);
  console.log('TITULO:', d.titulo);
  console.log('TABS:', JSON.stringify(d.tabs));
  console.log('BOTOES:', JSON.stringify(d.botoes));
  console.log('LABELS:', JSON.stringify(d.labels, null, 1));
  console.log('VALORES:', JSON.stringify(d.valores, null, 1));

  await page.screenshot({ path: 'qa/screenshots/15-detalhe-protocolo.png', fullPage: true });
} else {
  console.log('nenhuma linha de tabela encontrada');
}

await browser.close();
