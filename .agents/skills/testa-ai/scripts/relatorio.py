"""Gera o relatório de uma rodada a partir do resultados.json preenchido pelo agente executor.

Uso: python3 relatorio.py resultados.json [mais_resultados.json ...] relatorio.md [--pdf "Título · versão"]

Com vários arquivos (um por lote ou por executor), junta os resultados: cada caso vale pelo
arquivo que o executou; os demais arquivos o trazem como "Não testado".

O relatório traz: resumo por status, resumo por bloco, defeitos (Falhou), bloqueios,
pontos que precisam de definição, casos sem capacidade e casos não executados.
Sai com erro se algum status não for um dos válidos, se um Falhou vier sem "observado" ou sem
evidência, se um Bloqueado ou Precisa de definição vier sem "nota", se dois arquivos executaram
o mesmo caso ou se os arquivos não trazem os mesmos casos.
"""
import json
import os
import subprocess
import sys
from collections import Counter, defaultdict

AQUI = os.path.dirname(os.path.abspath(__file__))
STATUS = ['Passou', 'Falhou', 'Bloqueado', 'Precisa de definição', 'Sem capacidade', 'Não testado']


def tabela(cab: list[str], linhas: list[list[str]]) -> str:
    limpo = lambda v: str(v).replace('|', '/').replace('\n', ' ')
    saida = ['| ' + ' | '.join(cab) + ' |', '| ' + ' | '.join('---' for _ in cab) + ' |']
    saida += ['| ' + ' | '.join(limpo(v) for v in l) + ' |' for l in linhas]
    return '\n'.join(saida)


def juntar(caminhos: list[str]) -> tuple[list[dict], list[str]]:
    """Um item por caso, na ordem do primeiro arquivo; vale o arquivo que executou o caso."""
    listas = [json.load(open(c, encoding='utf-8')) for c in caminhos]
    erros, base = [], listas[0]
    ids = [i['caso'] for i in base]
    for c, lista in zip(caminhos[1:], listas[1:]):
        if [i['caso'] for i in lista] != ids:
            erros.append(f'{c}: não traz os mesmos casos de {caminhos[0]} (gere todos do mesmo roteiro)')
    if erros:
        return base, erros
    itens = []
    for k, cid in enumerate(ids):
        executados = [(c, l[k]) for c, l in zip(caminhos, listas) if l[k]['status'] != 'Não testado']
        if len(executados) > 1:
            erros.append(f'{cid}: executado em mais de um arquivo ({", ".join(c for c, _ in executados)})')
        itens.append(executados[0][1] if executados else base[k])
    return itens, erros


def main() -> None:
    args = sys.argv[1:]
    titulo = None
    if '--pdf' in args:
        k = args.index('--pdf')
        titulo = args[k + 1]
        del args[k:k + 2]
    if len(args) < 2:
        sys.exit(__doc__)
    *entradas, saida = args
    itens, erros = juntar(entradas)
    for i in itens:
        if i['status'] not in STATUS:
            erros.append(f"{i['caso']}: status \"{i['status']}\" inválido")
        if i['status'] == 'Falhou' and (not i.get('observado') or not i.get('evidencias')):
            erros.append(f"{i['caso']}: Falhou sem \"observado\" ou sem evidência")
        if i['status'] in ('Bloqueado', 'Precisa de definição') and not i.get('nota'):
            erros.append(f"{i['caso']}: {i['status']} sem \"nota\" (motivo ou pergunta)")
    if erros:
        sys.exit('resultados.json com problemas:\n- ' + '\n- '.join(erros))

    total = Counter(i['status'] for i in itens)
    por_bloco = defaultdict(Counter)
    for i in itens:
        por_bloco[i['bloco']][i['status']] += 1

    partes = ['# Relatório da rodada', '', '## Resumo', '',
              tabela(['Status', 'Quantidade'], [[s, total.get(s, 0)] for s in STATUS] + [['Total', len(itens)]]),
              '', '## Por bloco', '',
              tabela(['Bloco'] + STATUS, [[b] + [c.get(s, 0) for s in STATUS] for b, c in por_bloco.items()])]

    def secao(titulo_secao: str, status: str, cab: list[str], campos):
        sel = [i for i in itens if i['status'] == status]
        partes.extend(['', f'## {titulo_secao}', ''])
        partes.append(tabela(cab, [campos(i) for i in sel]) if sel else 'Nenhum.')

    secao('Defeitos', 'Falhou', ['Item', 'P', 'Observado', 'Evidências', 'Console', 'Nota'],
          lambda i: [i['caso'], i.get('p', ''), i['observado'], ', '.join(i['evidencias']),
                     '; '.join(i.get('console', [])), i.get('nota', '')])
    secao('Bloqueados', 'Bloqueado', ['Item', 'Motivo'], lambda i: [i['caso'], i.get('nota') or i.get('observado', '')])
    secao('Precisa de definição', 'Precisa de definição', ['Item', 'O que foi observado', 'Pergunta ao responsável'],
          lambda i: [i['caso'], i.get('observado', ''), i.get('nota', '')])
    secao('Sem capacidade', 'Sem capacidade', ['Item', 'Capacidade exigida'], lambda i: [i['caso'], i.get('capacidade', '')])
    secao('Não executados', 'Não testado', ['Item', 'Bloco'], lambda i: [i['caso'], i['bloco']])

    open(saida, 'w', encoding='utf-8').write('\n'.join(partes) + '\n')
    print(f"{saida}: {len(itens)} itens de {len(entradas)} arquivo(s), {total.get('Falhou', 0)} defeito(s)")
    if titulo:
        pdf = os.path.splitext(saida)[0] + '.pdf'
        subprocess.run([sys.executable, os.path.join(AQUI, 'build_pdf.py'), saida, pdf, titulo], check=True)


if __name__ == '__main__':
    main()
