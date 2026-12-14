import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const { browser, page } = await openAuthenticated();

for (const rota of ['rematriculas', 'transferencias']) {
  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2500);

  const d = await page.evaluate(() => {
    const t = (el) => (el.innerText || '').trim().replace(/\s+/g, ' ');
    const linhas = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
      t(tr).slice(0, 120)
    );
    return {
      temLinhas: linhas.length,
      linhas,
      paginacao: Array.from(document.querySelectorAll('button'))
        .map((b) => ({
          aria: b.getAttribute('aria-label'),
          txt: t(b).slice(0, 30),
          disabled: b.disabled === true,
        }))
        .filter((b) => /p.gina|Anterior|Pr.ximo|Selecion/i.test(`${b.aria ?? ''} ${b.txt}`)),
      // texto cru da area de paginacao
      corpoPag: (() => {
        const el = Array.from(document.querySelectorAll('div')).find((d) =>
          /Mostrando|de \d+/.test(t(d)) && t(d).length < 120
        );
        return el ? t(el) : null;
      })(),
    };
  });

  console.log(`\n########## ${rota} ##########`);
  console.log(JSON.stringify(d, null, 1));
}

await browser.close();
