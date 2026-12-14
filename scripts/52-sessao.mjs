/**
 * Estabilidade da sessao: apos o login, a sessao sobrevive a navegacoes
 * diretas e a espera?
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

const checa = async (rota) => {
  await page.goto(`${BASE}${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 1500);
  const url = page.url();
  const noLogin = url.includes('/login');
  console.log(
    `${rota} -> ${noLogin ? '>>> REDIRECIONOU PARA LOGIN <<<' : 'ok'} (${url})`
  );
  return !noLogin;
};

await checa('/provider/educacao/matriculas');
await checa('/provider/educacao/transferencias');
await checa('/provider/educacao/rematriculas');

console.log('\naguardando 90s...');
await page.waitForTimeout(90_000);

await checa('/provider/educacao/transferencias');

await browser.close();
