# Gerar o PDF do roteiro

O PDF é sempre gerado a partir do `.md`. Corrigiu o roteiro? Corrija o `.md` e gere o PDF de novo.

## Regras de layout

- **Página A4 em paisagem:** a tabela de casos tem 6 colunas e precisa de largura.
- **Larguras de coluna:** saem do nome de cada coluna (Passos e Missão as mais largas, Caso e P as mais estreitas), normalizadas para 100%.
- **Coluna Resultado:** num PDF não há lista suspensa, então ela traz caixas para marcar à mão: `☐ Passou ☐ Falhou ☐ Bloqueado`; nas sessões exploratórias, `☐ Sem defeito ☐ Defeito ☐ Precisa de definição`.
- **Quebras de página:** cada bloco começa numa página nova, e o cabeçalho da tabela se repete em cada página (`thead { display: table-header-group }`). Uma linha nunca é cortada entre páginas (`tr { break-inside: avoid }`).
- **Rodapé:** título, versão e "Página N de M".
- **Fonte:** 10 a 11 pt no corpo e 9 pt nas tabelas.

## Comando

```bash
python3 $SKILL/scripts/build_pdf.py roteiro.md roteiro.pdf "Roteiro de testes do <Sistema> · versão AAAA-MM-DD"
```

O script (em `scripts/` na pasta da skill, `$SKILL`, mostrada como "Base directory for this skill") aplica todas as regras acima:
- converte o Markdown com pandoc ou, sem ele, com `marked` via bunx ou npx;
- troca "Não testado" pelas caixas nas tabelas cuja primeira coluna é "Caso" ou "Sessão";
- gera o PDF com o Chrome ou o Chromium em modo headless;
- sai com erro se o número de casos do `.md` for diferente do número de caixas no PDF. Isso acontece quando algum caso não tem "Não testado" na coluna Resultado.

Normalmente o PDF sai de `build_roteiros.py --pdf`, que chama este script com a versão humana.

Precisa de: Python 3, Chrome ou Chromium, e pandoc ou bun ou node.

## Conferência antes de entregar

- Abra o PDF e confira a primeira e a última página de cada bloco: nenhuma linha cortada, cabeçalho repetido, caixas de marcar visíveis.
- O número de casos no PDF é igual ao do `.md`.
- Não há caracteres trocados (acentos, "§", "º", "→").
