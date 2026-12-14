# Estrutura solicitada

Organizar por módulo é convenção deste kit, não prova isolada de qualidade. Comportamento visível, isolamento e locators/asserts recomendados estão nas [boas práticas oficiais](https://playwright.dev/docs/best-practices). Confira documentação compatível com a versão instalada ao gerar código executável.

Formato de destino em pseudocódigo, não entregar como teste pronto:

```text
tests/fiscalizacoes.spec.ts
  test.describe('Fiscalizações')
    test('Criar Fiscalização')
      test.step('Preencher dados da fiscalização')
      test.step('Salvar e conferir a fiscalização criada')
    test('Editar Fiscalização')
      preparação independente: fiscalização existente
      test.step('Alterar dados e salvar')
      test.step('Reabrir e conferir alteração')
    test('Inativar Fiscalização')
      preparação independente: fiscalização ativa
      test.step('Inativar e confirmar')
      test.step('Conferir situação e ações disponíveis')
```

Cada test tem resultado de negócio próprio. Pode verificar vários casos manuais do mesmo fluxo, mas cada expectativa precisa de assert explícito. Casos com objetivos/pré-condições incompatíveis precisam de testes separados. Não dependa do teste Criar para Editar: prepare outro registro dedicado. Reutilize helpers sem ocultar os checkpoints de negócio.

Selection-report relaciona módulo/fluxo, case_keys, selected/manual_only/blocked, justificativa e test/asserts previstos. Microvalidações e bordas ficam manual_only por padrão; ausência de acesso em fluxo principal selecionado é blocked, não exclusão silenciosa. Mantenha métricas distintas de planejamento manual, seleção automatizada, implementação e execução. Caso manual_only não é falha de entrega de automação e não pode ser declarado aprovado automaticamente.

Na execução de fluxo agrupado, resultados por caso dependem de seus checkpoints efetivamente executados; falha inicial deixa checkpoints posteriores not_run. Se forem diagnósticos independentes e valiosos, divida o test em vez de aumentar acoplamento.

Referências: [test.describe](https://playwright.dev/docs/api/class-test#test-describe), [test.step](https://playwright.dev/docs/api/class-test#test-step), [Trace Viewer](https://playwright.dev/docs/trace-viewer). Traces podem conter dados sensíveis: capture com dados sintéticos e não publique automaticamente.
