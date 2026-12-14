# Formato QARA — versão 2

Cabeçalho exato:

```csv
Title,Description,Preconditions,Priority,Automation,Steps Action,Steps Expected result
```

CSV UTF-8 com BOM, separador vírgula, aspas duplas com escape por duplicação. Use biblioteca CSV; células de passos incluem quebras de linha. Um arquivo por módulo/suite, uma linha lógica por caso. O template original tem exemplos incompletos: preserve formato, não campos vazios.

- Title: nome amigável do objetivo sem ID do agente. Ex.: `Criar Fiscalização`, `Editar Fiscalização`, `Inativar Fiscalização`. A plataforma atribui ID. Variações na mesma suite têm títulos distintos; o mesmo título em módulos diferentes é permitido.
- Description: objetivo e regra de negócio em linguagem do operador. Fontes técnicas detalhadas ficam no JSON.
- Preconditions: perfil real, registros e estados necessários, compreensíveis ao usuário. Ex.: `Acesso com perfil Administrador. Fiscalização já criada.` Sem condição, `Nenhuma.` Não incluir fixtures, SQL, endpoints ou credenciais.
- Priority: `high`, `medium`, `low` por impacto de negócio; não é ordem de execução nem garantia de automação.
- Automation: `Manual` ou `Automated`; indica implementação rastreada, não resultado aprovado. Agrupar um caso em um fluxo não o torna Automated se suas expectativas não forem todas verificadas.
- Steps Action: uma instrução numerada por linha, até duas ações simples por passo, rótulos/valores da UI. Sem chamadas de API/query. Objetivo único por caso; sem juntar CRUD inteiro.
- Steps Expected result: uma linha numerada por passo de ação, resultado observável e numeração contínua correspondente.

Use `[preencher_ambiente]` nos campos que apresentariam URL local como acesso se não houver ambiente hospedado informado. URL real dos testes fica no contexto/configuração técnica.

Em traceability.json: case_key estável (ex.: UUID), suite, Title, csv_record (registro lógico, cabeçalho=1), content_hash, operação/fluxo, fonte/revisão/perfil, seleção de automação e platform_id quando fornecido pela plataforma. Não injete case_key em Title/Description nem adicione coluna. Preserve case_key após revisão editorial e registre mudanças. Mapeamento para automação identifica quais expectativas cada test/test.step verifica.

Valide com `python <skill-dir>/scripts/validate_qara.py <suite.csv> [...]`. O script só lê arquivos e rejeita cabeçalho/enumerações/passos inválidos, campos vazios, prefixo técnico de ID e título duplicado na mesma suite. Permite títulos iguais em suites diferentes. Clareza e contagem semântica de ações são revisão editorial, não prova automática. Compatibilidade com importador QARA só pode ser comprovada por importação real.
