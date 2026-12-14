# Scripts de exploração

Não são testes — são scripts de **um disparo** usados para mapear o produto
durante a exploração. Rodam contra o ambiente real e alguns deles **gravam
dados**. Os que gravam estão marcados.

Rodar com `node scripts/<arquivo>.mjs`. As credenciais vêm do `.env`.

| Script | O que faz | Grava? |
|---|---|---|
| `env.mjs` | Carrega o `.env` sem dependência externa | — |
| `session.mjs` | Login no console SASI (aguarda hidratação do React) + helpers | — |
| `01-login.mjs` | Dump do formulário de login | — |
| `02-auth.mjs` | Login e dump da navegação principal | — |
| `03-educacao.mjs` | Abre o módulo Educação | — |
| `04-mapa.mjs` | Mapa de elementos clicáveis do console | — |
| `05-educ-deep.mjs` | Varredura profunda do app Educação | — |
| `06-bundle-grep.mjs` | Baixa os chunks JS e procura rotas | — |
| `07-rotas.mjs` | Percorre as 6 rotas de Educação e captura as chamadas de API | — |
| `08-shell-cache.mjs` | Inspeciona o payload do `/api/shell-cache` | — |
| `09-shell-req.mjs` | Captura requisição/resposta do shell-cache | — |
| `10-reqs.mjs` | Captura **todas** as requisições de rede da página | — |
| `12-wizard.mjs` | Estrutura do assistente e validação da etapa 1 | — |
| `13-diag.mjs` | Diagnóstico de sessão (cookies sem valores) | — |
| `14-wizard-passos.mjs` | Percorre as etapas do assistente | — |
| `15-etapas34-detalhe.mjs` | Etapas 3–4 e detalhe do protocolo | — |
| `16-detalhe-deep.mjs` | Estrutura completa do painel de conferência | — |
| `17-e2e-aprovar.mjs` | Cria e tenta aprovar | **sim** |
| `18-gate-aprovacao.mjs` | Procura o gate que libera a aprovação | — |
| `19-um-clique.mjs` | Observa um clique isolado em “Conferir campo” | — |
| `20-gate-completo.mjs` | Gate de aprovação com documentos | **sim** |
| `21-aprovar-final.mjs` | Aprovação ponta a ponta | **sim** |
| `22-aprovar-rejeitar.mjs` | Captura de rede da aprovação | **sim** |
| `23-handler.mjs` | Procura o handler no bundle lazy-loaded | — |
| `24-sonda-aprovar.mjs` | Sonda do clique em “Aprovar” (diff de DOM) | — |
| `25-confirmacao.mjs` | Diálogo de confirmação da aprovação | **sim** |
| `26-rejeitar.mjs` | Fluxo de rejeição | **sim** |
| `27-rejeitar2.mjs` | Conclusão do fluxo de rejeição | **sim** |
| `28-check-listas.mjs` | Paginação em listas vazias | — |
| `29-inventario.mjs` | Inventário agregado (contagens, sem PII) | — |
| `30-responsavel-vinculo.mjs` | Verifica a QP-03 (ficha e vínculo do responsável) | — |
| `31`–`53` | Rematrículas e Transferências: wizards, listas, filtros, diálogos e sessões | **sim** (parcial) |
| `54-rede-tabs.mjs` | Mapa das três abas da Rede (colunas, botões, chamadas de API) | — |
| `55-rede-formularios.mjs` | Formulários de cadastro e menus de ação das três abas | — |
| `56-rede-detalhes.mjs` | Fichas e ações de linha (só estrutura, sem PII) | — |
| `57-rede-assistentes.mjs` | Etapas dos assistentes de unidade e aluno; diálogo *Vincular* | — |
| `58-criar-unidade.mjs` | Assistente de unidade até o formulário de série | — |
| `59-criar-unidade-completa.mjs` | Cadastro completo de unidade, com API e listagem | **sim** |
| `60`–`62` | Cadastro de aluno pelo assistente de 5 etapas e efeitos colaterais | **sim** |
| `63-responsavel-vincular.mjs` | Cadastro de responsável e abertura do diálogo *Vincular* | **sim** |
| `64-vincular-aluno.mjs` | Vínculo responsável↔aluno | **sim** |
| `65-rede-filtros-busca.mjs` | Formato das linhas e comportamento de busca/filtro | — |
| `66`–`70` | Regras de vínculo e principal (resp. criado pelo assistente, vínculo manual) | **sim** (parcial) |
| `71-checagens-finais.mjs` | Distribuição de alunos por unidade; principal do vínculo | — |
| `72-turmas-vagas.mjs` | Ocupação das turmas por unidade (vagas livres / lotadas) | — |
| `73-airao-login.mjs` | Acesso e mapa de rotas do tenant **Novo Airão** | — |
| `74-airao-inventario.mjs` | Inventário do tenant Novo Airão (contagens, unidades, turmas) | — |
| `75-airao-existentes.mjs` | Estado dos registros que já existiam no tenant | — |
| `76-airao-fase1-unidade.mjs` | Execução: cria a unidade nova com turmas 2026/2027 | **sim** |
| `77-airao-fase2-matriculas.mjs` | Execução: cria 5 matrículas na Central | **sim** |
| `78-airao-fase3-aprovar-rejeitar.mjs` | Execução: aprova 3 e rejeita 2 matrículas | **sim** |
| `79-airao-fase4-responsavel.mjs` | Execução: cria o responsável e vincula 2 alunos | **sim** |
| `80-airao-debug-vinculo.mjs` | Depuração: busca de aluno dentro de *Alunos vinculados* | — |
| `81-airao-fase5-rematricula-transferencia.mjs` | Execução: 2 rematrículas e 2 transferências | **sim** |
| `82-airao-debug-transferencia.mjs` | Depuração: etapas do assistente de transferência | — |
| `83-airao-verificar-pedidos.mjs` | Verificação (leitura) do estado das seis abas | — |
| `84-airao-recusa-transferencia.mjs` | Confere a recusa por pedido em aberto | — |
| `85-airao-fase6-segunda-transferencia.mjs` | Execução: 2ª transferência (aprova matrícula de teste e transfere) | **sim** |
| `86-airao-matricula-nova.mjs` | Execução: cria 1 matrícula nova na Central e a confere na listagem | **sim** |
| `87-airao-confirmar-aluno.mjs` | Confirma o pré-cadastro do aluno criado por uma matrícula (leitura) | — |
| `airao-dados.mjs` | Dados sintéticos determinísticos da execução em Novo Airão | — |
| `airao-ui.mjs` | Passos de UI do tenant Novo Airão (compartilhados pelas fases) | — |

> Os scripts que leem dados do ambiente devolvem **apenas contagens e
> estrutura**. Um script inicial que despejava PII em disco foi removido e
> substituído pelo `29-inventario.mjs`.

A suíte de verdade está em `tests/`. Esses scripts existem para reexplorar o
ambiente sem precisar reescrever a automação.
