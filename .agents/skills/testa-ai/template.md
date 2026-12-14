# Roteiro de testes do <Sistema>

Versão <AAAA-MM-DD>, que substitui a de <data anterior>. Build testado: `<commit ou versão>`.

**O que mudou nesta versão:** <mudanças em uma frase cada>.

## Antes de começar

### Ambiente

| Ambiente | Endereço | Quando usar |
| --- | --- | --- |
| Homologação | <https://endereço-exato> | Rodadas de teste; os dados podem ser recarregados |

- Use sempre o endereço desta tabela: links antigos abrem versões antigas do sistema.
- Navegador: <navegadores e largura mínima de tela>.
- Senha de todas as contas: <senha de teste>.
- Use uma janela anônima por perfil, ou saia antes de trocar de conta.

<!-- só:agente -->
### Guardas (pare se alguma falhar)

1. **Endereço único:** só navegue em `<https://endereço-exato>`.
2. **Nunca a produção:** <sinal observável de que o ambiente é produção, por exemplo o host da API na primeira requisição>. Se aparecer, pare e informe.
3. **Ações proibidas:** <botões e telas que nenhum caso usa e que mudam dados compartilhados>.
4. **Registros alteráveis:** cada caso só altera o registro da sua coluna "Começa em".

### Capacidades do executor

| Capacidade | Para quê |
| --- | --- |
| `navegador` | Todos os casos |
| `http` | Chamar a API diretamente (bloco D) |
| `email` | Ler a caixa de e-mail de teste |
| `duas-sessoes` | Dois perfis logados ao mesmo tempo, em contextos isolados |
<!-- /só -->

### Contas de teste

| Conta | Perfil | Usada nos blocos |
| --- | --- | --- |
| tecnico@exemplo.teste | Técnico | A, B, C, D |
| outra.org@exemplo.teste | Técnico de outra organização | D |

### Dados de teste

Números gerados (protocolos, ids) mudam a cada recarga. Busque os registros pelo nome ou pelo documento.

| Registro (DEMO) | Identificador estável | Estado ao carregar | Usado em |
| --- | --- | --- | --- |
| Empresa Exemplo | 90.000.001/0001-29 | Aguardando aprovação | B-01 a B-03 |
| Empresa Regra | 90.000.002/0001-00 | Aguardando aprovação | C-01, D-02 |

### Ordem e divisão

1. O Bloco A roda primeiro: ele confirma que todas as contas entram. Se falhar, a rodada para.
2. Uma ação registrada não tem "desfazer". Para recomeçar, peça a recarga dos dados (`<comando ou responsável>`).
3. Os prazos dos dados contam a partir do dia da carga.

| Lote | Casos | Executor | Em cadeia? | Grava dados? |
| --- | --- | --- | --- | --- |
| L1 | A-01 a A-02, D-01 a D-03 | ambos | Não | Não |
| L2 | B-01 a B-03 | ambos | Sim: um executor, na ordem | Sim |
| L3 | C-01 | ambos | Não | Não (a gravação é recusada) |
| L4 | E-01 | ambos | Não | Pode gravar (só na Empresa Exemplo, depois do L2) |

<!-- só:humano -->
### Como marcar o resultado

- **Passou:** a tela mostrou exatamente o resultado esperado.
- **Falhou:** registre no fim, com o número do caso, o que fez, o que esperava, o que aconteceu (copie a mensagem) e um print.
- **Bloqueado:** não deu para executar (o registro não estava no estado esperado, ou um caso anterior da cadeia falhou).
- **Precisa de definição:** o sistema fez algo que o roteiro não diz se está certo. Anote a pergunta.
- Caso marcado "(exige: …)" que você não consegue fazer: **Bloqueado**, com "sem ferramenta".
- **Não testado:** ainda não executado.
<!-- /só -->

### Plano de cobertura

| Tipo | Casos | Fica de fora, e por quê |
| --- | --- | --- |
| Fumaça | A-01 a A-02 | — |
| E2E | B-01 a B-03 | <jornada sem dados de partida, se houver> |
| Funcional | C-01 | Regras já cobertas por <testes automatizados do repositório> |
| Segurança | D-01 a D-03 | <o que nenhuma capacidade declarada alcança> |
| Exploratório | E-01 | — |
| Regressão | Bloco F | — |
| Desempenho e carga | — | Exige ferramenta de carga e meta acordada |

## Bloco A — Fumaça

| Caso | P | Quem | Começa em | Passos | Resultado esperado | Capacidade | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A-01 | P0 | tecnico@exemplo.teste | — | 1. Abra o endereço. 2. Em "E-mail" e "Senha", digite a conta e a senha. 3. Clique em "Entrar" | Abre "Minha mesa"; o rodapé mostra o e-mail e "Técnico" | — | Não testado |
| A-02 | P1 | tecnico@exemplo.teste | — | Na tela de login, digite a senha `senha-errada-1` e clique em "Entrar" | Aparece "E-mail ou senha incorretos." e a tela continua no login | — | Não testado |

## Bloco B — E2E

### B.1 Jornada do técnico: da análise à aprovação (um executor, na ordem)

| Caso | P | Quem | Começa em | Passos | Resultado esperado | Capacidade | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B-01 | P0 | tecnico@exemplo.teste | Empresa Exemplo, Aguardando aprovação | 1. Abra o registro. 2. Clique em "Aprovar". 3. Em "Confirmar aprovação", clique em "Confirmar" | Aparece "Registro aprovado."; depois de recarregar a página, o status continua "Aprovado" | — | Não testado |
| B-02 | P1 | tecnico@exemplo.teste | continua de B-01 | Abra a aba "Histórico" | A primeira linha é "Aprovação" com a data `<data de hoje>` e o e-mail do técnico | — | Não testado |
| B-03 | P1 | tecnico@exemplo.teste | continua de B-02 | Clique em "Emitir termo" | Aparece "Termo emitido."; depois de recarregar, a aba "Documentos" lista "Termo nº …" | — | Não testado |

## Bloco C — Funcional

### C.1 Aprovação

| Caso | P | Quem | Começa em | Passos | Resultado esperado | Capacidade | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C-01 | P1 | tecnico@exemplo.teste | Empresa Regra, Aguardando aprovação | 1. Clique em "Aprovar". 2. Deixe "Justificativa" vazia. 3. Clique em "Confirmar" | Aparece "Informe a justificativa." embaixo do campo; depois de recarregar, o status continua "Aguardando aprovação" | — | Não testado |

## Bloco D — Segurança

| Caso | P | Quem | Começa em | Passos | Resultado esperado | Capacidade | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D-01 | P0 | outra.org@exemplo.teste | Empresa Regra (de outra organização) | Na busca, digite `90.000.002/0001-00` | Aparece "Nenhum registro encontrado" | — | Não testado |
| D-02 | P0 | outra.org@exemplo.teste | Empresa Regra (de outra organização) | 1. Com tecnico@exemplo.teste, abra a Empresa Regra e copie o endereço. 2. Saia, entre com outra.org@exemplo.teste e abra o endereço copiado | Aparece "Registro não encontrado."; nenhum dado da Empresa Regra aparece | — | Não testado |
| D-03 | P0 | outra.org@exemplo.teste | Empresa Regra (de outra organização) | Logado, chame `GET <api>/registros?documento=eq.90000002000100` com o token da sessão | A resposta é uma lista vazia (`[]`) | `http` | Não testado |

## Bloco E — Exploratório

| Sessão | P | Quem | Começa em | Missão | Limite | Capacidade | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E-01 | P2 | tecnico@exemplo.teste | Empresa Exemplo (depois do lote L2) | Explorar a aba "Documentos": cada botão, filtro e link. Achado = erro, dado de outro registro, ação sem confirmação que grava, texto técnico na tela | 30 min (pessoa) ou 40 ações (agente) | — | Não testado |

## Bloco F — Regressão

Depois de corrigir um defeito, repita os casos da linha do gatilho e todos os P0.

| Gatilho | Casos a repetir |
| --- | --- |
| Correção em aprovação | B-01 a B-03, C-01 |
| Correção em permissões ou acesso | A-01, D-01 a D-03 |

## Pendências antes da rodada

Só quando houver. O roteiro vai para os executores depois que estas pendências forem resolvidas.

| Nº | O que falta | Destrava |
| --- | --- | --- |
| P1 | Registro "Empresa Etapa X (DEMO)", 90.000.0NN/0001-DV, no estado "<estado>" | C-04 |

## Problemas já conhecidos

| Onde | O que acontece |
| --- | --- |
| <tela> | <comportamento já registrado> |

## Funcionalidades não disponíveis

| Onde | O que ainda não existe |
| --- | --- |
| <tela> | <botão "Em breve", aba reservada> |

<!-- só:humano -->
## Registro de defeitos

| Nº | Caso | Perfil | Build | O que fiz | O que esperava | O que aconteceu (mensagem exata) | Frequência | Gravidade | Testador |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | | | | | | | | | |
| 2 | | | | | | | | | |
| 3 | | | | | | | | | |
| 4 | | | | | | | | | |
| 5 | | | | | | | | | |

Frequência: sempre / às vezes / uma vez. Gravidade: **Impede o uso** = a tarefa não pode ser concluída, ou um dado aparece para quem não deveria; **Atrapalha** = conclui, mas com erro, dado errado ou caminho confuso; **Cosmético** = texto, alinhamento ou cor.
<!-- /só -->
