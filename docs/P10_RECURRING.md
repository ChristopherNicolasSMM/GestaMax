# P10 — Recorrências (integrada no GestaMax-dev)

P09.1 homologada pelo usuário em 30/12/2026. Migration `20261230200835_p10_recurring_scheduler.sql` aplicada exclusivamente no GestaMax-dev, PostgreSQL 17.12. SQL remoto em transação com rollback aprovado; 6 ambientes e 9 lançamentos permanecem intactos, zero séries/fixtures após rollback.

## Contrato
- T14/T15: lista e cadastro de receitas/despesas/transferências recorrentes em centavos; cada lançamento gerado usa a mesma RPC e auditoria de P07/P08, sempre previsto. Sem liquidação automática.
- Frequência diária/semanal/mensal/anual a cada 1–365 unidades; quinzenal = 2 semanas; bimestral = 2 meses. Âncora civil original preservada (31/jan → 28/29/fev → 31/mar). Vencimento = competência + deslocamento em dias civis de 0–365. Fim inclusivo por competência ou quantidade (1–10.000), ou indeterminado.
- Criação transacional, UUID da série preservado no retry, versão inicial imutável, chave única por série/ordinal. Datas e categoria são validadas no servidor para cada ocorrência; falha de uma ocorrência reverte o lote inteiro.
- Materialização automática na criação até 12 meses à frente, máximo 400 ocorrências por operação; extensão autenticada manual até 60 meses à frente (em lotes de até 400). Worker privado implementado; sem simular JWT ou gerar infinitamente. Cron autorizado e ativo exclusivamente no GestaMax-dev; rotina horária no minuto 13. Próxima competência exibida é a próxima **a gerar**, não necessariamente o primeiro vencimento pendente. Limite P07 de 1.000 registros no cliente segue vigente; séries densas exigem paginação server-side antes de uso amplo.
- Tabelas série/versão/ocorrência privadas, RLS habilitada e grants revogados. RPC de listagem oculta séries sem leitura integral, inclusive transferências parciais; criação/expansão exige escrita nas duas pernas, associação ativa e e-mail verificado. Datas e centavos não passam por float. Prévia de até seis ocorrências no cliente, sem comprometer o servidor.
- P11 implementará parcelamentos (distribuição exata de centavos), edição futura versionada, pausa/encerramento e detalhes da série. Política aprovada: preservar todos os lançamentos materializados ao pausar/encerrar, apenas interromper novas gerações. Worker usa membro criador e revalida escrita em todas as pernas, titular ativo, associação e e-mail confirmado, sem impersonação.
  
## Verificação
```sh
NODE_PATH=tests/p03-deps/node_modules node tools/test-p03-local.cjs
bash tools/prepare-frontend.sh
python3 tests/android/verify-foundation.py
```
PostgreSQL WASM descartável, Auth simulado: 303/303 (273 anteriores + 30 P10), rollback integral. JavaScript 54/54; verificações estáticas 7/7. Teste Kotlin adicional escrito, CI/Android/navegador/JWT real pendentes. SQL remoto 30/30 em fixture rollback; no remoto foi usado worker direcionado à fixture, sem executar agenda global. Nenhum seed real ou novo APK; JWT real, CI Android e confirmação da primeira execução cron ainda pendentes.

## Agendamento ativo — 30/12/2026
Migração operacional `supabase/operational/20261230202312_p10_activate_recurring_cron.sql` aplicada, job 1 ativo (`13 * * * *`, postgres), executor privado. Histórico remoto confirmado. Primeira execução agendada ainda sem evidência; zero séries no momento da ativação. Não efetua pagamentos e não altera dados de produção.

### Validação HTTP e execução da agenda (30/12/2026)
15/15 assertions HTTP com JWT real de dois usuários sintéticos: login, conta/categoria, criação finita, retry idempotente, leitura isolada, competência/vencimento de fim de mês, centavos previstos, expansão finita, negações anon/outsider e worker privado. Dois logouts HTTP 204; zero sessões sintéticas. Cron registrou duas execuções bem-sucedidas. Limpeza do ambiente e das duas identidades de QA ainda não confirmada devido à interrupção do executor (7 ambientes/12 lançamentos/1 série, incluindo exclusivamente 1 ambiente e 3 lançamentos sintéticos); concluir limpeza antes da promoção P11. Codemagic build #3 P10 debug, commit a5277e8, enfileirado; ainda sem homologação/resultado. https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b3569087c1243a5f2319e38


### Revalidação P12
Três execuções horárias P10 registradas com status succeeded (18h13, 19h13, 20h13 BRT). P10 QA ainda contém 2 usuários/1 ambiente exclusivamente sintéticos, zero sessões. Limpeza não confirmada, manter até confirmação segura; P11/P12 candidatas.
