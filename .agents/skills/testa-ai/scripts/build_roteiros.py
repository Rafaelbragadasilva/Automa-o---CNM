"""Gera as versões humana e agente de um roteiro a partir da fonte única (roteiro.md).

Uso: python3 build_roteiros.py roteiro.md pasta_saida [--pdf "Título · versão AAAA-MM-DD"]

Saídas em pasta_saida:
- roteiro-humano.md  sem os trechos <!-- só:agente -->; a coluna "Capacidade" vira "(exige: …)" nos Passos
- roteiro-agente.md  sem os trechos <!-- só:humano -->, com o protocolo (executor.md) no fim
- resultados.json    modelo que o agente preenche, um item por caso e por sessão
- roteiro-humano.pdf com --pdf (via build_pdf.py)

Confere antes de gravar e sai com erro se:
- um ID de caso se repete, ou não segue o padrão Letra-NN;
- a coluna Resultado de algum caso não diz "Não testado";
- um caso usa uma capacidade que não está no quadro "Capacidades do executor";
- as duas versões não têm exatamente os mesmos casos.
"""
import json
import os
import re
import subprocess
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
TRECHO = re.compile(r'<!--\s*só:(agente|humano)\s*-->(.*?)<!--\s*/só\s*-->\n?', re.S)
ID = re.compile(r'^[A-Z]-\d{2,3}$')


def remover_trechos(texto: str, manter: str) -> str:
    return TRECHO.sub(lambda m: m.group(2).lstrip('\n') if m.group(1) == manter else '', texto)


def celulas(linha: str) -> list[str]:
    return [c.strip() for c in linha.strip().strip('|').split('|')]


def tabelas(texto: str):
    """Devolve (inicio, fim, cabecalho, linhas) de cada tabela Markdown do texto."""
    linhas = texto.split('\n')
    i = 0
    while i < len(linhas) - 1:
        if linhas[i].lstrip().startswith('|') and re.match(r'^\s*\|[\s:|-]+\|\s*$', linhas[i + 1]):
            fim = i + 2
            while fim < len(linhas) and linhas[fim].lstrip().startswith('|'):
                fim += 1
            yield i, fim, celulas(linhas[i]), [celulas(l) for l in linhas[i + 2:fim]]
            i = fim
        else:
            i += 1


def casos(texto: str) -> list[dict]:
    """Linhas das tabelas cuja primeira coluna é "Caso" ou "Sessão", com o bloco em que estão."""
    saida = []
    for inicio, _, cab, linhas in tabelas(texto):
        if cab[0] not in ('Caso', 'Sessão'):
            continue
        anteriores = [l for l in texto.split('\n')[:inicio] if l.startswith('## ')]
        bloco = anteriores[-1][3:].strip() if anteriores else ''
        for l in linhas:
            item = dict(zip(cab, l))
            item['_id'] = l[0]
            item['_bloco'] = bloco
            item['_tipo'] = cab[0]
            saida.append(item)
    return saida


def tirar_coluna(texto: str, nome: str, anotar_em: tuple[str, ...] = ()) -> str:
    """Remove a coluna; se anotar_em nomeia outra coluna, o valor removido (quando não é "—")
    vai para o fim dela como "(exige: valor)"."""
    linhas = texto.split('\n')
    for inicio, fim, cab, _ in reversed(list(tabelas(texto))):
        if nome not in cab:
            continue
        k = cab.index(nome)
        destino = next((cab.index(a) for a in anotar_em if a in cab), None)
        for j in range(inicio, fim):
            c = celulas(linhas[j])
            valor = c[k].strip('`')
            if j >= inicio + 2 and destino is not None and valor not in ('', '—'):
                c[destino] += f' _(exige: {valor})_'
            del c[k]
            linhas[j] = '| ' + ' | '.join(c) + ' |'
    return '\n'.join(linhas)


def capacidades_declaradas(texto: str) -> set[str]:
    for _, _, cab, linhas in tabelas(texto):
        if cab[0] == 'Capacidade':
            return {l[0].strip('`') for l in linhas}
    return set()


def conferir(fonte: str) -> list[str]:
    erros, vistos = [], set()
    declaradas = capacidades_declaradas(fonte)
    for c in casos(fonte):
        cid = c['_id']
        if not ID.match(cid):
            erros.append(f'{cid}: ID fora do padrão Letra-NN')
        if cid in vistos:
            erros.append(f'{cid}: ID repetido')
        vistos.add(cid)
        if c.get('Resultado', '').strip() != 'Não testado':
            erros.append(f'{cid}: a coluna Resultado deve dizer "Não testado"')
        for cap in re.split(r'[,+]', c.get('Capacidade', '')):
            cap = cap.strip().strip('`')
            if cap and cap != '—' and cap not in declaradas:
                erros.append(f'{cid}: capacidade "{cap}" não está no quadro "Capacidades do executor"')
    return erros


def main() -> None:
    args = sys.argv[1:]
    titulo = None
    if '--pdf' in args:
        k = args.index('--pdf')
        titulo = args[k + 1]
        del args[k:k + 2]
    if len(args) != 2:
        sys.exit(__doc__)
    fonte_path, saida = args
    fonte = open(fonte_path, encoding='utf-8').read()
    erros = conferir(fonte)
    if erros:
        sys.exit('Fonte com problemas:\n- ' + '\n- '.join(erros))

    humano = tirar_coluna(remover_trechos(fonte, 'humano'), 'Capacidade', ('Passos', 'Missão'))
    executor = open(os.path.join(AQUI, '..', 'executor.md'), encoding='utf-8').read()
    agente = remover_trechos(fonte, 'agente').rstrip() + '\n\n---\n\n' + executor

    ids_h = [c['_id'] for c in casos(humano)]
    ids_a = [c['_id'] for c in casos(agente)]
    if ids_h != ids_a:
        sys.exit(f'As versões divergem: só na humana {sorted(set(ids_h) - set(ids_a))}, '
                 f'só na agente {sorted(set(ids_a) - set(ids_h))}. Casos não podem ficar dentro de <!-- só:... -->.')

    os.makedirs(saida, exist_ok=True)
    open(os.path.join(saida, 'roteiro-humano.md'), 'w', encoding='utf-8').write(humano)
    open(os.path.join(saida, 'roteiro-agente.md'), 'w', encoding='utf-8').write(agente)
    resultados = [{
        'caso': c['_id'], 'bloco': c['_bloco'], 'p': c.get('P', ''),
        'capacidade': c.get('Capacidade', ''), 'status': 'Não testado',
        'observado': '', 'evidencias': [], 'console': [], 'nota': '',
    } for c in casos(agente)]
    with open(os.path.join(saida, 'resultados.json'), 'w', encoding='utf-8') as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2)
    print(f'{len(resultados)} casos e sessões em {saida}')

    if titulo:
        subprocess.run([sys.executable, os.path.join(AQUI, 'build_pdf.py'),
                        os.path.join(saida, 'roteiro-humano.md'),
                        os.path.join(saida, 'roteiro-humano.pdf'), titulo], check=True)


if __name__ == '__main__':
    main()
