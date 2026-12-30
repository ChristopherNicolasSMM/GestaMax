# P10 — Recorrências (candidata isolada)

A P09.1 continua aguardando homologação; esta fatia permanece em branch própria, não aplicada ao GestaMax-dev. O SQL candidato fica em `supabase/pending/`, fora do fluxo de migrations. A tela e a bridge só funcionam integralmente depois de instalar o SQL no ambiente autorizado.

## Contrato
- T14/T15: lista e cadastro de receitas/despesas/transferências recorrentes em centavos; cada lançamento gerado usa a mesma RPC e auditoria de P07/P08, sempre previsto. Sem liquidação automática.
- Frequência diária/semanal/mensal/anual a cada 1–365 unidades; quinzenal = 2 semanas; bimestral = 2 meses. Âncora civil original preservada (31/jan → 28/29/fev → 31/mar). Vencimento = competência + deslocamento em dias civis de 0–365. Fim inclusivo por competência ou quantidade (1–10.000), ou indeterminado.
- Criação transacional, UUID da série preservado no retry, versão inicial imutável, chave única por série/ordinal. Datas e categoria são validadas no servidor para cada ocorrência; falha de uma ocorrência reverte o lote inteiro.
- Materialização automática na criação até 12 meses à frente, máximo 400 ocorrências por operação; extensão autenticada manual até 60 meses à frente (lotada em até 400). Sem cron ativo, sem simulação de JWT e sem geração infinita. Próxima competência exibida é a próxima **a gerar**, não necessariamente o primeiro vencimento pendente. Limite P07 de 1.000 registros no cliente segue vigente; séries densas exigem paginação server-side antes de uso amplo.
- Tabelas série/versão/ocorrência privadas, RLS habilitada e grants revogados. RPC de listagem oculta séries sem leitura integral, inclusive transferências parciais; criação/expansão exige escrita nas duas pernas, associação ativa e e-mail verificado. Datas e centavos não passam por float. Prévia de até seis ocorrências no cliente, sem comprometer o servidor.
- P11 implementará parcelamentos (distribuição exata de centavos), edição futura versionada, pausa/encerramento e detalhes da série. Políticas sobre pendentes ainda não aprovadas. Agendador autônomo (cron) exige desenho de identidade e revogação sem impersonação; não ativado.
  
## Verificação
```sh
NODE_PATH=tests/p03-deps/node_modules node tools/test-p03-local.cjs --p10-candidate
bash tools/prepare-frontend.sh
python3 tests/android/verify-foundation.py
```
PostgreSQL WASM descartável, Auth simulado: 298/298 (273 anteriores + 25 P10), rollback integral. JavaScript 54/54; verificações estáticas 7/7. Teste Kotlin adicional escrito, CI/Android/navegador/JWT real pendentes. Nenhum seed real, deploy ou novo APK.
