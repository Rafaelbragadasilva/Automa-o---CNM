# Base de conhecimento do projeto

Esta cópia portátil não aponta para um repositório de conhecimento de outra organização. A base é opcional e deve pertencer ao projeto em teste. Não inclua automaticamente dados de outro cliente ou projeto.

## Localização e configuração

1. Use o caminho explicitamente informado pelo usuário ou `QA_KNOWLEDGE_PATH`.
2. Na ausência dele, procure `qa-knowledge/` na raiz do projeto aberto.
3. Leia o `AGENTS.md` aplicável à base e seu perfil de projeto, quando existirem. Confirme projeto, plataforma de requisitos, plataforma de testes, branch e layout antes de consultar ou gravar.

Não havendo base configurada, prossiga com manual, roteiro, requisitos, código e interface disponíveis; registre essa limitação. Não crie nem clone uma base sem pedido. Não bloqueie uma etapa só porque a base está vazia ou indisponível.

## Consulta

Quando o layout da base oferecer esses arquivos:

1. Busque nos `meta.yaml` telas, entidades, padrões, dependências e relações do escopo.
2. Busque também no conteúdo de `us.md`, `analise.md` e `duvidas.md`.
3. Leia os registros encontrados e `roteiro.md` quando o card já tiver roteiro aprovado.
4. Cite ID, origem e revisão/data realmente disponíveis. Não invente registros indexados ou identificadores de plataformas.

Adapte o caminho ao layout documentado da base configurada, sem presumir uma pasta interna duplicada. Uma consulta sem resultados é válida. Base com arquivos não reconhecidos pode ser lida como documentação; não afirme que está indexada no esquema acima.

## Atualização da base

Consulte a base em modo de leitura por padrão. Gravação exige pedido ou aprovação explícita do conteúdo e deve respeitar as instruções da base. Análise aprovada pode atualizar `meta.yaml`, `us.md`, `duvidas.md` e `analise.md`; roteiro aprovado, com suite realmente criada na plataforma de testes, pode atualizar `roteiro.md` e os respectivos IDs/URLs. Use apenas campos compatíveis com o esquema do projeto.

`us.md` representa o texto do card na revisão indexada. Uma varredura não o substitui silenciosamente. Manuais, CSVs, automação, resultados, defeitos, capturas e segredos permanecem em `qa_docs` do projeto alvo; não são conteúdo para publicar nessa base.

Valide alterações com o validador documentado pelo projeto, se disponível. Não invente comandos, scripts ou caminhos. Não faça fetch, pull, commit ou push automaticamente em razão de uma leitura ou desta skill; siga a solicitação vigente e as regras do repositório. Nunca reverta alterações de terceiros nem resolva divergência de histórico por conta própria.

## Varredura, somente quando solicitada

1. Confirme a plataforma, o projeto e o escopo na configuração disponível.
2. Liste os cards em modo de leitura com ID, título, URL e data de atualização, conforme ferramentas autorizadas.
3. Compare com os registros indexados. Revisão mais nova gera pendência de reprocessamento; ausência de pasta gera pendência de indexação; revisão mais antiga é anomalia.
4. Não execute análise, gere casos ou reescreva o card integral por causa da varredura.
5. Registre o resultado em `qa_docs/runs/<run-id>/`; só atualize marcadores da base se isso tiver sido solicitado e o formato estiver documentado.

## Papel das skills

`qa-code-analysis`, `qa-user-manual` e `qa-test-cases` consultam a base configurada antes de redigir. `qa-playwright` e `qa-test-execution` leem metadados e roteiros existentes quando o escopo é um card indexado. A ausência da base não autoriza produzir etapas não solicitadas. `qa-bugs-wrike` usa o board e os cards confirmados para o projeto atual, sem presumir integração com esta base.
