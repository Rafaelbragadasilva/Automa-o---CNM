/**
 * Mapa das abas Unidades, Alunos e Responsaveis (modulo Rede educacional):
 * listagem, colunas, filtros, acoes disponiveis e chamadas de API.
 *
 * Read-only. Nao grava nada. Nao despeja PII: a coluna de CPF e omitida e
 * apenas as linhas "QA AUTO" sao mostradas com conteudo.
 */
import { openAuthenticated, settle } from './session.mjs';

const BASE = 'https://cnm-borba.sasi.net';

const ROTAS = ['unidades', 'alunos', 'responsaveis'];

const { browser, page } = await openAuthenticated();

for (const rota of ROTAS) {
  const chamadas = [];

  const onReq = (req) => {
    const url = req.url();
    if (!/supabase|api\.bone|rest\/v1|\/rpc\//.test(url)) return;
    let corpo = null;
    try {
      const p = req.postData();
      if (p) {
        const j = JSON.parse(p);
        corpo = Array.isArray(j)
          ? j.map((x) => (x && typeof x === 'object' ? Object.keys(x) : typeof x))
          : j && typeof j === 'object'
            ? Object.keys(j)
            : typeof j;
      }
    } catch {
      corpo = 'nao-json';
    }
    chamadas.push({
      metodo: req.method(),
      caminho: url.replace(/^https?:\/\/[^/]+/, '').split('?')[0],
      corpo: corpo ?? 'sem-corpo',
    });
  };
  page.on('request', onReq);

  await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
  await settle(page, 2500);

  const dump = await page.evaluate(() => {
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    const desc = (el) => ({
      tag: el.tagName.toLowerCase(),
      text: t(el).slice(0, 60),
      type: el.getAttribute('type'),
      name: el.getAttribute('name'),
      placeholder: el.getAttribute('placeholder'),
      aria: el.getAttribute('aria-label'),
      title: el.getAttribute('title'),
      role: el.getAttribute('role'),
    });

    const th = Array.from(document.querySelectorAll('table thead th')).map((e) => t(e));
    const idxCpf = th.findIndex((h) => /cpf/i.test(h));
    const idxNome = th.findIndex((h) => /nome/i.test(h));

    const rows = Array.from(document.querySelectorAll('table tbody tr')).map((tr) =>
      Array.from(tr.querySelectorAll('td')).map((td) => t(td))
    );

    const linhasQA = [];
    let outras = 0;
    rows.forEach((r) => {
      const nome = idxNome >= 0 ? r[idxNome] ?? '' : '';
      if (/QA AUTO/.test(nome)) {
        linhasQA.push(r.filter((_, i) => i !== idxCpf));
      } else {
        outras += 1;
      }
    });

    return {
      url: location.pathname,
      titulo: t(document.querySelector('h1, h2') ?? document.body).slice(0, 120),
      botoes: Array.from(document.querySelectorAll('button')).filter(vis).map(desc),
      inputs: Array.from(document.querySelectorAll('input,select,textarea')).filter(vis).map(desc),
      cabecalho: th.map((h, i) => (i === idxCpf ? 'CPF(omitido)' : h)),
      linhasQA,
      outrasLinhasSemNome: outras,
      totalLinhas: rows.length,
      paginacao: t(
        Array.from(document.querySelectorAll('div')).find(
          (d) => /Mostrando/.test(t(d)) && t(d).length < 80
        ) ?? document.createElement('div')
      ),
      vazio: /Nenhum registro|nenhum registro/.test(t(document.body)),
    };
  });

  console.log(`\n\n############ ${rota} ############`);
  console.log(JSON.stringify(dump, null, 1));
  console.log('--- chamadas de API ---');
  console.log(JSON.stringify(chamadas, null, 1));

  page.off('request', onReq);
  await page.screenshot({ path: `qa/screenshots/54-${rota}-lista.png`, fullPage: true });
}

await browser.close();
