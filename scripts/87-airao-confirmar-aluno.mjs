/**
 * Confirma (somente leitura) o pré-cadastro do aluno criado por uma
 * matrícula na Central: lista as linhas da aba Alunos que pertencem a
 * registros "QA AUTO".
 *
 * Nada é criado, alterado ou excluído.
 */
import { openAuthenticated } from './session.mjs';
import { BASE } from './airao-ui.mjs';

const { browser, page } = await openAuthenticated();

for (let i = 1; i <= 3; i++) {
  await page.goto(`${BASE}/provider/educacao/alunos`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  if (!page.url().includes('/login')) break;
}

const dados = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
  const linhas = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
    Array.from(tr.querySelectorAll('td')).map((td) => t(td))
  );
  return { ths, linhas };
});

console.log('cabecalho:', JSON.stringify(dados.ths));
for (const l of dados.linhas) {
  const marca = l.join(' ').includes('QA AUTO') ? '*' : ' ';
  console.log(`${marca} ${JSON.stringify(l.slice(0, 6))}`);
}

await browser.close();
