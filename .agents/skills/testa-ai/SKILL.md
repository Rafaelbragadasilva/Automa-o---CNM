---
name: testa-ai
description: Use when asked to write a manual or agent-executed test script, test plan, acceptance checklist or "roteiro de testes" (QA, homologação, UAT, regressão, release sign-off) for any project, to be run by human testers or by an AI agent with a browser, in Markdown, PDF or a shared document.
---

# Roteiros de testes

## Visão geral

Um roteiro é uma ferramenta que um executor sem acesso ao código (uma pessoa ou um agente de IA) roda sozinho, na ordem em que o time dividir, marcando caso a caso. Todo caso precisa ser **executável com os dados que existem**, **julgável num olhar** e **independente de quem rodou o quê antes**. Um agente executor julga com mais condescendência que uma pessoa (resultado vago vira Passou), por isso o resultado esperado é sempre exato.

## Uma fonte, duas saídas

Os arquivos de apoio ficam na pasta desta skill, mostrada como "Base directory for this skill" quando ela é carregada (abaixo, `$SKILL`; troque pelo caminho completo). Rode os scripts de qualquer pasta, sempre pelo caminho completo, nunca `scripts/…` relativo à pasta do projeto.

Escreva **uma** fonte, `roteiro.md`, começando de `$SKILL/template.md`. No repositório do projeto, guarde a fonte junto da documentação (por exemplo `docs/roteiro_testes/roteiro.md`): a próxima versão parte dela, e os IDs publicados se mantêm. Gere as versões com:

```bash
python3 $SKILL/scripts/build_roteiros.py roteiro.md saida/ --pdf "Roteiro de testes do <Sistema> · versão AAAA-MM-DD"
```

| Saída | Para quem | O que muda |
|---|---|---|
| `roteiro-humano.md` e `.pdf` | Testador | Sem os trechos `<!-- só:agente -->`; a coluna Capacidade vira "(exige: …)" nos Passos; caixas de marcar no PDF |
| `roteiro-agente.md` e `resultados.json` | Agente de IA | Com guardas, capacidades e o protocolo de `$SKILL/executor.md` no fim; o agente preenche o JSON |

Os casos são os mesmos nas duas, com os mesmos IDs. Trecho exclusivo de uma versão vai entre `<!-- só:agente -->` ou `<!-- só:humano -->` e `<!-- /só -->`; caso nunca entra num trecho exclusivo. Se o pedido não diz quem executa, gere as duas. Depois da rodada, junte os resultados de todos os lotes num relatório:

```bash
python3 $SKILL/scripts/relatorio.py lote1/resultados.json lote2/resultados.json relatorio.md --pdf "…"
```

## Blocos fixos, por tipo de teste

| Bloco | Tipo | O que contém |
|---|---|---|
| A | Fumaça | Cada conta entra e vê a tela inicial. Se falhar, a rodada para |
| B | E2E | Uma jornada completa por perfil, como grupo de cadeia ("continua de B-NN"), um executor por grupo |
| C | Funcional | Cada regra, validação e mensagem, cada caso no seu registro de partida |
| D | Segurança | Para cada perfil, ao menos um acesso negado pela tela **e** pela URL direta; isolamento entre organizações/donos; sessão. Sondagens à API exigem a capacidade `http` |
| E | Exploratório | Sessões com missão (tabela própria, abaixo), nunca casos com passos inventados |
| F | Regressão | Tabela "Gatilho · Casos a repetir" com IDs dos outros blocos. Não cria casos |

Dentro de um bloco, agrupe por área da tela (`### C.1 Minha mesa`). Um bloco sem casos aplicáveis fica com uma linha dizendo por quê.

## Partes da fonte

Siga a ordem e as tabelas de `template.md`. O que o template não mostra:

- **Endereço** que você deduziu e não confirmou leva "(confirmar)" e entra nas pendências.
- **Guardas** (só agente): além de endereço, produção e ações proibidas, o que fazer se aparecer uma tela de login da hospedagem ou de SSO antes do sistema (parar, Bloqueado, pendência).
- **Capacidades** (só agente): os valores da coluna Capacidade (`http`, `email`, `duas-sessoes`, `banco-leitura` ou outros que o projeto precise).
- **Lotes:** login e tentativas que o sistema recusa não gravam, mas as recusas de escrita ficam num lote próprio. Lote que não grava só usa registros que nenhum outro lote altera. Caso que só grava se houver defeito (a escrita deveria ser recusada) fica num lote próprio, rodado por último, com "Grava dados?" = "Só se falhar".
- **Plano de cobertura:** fica de fora o que nenhuma capacidade declarada alcança (carga, desempenho com meta, queda de rede) e o que os testes automatizados do repositório já cobrem.
- **Pendências:** registros que faltam, dados do ambiente não confirmados e **decisões** (comportamento suspeito sem regra escrita, por exemplo um perfil que lê dados de outro; vira caso do bloco D quando a regra for decidida).
- **Problemas já conhecidos** ≠ **Funcionalidades não disponíveis** (não implementado não é defeito).

## Contrato de cada caso (uma linha)

| Coluna | Conteúdo obrigatório |
|---|---|
| Caso | Letra do bloco + número (C-07). Nunca renumere um ID publicado; casos novos entram no fim do bloco. Ao converter um roteiro antigo para os blocos A–F, os IDs são novos e "O que mudou" diz isso |
| P | P0 (perda/vazamento de dado, jornada principal travada) · P1 (regra de negócio) · P2 (operação diária) · P3 (apresentação) |
| Quem | Uma conta da tabela de contas, ou "— (sem login)". Caso que precisa de duas contas ao mesmo tempo: a segunda entra nos Passos e o caso leva a capacidade `duas-sessoes` |
| Começa em | Registro e estado, da tabela de dados; ou "continua de X-NN" num grupo de cadeia |
| Passos | Ações numeradas com o **rótulo visível ou nome acessível** do elemento ("Informar renda comprovada", não "o lápis") e os valores digitados. Atalho de teclado diz onde fica o foco antes ("clique no título da página e tecle /") |
| Resultado esperado | Observável e exato: texto entre aspas, status, o que aparece ou some. **Ação que grava termina conferindo depois de recarregar a página** (o status continua X, o histórico mostra Y): aviso temporário some e não prova gravação. Uma ação, um veredicto. Trecho que varia fica fora das aspas ou como `<data de hoje>` |
| Capacidade | O que o executor precisa além do navegador (`http`, `email`, `duas-sessoes`) ou `—` |
| Resultado | Não testado |

Sessões exploratórias (bloco E) usam outra tabela: `Sessão · P · Quem · Começa em · Missão · Limite · Capacidade · Resultado`. Missão = área, risco a investigar e o que conta como achado. Limite = tempo (pessoa) ou número de ações (agente). Comportamento sem regra escrita é **Precisa de definição**, nunca Falhou.

## Antes de escrever os casos

- **Ache a fonte de cada coisa no projeto, qualquer que seja a stack:** regras e validações (banco, backend, schemas), permissões (políticas, middleware, guardas de rota, checagens de papel), dados de teste (seed, fixtures, factories), textos (i18n, componentes), testes automatizados existentes. Leia o `CLAUDE.md`/README do projeto para ambiente, contas e recarga.
- **Use a definição vigente, não a primeira que a busca acha.** Uma regra pode ter sido redefinida, renomeada ou envolvida por outra camada depois (migration posterior, middleware novo, função que chama a antiga). Siga até a última definição; com banco local, leia a que está em execução.
- **O oráculo é a regra no código, não o manual.** Se o manual foi gerado do mesmo código, ele é objeto de teste, não fonte do esperado. Se o projeto tem banco ou ambiente local **na mesma versão do código lido**, executar a regra (numa transação desfeita no fim) é melhor que só lê-la; em outra versão, fique na leitura e diga isso na entrega.
- **Defeito achado enquanto escreve:** se a regra é clara e o código a viola (por exemplo, a permissão existe para os outros perfis e falta para um), o caso entra com o esperado **correto**, que vai falhar, e o defeito vai na sua resposta ao usuário. Sem regra clara, é decisão em Pendências. Defeito já corrigido noutra branch, mas ausente do build testado, continua em "Defeitos achados", com a referência da correção.
- **Valores que dependem do dia da carga** (contagens, datas, prazos): use `<data de hoje>`, "…" ou uma relação ("o prazo vence depois de `<data de hoje>`"), nunca o número do dia em que você escreveu.
- **Copie as mensagens do código.** Texto não achado vai marcado "(conferir)", nunca inventado.
- **Ligue cada caso a um registro de partida.** Sem registro naquele estado: se pode alterar os dados de teste, acrescente ao seed; se não pode, cite "(pendência P1)" e liste em Pendências.
- **Validação do navegador vem antes da do sistema.** Campo `type=email`, `required`, `min`/`max` barra o envio num balão do navegador, sem a mensagem do sistema. Para testar a mensagem do sistema, use um valor que o navegador aceita e a regra recusa; para testar o campo vazio ou malformado, o esperado é "o formulário não é enviado e a tela continua em X".
- **Lote que não grava:** confira no código que cada ação do lote só lê. Chamada ao servidor que monta uma prévia (gerar documento, simular) precisa ser de leitura; se gravar, o caso sai do lote.
- **Matriz de acesso:** para cada perfil × recurso sensível que o código restringe, um caso negativo no bloco D.
- **Limite de casos pedido:** corte primeiro os P3, depois os P2; os P0 (bloco A e a matriz de acesso) ficam. Diga na entrega o que ficou de fora.
- **Carga do ambiente:** a tabela de dados descreve o que o seed da branch carrega. Se o ambiente pode ter outra carga (outra branch, dados de rodadas anteriores), isso vira pendência "recarregar no dia da rodada e confirmar a versão", e os esperados evitam contagens globais.
- **Identificadores estáveis** (nome, documento sintético); números gerados são lidos na tela primeiro.
- **Só dados sintéticos.** Serviço externo real: confirme que o ambiente o simula.

## Formatos

- **Fonte `.md`:** a verdade. Corrigiu? Corrija a fonte e gere de novo.
- **PDF:** só pelo script; regras em `$SKILL/pdf.md`.
- **Documento compartilhado:** mesma estrutura da versão humana; Resultado e Gravidade em listas suspensas.

## Entrega

A resposta ao usuário traz, nesta ordem:

1. **Defeitos achados ao escrever**, cada um com o caso que o cobre e onde está no código. Vêm primeiro porque não esperam a rodada.
2. **Pendências que travam a rodada** (registros que faltam, ambiente a confirmar, decisões).
3. Casos por bloco e a tabela de lotes, em uma linha cada.
4. Caminho completo de cada arquivo gerado (fonte, versões, PDF, resultados).

## Erros comuns

| Erro | Correção |
|---|---|
| "Conforme a regra do produto", "comportamento coerente" no esperado | Cite a regra; sem regra escrita, vira sessão exploratória |
| Esperado termina no aviso ("Aparece 'Salvo'") | Acrescente a conferência depois de recarregar |
| Dois veredictos num caso | Separe em dois IDs |
| Bloco D só com casos pela tela | Repita o acesso negado pela URL direta |
| Teste de carga ou de meta de tempo como caso | Vai para "fica de fora" no plano de cobertura |
| Limite de tentativas testado com conta compartilhada | Use conta descartável ou deixe de fora |
| Bloco F com casos novos | Só IDs de outros blocos |
| Letras de bloco inventadas | A–F, nesta ordem |
| Identificador novo que já existe noutro registro ou branch | Procure o valor em todos os dados de teste (e branches abertas) antes de propor |
