# P11 — Parcelamentos (candidata)

Fatia em branch própria: P10 está instalada no GestaMax-dev; P11 permanece em `supabase/pending/` até os gates técnicos restantes da P10 e validação Android/JWT da nova fatia.

- Total BRL em centavos exatos, dividido por quantidade: quociente inteiro + um centavo nas primeiras ocorrências até distribuir o resto (R$ 10,00 em 3: 3,34 + 3,33 + 3,33). Nenhuma parcela de zero centavo, limite 10.000.
- RPCs de cadastro, lista, detalhe de ocorrências e comando de série com UUID/revisão otimista. Repetição do comando não duplica operações. T16 mostra ocorrências autorizadas, valores, liquidação parcial e acesso direto ao movimento.
- Edição futura versionada respeita competência de corte a partir da data atual, modifica apenas previsões futuras sem histórico e ainda equivalentes ao modelo anterior; alterações individuais e eventos de pagamento/estorno são preservados. Frequência, âncora, contas e categoria não são alterados nesta fatia. Em parcelamento, o total/quantidade contratados são imutáveis; permite editar descrição/vencimento, não redistribuir total já contratado.
- Política do usuário: pausar ou encerrar preserva **todos** os lançamentos materializados. Bloqueia geração manual e worker. Retomar uma série pausada permite materializar pendências de geração (sem liquidar); encerramento é terminal.
- Segurança: RLS nas tabelas privadas, sem acesso direto; ACL de leitura/escrita revalidada, trilha de comandos e auditoria financeira existente. Detalhe de ocorrências exige leitura integral da série e do movimento. O worker permanece privado.
- Limitações: paginação de frontend ainda tem limite operacional 1.000 itens; sem processamento bancário, recorrência de cartão/faturas ou redistribuição retroativa de centavos. Estado da agenda e integração remota dependem dos gates P10.

## Testes
`NODE_PATH=tests/p03-deps/node_modules node tools/test-p03-local.cjs --p11-candidate`: 325/325 SQL (303 anteriores + 22 novos) com Auth simulado e rollback. JavaScript 57/57; estáticos 7/7. Teste Kotlin escrito, ainda não executado; CI visual, Android e JWT real pendentes. Nenhuma aplicação P11 ao Supabase ou APK.

### Revalidação em 30/12/2026
SQL candidato e 22 assertivas executados no PostgreSQL 17.12 real de GestaMax-dev dentro de uma única transação com rollback. Sem erro; seis ambientes e nove movimentos originais conferidos, zero séries/fixtures, RPC candidata ausente após rollback. Cron P10 ativo no dev, primeira execução pendente. Suite local repetida 325/325 SQL, 57/57 JS, 7/7 estáticos. Navegador local não iniciou (binário Chromium ausente); Android/JWT real e aceite visual permanecem pendentes. Não houve deploy P11.

### Continuação (30/12/2026)
Cron P10 executou com sucesso às 18h13 BRT; job ativo. Regressão SQL local cumulativa 325/325 repetida antes da desconexão. Encontrada fixture P10 QA isolada (1 ambiente, 3 lançamentos, 1 série, 2 usuários sintéticos, zero sessões); limpeza com guarda de IDs não confirmou execução, deve ser retomada antes do fechamento. P11 ainda não foi aplicada de forma permanente; validar JWT real/Android/CI, limpeza e gate técnico antes de merge. P12 iniciada em candidata descendente, sem alterar main.
