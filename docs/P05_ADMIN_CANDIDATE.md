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

## Atualização P04 — Codemagic e recebimento de recuperação (29/12/2026)
- [Codemagic #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae913d4524c1cc050615681da4fd5d38bfbc`: status finished, duração total 4m03s, Gradle BUILD SUCCESSFUL em 2m19s, 35 tarefas executadas. `compileDebugKotlin`, `testDebugUnitTest` e `lintDebug` concluídas, 4 avisos de API obsoleta, sem assemble/bundle. Regressão JS 25/25 + estáticos 6/6. Artefato de relatórios ZIP 34,59 KB. Validação local ainda não resolveu AGP; CI substitui a pendência de compilação técnica, não teste físico.
- Usuário confirmou recebimento real do e-mail de recuperação após HTTP 200 e registro no Auth. Recebimento comprovado; redefinição da senha e login pós-recuperação NÃO executados ainda. Sem alterações de SMTP, plano, templates ou URL.
- Preparado diagnóstico HTML local privado (fora do Git por ser restrito à identidade temporária). Recebe o endereço original de recuperação somente no navegador do usuário, fixa endpoint do GestaMax-dev e a identidade descartável, gera senha aleatória em memória, verifica, redefine, valida login e efetua logout global; não exibe credenciais nem usa storage. CORS preflight para quatro rotas do Auth (Origin null) respondeu HTTP 200, sintaxe JS aprovada; simulação de sucesso e identidade divergente (2/2), quatro entradas de link inválidas rejeitadas em cada cenário. O usuário deve executar com o e-mail original; registrar apenas os quatro status. Não é APK, não é funcionalidade de produção e não usa o link ou senha no chat.
- Próximo gate P04: resultado real da redefinição e login, revisão do retorno (OTP ou callback aprovado), expiracão de sessão e homologação física no marco P24. P05 candidata mantém-se fora das migrations normais e sem deploy até o gate técnico.
