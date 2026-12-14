import { mkdirSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });

const BASE = 'https://cnm-borba.sasi.net';
const NOME = 'QA AUTO Aluno 0202';

const net = [];
const { browser, page } = await openAuthenticated();
page.on('request', (r) => {
  const u = r.url();
  if (/\.(png|jpg|jpeg|svg|gif|woff2?|css|ico)$/.test(u)) return;
  net.push(`${r.method()} ${u.replace('https://cnm-borba.sasi.net', '').replace('https://gwrklbvzuhyaslkgxoxh.supabase.co', '[sb]').split('?')[0]}`);
});

await page.goto(BASE + '/provider/educacao/matriculas', { waitUntil: 'domcontentloaded' });
await settle(page, 2500);

const linha = page.locator('table tbody tr').filter({ hasText: NOME }).first();
await linha.click();
await page.locator('[role="dialog"]').waitFor({ state: 'visible' });
await page.locator('button[aria-label^="Conferir campo"]').first().waitFor({ state: 'visible' });
await settle(page, 1000);

await page.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();
await page.waitForTimeout(1000);

const conf = page.locator('[role="dialog"]').last();

// seleciona a opcao "Rejeitar solicitacao" (cartao)
const cartao = conf.getByText(/^Rejeitar solicitação$/).first();
console.log('cartao encontrado:', await cartao.count());
await cartao.click();
await page.waitForTimeout(800);

console.log('\n=== BOTOES APOS SELECIONAR A OPCAO ===');
console.log(
  JSON.stringify(
    await conf.evaluate((el) => {
      const t = (e) => (e.innerText || e.textContent || '').trim().replace(/\s+/g, ' ');
      return Array.from(el.querySelectorAll('button')).map((b) => ({
        text: t(b).slice(0, 45),
        disabled: b.disabled === true,
      }));
    }),
    null,
    1
  )
);

console.log('\n=== TEXTO ===');
console.log((await conf.innerText()).slice(0, 900));
await conf.screenshot({ path: 'qa/screenshots/27-rejeitar-opcao.png' });

// preenche a observacao
const ta = conf.locator('textarea');
if (await ta.count()) {
  await ta.first().fill('Rejeição automatizada de teste QA: documentação pendente.');
}

// clica no botao de acao (o de confirmacao, que varia conforme a opcao escolhida)
const acao = conf.locator('button').filter({ hasText: /^Confirmar/ }).last();
console.log('\n>>> botao de acao:', await acao.innerText().catch(() => 'N/A'));

net.length = 0;
await acao.click();
await settle(page, 3000);

console.log('\n=== NET ===');
console.log([...new Set(net)].join('\n') || '(nenhuma)');

console.log('\n=== TOASTS ===');
console.log(
  JSON.stringify(
    await page.evaluate(() =>
      Array.from(document.querySelectorAll('[role="status"],[role="alert"]'))
        .map((e) => (e.innerText || '').trim().replace(/\s+/g, ' '))
        .filter(Boolean)
    ),
    null,
    1
  )
);

await page.screenshot({ path: 'qa/screenshots/27-pos-rejeicao.png', fullPage: true });

await page.keyboard.press('Escape');
await settle(page, 1500);

const linhaTxt = await page
  .locator('table tbody tr')
  .filter({ hasText: NOME })
  .first()
  .innerText()
  .catch(() => '(nao encontrada)');
console.log('\n=== LINHA NA LISTA ===\n' + linhaTxt.replace(/\s+/g, ' '));

await browser.close();
