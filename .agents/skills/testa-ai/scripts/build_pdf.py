"""Gera o PDF de um roteiro de testes a partir do .md (fonte da verdade).

Uso: python3 build_pdf.py roteiro.md roteiro.pdf "Título · versão AAAA-MM-DD"

- Markdown → HTML: pandoc, se existir; senão marked via bunx ou npx.
- Nas tabelas de casos e de sessões (primeira coluna "Caso" ou "Sessão"), "Não testado"
  vira caixas de marcar; as larguras das colunas saem dos nomes delas.
- HTML → PDF: Chrome/Chromium headless (A4 paisagem, cabeçalho de tabela repetido,
  linha nunca cortada, rodapé com título e "Página N de M").
- Confere que o número de casos do .md é igual ao do PDF e sai com erro se não for.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

CAIXAS = {
    'Caso': '☐ Passou<br>☐ Falhou<br>☐ Bloqueado',
    'Sessão': '☐ Sem defeito<br>☐ Defeito<br>☐ Precisa de definição',
}
# Peso relativo de cada coluna; a soma de cada tabela é normalizada para 100%.
PESOS = {'Caso': 6, 'Sessão': 6, 'P': 4, 'Quem': 12, 'Começa em': 14, 'Passos': 28,
         'Resultado esperado': 25, 'Missão': 34, 'Limite': 10, 'Resultado': 11}
CASO = re.compile(r'^\|\s*[A-Z]-\d+\s*\|')


def contar_casos_md(fonte: str) -> int:
    """Linhas com ID de caso dentro de tabelas cuja primeira coluna é "Caso" ou "Sessão"."""
    n, dentro = 0, False
    for linha in fonte.split('\n'):
        if not linha.lstrip().startswith('|'):
            dentro = False
        elif re.match(r'^\|\s*(Caso|Sessão)\s*\|', linha):
            dentro = True
        elif dentro and CASO.match(linha):
            n += 1
    return n

CSS = '''
@page { size: A4 landscape; margin: 14mm 12mm 16mm;
  @bottom-left { content: "%(rodape)s"; font: 8pt system-ui, sans-serif; color: #555 }
  @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 8pt system-ui, sans-serif; color: #555 } }
body { font: 10.5pt/1.4 system-ui, -apple-system, "Segoe UI", sans-serif; color: #111; }
h1 { font-size: 18pt; margin: 0 0 6px; }
h2 { font-size: 14pt; break-before: page; margin-top: 0; }
h2:first-of-type { break-before: auto; }
h3 { font-size: 12pt; margin: 14px 0 6px; }
table { width: 100%%; border-collapse: collapse; font-size: 9pt; margin: 6px 0 12px; }
table.casos { table-layout: fixed; }
th, td { border: 1px solid #999; padding: 4px 6px; vertical-align: top; text-align: left; overflow-wrap: anywhere; }
th { background: #eee; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
td.marcar { white-space: nowrap; line-height: 1.7; }
'''


def markdown_para_html(md_path: str) -> str:
    if shutil.which('pandoc'):
        return subprocess.run(['pandoc', md_path, '-f', 'gfm', '-t', 'html'],
                              capture_output=True, text=True, check=True).stdout
    # marked grava num arquivo: pela saída padrão, o bunx corta o HTML em 64 KB.
    for runner in (['bunx'], ['npx', '--yes']):
        if shutil.which(runner[0]):
            with tempfile.NamedTemporaryFile(suffix='.html', delete=False) as f:
                saida = f.name
            subprocess.run(runner + ['marked@12.0.2', '--gfm', '-i', md_path, '-o', saida],
                           capture_output=True, check=True)
            html = open(saida, encoding='utf-8').read()
            os.unlink(saida)
            return html
    sys.exit('Nenhum conversor de Markdown: instale pandoc, bun ou node.')


def colgroup(cabecalho: list[str]) -> str:
    pesos = [PESOS.get(c, 12) for c in cabecalho]
    total = sum(pesos)
    return '<colgroup>' + ''.join(f'<col style="width:{100 * p / total:.1f}%">' for p in pesos) + '</colgroup>'


def ajustar_tabelas(html: str) -> str:
    def ajustar(m: re.Match) -> str:
        tabela = m.group(0)
        cab = [re.sub(r'<[^>]+>', '', c).strip()
               for c in re.findall(r'<th(?:\s[^>]*)?>(.*?)</th>', tabela, re.S)]
        if cab and cab[0] in CAIXAS:
            tabela = re.sub(r'<table[^>]*>', '<table class="casos">' + colgroup(cab), tabela, count=1)
            tabela = re.sub(r'<td([^>]*)>\s*Não testado\s*</td>',
                            r'<td\1 class="marcar">' + CAIXAS[cab[0]] + '</td>', tabela)
        return tabela
    return re.sub(r'<table[^>]*>.*?</table>', ajustar, html, flags=re.S)


def achar_chrome() -> str:
    candidatos = [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        shutil.which('google-chrome') or '', shutil.which('chromium') or '', shutil.which('chromium-browser') or '',
    ]
    for c in candidatos:
        if c and os.path.exists(c):
            return c
    sys.exit('Chrome ou Chromium não encontrado.')


def main() -> None:
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    md_path, pdf_path, rodape = sys.argv[1], os.path.abspath(sys.argv[2]), sys.argv[3]
    fonte = open(md_path, encoding='utf-8').read()
    corpo = ajustar_tabelas(markdown_para_html(md_path))
    casos_md = contar_casos_md(fonte)
    casos_pdf = corpo.count('☐ Passou') + corpo.count('☐ Sem defeito')
    if casos_md != casos_pdf:
        sys.exit(f'Casos no .md: {casos_md}; com caixas no PDF: {casos_pdf}. '
                 'Confira se a coluna Resultado de cada caso diz "Não testado".')
    css = CSS % {'rodape': rodape.replace('"', "'")}
    html = (f'<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>{rodape}</title>'
            f'<style>{css}</style></head><body>{corpo}</body></html>')
    with tempfile.NamedTemporaryFile('w', suffix='.html', delete=False, encoding='utf-8') as f:
        f.write(html)
    subprocess.run([achar_chrome(), '--headless', '--no-pdf-header-footer',
                    f'--print-to-pdf={pdf_path}', f'file://{f.name}'],
                   capture_output=True, check=True)
    os.unlink(f.name)
    print(f'{pdf_path}: {casos_pdf} casos')


if __name__ == '__main__':
    main()
