# P03 — Identidade, ambientes e controle de acesso

[Plano](EXECUTION_PLAN.md) · [Segurança](SECURITY.md) · [Validação](VALIDATION.md)

## Decisões confirmadas em 29/12/2026
- D01: administrador vê todas as contas ativas no próprio ambiente; membro comum somente por titularidade ou concessão direta/grupo. Owner segue leitura administrativa. Escrita/comentário não são implícitos; ACL não pode ser alterada diretamente pelo cliente. RPCs e auditoria de concessões serão P05.
- D02: identidade verde-petróleo, claro/escuro e cinco raízes mantida provisoriamente.
- Projeto autorizado existente: GestaMax-dev, São Paulo, PostgreSQL 17.12; nenhum ambiente de produção ou projeto novo provisionado. Não inserir credenciais ou dados financeiros reais no Git.

## Auth e schema
Kotlin será a camada de autenticação e transporte HTTPS com Supabase Auth, sessão protegida no Android, sem tokens/senhas em JS ou logs; chave publishable no cliente, service_role apenas backend. P04 integra cadastro/login, recuperação, expiração, logout, troca de ambiente, convites. P02 ainda offline; não expor bridge externa. O banco confia em auth.uid() e membro ativo, não metadata editável. Login anônimo bloqueado no ACL.

| Tabela | Função |
|---|---|
| profiles | Perfil próprio ligado a auth.users |
| workspaces | Ambientes isolados, tipo, moeda e fuso |
| members | Vínculo, cargo e status |
| groups / group_members | Grupos por ambiente e revisão de associação |
| account_access_scopes | Escopo mínimo de autorização, sem saldo ou nome de conta |
| account_user_grants / account_group_grants | flags de leitura, escrita, comentário, revogação |

RLS em todas as oito tabelas; anon sem grants, authenticated SELECT autorizado e INSERT/UPDATE do perfil próprio por colunas. Sem escrita de ACL pelo cliente. FKs compostas impedem cruzamento de ambiente. Funções privadas SECURITY DEFINER somente leitura, search_path vazio, sem SQL dinâmico e com auth.uid(); schema privado não exposto pela Data API. Revisionamento do grupo invalida grant antigo. Revogação/demissão consultada no banco e efetiva mesmo com claims antigas. Titularidade e grants ativos para escrita/comentário. P06 implementará contas e movimentos reais.

## Migrations
1. 20261229134239_p03_access — base identidade e ACL, já existente no dev quando inspecionado.
2. 20261229134356_p03_grant_fk_indexes — índices de FK, já existente.
3. 20261229140548_p03_admin_read — aplicada nesta execução após confirmação D01 e projeto, histórico confirmado. Não reaplicar as três no dev.

## Evidências
- PGlite 0.3.15 / PostgreSQL 17.5 descartável, 59/59, rollback confirmado; Auth simulado.
- Suite SQL real no GestaMax-dev, SET LOCAL ROLE e claims simuladas, transação revertida; retorno do conector: 59 assertions completed; transaction rolled back, synthetic_workspace_count=0. Não prova emissão JWT ou HTTP autenticado.
- Advisor segurança: WARN proteção contra senhas vazadas desabilitada ([remediação](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)); 2 INFO de índices ainda não usados. Sem erro RLS reportado. Manter índices de FK e revisar Auth antes do uso real.
- CI manual gestamax-db configurada sem credenciais, sem conexão remota.

```sh
npm ci --prefix tests/p03-deps --ignore-scripts --no-audit --no-fund
NODE_PATH="$PWD/tests/p03-deps/node_modules" node tools/test-p03-local.cjs
```

Nunca aplicar auth_mock.sql no Supabase real. P01/P02 gates técnicos verificados (ver VALIDATION.md). Gate HTTP validado; ver atualização abaixo. Configuração Auth, expiração temporal e proteção de senhas permanecem na integração P04. Sem APK.
## Gate HTTP real — 29/12/2026

25/25 verificações no Auth e Data API dev com chave publishable e JWTs emitidos pelo próprio Supabase. Quatro identidades descartáveis pré-confirmadas (seed SQL de teste, sem envio de email), dois ambientes A/B, três escopos. Login correto 200 e incorreto 400; anon/JWT adulterado 401, tentativa admin elevar cargo 403. Membro sem grant recebeu [] (200), admin leu apenas A, externo apenas B. Concessão direta fez exatamente 1 escopo visível com JWT anterior; revogação tornou lista vazia com o mesmo JWT e depois do refresh; logout 204, refresh revogado 400. Logout não torna um JWT não expirado automaticamente inválido; expiração temporal natural não foi aguardada. Limpeza confirmada de todos os fixtures (0 usuários, perfis, ambientes, sessões). Não alteramos TTL ou configuração Auth global.

Script `tools/test-p03-http.mjs` requer fixture privado (users, workspaces, members, scopes, password, key publishable), exclusivamente dev e pré-provisionado: users na ordem owner/admin/member/owner B, emails p03-UUID@example.invalid; workspaces A/B, members na mesma ordem, scopes A1/A2/B1. Execute fase before, conceda leitura de A1 ao membro A via SQL autorizado, execute grant, revogue o grant, execute after, remova todos os IDs sintéticos e arquivos privados. A fase after reutiliza JWT original; nunca versionar tokens. P04 backend prosseguiu: [contrato](P04_AUTH_WORKSPACES.md).
