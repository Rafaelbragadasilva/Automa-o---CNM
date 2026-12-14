# Evidência precisa de defeitos

HTTP/console/trace auxiliam diagnóstico, mas não são o único oráculo. Há falha se um comportamento de negócio verificável não ocorrer: botão disponível sem efeito, cancelamento que salva, retorno que perde dados indevidamente, filtro incoerente, mensagem de sucesso com registro ausente, controle invisível/inacessível ou transição impossível. Nem todo comportamento inesperado é defeito; confirme o esperado por regra, requisito ou consistência comprovada da aplicação. Dúvida de produto e melhoria de usabilidade ficam identificadas como tais.

Cada registro contém:

- Título amigável com sintoma e impacto, módulo/fluxo e caso(s) relacionados.
- Ambiente realmente testado, revisão, navegador/viewport, perfil, horário e estado/dados sintéticos necessários. Detalhes técnicos podem ficar em seção própria.
- Passos pela UI com até duas ações por passo, ponto exato do problema, esperado e obtido; frequência de reprodução e origem do esperado.
- Screenshot do estado antes/depois quando útil; vídeo ou trace para falhas temporais/ausência de reação. Captura parada de um botão não demonstra que foi clicado ou que nada aconteceu.
- Arquivo de evidência e trecho/frame/timestamp associado ao passo; resposta/console relacionados se existirem, sem inventar erro HTTP ou causa raiz.
- Severidade justificada por impacto no usuário; classificação functional, usability, visual, accessibility, integration, test ou environment conforme evidência, com inconclusive quando não comprovado.

Para ação aparentemente sem efeito, confirme que o controle estava disponível e a interação realmente ocorreu, aguarde condição/tempo esperado justificado e observe resultado/feedback. Desabilitado por pré-condição válida não é defeito só por não executar ação. Não use timeout arbitrário como prova de problema de produto sem analisar contexto.

Guarde originais no run-id, proteja segredos/dados e vincule cada evidência a módulo, fluxo, caso, passo, horário e método. Mantenha expected x actual em results.json e referências nos relatórios. Evidência não capturada deve ser uma lacuna, nunca nome de arquivo inventado. Review visual real é obrigatório para screenshots/relatórios produzidos; não alegue ter visto uma imagem sem abri-la.
