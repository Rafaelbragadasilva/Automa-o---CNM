# Cidade na Mão — QA de Educação e Saúde

Projeto de testes manuais, exploratórios e automatizados para os módulos de
**Educação** e **Saúde** do console SASI do Cidade na Mão. O trabalho considera
os diferentes municípios, perfis de acesso, fluxos de cadastro e regras que
variam entre ambientes.

## Municípios e ambientes

| Município / produto | Escopo de referência | Particularidades consideradas |
|---|---|---|
| **Borba / Educação** | Central de Matrículas e Rede Educacional | Acesso à rede toda; permissões configuradas no cargo pelas Configurações da prefeitura. |
| **Novo Airão / Educação** | Central de Matrículas e Rede Educacional | Perfis escolares vinculados a unidades; gestão de Usuários e perfis dentro da Educação. |
| **Urucurituba / Educação** | Central de Matrículas e Rede Educacional | Acesso por escola e perfis próprios; o Coordenador Pedagógico tem permissões adicionais em relação ao perfil correspondente descrito para Novo Airão. |
| **Novo Airão / Saúde** | Painel Saúde | Consultas e pacientes sincronizados com o PEC, além de administração de usuários e WhatsApp. O manual descreve cinco UBS: José Paulino, Bacaba, Josefa Savedra, Brasilino e José Eurípedes. |

O host usado pela suíte de Educação é configurado em `SASI_URL` no `.env`.
O exemplo local aponta para Borba. As credenciais ficam apenas no `.env`, nunca
em código, evidências ou relatórios. Trocar o host não garante que todos os
testes sejam compatíveis com as regras daquele município: confira os perfis,
permissões, dados e diferenças de interface antes de executar fluxos que gravam.

## Escopo funcional

### Educação

O módulo organiza escolas, turmas, capacidade, alunos, responsáveis e pedidos
da família ou da secretaria. Os pedidos podem vir do app Cidade na Mão, do
console, do cadastro de aluno ou de uma importação.

**Central de Matrículas**

- Matrículas, rematrículas, transferências e períodos de solicitação.
- Busca por aluno ou protocolo, filtros por unidade e situação, paginação,
  exportação e importação de listas.
- Matrícula pelo console em quatro etapas: dados pessoais, endereço,
  documentos/benefícios e vaga pretendida.
- Rematrícula e transferência com seleção de aluno, turma de destino e
  confirmação. Campos e rótulos podem variar por município.
- Conferência de dados e documentos, correções, solicitação de complementação,
  rejeição, cancelamento, aprovação e histórico do protocolo.
- Estados documentados: Em análise, Pendente de documentação/Pendente,
  Aprovada, Transferida, Rejeitada e Cancelada.
- Regras que merecem cobertura: um pedido aberto por aluno pode impedir outro;
  a aprovação ocupa vaga; transferência aprovada muda a unidade; a turma lotada
  não recebe novos pedidos; períodos afetam o app e têm comportamento próprio
  no console.

**Rede Educacional**

- **Unidades:** dados da escola, tipo, zona, endereço, acessibilidade, diretor,
  turmas por ano letivo, turnos, capacidade, vagas e ocupação; cadastro,
  edição, rascunho, inativação e reativação.
- **Alunos:** cadastro em etapas, edição, busca, filtros, documentos, status,
  matrícula e ficha do aluno. Aluno com histórico permanece registrado; a saída
  ocorre pelos fluxos da Central.
- **Responsáveis:** cadastro, busca, edição, documentos e vínculo com alunos;
  escolha do responsável principal, aprovação de vínculos quando aplicável,
  transferência do vínculo principal e desvinculação.
- **Usuários e perfis:** presente nos manuais de Novo Airão e Urucurituba.
  Convites, vínculos por escola, múltiplos vínculos da mesma pessoa, perfis,
  histórico de vínculos e permissões por função.
- Importação e exportação de listas em unidades/turmas, alunos, responsáveis e
  abas da Central, respeitando os filtros e permissões do perfil.

**Fluxo geral do pedido:** envio → análise → aprovação, complementação,
rejeição ou cancelamento. Quando o responsável usa o app, ele pode acompanhar
situação, documentos e histórico, corrigir dados solicitados e receber avisos.
Os documentos do aluno e do responsável podem ser reaproveitados em pedidos
futuros conforme as regras descritas nos manuais.

### Diferenças importantes de Educação por município

| Regra | Borba | Novo Airão | Urucurituba |
|---|---|---|---|
| Alcance | Pessoas com acesso à Educação veem a rede toda; não há restrição por escola. | Perfis escolares veem e alteram dados somente das escolas vinculadas; Secretaria atua na rede toda. | Perfis escolares têm escopo pelas escolas vinculadas; Secretaria atua na rede toda. |
| Permissões | Configuradas no cargo em Configurações da prefeitura; permissões de Ver, Solicitar, Conferir, Aprovar e Cadastro podem ser combinadas. | Perfis documentados: Secretaria, Diretor(a), Secretário(a) escolar, Coordenador(a) pedagógico(a) e Professor(a). As ações variam por perfil. | Os mesmos perfis-base; o manual descreve permissões de solicitação, conferência, aprovação e cadastro para Coordenador(a) pedagógico(a). |
| Usuários da Educação | Não existe tela de usuários dentro da Educação; a administração usa Configurações → Usuários. | Secretaria e diretores gerenciam convites e vínculos em Rede educacional → Usuários e perfis. | Secretaria e diretores gerenciam convites e vínculos em Rede educacional → Usuários e perfis. |

Consulte o manual do município para confirmar a matriz de permissões antes de
concluir um teste de acesso. Um botão visível não significa que o perfil pode
salvar a ação; em alguns fluxos a autorização é aplicada ao enviar.

### Saúde — Painel de Novo Airão

O painel exibe informações de consultas e pacientes que vêm do PEC.

- **Consultas:** busca de paciente por CPF, lista de consultas com especialidade,
  profissional, unidade/UBS, data e horário; confirmação de comparecimento ou
  ausência; envio de notificações pelo aplicativo, WhatsApp ou ambos; exportação
  da lista com os filtros ativos. Consultas com data passada não podem ser
  confirmadas.
- **Pacientes:** busca no Cadastro da PEC por CPF, CNS ou nome; cadastro e edição
  na aba Todos; histórico das alterações; seleção explícita para envio ao PEC.
- **Filas de envio:** migração para pacientes novos no PEC e atualização para
  pacientes já existentes. É preciso selecionar o paciente e depois enviá-lo;
  o processamento descrito ocorre após o horário de atendimento das UBS. A fila
  pode ser desfeita pelo cadastro do paciente.
- **Usuários (administrador):** convite por nome, e-mail e cargo; estados Ativo,
  Convidado e Suspenso; suspensão de acesso.
- **WhatsApp (administrador):** cadastro e conexão do número da Secretaria; a
  opção WhatsApp nas notificações depende dessa conexão.

Um cadastro sem CPF e sem CNS não entra nos indicadores municipais, segundo o
manual. A validação do envio ao PEC deve conferir a fila, o resultado posterior
no Cadastro da PEC e o estado de envio; o simples clique em Enviar não comprova
que o PEC recebeu os dados.

## Automação e cobertura atual

A automação Playwright deste repositório cobre **Educação**. Não há specs
Playwright do Painel Saúde neste momento; o manual de Saúde foi incorporado
como referência funcional para orientar a futura cobertura e os roteiros
manuais.

### Specs Playwright

| Arquivo | Cobertura principal |
|---|---|
| `tests/matriculas.spec.ts` | Criação, conferência, aprovação, rejeição e histórico; regressões BOR-EXP-001 e BOR-EXP-002. |
| `tests/rematriculas.spec.ts` | Criação, conferência, aprovação, rejeição e bloqueios por pedido aberto. |
| `tests/transferencias.spec.ts` | Criação e bloqueio de uma segunda solicitação enquanto existe pedido aberto. |
| `tests/unidades.spec.ts` | Cadastro de unidade e turmas, ficha, listagem e filtros. |
| `tests/alunos.spec.ts` | Cadastro, pedido associado, busca e filtro por unidade. |
| `tests/responsaveis.spec.ts` | Cadastro, ficha e vínculo/desvínculo de aluno. |

Os testes usam uma sessão autenticada por worker e rodam em série para evitar
concorrência na mesma conta. O navegador usa português do Brasil e fuso de
Manaus. A configuração padrão e os dados de teste foram escritos inicialmente
para Borba; diferenças de Novo Airão e Urucurituba estão registradas em
`qa/exploratorio/educacao/relatorio-automacao-airao.md` e nos manuais.

### Scripts de exploração

`scripts/` contém sondas de interface e scripts de execução exploratória usados
para mapear o console e exercitar fluxos. Eles não são uma suíte de regressão:
alguns gravam dados no ambiente. Consulte [`scripts/README.md`](scripts/README.md)
antes de rodar um script e confira a coluna **Grava?**. Os resultados de Novo
Airão estão em
[`qa/exploratorio/educacao/relatorio-automacao-airao.md`](qa/exploratorio/educacao/relatorio-automacao-airao.md).

### Roteiros de teste com a skill `testa-ai`

O projeto inclui a skill `testa-ai` em `.agents/skills/testa-ai`, instalada do
repositório [`sasi-paje/testa-ai`](https://github.com/sasi-paje/testa-ai) no
commit `9feb6c3462e8c13061d71b2076b475620304abd8`. Ela ajuda a criar uma fonte
de roteiro e gerar versões para testador e agente, PDF e relatório de execução.
No Codex, peça um roteiro de testes ou use `$testa-ai`. Para gerar PDFs, consulte
as dependências descritas na própria skill; não presuma que estejam instaladas.

A skill não substitui os cuidados específicos deste projeto: confirmar o
município/ambiente, conferir os dados e permissões do perfil, e tratar qualquer
ação que grave dados conforme as regras de execução da QA.

## Setup e execução

```bash
npm install
npx playwright install chromium
cp .env.example .env   # preencher SASI_URL / SASI_EMAIL / SASI_PASS
```

```bash
npm test              # suíte completa
npm run test:headed   # navegador visível
npm run test:ui       # modo interativo do Playwright
npm run test:report   # abre o relatório HTML
npm run tsc           # verificação de tipos
```

O fixture `tests/fixtures.ts` lê o `.env` local e usa `SASI_URL` como URL de
login. Por padrão, o valor de exemplo é
`https://cnm-borba.sasi.net/provider/login`. Não inclua o `.env` em commits,
capturas de tela, cards ou relatórios.

## Dados de teste e segurança

Os testes de Educação gravam dados no ambiente. Os registros automatizados usam
o prefixo **`QA AUTO`**; os CPFs sintéticos têm dígitos verificadores válidos e
não devem corresponder a pessoas reais. Identifique o município e o ambiente
antes da execução. Ao limpar, use os recursos da aplicação e filtre apenas os
registros da própria execução; não use banco, SQL, reset ou remoção em massa.

O helper de login espera a hidratação do React e retenta se detectar uma
submissão nativa. Isso evita que a senha seja enviada na query string — um
comportamento de segurança já observado e documentado no relatório de Borba.
Nunca registre credenciais em evidências.

## Estrutura

```text
tests/                         # suíte Playwright de Educação
  fixtures.ts                  # autenticação e helpers de sessão
  matriculas.spec.ts            # Central: matrículas
  rematriculas.spec.ts          # Central: rematrículas
  transferencias.spec.ts        # Central: transferências
  unidades.spec.ts              # Rede: unidades
  alunos.spec.ts                # Rede: alunos
  responsaveis.spec.ts          # Rede: responsáveis
  helpers/                      # fluxos e componentes reutilizados
scripts/                        # exploração e execuções pontuais
.agents/skills/testa-ai/        # roteiros de testes e geração de relatórios
qa/exploratorio/educacao/       # relatórios por município/módulo
qa_docs/runs/                   # evidências e resultados de execução
output/pdf/                     # relatórios PDF entregues
```

## Convenções para reportes no Wrike

- O tema/módulo fica no **título do card**; não repetir uma seção “Tema” na
  descrição.
- A descrição registra o problema, passos reproduzíveis, esperado e atual,
  com a evidência e os limites observados.
- Preencher responsáveis e prioridade justificada, e incluir evidências reais
  acessíveis no card. Não afirmar que há captura anexada quando a evidência foi
  registrada somente em texto.
- Preservar a coluna e as datas do card salvo quando a ação solicitada pedir uma
  mudança explícita.

## Referências funcionais consultadas

- **Manual de uso — Educação — Borba:** Central de Matrículas, Rede Educacional,
  permissões por cargo, períodos, app da família, importação e exportação.
- **Manual de uso — Educação — Novo Airão:** os mesmos fluxos, além de perfis
  por escola, Usuários e perfis e vínculos múltiplos.
- **Manual de uso — Educação — Urucurituba:** regras de acesso por escola e
  matriz de permissões, incluindo o Coordenador Pedagógico.
- **Painel Saúde Novo Airão — Passo a passo:** consultas, pacientes, filas de
  envio ao PEC, usuários e conexão do WhatsApp.

Os PDFs de referência foram fornecidos fora do repositório; o escopo funcional
relevante foi resumido neste README. Os dois arquivos do manual de Saúde
recebidos são cópias idênticas.
