# Adendo ao teste exploratório — Rede educacional (Unidades, Alunos, Responsáveis)

**Data:** 11/11/2026
**Ambiente:** `https://cnm-borba.sasi.net` (console autenticado)
**Escopo:** abas **Unidades**, **Alunos** e **Responsáveis** (módulo *Rede educacional*)
**Referência funcional:** PRD `Cidade na Mão / Urucurituba`, versão 1.0, de 30/10/2026.
**Documentos relacionados:** `relatorio-borba.md` (exploração somente leitura, 30/10),
`relatorio-automacao-borba.md` (Central de Matrículas, 09/11) e o ciclo de
Rematrículas/Transferências de 10/11.

Este adendo cobre o CRUD da rede municipal — as três abas que faltavam na
automação. Onde se contradiz com os relatórios anteriores, vale a evidência
mais recente.

---

## 1. Mapa das três abas

| Aba | Rota | Listagem | API (Supabase REST) |
|---|---|---|---|
| Unidades | `/provider/educacao/unidades` | UNIDADE · TIPO · ZONA · DIRETOR · ALUNOS/CAPACIDADE · OCUPAÇÃO · SITUAÇÃO | `edu_unidades_v`, `edu_unidades`, `edu_turmas`, `rpc/edu_vagas` |
| Alunos | `/provider/educacao/alunos` | ALUNO · MATRÍCULA · UNIDADE · TURNO · SITUAÇÃO | `edu_alunos_v`, `edu_unidades`, `edu_turmas` |
| Responsáveis | `/provider/educacao/responsaveis` | RESPONSÁVEL · CPF · ALUNOS VINCULADOS · TELEFONE · SITUAÇÃO | `edu_responsaveis_v`, `rpc/edu_salvar_vinculo` |

Busca: *Buscar unidade* / *Buscar por nome do aluno* / *Buscar por nome ou CPF*.
Filtro avançado: Unidades (Tipo, Zona, Vagas) e Alunos (Unidade, Série/etapa).
**Responsáveis não tem filtro avançado** — só a busca.

### Formulários

| Aba | Forma | Observações |
|---|---|---|
| Unidades | Assistente de **3 etapas**: Informação, Endereço, Turmas e vagas | A etapa 3 define as séries: "o total de vagas da unidade é a soma das séries" |
| Alunos | Assistente de **5 etapas**: Pessoal, Responsável, Endereço, Matrícula, Benefícios | "ao concluir, o pedido de matrícula vai para a Central" |
| Responsáveis | Formulário de **1 etapa** | "Depois de salvar, vincule os alunos" |

Fichas (diálogos): Unidades tem as abas *Dados*, *Ocupação* e *Turmas e vagas*;
Responsáveis tem *Dados* e *Alunos vinculados*; Alunos é uma ficha única com
*Anexar* (3 documentos), *Excluir* e *Editar*.

---

## 2. Achados novos

### BOR-FUNC-004 — Só o assistente de Alunos cria a ficha do responsável

**Severidade:** Média (regra de negócio inconsistente entre módulos)
**Status:** Reproduzido

**Observado:** o assistente de Alunos (aba *Alunos*, etapa 2) avisa: *"O
responsável legal entra no cadastro de Responsáveis e fica como responsável
principal do aluno. Se o CPF já tiver cadastro, ele é só vinculado."* E é o que
acontece:

| Medida | Antes | Depois |
|---|---|---|
| Registros em *Responsáveis* | 4 | **5** |
| Solicitações na Central | 42 | **43** |

A ficha nova mostra o aluno vinculado como *"Mãe · Responsável principal"*.

**Contraste:** o assistente da **Central de Matrículas** grava o responsável
apenas como texto na linha do aluno (`edu_alunos.responsavel_nome` etc.), sem
ficha e sem vínculo — é o **BOR-FUNC-001**, medido em 16/16 solicitações.
São dois caminhos de cadastro para o mesmo conceito, com regras diferentes:
pelo *Alunos* o responsável tem ficha e é principal; pela *Matrícula* não tem
nada disso.

**Impacto:** o mesmo conceito (responsável legal) depende do caminho usado.
Um aluno cadastrado pela Central fica sem responsável principal — que é
exatamente o que a aba *Alunos vinculados* pressupõe. O usuário não tem como
saber que o vínculo não existe.

**Encaminhamento sugerido:** responder a **QP-03** do PRD com *"sim, o
responsável informado gera ficha e vínculo"* e fazer os dois caminhos
obedecerem à mesma regra.

### BOR-FUNC-005 — Quem é o responsável principal depende do caminho do vínculo

**Severidade:** Baixa (documentação)
**Status:** Reproduzido

Duas formas de criar o mesmo vínculo, com resultados diferentes:

| Origem do vínculo | Linha em *Alunos vinculados* |
|---|---|
| Assistente de Alunos | `Mãe · Responsável principal` |
| Botão *Vincular* do formulário | `Mãe` + ação **Tornar principal** |

E, ao marcar *Responsável principal* no formulário, a marca **transfere**: o
responsável anterior passa a exibir *Tornar principal*. Ou seja, **um aluno
tem no máximo um responsável principal** — regra não documentada em lugar
nenhum e sem aviso na interface.

### BOR-FUNC-006 — O nome do aluno só aceita letras no assistente de Alunos

**Severidade:** Baixa (cobertura/QA), mas trava automação
**Status:** Reproduzido

Mensagem do produto: *"Informe nome e sobrenome, só com letras."* Um sufixo
numérico é recusado. O assistente da **Central** aceita dígitos (lá a
validação é só *"Informe o nome completo do aluno."*).

**Impacto:** os dois assistentes aceitam conjuntos diferentes de nomes, o que
dificulta rastrear os registros da automação com uma convenção única e impede
reaproveitar etiquetas numéricas entre os módulos.

### BOR-FUNC-007 — Cadastrar aluno pela Rede abre pedido de matrícula na Central

**Severidade:** Baixa (documentação) — comportamento coerente, porém não óbvio
**Status:** Reproduzido

Toast: *"Aluno QA AUTO Aluno XXXXX cadastrado. Pedido de matrícula
2026-000059 aberto na Central."*

O aluno nasce como **Pré-cadastro**, sem unidade e sem turma — a listagem
mostra as colunas UNIDADE e TURNO **vazias** — e o filtro por unidade não o
lista. Isso é coerente com o texto do produto ("a vaga só é ocupada quando
ele for aprovado"), mas significa que **um aluno em análise fica invisível
no filtro por unidade**, e a listagem (20 registros por página, ordenados por
nome) não mostra o registro recém-criado na primeira página: é preciso buscar
pelo nome.

### BOR-FUNC-008 — Responsável não pode ser excluído pela interface

**Severidade:** Média (funcional)
**Status:** Reproduzido

A ficha de *Responsáveis* tem apenas *Editar*. Unidades tem *Excluir
unidade* e *Inativar unidade*; Alunos tem *Excluir*. Não existe caminho de
UI para excluir (nem inativar) um responsável — e a correção de um cadastro
errado de CPF fica sem saída.

**Impacto:** erros de digitação de CPF ou de nome em *Responsáveis* são
irreversíveis pela interface do provedor.

### BOR-DADO-003 — A automação consome vagas reais e satura as turmas

**Severidade:** Média (operacional / higiene de dados)
**Status:** Reproduzido em 11/11/2026

Cada matrícula **aprovada** pela automação ocupa uma vaga de verdade. Como a
suíte da Central sempre escolhe a primeira turma com vaga do ano do aluno,
a execuções sucessivas esgotam a mesma turma:

| Turma (EMEF Rio Madeira) | Matriculados / Capacidade | Vagas |
|---|---|---|
| 3º ano · Matutino · **2026** | **17 / 17** | **Lotada** |
| 4º ano · Integral · 2026 | 22 / 25 | 3 |
| 5º ano · Matutino · 2026 | 4 / 25 | 21 |
| 3º ano · Matutino · 2027 | 2 / 25 | 23 |

**Impacto:** com a turma lotada, o assistente da Central recusa a matrícula
com *"Turma lotada. Escolha outra série ou turno para continuar."* — e as
suítes de Matrícula, Rematrícula e Transferência passam a falhar por falta
de vaga, e não por defeito do produto.

**Correção aplicada na automação:** o helper de escolha de vaga passou a
ignorar a opção "— 0 vagas" (que casava com o filtro de vagas e era
escolhida como se tivesse vaga livre) e a **preferir a turma com mais vagas
livres**, espalhando as matrículas pela rede em vez de esgotar sempre a
primeira.

**Encaminhamento sugerido:** limpar periodicamente os registros `QA AUTO` e
usar turmas próprias de QA (o helper `garantirTurma` já cria turmas sob
demanda). Sem isso, a automação degrada o ambiente que ela mesma mede.

### Observação — paginação vazia difere entre os módulos

A Central de Matrículas mostra *"1 de 1"* com a lista vazia (é o
**BOR-EXP-001**). Na aba *Alunos*, um filtro que resulta em zero registros
**some com a paginação inteira** — não aparece nem "Mostrando … de …". São
dois comportamentos para o mesmo estado, em módulos vizinhos.

---

## 3. Regras de automação descobertas (armadilhas)

Estas quebram automação de forma silenciosa e estão documentadas no `README.md`:

1. **`getByRole` casa por substring.** `{ name: 'Vincular' }` também casa
   "Des**vincular**". Todo botão destas abas usa `exact: true`.
2. **"Limpar" no filtro avançado fecha o diálogo sem aplicar.** O reset
   precisa ser explícito ("Todos os tipos", "Todas as unidades").
3. **`getByLabel('CEP')` casa com o botão "Buscar endereço pelo CEP"** —
   use `getByRole('textbox', { name: 'CEP', exact: true })`.
4. **A ficha do responsável precisa de locator próprio** (`filter({ hasText:
   'Alunos vinculados' })`): a confirmação de desvinculo abre por cima e
   sequestra o `.last()`.
5. **A listagem de Alunos tem 20 registros por página** e ordena por nome:
   registro novo exige busca.
6. **O telefone é gravado e exibido sem máscara** ("valor numérico omitido"), embora o
   formulário use "telefone de teste".
7. **"— 0 vagas" não é vaga livre.** O filtro de vagas do assistente da
   Central casa com essa opção e o produto recusa com "Turma lotada" —
   ver BOR-DADO-003.
8. **A listagem de Responsáveis e de Alunos é paginada.** O registro recém-
   criado não aparece na primeira página: a leitura da linha exige busca
   pelo nome (e o nome do aluno precisa ser **só com letras** —
   BOR-FUNC-006).

---

## 4. O que a suíte cobre

| Spec | Testes |
|---|---|
| `tests/unidades.spec.ts` | criação com série; ficha nas três abas; busca; filtro por tipo e zona |
| `tests/alunos.spec.ts` | criação (protocolo na Central, listagem, ficha); **ficha do responsável com vínculo principal** (BOR-FUNC-004); busca; filtro por unidade |
| `tests/responsaveis.spec.ts` | cadastro e listagem; **vincular e desvincular** aluno |

Suíte verde em 11/11/2026: Unidades 3/3, Alunos 3/3, Responsáveis 2/2.

---

## 5. Dados gravados por esta automação

Todos com o prefixo **`QA AUTO`** (nome do aluno, do responsável e da
unidade). CPFs sintéticos com dígitos verificadores válidos, sem
correspondência com pessoas reais.

| Módulo | O que é criado |
|---|---|
| Unidades | 1 unidade por teste, com 1 série/turma (25 vagas) |
| Alunos | 1 aluno por teste + 1 ficha de responsável (criada pelo próprio assistente) |
| Responsáveis | 1 responsável por teste + vínculos (desfeitos no fim do teste) |
| Central | 1 pedido de matrícula por aluno cadastrado |

**Limpeza:** em *Unidades*, *Alunos* e *Responsáveis*, filtrar por `QA AUTO` e
excluir. Nenhuma exclusão é feita automaticamente.

---

## 6. Limitações deste ciclo

- Não foram exercitados *Editar*, *Excluir*, *Inativar*, *Importar lista* e
  *Exportar* (fora do escopo autorizado e não cobertos por teste).
- A aba *Ocupação* da ficha de unidade não foi exercitada.
- A integração com o app do responsável não foi verificada.
- Não há verificação de concorrência, volume ou desempenho.
- **As suítes da Central (Matrículas, Rematrículas, Transferências) não foram
  reexecutadas** neste ciclo: elas gravam solicitações na Central, o que
  estava fora do escopo autorizado. Na execução completa anterior ao
  ajuste, elas falharam por falta de vaga (BOR-DADO-003) e por duas
  fragilidade de teste já corrigidas no código:
  - *"2027" no painel da rematrícula* casava com três elementos (ano
    letivo e dois rótulos de série) — agora o assertion mira o `dd` do ano;
  - a leitura dos campos conferíveis do painel era feita antes da
    renderização — agora usa `expect.poll`.
- O ambiente compartilhado acumulou **10 unidades `QA AUTO`** (uma por
  execução da suíte de Unidades), 3 alunos, 3 responsáveis e seus vínculos.
  A limpeza está pendente.
