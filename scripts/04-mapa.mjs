import { mkdirSync, writeFileSync } from 'node:fs';
import { openAuthenticated, settle } from './session.mjs';

mkdirSync('qa/screenshots', { recursive: true });
mkdirSync('qa/dumps', { recursive: true });

const { browser, page } = await openAuthenticated();
await settle(page);

async function snapshot(tag) {
  const data = await page.evaluate(() => {
    const vis = (el) => !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    const t = (el) => (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
    // todo elemento clicavel visivel
    const clickables = Array.from(
      document.querySelectorAll('a,button,[role="tab"],[role="button"],[role="menuitem"],li,[data-testid],[data-test],[data-tab]')
    )
      .filter(vis)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role'),
        text: t(el).slice(0, 70),
        href: el.getAttribute('href'),
        testid: el.getAttribute('data-testid') || el.getAttribute('data-test') || el.getAttribute('data-tab'),
        cls: (el.getAttribute('class') || '').slice(0, 80),
      }))
      .filter((x) => x.text || x.href || x.testid);
    // elementos cujo texto case com palavras-chave
    const kws = ['matr', 'educa', 'rede', 'central', 'unidade', 'aluno', 'turma', 'vaga', 'respons', 'protocol', 'período', 'rematr', 'transfer'];
    const matches = [];
    for (const el of document.querySelectorAll('*')) {
      if (el.children.length > 3) continue;
      const txt = t(el);
      if (!txt || txt.length > 60) continue;
      if (kws.some((k) => txt.toLowerCase().includes(k))) {
        matches.push({ tag: el.tagName.toLowerCase(), text: txt, cls: (el.getAttribute('class') || '').slice(0, 70) });
      }
    }
    return { url: location.href, clickables, matches: matches.slice(0, 120), body: document.body.innerText.replace(/\n{3,}/g, '\n\n') };
  });
  writeFileSync(`qa/dumps/${tag}.json`, JSON.stringify(data, null, 2));
  return data;
}

let d = await snapshot('04a-inicial');
console.log('URL:', d.url);
console.log('\n=== ELEMENTS COM PALAVRAS-CHAVE ===');
for (const m of d.matches) console.log(`[${m.tag}] ${m.text}`);

console.log('\n=== CLIQUEAVEIS (top 80) ===');
for (const c of d.clickables.slice(0, 80)) {
  console.log(`[${c.tag}${c.role ? '/' + c.role : ''}] "${c.text}"${c.href ? ' -> ' + c.href : ''}${c.testid ? ' {' + c.testid + '}' : ''}`);
}

await browser.close();
