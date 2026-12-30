# Migrations — P03/P04/P05
Migrations versionadas com Supabase CLI oficial 3.8.0 (`supabase migration new`) e aplicadas pelo conector autorizado no projeto isolado GestaMax-dev. Os nomes locais foram alinhados aos timestamps registrados pelo servidor; não reenviar as mesmas migrations ao dev.
- 20261229134239_p03_access.sql — identidade, ambientes, grupos, concessões e RLS.
- 20261229134356_p03_grant_fk_indexes.sql — dois índices de cobertura identificados pelo advisor e registrados no histórico remoto.
- 20261229140548_p03_admin_read.sql — D01 aprovada: owner/admin lê todos os escopos ativos do ambiente, sem escrita ou comentário implícitos.
- 20261229165140_p04_workspace_invites.sql — criação atômica de ambientes/owner e convites privados por email confirmado; aplicada no dev, ver P04.

- 20261230091329_p05_admin_access.sql — administração de membros/grupos, concessões por titular, auditoria privada e consultas mínimas; aplicada exclusivamente no GestaMax-dev em 30/12/2026.

Execute `NODE_PATH=/caminho/node_modules node tools/test-p03-local.cjs` em PGlite descartável (suites P03, P04 e P05) (ver [P03](../../docs/P03_ACCESS.md)). Nunca aplicar `supabase/tests/auth_mock.sql` em Supabase real. Nenhuma produção provisionada; não usar db push para destino não autorizado.

CI local: npm ci --prefix tests/p03-deps --ignore-scripts --no-audit --no-fund; NODE_PATH="$PWD/tests/p03-deps/node_modules" node tools/test-p03-local.cjs.
