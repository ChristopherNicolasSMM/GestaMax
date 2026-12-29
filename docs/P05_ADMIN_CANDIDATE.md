# P05 — administração e permissões (candidato local)
[Plano](EXECUTION_PLAN.md) · [P04](P04_AUTH_WORKSPACES.md) · [Validação](VALIDATION.md)

**Estado: preparação parcial, sem deploy.** P04 continua com gate aberto. T39/T40 em preparação; T42, UI, preferências, logout e testes instrumentados restantes. Não há versão distribuível.

## Contrato proposto (a revisar antes de aplicar)
- D01 aprovada: proprietário/administrador lê contas ativas do próprio ambiente; escrita/comentário não decorrem do cargo. Somente o titular pode conceder ou revogar ACL. Membro vê a própria conta ou as explicitamente autorizadas.
- Decisões conservadoras deste candidato, não aprovadas separadamente: só owner promove/rebaixa admin/member; admin revoga apenas membro comum; owner e autor não podem ser revogados por si mesmos; titular de conta ativa não pode ser removido até transferência de titularidade. Reingresso de revogado segue bloqueado pela P03 até projeto explícito. Revisão pelo usuário antes do deploy.
- Owner/admin cria grupo, ativa/inativa e administra associações. Mudança de estado/composição invalida permissões herdadas (revisão monotônica); revogar membro desativa associações. Titular precisa aprovar a revisão atual; concessão exige leitura e flags explícitas de escrita/comentário.
- `public.manage_access` recebe workspace/action e argumentos direcionados; allowlist: member_role, member_revoke, group_create, group_state, group_member, grant_user, revoke_user, grant_group, revoke_group. Verifica email confirmado, identidade e workspace; serializa alterações com lock do workspace; wrapper SECURITY INVOKER, implementação privada SECURITY DEFINER, search_path vazio, sem SQL dinâmico. Sem escrita direta de cliente.
- `public.read_access_audit` pagina por ID anterior e limita 1–100; admin vê eventos administrativos, titular vê eventos ACL apenas das próprias contas. Tabela privada, RLS sem políticas intencional, sem grants diretos e sem PII financeira. O audit registra ações e flags/revisão/subjetos; não é ainda o histórico financeiro da P06.
- Ainda faltam interface de administração (listagem autorizada de membros/grupos/convites), origem de acesso efetivo para UI, configurações, testes HTTP JWT e revisão de concorrência, acessibilidade e runtime.

## Como executar testes locais
```sh
npm ci --prefix tests/p03-deps
NODE_PATH="$PWD/tests/p03-deps/node_modules" GESTAMAX_P05_CANDIDATE=1 node tools/test-p03-local.cjs
```
Sem a flag, o runner só aplica migrations normais e testa P03/P04. O teste não recebe URL de banco. Resultados: 59/59 + 27/27 + 42/42; fixtures revertidas. Nenhum deploy remoto e nenhuma aprovação de P05.

## Incremento preparatório P05 — 29/12/2026
- **Não aplicado no Supabase.** A migration candidata está em `supabase/pending/`, fora do diretório de migrations normais. P04 permanece aberta.
- Regressão local (PostgreSQL WASM/PGlite, Auth simulado, banco descartável): P03 59/59, P04 27/27, P05 42/42, rollback confirmado; nenhuma conta financeira real.
- Cadastro de teste em GestaMax-dev: solicitação de confirmação registrada pelo Auth, conta ainda não confirmada; entrega na caixa de entrada e recuperação não comprovadas. A identidade temporária será removida após o ciclo de teste.
- Gradle 8.9 verificado por SHA-256; JDK 17 e SDK 35/build-tools 34 preparados. Ajustado `tools/check-android.sh` para identificar a linha de versão Java mesmo com JAVA_TOOL_OPTIONS. Duas tentativas locais falharam durante resolução do plugin Android 8.7.3 (mesmo com proxy configurado); tarefas testDebugUnitTest/lintDebug não chegaram a executar. GET do POM oficial retornou HTTP 200 por curl, portanto a causa exata do Gradle não está confirmada. Codemagic #3 observado aguardando máquina; não é aprovação. Sem APK/AAB.
- Próximo: confirmação/recuperação real, CI Android e homologação da sessão; revisar contrato P05, mover migration para migrations somente após o gate P04, testar Data API e desenvolver telas e configurações.

### Atualização posterior — confirmação real recebida (29/12/2026)
- Titular do canal de teste confirmou recebimento e clicou no e-mail. Banco confirmou `email_confirmed_at`; o redirecionamento padrão do projeto levou ao localhost (sem página ativa). O clique efetivou o cadastro, mas a experiência de retorno não é homologada.
- Login HTTPS por senha no Auth real: HTTP 200. Por precaução, logout global da identidade temporária: HTTP 204; consulta dev confirmou 0 sessões e 0 refresh tokens não revogados, 0 perfis. JWT de acesso já emitido mantém validade até expirar. Nenhum token, e-mail ou identificador do teste é versionado.
- Tentativa de repetir login pelo Kotlin neste executor: NETWORK_ERROR; não contabilizada como aprovação. Pedido de recuperação real por HTTP POST /auth/v1/recover: HTTP 200, banco confirmou recovery_sent_at. Recebimento e redefinição de senha ainda não comprovados; não clicar/repassar links de recuperação ao chat. O fluxo nativo planejado utiliza código ou endereço original copiado diretamente para a tela nativa, sem navegar ao destino web. Não houve mudança de SMTP, templates, Site URL ou lista de redirects. Avaliar aprovação de callback HTTPS dedicado ou fluxo OTP antes de homologação.
