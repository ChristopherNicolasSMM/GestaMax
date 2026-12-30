# Central de documentação — GestaMax

[Voltar ao README](../README.md) · [Backlog](../BACKLOG.md) · [Changelog](../CHANGELOG.md)

> **Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

## Manual e experiência
- [Instalação e atualização](INSTALLATION.md)
- [Guia do usuário — fluxos planejados](USER_GUIDE.md)
- [Design system e protótipo P01](DESIGN_SYSTEM.md)
- [Arquitetura de telas e navegação (42 conceitos)](SCREENS.md)
- [Galeria de capturas reais](screenshots/README.md)
- [Perguntas frequentes](FAQ.md)

## Engenharia
- [Requisitos e regras de negócio](REQUIREMENTS.md)
- [Arquitetura e tecnologias](ARCHITECTURE.md)
- [Banco de dados — MER, DER e dicionário](DATABASE.md)
- [Casos de uso](USE_CASES.md)
- [Captura, conciliação e DE-PARA](AUTOMATION.md)
- [Segurança, permissões e privacidade](SECURITY.md)
- [P03 — Auth, migrations e RLS](P03_ACCESS.md)
- [P06 — fundação financeira](P06_FINANCE.md)
- [P05 — backend de administração/ACL aplicado em dev](P05_ADMIN_CANDIDATE.md)
- [P04 — Auth, ambientes e convites (backend)](P04_AUTH_WORKSPACES.md)
- [Bridge nativa e política de origem (P02)](NATIVE_BRIDGE.md)
- [Compilação e artefatos](BUILD.md)
- [Validação e evidências](VALIDATION.md)

## Gestão do projeto
- [Plano de execução incremental P01–P26 e homologação](EXECUTION_PLAN.md)
- [Diretrizes permanentes de engenharia](../AGENTS.md)
- [Roadmap, decisões e gates](../BACKLOG.md)
- [Histórico de versões](../CHANGELOG.md)

O README original do planejamento (v0.0.3) permanece no histórico Git; seu conteúdo foi distribuído nos documentos temáticos para reduzir duplicações. Manter os documentos atuais como fonte normativa, registrando novas decisões no backlog e changelog.

## Histórico — incremento preparatório P05 (29/12/2026, antes do deploy)
- **Não aplicado no Supabase.** A migration candidata está em `supabase/pending/`, fora do diretório de migrations normais. P04 permanece aberta.
- Regressão local (PostgreSQL WASM/PGlite, Auth simulado, banco descartável): P03 59/59, P04 27/27, P05 42/42, rollback confirmado; nenhuma conta financeira real.
- Cadastro de teste em GestaMax-dev: solicitação de confirmação registrada pelo Auth, conta ainda não confirmada; entrega na caixa de entrada e recuperação não comprovadas. A identidade temporária será removida após o ciclo de teste.
- Gradle 8.9 verificado por SHA-256; JDK 17 e SDK 35/build-tools 34 preparados. Ajustado `tools/check-android.sh` para identificar a linha de versão Java mesmo com JAVA_TOOL_OPTIONS. Duas tentativas locais falharam durante resolução do plugin Android 8.7.3 (mesmo com proxy configurado); tarefas testDebugUnitTest/lintDebug não chegaram a executar. GET do POM oficial retornou HTTP 200 por curl, portanto a causa exata do Gradle não está confirmada. Codemagic #3 observado aguardando máquina; não é aprovação. Sem APK/AAB.
- Próximo: confirmação/recuperação real, CI Android e homologação da sessão; revisar contrato P05, mover migration para migrations somente após o gate P04, testar Data API e desenvolver telas e configurações.

## Atualização P04 — Codemagic e recebimento de recuperação (29/12/2026)
- [Codemagic #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae913d4524c1cc050615681da4fd5d38bfbc`: status finished, duração total 4m03s, Gradle BUILD SUCCESSFUL em 2m19s, 35 tarefas executadas. `compileDebugKotlin`, `testDebugUnitTest` e `lintDebug` concluídas, 4 avisos de API obsoleta, sem assemble/bundle. Regressão JS 25/25 + estáticos 6/6. Artefato de relatórios ZIP 34,59 KB. Validação local ainda não resolveu AGP; CI substitui a pendência de compilação técnica, não teste físico.
- Usuário confirmou recebimento real do e-mail de recuperação após HTTP 200 e registro no Auth. Recebimento comprovado; redefinição da senha e login pós-recuperação NÃO executados ainda. Sem alterações de SMTP, plano, templates ou URL.
- Preparado diagnóstico HTML local privado (fora do Git por ser restrito à identidade temporária). Recebe o endereço original de recuperação somente no navegador do usuário, fixa endpoint do GestaMax-dev e a identidade descartável, gera senha aleatória em memória, verifica, redefine, valida login e efetua logout global; não exibe credenciais nem usa storage. CORS preflight para quatro rotas do Auth (Origin null) respondeu HTTP 200, sintaxe JS aprovada; simulação de sucesso e identidade divergente (2/2), quatro entradas de link inválidas rejeitadas em cada cenário. O usuário deve executar com o e-mail original; registrar apenas os quatro status. Não é APK, não é funcionalidade de produção e não usa o link ou senha no chat.
- Próximo gate P04: resultado real da redefinição e login, revisão do retorno (OTP ou callback aprovado), expiracão de sessão e homologação física no marco P24. P05 candidata mantém-se fora das migrations normais e sem deploy até o gate técnico.

### Proteção de identidade na verificação e novo bloqueio de e-mail (29/12/2026)
- Correção P04: confirmação/reset por token hash não persistem sessão ou alteram senha se o endereço devolvido pelo Auth não corresponder ao e-mail normalizado escolhido. Em divergência, revoga somente a sessão recém-emitida, sem tocar outras sessões; mensagem nativa específica. Revisão de logout remoto após falha de rede continua no gate.
- JUnit local 19/19 (AuthServiceTest 10/10, +3 regressões confirmação/recuperação e divergência); todos os fontes Kotlin compilados contra SDK 35/WebKit com stubs gerados, saída 0, avisos de APIs obsoletas. JS 25/25 e estáticos 6/6. Codemagic #3 aprovou o commit anterior; nova alteração precisa de CI própria sem assemble.
- O link real anterior já estava consumido (consulta retornou token pendente=false, uma sessão nova e um refresh ativo). Login com credencial temporária HTTP 200, logout global HTTP 204; após revogação, SQL confirmou 0 sessões, 0 refresh ativos e nenhum token de recuperação pendente. O novo POST /recover recebeu HTTP 429. Não insistir nem mudar plano/SMTP; aguardar janela do serviço e decidir OTP vs callback antes de novos envios. O verificador privado só deve ser usado com link novo, nunca com o anterior.
- Advisor de segurança dev: 1 INFO (RLS sem policy da tabela privada workspace_invites: intencional, acesso direta negado) e 1 WARN ([proteção de senhas vazadas desabilitada](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)). Revisar a proteção antes de uso real. Sem alteração de configuração.
- P04 permanece com redefinição/login pós-recuperação, retorno e expiração pendentes. P05 candidata permanece local, sem deploy.

## Atualização de 29/12/2026 — P04 CI e P05 consultas candidatas
- [Codemagic #4](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33f22fb9707eff9c8c695c), commit `ed8584d1ff00ab9c2effe78a72f4a4666cb93414`: finalizado; compilação Kotlin, testDebugUnitTest e lintDebug executados, BUILD SUCCESSFUL em 1m59s, 35 tarefas; duração total 3m10s. Relatórios ZIP 34,80 KB; sem APK/AAB. A correção de identidade P04 passou no CI.
- GestaMax-dev confirmado ACTIVE_HEALTHY. Dashboard autenticado mostra "Set up custom SMTP to edit templates"; assunto/corpo padrão somente leitura, botão Save changes e Source desabilitados. Alternativas exibidas: SMTP próprio, Pro ou Send Email hook. Não alterados templates, SMTP, plano, hooks, URLs ou outros projetos. OTP autorizado como objetivo, mas bloqueado pela configuração atual; decidir entre manter link original para finalizar P04 agora ou autorizar infraestrutura de envio separadamente. Não repetir disparos antes de janela de rate limit; recuperação anterior consumida e nova requisição anterior HTTP 429. Redefinição real permanece pendente, nenhum novo e-mail disparado nesta atualização.
- P05 candidata (fora de migrations e sem deploy): `admin_roster` lista nomes, cargo e estado apenas de membros do ambiente administrado, sem e-mails; `admin_pending_invites` lista convites acionáveis com e-mail e validade, somente administradores; `grant_targets` lista alvos ativos e revisão atual do grupo somente ao titular; `my_account_permissions` devolve direitos efetivos do próprio usuário sem revelar conta inacessível, preservando D01. Paginação por UUID, limites 1–100, funções privadas verificam acesso e wrappers invoker; sem alterações de RLS remoto.
- Decisões conservadoras deste incremento: exibir nome de membros revogados no roster administrativo para histórico, nomes de membros/grupos ativos no seletor do titular (sem e-mails), e e-mails apenas de convites acionáveis a administradores. Revisar antes de aplicar. Origem detalhada direta/herdada ainda não implementada na consulta própria; frontend ainda pendente.
- Regressão em PostgreSQL WASM descartável com Auth simulado: P03 59/59, P04 27/27, P05 61/61 (+19), rollback confirmado. Inclui negação anônima, cruzamento de workspace, não inferência de contas, titularidade, listagem e paginação. Não é teste HTTP real nem homologação da P05. Próximo: fechar gate P04, revisar decisões da P05, testes HTTP e telas administrativas.

## Atualização de 30/12/2026 — P05, backend validado em desenvolvimento

- Decisão expressa do usuário: autorizar P05 em GestaMax-dev apesar das pendências de homologação P04; manter SMTP atual, link original e registrar retorno para localhost, redefinição/login após recuperação, expiração e teste físico/Keystore como não aprovados. Nenhum novo e-mail disparado ou ajuste de Auth, SMTP, plano ou URL.
- D01 permanece: owner/admin lê contas ativas do próprio ambiente automaticamente, sem escrita/comentário implícitos; membro comum somente próprias/autorizadas. Regras P05 aprovadas: só proprietário promove/rebaixa administradores, administrador revoga somente membro comum, titular ativo não pode ser removido antes de transferência, mudança de grupo invalida concessão herdada até nova autorização do titular. Reingresso e transferência operacional ficam para escopo próprio.
- Migration `20261230091329_p05_admin_access.sql` aplicada com sucesso exclusivamente em GestaMax-dev (ACTIVE_HEALTHY, PostgreSQL 17.12), histórico remoto confirmado. Ajustes antes do deploy: retorno tabular explícito da auditoria para PostgREST, índices de FK e fixtures delimitadas por UUID. A suite passa a ser obrigatória no runner padrão e workflow manual gestamax-db, sem APK.
- SQL local (PostgreSQL WASM/PGlite; Auth simulado) P03 **59/59**, P04 **27/27**, P05 **61/61**, total **147/147**, rollback confirmado; P05 mesma suite SQL executada no PostgreSQL dev em transação com rollback e sem erro, incluindo controles de negação. Dados sintéticos do teste SQL: zero após rollback.
- API HTTPS real P05: **37/37** (cinco identidades Auth sintéticas pré-confirmadas, password grant e JWT reais). HTTP 401 anônimo; 403 escalonamento/admin, alteração direta e associação cruzada; 400 titular protegido/revisão obsoleta; 200 demais consultas/ações esperadas. Verificados roster sem e-mails, isolamento, D01 somente leitura, concessão herdada com comentário, invalidação imediata no JWT original, trilha segregada admin/titular e revogação. Cinco logouts HTTP 204. Script `tools/test-p05-http.mjs` recebe fixture privada com users/members/workspaces/scope/password/key, nunca commitada.
- Limpeza HTTP confirmada por consulta: zero usuários, sessões, refresh tokens e ambientes sintéticos; contagens preexistentes intactas antes/depois: ambientes 1, perfis 2, membros 2, escopos 1; grupos, grants de usuário/grupo e auditoria 0. Nenhuma conta real modificada.
- Advisors: INFO RLS sem policy em workspace_invites/access_audit (privadas, intencionalmente vedadas ao cliente); WARN proteção de senhas vazadas desativada (pré-existente, revisar antes de produção); INFO índices ainda não usados (incluindo novos FK, manter). [RLS](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [senhas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [índices](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
- Gate P05 ainda aberto: T39/T40 integrar administração/grupos/concessões ao cliente nativo com bridge fechada e consulta de direitos; T42 perfil/configurações/preferências/logout e T07 shell sem métricas fictícias, menu por papel, testes JS/JVM/Android, acessibilidade/revisão de concorrência. Nenhum novo Codemagic Android executado neste incremento exclusivamente backend; último #4 aprovado na P04. Não gerar APK/AAB nem avançar P06 antes dos gates aplicáveis.


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.

## CI Android P05 — 30/12/2026

- [Codemagic Android #5](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3311067824c35614342), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`: **finished**, Mac mini M2, duração 2m09s; etapa Android 1m33s, `BUILD SUCCESSFUL in 1m 23s`, 35 tarefas executadas. Regressão JS 30/30 e verificações estáticas 6/6 repetidas. `compileDebugKotlin`, `compileDebugUnitTestKotlin`, `testDebugUnitTest` e `lintDebug` executadas com sucesso. Relatórios ZIP 36,98 KB; quatro avisos preexistentes de APIs obsoletas, sem assemble/bundle ou APK/AAB. Não equivale à homologação física.
- [Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), mesmo commit: iniciado manualmente, observado aguardando máquina M2 após concluir o Android. Resultado ainda não aprovado. Sem upgrade, prioridade paga ou mudança de conta.
- P05 permanece aberta para navegador, validação conectada de cliente HTTP e homologação/revisão de concorrência. P04 pendências mantidas; P06 não iniciada.

## Regressão visual P05 concluída — 30/12/2026

[Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`, Mac mini M2: **finished** em 1m05s; preparo Playwright 6s, regressão 13s. PASS demo e modo conectado (bridge simulada) 1366×900, 390×844, 320×640: 3/3 + 3/3. Relatórios/capturas ZIP 1,86 MB. As capturas foram geradas pelo workflow; inspeção visual humana integral das capturas não realizada neste turno. Não é execução de WebView físico nem teste do novo cliente com JWT real. Android #5 também aprovado; nenhum APK/AAB, sem mudanças em produção ou início P06. Gate P05 de integração/homologação ainda aberto para execução conectada nativa real e revisão concorrência/acessibilidade integral; P04 permanece com pendências registradas.


**30/12/2026 — revalidação P05:** cliente conectado descarta escopo/detalhes se direitos mudarem durante a carga. Node 32/32, JVM 23/23, estáticos 6/6 e SQL local 147/147. CI anterior permanece válido somente para seu commit; nova CI e validação conectada pendentes. Gate P05 aberto; pendências P04 preservadas; sem P06 ou APK/AAB.


**30/12/2026 — evidências complementares P05:** revisão `a72a7db`: JavaScript 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147, cliente Kotlin 45/45 com JWT real via adaptador curl de teste no GestaMax-dev (não transporte Android); corrida de revisão de grupo aprovada. Codemagic navegador #3 e Android #6 finished, sem APK/AAB. Fixture removida e zero registros sintéticos confirmado. Ver [evidências](VALIDATION.md) no repositório. P04/P05 ainda abertas para os gates físicos/recuperação; P06 não iniciada.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
