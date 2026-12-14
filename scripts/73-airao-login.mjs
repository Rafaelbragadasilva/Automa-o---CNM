/**
 * Acesso ao tenant Novo Airão (cnm-novo-airao.sasi.net): login com a mesma
 * credencial do projeto e mapa das rotas de Educação.
 *
 * Read-only.
 *
 * Uso: SASI_URL=https://cnm-novo-airao.sasi.net/provider/login node scripts/73-airao-login.mjs
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = (process.env.SASI_URL ?? 'https://cnm-novo-airao.sasi.net/provider/login').replace(
  /\/provider\/login$/,
  ''
);

console.log('BASE:', BASE);

const { browser, page } = await openAuthenticated();

console.log('url apos login:', page.url());

// menu lateral: quais modulos existem
const menu = await page.evaluate(() => {
  const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
  return {
    titulo: t(document.querySelector('h1, h2') ?? document.body).slice(0, 160),
    links: Array.from(document.querySelectorAll('a'))
      .map((a) => ({ texto: t(a).slice(0, 40), href: a.getAttribute('href') }))
      .filter((l) => l.href && /provider/.test(l.href))
      .slice(0, 40),
  };
});
console.log('\n--- menu ---');
console.log(JSON.stringify(menu, null, 1));

// as seis rotas de Educacao
for (const rota of ['matriculas', 'rematriculas', 'transferencias', 'unidades', 'alunos', 'responsaveis']) {
  try {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2500);

    const info = await page.evaluate(() => {
      const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
      const ths = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
      return {
        url: location.pathname,
        botoes: Array.from(document.querySelectorAll('button'))
          .map((b) => t(b).slice(0, 30))
          .filter((x) => x && x.length < 30),
        cabecalho: ths,
        linhas: document.querySelectorAll('table tbody tr').length,
        paginacao: t(
          Array.from(document.querySelectorAll('div')).find((d) => /Mostrando/.test(t(d)) && t(d).length < 80) ??
            document.createElement('div')
        ),
      };
    });
    console.log(`\n--- ${rota} ---`);
    console.log(JSON.stringify(info, null, 1));
  } catch (e) {
    console.log(`\n--- ${rota} --- ERRO: ${String(e).slice(0, 200)}`);
  }
}

await browser.close();
