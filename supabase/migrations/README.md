# Migrations — P03/P04/P05/P06
Migrations versionadas com Supabase CLI oficial 3.8.0 (`supabase migration new`) e aplicadas pelo conector autorizado no projeto isolado GestaMax-dev. Os nomes locais foram alinhados aos timestamps registrados pelo servidor; não reenviar as mesmas migrations ao dev.
- 20261229134239_p03_access.sql — identidade, ambientes, grupos, concessões e RLS.
- 20261229134356_p03_grant_fk_indexes.sql — dois índices de cobertura identificados pelo advisor e registrados no histórico remoto.
- 20261229140548_p03_admin_read.sql — D01 aprovada: owner/admin lê todos os escopos ativos do ambiente, sem escrita ou comentário implícitos.
- 20261229165140_p04_workspace_invites.sql — criação atômica de ambientes/owner e convites privados por email confirmado; aplicada no dev, ver P04.

- 20261230091329_p05_admin_access.sql — administração de membros/grupos, concessões por titular, auditoria privada e consultas mínimas; aplicada exclusivamente no GestaMax-dev em 30/12/2026.

Execute `NODE_PATH=/caminho/node_modules node tools/test-p03-local.cjs` em PGlite descartável (suites P03, P04 e P05) (ver [P03](../../docs/P03_ACCESS.md)). Nunca aplicar `supabase/tests/auth_mock.sql` em Supabase real. Nenhuma produção provisionada; não usar db push para destino não autorizado.

CI local: npm ci --prefix tests/p03-deps --ignore-scripts --no-audit --no-fund; NODE_PATH="$PWD/tests/p03-deps/node_modules" node tools/test-p03-local.cjs.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](../../docs/P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.

- 20261230110648_p06_finance_foundation.sql — contas, cartões, categorias, RLS/RPC e auditoria privada. Suite P06 acrescentada ao runner padrão.


- `20261230112951_p06_card_metadata.sql`: edição de configuração do cartão por titular e calendário civil. Aplicada no GestaMax-dev; P06 54/54 local e remoto rollback sem erro.


- `20261230162345_p07_entries.sql`: lançamentos previstos, RLS, RPCs, auditoria e proteção de versão de categoria; aplicada em GestaMax-dev. Runner inclui P07.

- `20261230165417_p08_settlements.sql`: eventos de liquidação/estorno/cancelamento privados, saldo por eventos, RPCs restritas e auditoria. Aplicada em GestaMax-dev; P08 31/31 local e suíte remota rollback sem erro.

- `20261230170353_p09_ledger_comments_summary.sql`: extrato, comentários privados, auditoria financeira projetada e resumo mensal. Aplicada no GestaMax-dev; P09 SQL 18/18 local e remoto com rollback.
