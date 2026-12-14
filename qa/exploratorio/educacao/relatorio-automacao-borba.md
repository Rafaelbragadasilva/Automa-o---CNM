# Adendo ao teste exploratório — Educação / Borba

**Data:** 09/11/2026
**Ambiente:** `https://cnm-borba.sasi.net` (console autenticado)
**Escopo:** Central de Matrículas e Rede Educacional
**Referência funcional:** PRD `Cidade na Mão / Urucurituba`, versão 1.0, de 30/10/2026.
**Método:** exploração dirigida com automação (Playwright), desta vez **com escrita autorizada**.
**Documento relacionado:** `relatorio-borba.md` (exploração somente leitura, anterior).

Este adendo complementa o relatório original. Onde os dois se contradizem, o
adendo traz a evidência mais recente — o relatório original descrevia um estado
de dados que já mudou.

---

## 1. Mapa do sistema

Console provedor SASI. A navegação de módulos vem de `api.bone.sasi.io/provider/menus`;
sob **Educação** (id 16) existem duas páginas filhas:

| Módulo | Rota | system_tag |
|---|---|---|
| Central de matrículas | `/provider/educacao/matriculas` | `EDU_CENTRAL_MATRICULAS` |
| Rede educacional | `/provider/educacao/unidades` | `EDU_REDE` |

Subabas:

- **Central de matrículas** → Matrículas, Rematrículas, Transferências, Períodos
- **Rede educacional** → Unidades, Alunos, Responsáveis

Persistência: o app fala **direto com o Supabase REST** do tenant
(`*.supabase.co/rest/v1/`), sem passar por um backend próprio. Tabelas
identificadas: `edu_solicitacoes`, `edu_alunos`, `edu_unidades`, `edu_turmas`,
`edu_documentos`, `edu_historico`, `edu_periodos`.

Operações de escrita relevantes:

| Ação | Chamada |
|---|---|
| Criar solicitação | `POST /rpc/edu_criar_solicitacao` |
| Aprovar / Rejeitar / Cancelar | `POST /rpc/edu_executar_acao` |
| Consultar ações disponíveis | `POST /rpc/edu_acoes_disponiveis` |
| Consultar vagas | `POST /rpc/edu_vagas` |

---

## 2. Fluxo de criação de matrícula

Assistente **“Nova solicitação de matrícula”**, 4 etapas, com o protocolo gerado
no envio.

| Etapa | Campos |
|---|---|
| 1. Dados pessoais | Nome completo\*, CPF do aluno\*, Data de nascimento, Sexo (Feminino/Masculino), Cor/raça (Parda/Branca/Preta/Indígena/Amarela), Etnia indígena, Naturalidade, Aluno PCD (Não/Sim), Nome do responsável\*, Parentesco (Mãe/Pai/Avó-avô/Tutor legal), Telefone\* |
| 2. Endereço | CEP (com busca por CEP), Logradouro\*, Número, Complemento, Bairro/comunidade, Zona, Cidade, Estado |
| 3. Documentos | Checkboxes opcionais: Bolsa Família, CadÚnico, BPC |
| 4. Vaga pretendida | Unidade pretendida\*, Série e turno\* (habilita só após escolher a unidade) |

Mensagens de validação confirmadas: *“Informe o nome completo do aluno.”*,
*“Informe o CPF do aluno.”*, *“Informe o nome do responsável.”*,
*“Informe um telefone com DDD.”*, *“Informe o logradouro.”*

Desfecho: toast **“Solicitação enviada. Protocolo 2026-0000NN gerado e encaminhado para análise.”**

---

## 3. Fluxo de conferência, aprovação e devolução

O painel do protocolo tem duas abas: **Dados e conferência** e **Histórico**.

Seções de conferência e campos conferíveis (11 no total):

- Identidade (3/3): Nome completo\*, Data de nascimento\*, Certidão de nascimento\*
- Endereço (4/4): Logradouro e número\*, Bairro / comunidade, CEP, Zona
- Vaga pretendida (2/2): Unidade\*, Série / etapa\*
- Responsável (2/2): Nome do responsável\*, Telefone\*

Cada campo tem dois botões: **“Conferir campo X”** e **“Apontar divergência em X”**.
Os documentos (4) têm **Validar documento** / **Recusar documento**, com visualizador
(zoom, rotação) e abas: Certidão de nascimento, Cartão de vacinação,
Documento de identificação do responsável, Comprovante de residência.

**Aprovação.** Botão **“Aprovar matrícula”** → diálogo *“Aprovar a matrícula?”* →
confirmação. Toast: **“Matrícula 2026-0000NN aprovada. O aluno foi cadastrado e ocupa a vaga.”**

**Devolução.** Botão **“Rejeitar”** → diálogo **“Devolver solicitação”**, com três
desfechos possíveis:

| Desfecho | Efeito |
|---|---|
| Solicitar complementação | Protocolo fica **Pendente** e volta para análise quando o responsável reenviar |
| Rejeitar solicitação | Encerra como **Rejeitada**; definitiva se nada estiver marcado |
| Cancelar matrícula | Encerra como **Cancelada** (família desistiu / processo perdeu validade) |

Escolhendo um desfecho, aparece o campo **“Motivo”** (obrigatório), que vai para o
histórico do protocolo e aparece para o responsável no app. A confirmação de
rejeição mostra: **“Protocolo 2026-0000NN rejeitado. O motivo aparece para o
responsável no app.”**

---

## 4. Achados novos

### BOR-SEG-001 — Senha exposta na query string quando o React não hidratou

**Severidade:** Alta
**Reproduzido:** Sim

**Passos:**
1. Abrir `/provider/login` e submeter o formulário antes de o React hidratar a página.
2. O formulário cai no modo nativo (GET) e navega para
   `/provider/login?email=…&password=…`.

**Observado:** em execução automatizada, a submissão nativa ocorreu de forma
intermitente — dependente do tempo de hidratação. Quando ocorreu, a senha ficou
visível na URL, no histórico do navegador e em qualquer log de acesso que registre
a query string.

**Esperado:** o formulário deve ser `method="post"` com `onSubmit` tratado, ou
renderizado somente após a hidratação. A senha não deve trafegar em query string.

**Observação de risco:** mesmo com SSL, a senha em query string costuma ser
registrada em log de acesso do servidor, no cabeçalho `Referer` e em ferramentas
de observabilidade.

**Como contornar na automação:** `tests/fixtures.ts` espera a hidratação (detecta
`__reactProps$`/`__reactFiber$` no input) e refaz a tentativa se detectar
`password=` na URL.

### BOR-FUNC-001 — Responsável informado inline não gera ficha nem vínculo

**Severidade:** Média (impacto funcional; é a resposta factual à **QP-03** do PRD)
**Status:** Comportamento sistemático, reproduzido em 16 solicitações

**Observado:** o nome, parentesco e telefone do responsável informados na etapa 1
são gravados **como campos de texto na linha do aluno**
(`edu_alunos.responsavel_nome`, `responsavel_parentesco`, `responsavel_telefone`).
A tabela `edu_alunos` **não tem coluna de FK para um responsável**. Nenhuma ficha é
criada em *Responsáveis* e nenhum vínculo é formado.

**Evidência:** das 16 solicitações criadas por esta automação, 16 resultaram em
alunos com `responsavel_nome` preenchido e **zero** registros novos em
*Responsáveis* (a lista permaneceu com os 3 registros preexistentes).

**Impacto:** enquanto o fluxo for só texto, não há como anexar documentos do
responsável, marcar responsável principal nem reaproveitar o cadastro entre
irmãos — o que é exatamente o que a aba *Alunos vinculados* do módulo
*Responsáveis* pressupõe.

**Encaminhamento sugerido:** a QP-03 do PRD (“o responsável informado inline deve
gerar ficha e vínculo?”) deve ser respondida com *sim* e implementada, ou o
produto deve sinalizar explicitamente que a ficha precisa ser criada depois.
Do jeito que está, o usuário não tem como saber que o vínculo não existe.

### BOR-FUNC-002 — Aprovação exige dois gates independentes

**Severidade:** Baixa (documentação/UX)
**Status:** Comportamento esperado, não documentado

A aprovação só libera quando **os 11 campos estão conferidos** *e* **os 4
documentos foram validados ou recusados**. Com os campos conferidos e documentos
pendentes, o botão permanece desabilitado e o rodapé mostra
“N campo(s) obrigatório(s) sem conferir”, sem mencionar os documentos.

Sugestão: o rodapé do painel deveria listar também os documentos pendentes, já
que a mensagem atual leva o operador a procurar um problema que não existe.

### BOR-FUNC-003 — “Devolver solicitação” não documentado

**Severidade:** Baixa (cobertura funcional)
**Status:** Comportamento esperado, não documentado

O relatório original tratava “Rejeitar” como uma ação única. Na verdade, o botão
abre um diálogo com **três desfechos distintos** (complementação / rejeição /
cancelamento), com semânticas e reversibilidades diferentes. Ver §3.

---

## 5. Situação dos achados do relatório original

| Achado | Situação em 09/11/2026 |
|---|---|
| **BOR-EXP-001** — paginação “1 de 1” em lista vazia | **Confirmado.** Reproduz em Rematrículas e Transferências: “Nenhum registro” com paginação exibindo “1 de 1” e navegação desabilitada. Coberto por teste de regressão. |
| **BOR-EXP-002** — nascimento em ISO | **Confirmado.** Na aba *Dados e conferência*, o campo “Data de nascimento” exibe `AAAA-MM-DD` (ex. `2003-10-14`), contrariando a RNF-02. Coberto por teste de regressão. |
| **BOR-DADO-001** — responsável sem vínculo principal | **Parcialmente reclassificado.** A ausência de vínculo e de ficha **não é corrupção de dados**: é o comportamento sistemático descrito em BOR-FUNC-001, reproduzido em 16/16 solicitações. **Permanece sem explicação**: a coincidência do CPF de um aluno com o CPF de uma ficha de responsável em *Responsáveis*. Essa parte continua precisando da equipe. |
| **BOR-DADO-002** — endereço da unidade em município diferente | **Persiste.** A unidade ativa (EMEF Rio Madeira) segue com cidade `Manaus/AM` no projeto de Borba e o nome do diretor com grafia suspeita. O endereço exibe o complemento `· teste`. |

---

## 6. Dados gravados por esta automação

A exploração foi autorizada para criar e alterar registros. Inventário no encerramento:

| Módulo | Total | Desta automação (`QA AUTO`) |
|---|---|---|
| Solicitações | 19 | 16 — 3 Aprovadas, 10 Em análise, 3 Rejeitadas |
| Alunos | 19 | 16 — 3 Matriculado, 13 Pré-cadastro |
| Unidades | 3 | 0 |
| Responsáveis | 3 | 0 |

Todos os registros criados carregam o prefixo **`QA AUTO`** no nome do aluno e do
responsável, para permitir a limpeza. Os CPFs são sintéticos, com dígitos
verificadores válidos, sem correspondência com pessoas reais.

**Limpeza:** em *Central de matrículas*, *Alunos* e *Responsáveis*, filtrar por
`QA AUTO` e excluir. Nenhuma exclusão foi feita automaticamente por segurança.

---

## 7. Limitações desta sessão

- Não foram exercitados *Rematrículas*, *Transferências*, *Períodos*, *Importar lista* e *Exportar*.
- Não foi verificada a integração com o app do responsável (a correção pelo app citada em “Solicitar complementação”).
- A tabela de *Responsáveis* não foi alcançada por REST direto (não exposta no schema cache); a conclusão de BOR-FUNC-001 se apoia no comportamento observável na UI e na ausência de FK em `edu_alunos`.
- A suíte automatizada cobre criação, aprovação, rejeição e histórico. Desfechos **“Solicitar complementação”** e **“Cancelar matrícula”** ainda não têm teste.
- Nenhuma verificação de concorrência, volume ou desempenho.
