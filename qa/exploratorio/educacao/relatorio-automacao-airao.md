# Execução no tenant Novo Airão — Rede educacional + Central de Matrículas

**Data:** 11/11/2026
**Ambiente:** `https://cnm-novo-airao.sasi.net` (console SASI, mesmo provedor, outro município)
**Acesso:** a mesma credencial do projeto (`.env`) — a URL é trocada por `SASI_URL`.
**Escopo:** execução de ações, **sem** escrever a automação de testes (a pedido).

Este documento registra o que foi executado e as diferenças de comportamento
entre o tenant de Borba e o de Novo Airão — diferenças relevantes para a
automação que vem a seguir.

---

## 1. O que foi executado

| Ação | Resultado | Protocolo |
|---|---|---|
| **1 unidade nova (ativa)** | `QA AUTO Unidade AIR` — EMEF, Urbana, Ativa, turmas de 1º ano Matutino em 2026 (25 vagas) e 2027 (25 vagas) | — |
| **3 matrículas criadas e aprovadas** | `QA AUTO Aluno AIR1/2/3`, todas para a unidade nova | 2026-000005, 000006, 000007 |
| **2 matrículas criadas e rejeitadas** | `QA AUTO Aluno AIR4/5`, motivo "Rejeicao automatizada de teste QA AUTO no tenant Novo Airao." | 2026-000008, 000009 |
| **1 responsável novo com 2 alunos** | `QA AUTO Responsavel AIRVINC`, vinculado a AIR1 e AIR2 como **Responsável principal** | — |
| **2 rematrículas** | AIR1 e AIR2, para a turma de 1º ano Matutino 2027 | 2026-000010, 000011 |
| **2 transferências** | AIR3 → Escola da silva de teste (5º ano Matutino 2026); Aluno Teste um → QA AUTO Unidade AIR (1º ano Matutino 2026) | 2026-000012, 2026-000015 |

Estado final conferido nas listagens: 2 unidades (ambas ativas), 4 alunos
matriculados + 2 pré-cadastro, 2 responsáveis, 2 rematrículas e 2
transferências — todas "Em análise".

### Aprovação extra (com autorização explícita)

Para a **segunda transferência** foi preciso um quarto aluno matriculado: o
produto recusa pedido para quem já tem outro em aberto (ver §2). A solução
autorizada foi **aprovar a matrícula de teste que já existia no tenant**
(2026-000004, "Aluno Teste um", até então *Em análise* na Escola da silva de
teste) e transferir esse aluno. Nenhuma matrícula nova foi criada para isso.

---

## 2. Regras confirmadas no tenant Novo Airão

### Pedido em aberto bloqueia qualquer outro tipo

Mensagem do produto, idêntica à de Borba:

> "Este aluno já tem um pedido em aberto (protocolo 2026-000010). Conclua ou
> cancele esse pedido antes de abrir outro."

Ou seja, AIR1 tem rematrícula aberta e **não** pode receber transferência. A
regra é de **um pedido por aluno**, e não por aluno e tipo — o queobriga a
planejar 2 rematrículas + 2 transferências com 4 alunos distintos.

### O responsável criado pelo assistente de Alunos entra no cadastro

Idêntico a Borba: o assistente de *Alunos* cria a ficha do responsável em
*Responsáveis* e o vincula como principal (**BOR-FUNC-004** do relatório da
Rede). O caminho da *Matrícula* da Central, ao contrário, deixa o responsável
só como texto.

### Vínculo manual nasce sem principal

O botão *Vincular* do formulário cria o vínculo **sem** a marca de principal
("Tornar principal"); marcando a caixa *Responsável principal* no momento do
vínculo, o aluno passa a exibir "Mãe · Responsável principal" — e a marca do
responsável anterior é transferida (um aluno tem no máximo um principal).

---

## 3. Diferenças de interface entre os tenants (para a automação)

| Ponto | Borba | Novo Airão |
|---|---|---|
| Transferência — etapa 2 | unidade de destino + série/turno | unidade de destino + **turma** + **Motivo (obrigatório)** + Observação |
| Transferência — envio | "Confirmar transferência" | **"Enviar transferência"** |
| Rematrícula — combobox de ano | lista o ano ("2027") | lista a **turma** ("1º ano · Matutino · 2027 — 25 vagas") |
| Busca de aluno no vínculo | resultado com `role="option"` | resultado é um **`<li>`** |
| Toast do pedido | "Transferência X enviada." | "Transferência enviada. Protocolo X gerado…" |
| Comboboxes da matrícula | rótulos fixos | mesma ordem, mas o **primeiro "Selecionar" é Sexo** — localizar pelo conteúdo das opções, não pela posição |
| Listagem de Alunos | colunas ALUNO · MATRÍCULA · UNIDADE · TURNO · SITUAÇÃO | idem |
| Listagem de Responsáveis | idem | idem |

A lista de **unidades de destino** da transferência **exclui a unidade de
origem** do aluno — por isso a 2ª transferência usou como destino a unidade
nova.

---

## 4. Dados gravados

Todos com o prefixo **`QA AUTO`** (unidade, alunos e responsável). Os CPFs são
sintéticos, com dígitos verificadores válidos, sem correspondência com pessoas
reais. A matrícula 2026-000004 é registro de teste que já existia no tenant.

**Limpeza:** em *Unidades*, *Alunos* e *Responsáveis*, filtrar por `QA AUTO` e
excluir. Nenhuma exclusão foi feita automaticamente.

---

## 5. Próximos passos sugeridos

1. **Automatizar** este tenant com a suíte da Rede (os helpers já escritos
   para Borba servem de base, com os ajustes da §3).
2. Criar um `.env.airao` (ou um par de variáveis) para o novo tenant, para
   não sobrescrever a credencial de Borba.
3. Limpar os registros `QA AUTO` antes da próxima rodada.
