# P12 — Calendário financeiro e projeções (candidata)

Branch derivada da candidata P11. Nenhuma migration permanente: P11 e P12 continuam em `supabase/pending/`, main e dados do GestaMax-dev preservados.

- T17 consulta o mês civil por RPC fechada (50 registros/página) e permite visão dia/mês, semana e lista, filtros combináveis de conta/tipo/situação/origem e abertura de lançamento ou série; criar previsão com data selecionada pré-preenchida.
- Vencimento = principal em aberto (zero para quitado/cancelado); liquidação/estorno = caixa efetivo na data real e centavos com sinal de estorno; projeções virtuais = ocorrências ainda não materializadas da série ativa. Não somar classes entre si. Transferências só aparecem quando autorizadas nas duas pernas.
- Projeção considera competência, âncora original, limites de quantidade/data, versão eficaz, deslocamento de vencimento e ordinal único. Série pausada/encerrada conserva lançamentos existentes, não projeta novos. Projeção não valida antecipadamente liquidação nem garante que alterações futuras de categoria/conta permitam materialização.
- RPC sem gravação, privada SECURITY DEFINER com busca vazia, membro ativo e e-mail verificado; wrapper invoker com EXECUTE exclusivamente autenticado. A bridge não aceita URL/SQL arbitrário. Cliente revalida escopo antes de mostrar eventos, sem cache financeiro local.
- Limitação: máximo de 1.000 eventos por consulta no cliente; exceder resulta em erro explícito, nunca lista parcial. Semana abrange os dias do mês selecionado; navegar ao outro mês para consultar dias adjacentes. Visual/Android/JWT real ainda pendentes.

## Evidências 30/12/2026
SQL remoto: 12 assertivas P12 concluídas sem erro em única transação com P11 candidata e rollback; incluem parcial, realizado, virtual, não duplicidade após materializar, versão futura, pausa, fim de mês e ACL negativa. 9 verificações JS isoladas (funções e render HTML) aprovadas em runtime JS; análise sintática do cliente aprovada. Testes Node completos, PGlite cumulativo, JUnit, navegador e APK P12 **não executados** (executor offline).
