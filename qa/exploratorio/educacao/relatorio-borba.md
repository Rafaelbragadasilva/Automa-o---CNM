# Teste exploratório — Educação / Borba

**Data:** 09/11/2026  
**Ambiente:** `https://cnm-borba.sasi.net` (console autenticado)  
**Escopo:** Central de Matrículas e Rede Educacional  
**Referência funcional:** PRD `Cidade na Mão / Urucurituba`, versão 1.0, de 30/10/2026.  
**Resultado:** exploração concluída em modo somente leitura; nenhum cadastro, decisão, importação ou exportação foi gravado.

## Resumo

As telas de Matrículas, Rematrículas, Transferências, Unidades, Alunos e Responsáveis abriram. Foram exercitados os diálogos de período, solicitação, exportação e importação sem concluir operações com efeito persistente.

Foram observados dois defeitos reproduzíveis de interface e duas inconsistências nos dados exibidos. As inconsistências de dados precisam de confirmação com a equipe municipal antes de serem classificadas como defeito do produto.

## Achados

### BOR-EXP-001 — Paginação informa “1 de 1” em listas vazias

**Severidade:** Baixa  
**Status:** Reproduzido; alinhado ao BUG-002 do PRD de Urucurituba.

**Passos:**
1. Abrir Central de Matrículas › Rematrículas, sem registros.
2. Conferir a mensagem de estado vazio e a paginação.
3. Repetir em Transferências, também sem registros.

**Resultado observado:** as mensagens “Nenhuma rematrícula em análise” / “Nenhuma transferência ainda” aparecem, porém o indicador da paginação continua “1 de 1”; os botões de navegação estão desabilitados.

**Esperado:** estado vazio sem sugerir uma página de resultados (por exemplo, ocultar a paginação ou indicar 0 de 0).

### BOR-EXP-002 — Nascimento aparece em formato ISO na conferência do protocolo

**Severidade:** Baixa  
**Status:** Reproduzido em um protocolo existente.

**Passos:**
1. Abrir um protocolo na aba Matrículas.
2. Na seção Identidade, observar o campo Data de nascimento.

**Resultado observado:** a data é exibida como `AAAA-MM-DD`.

**Esperado:** `dd/mm/aaaa`, conforme RNF-02 do PRD.

### BOR-DADO-001 — Responsável do pedido sem vínculo principal no cadastro

**Severidade:** Atenção de dados; classificação de produto pendente  
**Status:** Observado em registros existentes.

**Resultado observado:** o aluno em Pré-cadastro informa responsável no pedido, mas sua ficha avisa que não há responsável principal. Existe um registro separado de responsável sem alunos vinculados; o CPF exibido nesse cadastro coincide com o CPF do aluno, enquanto os nomes do pedido e do cadastro são diferentes.

**Impacto possível:** não fica claro qual cadastro é a contraparte do pedido nem para quem documentos do responsável serão anexados. É compatível com a questão QP-03 do PRD, que pergunta se o responsável informado inline deve gerar ficha e vínculo.

**Próximo passo recomendado:** confirmar se esses registros são dados de teste. Se forem válidos, verificar se o cadastro do responsável inline deveria criar o vínculo automaticamente.

### BOR-DADO-002 — Endereço da unidade em município diferente do projeto

**Severidade:** Atenção de dados; classificação pendente  
**Status:** Observado em um registro existente.

**Resultado observado:** o projeto é Borba/AM, mas a ficha da unidade ativa apresenta Manaus/AM como cidade. O nome de diretor também contém uma grafia possivelmente incorreta. Não alterei o registro.

**Próximo passo recomendado:** confirmar se a unidade e o endereço são dados fictícios de homologação ou se precisam de correção pela equipe responsável.

## Fluxos verificados

- **Central de Matrículas:** uma solicitação existente abriu com abas Dados e conferência e Histórico. A aprovação permaneceu indisponível enquanto havia campos obrigatórios por conferir; nenhuma ação de decisão foi feita.
- **Filtros da Central:** filtro avançado expõe Unidade e Status; as opções de status incluem Em análise, Pendente de documentação, Aprovada, Rejeitada, Cancelada e Transferida.
- **Períodos:** a lista está vazia e informa que os tipos estão liberados. O formulário Novo período pede tipo, ano letivo, início e fim inclusivo. O assistente de matrícula e o de transferência informam que, sem período definido, o pedido pode ser lançado a qualquer momento.
- **Nova matrícula:** o assistente apresenta quatro etapas. Ao tentar avançar com a primeira etapa vazia, bloqueou corretamente e mostrou mensagens para nome, CPF, responsável e telefone com DDD.
- **Rematrícula e transferência:** listas vazias; o assistente de transferência abre em três etapas e solicita localizar aluno já cadastrado.
- **Unidades e vagas:** uma unidade ativa listada, com seis turmas de 25 vagas cada no ano letivo de 2026 (150 vagas totais; 0 ocupadas). A ficha mostra abas Dados, Ocupação e Turmas e vagas.
- **Alunos:** um aluno em Pré-cadastro, sem unidade ou turma, com documentos não enviados e sem responsável principal.
- **Responsáveis:** um registro ativo sem alunos vinculados; a aba Alunos vinculados apresenta busca, parentesco e opção de responsável principal.
- **Importação:** diálogo oferece CSV/Excel e modelo; Importar 0 fica desabilitado sem arquivo.
- **Exportação:** volume informado conforme os filtros e opções Excel/PDF. O botão Exportar permanece desabilitado até o aceite explícito do texto de LGPD.

## Limites da sessão

Não foram enviados dados novos, anexados arquivos, aprovados/rejeitados pedidos, criados períodos, vinculados responsáveis ou gerados arquivos de exportação. Assim, validações pós-salvamento, auditoria de mutações, conferência documental, capacidade lotada e integração após aprovação permanecem sem verificação.
