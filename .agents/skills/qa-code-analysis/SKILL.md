---
name: qa-code-analysis
description: Analisa um repositório e prepara sua aplicação em ambiente local para QA, sem alterar o código fonte, produzindo inventário e instruções em qa_docs. Consulta a base do projeto qa-knowledge e executa a varredura dessa base quando solicitada. Use somente quando a análise, a preparação local ou a varredura for solicitada.
---

# Análise de código e ambiente

Leia [o contrato comum](references/contrato.md) e [a base do projeto](references/qa-knowledge.md) antes de agir. Consulte `qa-knowledge` antes do inventário. Grave análise de card nessa base só depois de aprovação explícita. Se o pedido for a varredura, execute só o procedimento de qa-knowledge.md. Sua saída habilita as etapas seguintes; não gere o manual, casos ou automação nesta etapa.

## Limite obrigatório desta skill

Execute somente esta etapa e os módulos/entregáveis pedidos pelo usuário. Instalar ou ler uma skill não autoriza executar outra. Entradas de etapas anteriores podem ser lidas, mas sua ausência não autoriza produzi-las; use as demais fontes disponíveis e informe a limitação. Não gere artefatos de etapas posteriores, não reescreva saídas de outra etapa e não crie arquivos vazios para preencher a estrutura. Restrições explícitas como "somente CSV" limitam os entregáveis; mantenha apenas os registros comuns obrigatórios de execução/pipeline. Se várias etapas forem explicitamente pedidas, execute só essas e na ordem das dependências.

Antes de redigir o inventário, manual ou casos, leia [a orientação para dev_notes](references/dev-notes.md) e consulte o arquivo se encontrado; sua ausência não bloqueia a etapa.

1. Localize o repositório, leia instruções de projeto aplicáveis ao agente (como AGENTS.md, CLAUDE.md ou GEMINI.md), registre o estado inicial e crie qa_docs e o registro de execução. Inspecione documentação, manifestos, lockfiles, scripts, rotas, telas, serviços, autenticação, perfis, testes existentes e configuração. Não execute scripts ainda desconhecidos.
2. Produza inventário de módulos, entidades, features CRUD, regras/validações, estados, permissões, integrações e dependências, apontando arquivo/linha/revisão quando possível. Mapeie a arquitetura e caminhos críticos sem tratar inferências como observação.
3. Identifique runtimes/versões, variáveis necessárias (somente nomes), dependências e comandos de startup. Verifique se scripts fazem seeds/migrations/reset ou criam arquivos fora de qa_docs. Prepare configuração externa ou cópia de runtime conforme o contrato. Não escreva .env no projeto original. Dependências sem mecanismo de isolamento são bloqueio específico, não autorização para modificar a raiz.
4. Inicie componentes permitidos, capture logs em qa_docs, confirme resposta HTTP e tela inicial quando houver ferramenta de navegador. Registre comandos de iniciar/parar, PID/portas e serviços externos; encerre recursos temporários não necessários. Se houver backend com banco indisponível e apenas migrations proibidas resolverem, documente a necessidade de provisionamento pelo responsável e avance no inventário.
5. Gere qa_docs/analysis/repository-analysis.md, feature-inventory.json, environment.md e qa_docs/contexto.json. Este último contém repo_root, revision, dirty, environment_type, execution_base_url, documentation_base_url, documentation_url_source, tenant, roles disponíveis, authorized_data_scope, integrations_sandbox e evidências de confirmação; use null para desconhecidos, nunca invente. Registre funcionamento efetivamente verificado e bloqueios.
6. Atualize pipeline.json e verifique preservação fora de qa_docs. Só declare ambiente executável se realmente iniciou e validou; análise estática concluída com startup bloqueado deve ficar partial.

O inventário precisa identificar entidades/operações candidatas a CRUD mesmo que ainda não haja acesso à UI. Não execute migrations ou alterações diretas de banco para resolver a inicialização.

No inventário, registre friendly_module_name, nome dos fluxos/elementos visíveis, operações de negócio e rotas técnicas em campos separados. A interface e o vocabulário do usuário determinam os nomes apresentados no manual e casos. Identifique explicitamente quando existe inativação/reativação em vez de exclusão. Não use endpoints como fallback editorial sem marcar a lacuna de nomenclatura.

No contexto, execution_base_url preserva endereço real de execução; documentation_base_url usa hospedado explicitamente informado ou `[preencher_ambiente]`. Em contextos antigos, base_url passa a ser apenas alias técnico de execução: não a copie para manual/CSV automaticamente.
