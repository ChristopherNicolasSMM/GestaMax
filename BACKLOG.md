# Backlog GestaMax

[README](README.md) · [Documentação](docs/README.md)

> **Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

| Marco | Estado | Gate |
|---|---|---|
| 0.0.1 | Documentado | Modelagem inicial |
| 0.0.2 | Documentado | Paridade de ambientes, filtros e captura |
| 0.0.3 | Documentado | 42 conceitos de telas e navegação |
| 0.0.4 | Documentado | Central técnica, padrões, rastreabilidade |
| 0.0.5 | Documentado | Plano de execução P01–P26, gates e homologação |
| 0.1.0 | Em execução (P01–P03 gates técnicos; P04 backend e cliente verificados parcialmente) | Fundação, autenticação, ambientes, RLS, configuração Codemagic |
| 0.2.0 | Planejado | Contas, categorias, lançamentos, liquidação, auditoria |
| 0.3.0 | Planejado | Recorrências, parcelamentos, projeções, calendário |
| 0.4.0 | Planejado | Dashboard, DRE, extratos e relatórios |
| 0.5.0 | Planejado | Atas, comentários, revisões |
| 0.6.0 | Planejado | Captura, fila privada, DE-PARA, conciliação, alertas |
| 0.7.0 | Planejado | Segurança, backup/restore, homologação e APK assinado |
| 1.0.0 | Planejado | Release após aprovação explícita e gates |

## Roadmap proposto
- 0.0.1: modelagem inicial.
- 0.0.2: paridade de ambientes, filtros, consulta integral de séries, captura automática, fila de categorização, regras DE-PARA e avisos.
- 0.0.3: conceito de telas, mapa de navegação e fluxos de experiência (documentado).
- 0.0.4: documentação modular e padrão de engenharia (documentado).
- 0.0.5: plano de execução incremental e manual de homologação.
- 0.1.0: estrutura GitHub, Android/HTML/CSS/JS, Supabase local/teste, Auth, ambientes, grupos, RLS e configuração Codemagic; sem entrega de APK antecipada.
- 0.2.0: contas, categorias versionadas, lançamentos avulsos, transferências, liquidação e auditoria.
- 0.3.0: recorrências, parcelamento, projeções e edição por ocorrência.
- 0.4.0: DRE, gastos por categoria, extrato, filtros e relatórios.
- 0.5.0: atas, temas, comentários, revisões e histórico.
- 0.6.0: captura financeira autorizada, triagem, DE-PARA, conciliação, prevenção de duplicatas e notificações de usuário; SMS condicionado a permissões e políticas.
- 0.7.0: homologação funcional, revisão de segurança, backup/restore, manual, APK assinado e versão candidata.

Estrutura: frontend/, tests/frontend/, android/, tools/, tests/android/, codemagic.yaml e docs/ criados. Futuras: supabase/migrations/ e supabase/tests/. Configurar pipeline inicialmente; build formal e distribuição APK somente após funcionalidades integradas, salvo autorização posterior do usuário; etapas JS, Kotlin, lint, testes banco/RLS em ambiente isolado, APK, checksum, relatórios. Nunca usar produção como cenário de testes. Sem alegações de compilação/homologação até executar.

## Prioridades antes da implementação
- [x] Organizar [plano de execução](docs/EXECUTION_PLAN.md) com dependências, prompts e critérios de aceite.
- [ ] Resolver as decisões pendentes no marco correspondente; próxima unidade P04 incremento 2; P05 dev autorizada; homologação P04 permanece pendente.
- [x] Implementar design system provisório e fundação navegável de demonstração (P01).
- [x] P01: Chromium 3/3 e capturas conferidas; base provisória D02 aceita, sem congelar tokens.
- [x] Implementar fundação Android (P02), namespace provisório, baseline Gradle/SDK e Codemagic manual.
- [x] P02: JUnit/lint e compilação técnica Codemagic #2 aprovados. D11 assinatura/distribuição pendente P23.
- [x] D01 e GestaMax-dev confirmados; produção não provisionada.
- [x] Schema/migrations/RLS SQL verificados (59/59).
- [ ] Implementar incrementos testáveis, atualizar docs e CHANGELOG, publicar evidências reais, verificar APK e checksum.

## Gates e questões de validação
1. Ambientes pessoais/familiares/empresariais, isolamento e acessos explícitos mesmo para administrador? D01: administrador lê todas as contas ativas do ambiente; escrita/comentário não automáticos.
2. Cartão de crédito/fatura, compra parcelada e pagamento sem duplicar a despesa: incluir na primeira versão ou etapa seguinte?
3. DRE por competência, fluxo de caixa por liquidação, e previsto separado? Aprovar regra de competência efetiva (por ocorrência/parcela, ou compra integral para compromissos).
4. Pagamento parcial, juros, descontos e estornos: MVP ou evolução? Modelo admite várias liquidações; descontos/juros requerem regra explícita.
5. Atas: acesso geral por ambiente ou somente participantes e contas vinculadas? Aprovação formal/assinaturas?
6. Captura automática financeira, fila de triagem e DE-PARA são requisitos confirmados; validar ordem de entrega, modo automático versus revisão, provedores de notificação e viabilidade do SMS. Importação OFX/CSV e integração bancária ficam a decidir.
7. Investimentos: controlar aportes, resgates e rendimentos realizados apenas, ou também posição e marcação a mercado?
8. Recorrências: horizonte de 12 meses com expansão sob demanda; regra de fim de mês, cancelamento futuro e valor editável; aprovar.
9. Telas: validar hierarquia de menus, modo revisão padrão de captura, layout responsivo e design system.

## Critérios de aceite
Veja [Validação](docs/VALIDATION.md). A documentação atual não equivale a aprovação formal das decisões pendentes.

## Controle de execução
**P01/P02:** gates técnicos aprovados (Chromium local e Codemagic #2). **P03:** SQL e HTTP real verificados; D01 confirmada. **P04 incremento 1:** backend de ambientes/convites verificado ([detalhes](docs/P04_AUTH_WORKSPACES.md)). **Próximo:** integrar Auth/sessão/ambientes/convites Android, verificar recuperação e expiração real; P05 ainda bloqueada.

**P04 incremento 2:** cliente Kotlin, armazenamento protegido e interface conectada implementados. Testes JVM/HTTP dev e navegação simulada aprovados; compilação Android e canal de e-mail controlado pendentes. Não avançar P05 até fechar gate conforme plano.

## Histórico — incremento preparatório P05 (29/12/2026, antes do deploy)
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

### Decisão e reenvio P04 — 29/12/2026, 15h13 (America/Sao_Paulo)
Usuário autorizou manter SMTP atual e concluir o teste pelo link original, sem Pro, hook ou alteração de templates. Novo POST /auth/v1/recover após intervalo: HTTP 200; verificação dev confirmou recovery_sent_at atualizado, token de recuperação pendente (apenas booleano consultado), zero sessões. Entrega do novo e-mail e redefinição/login ainda dependem do usuário executar o verificador privado local com o link mais recente, copiado sem abrir. Não registrar credenciais, link ou e-mail no Git. P04 permanece aberta até resultado real; P05 segue candidata, sem deploy.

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
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](docs/P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.

## CI Android P05 — 30/12/2026

- [Codemagic Android #5](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3311067824c35614342), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`: **finished**, Mac mini M2, duração 2m09s; etapa Android 1m33s, `BUILD SUCCESSFUL in 1m 23s`, 35 tarefas executadas. Regressão JS 30/30 e verificações estáticas 6/6 repetidas. `compileDebugKotlin`, `compileDebugUnitTestKotlin`, `testDebugUnitTest` e `lintDebug` executadas com sucesso. Relatórios ZIP 36,98 KB; quatro avisos preexistentes de APIs obsoletas, sem assemble/bundle ou APK/AAB. Não equivale à homologação física.
- [Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), mesmo commit: iniciado manualmente, observado aguardando máquina M2 após concluir o Android. Resultado ainda não aprovado. Sem upgrade, prioridade paga ou mudança de conta.
- P05 permanece aberta para navegador, validação conectada de cliente HTTP e homologação/revisão de concorrência. P04 pendências mantidas; P06 não iniciada.

## Regressão visual P05 concluída — 30/12/2026

[Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`, Mac mini M2: **finished** em 1m05s; preparo Playwright 6s, regressão 13s. PASS demo e modo conectado (bridge simulada) 1366×900, 390×844, 320×640: 3/3 + 3/3. Relatórios/capturas ZIP 1,86 MB. As capturas foram geradas pelo workflow; inspeção visual humana integral das capturas não realizada neste turno. Não é execução de WebView físico nem teste do novo cliente com JWT real. Android #5 também aprovado; nenhum APK/AAB, sem mudanças em produção ou início P06. Gate P05 de integração/homologação ainda aberto para execução conectada nativa real e revisão concorrência/acessibilidade integral; P04 permanece com pendências registradas.


**30/12/2026 — revalidação P05:** cliente conectado descarta escopo/detalhes se direitos mudarem durante a carga. Node 32/32, JVM 23/23, estáticos 6/6 e SQL local 147/147. CI anterior permanece válido somente para seu commit; nova CI e validação conectada pendentes. Gate P05 aberto; pendências P04 preservadas; sem P06 ou APK/AAB.


**30/12/2026 — evidências complementares P05:** revisão `a72a7db`: JavaScript 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147, cliente Kotlin 45/45 com JWT real via adaptador curl de teste no GestaMax-dev (não transporte Android); corrida de revisão de grupo aprovada. Codemagic navegador #3 e Android #6 finished, sem APK/AAB. Fixture removida e zero registros sintéticos confirmado. Ver [evidências](docs/VALIDATION.md) no repositório. P04/P05 ainda abertas para os gates físicos/recuperação; P06 não iniciada.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](docs/P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.

**30/12/2026 — CI P06:** commit funcional `df2fb38`, Android #7, navegador #4 e SQL isolado #1 concluídos com sucesso. Evidências em [VALIDATION](docs/VALIDATION.md) e [P06](docs/P06_FINANCE.md). HTTP JWT real P06, WebView físico e demais itens da P06 seguem pendentes; P04/P05 não homologadas, P07 não iniciada; sem APK/AAB ou produção.


**30/12/2026 — fechamento técnico P06 em andamento:** migration `20261230112951_p06_card_metadata.sql` aplicada no GestaMax-dev, edição de configuração pelo titular com revisão otimista/auditoria e preservação das faturas existentes; calendário civil aprovado (compra no fechamento entra na próxima fatura, dia inexistente ajustado ao fim do mês e vencimento estritamente posterior). P06 SQL 54/54 local e suíte remota com claims simuladas/rollback sem erro; zero fixtures restantes. Alterações do cliente, JWT real, remoção da demo local e seed ainda não validados/entregues: executor ficou offline. P07 não iniciada; homologação física P04/P05/P06 diferida ao marco final por aprovação. D05 parcial/estorno/juros/descontos registrados; D06 competência por parcela; APK debug dev autorizado somente após P08.


**30/12/2026 — P06 demo real:** Auth demo exclusivo, seed com 3 ambientes, 6 contas e 7 categorias (17 criações incluindo perfil; repetição 0, também testado em usuário temporário distinto). Fixtures e protótipo movidos para testes históricos, fora de frontend/assets; login nativo obrigatório; configuração de cartão integrada pela bridge. JS 37/37, JVM 25/25, estáticos 7/7, SQL local 201/201, navegador local 6/6 (bridge simulada e negativa sem bridge). JWT real via cliente Kotlin em reexecução após timeout de leitura; CI nova ainda pendente. Homologação física diferida, P07 não iniciada, sem APK/AAB. Ver tools/README-seed-demo.md.

**30/12/2026 — P06: gate técnico confirmado.** Revisão `08c6ed7`: Kotlin/JVM 25/25, JS 37/37, estáticos 7/7, SQL local 201/201, navegador 6/6 e cliente Kotlin com JWT real no GestaMax-dev 21/21 (transporte curl de teste, TLS verificado). Três usuários/6 ambientes exclusivamente sintéticos removidos; zero usuários, ambientes, perfis e sessões da fixture. Homologação física/Keystore e recuperação P04 diferidas; CI Android integral da última revisão não reexecutada. P07 autorizada e iniciada; sem APK/AAB ou produção.

**30/12/2026 — P07:** fatia vertical de lançamentos previstos conectada ao Supabase dev; receitas, despesas, transferências, filtros, edição, RLS/auditoria e seed 9 exemplos. P07 SQL local 23/23; JWT real Kotlin 9/9 e seed de teste 26/0; JS 38/38, JVM 26/26, navegador 6/6. P08 não iniciada; CI integral, homologação física e seed demo principal pendentes. Ver [P07](docs/P07_ENTRIES.md).

**30/12/2026 — P08:** liquidação parcial/total, estorno, cancelamento, transferências atômicas e saldo efetivo implementados em dev; demo P07 9 previsões confirmadas. SQL 255/255, JS 41/41, JVM 27/27 e navegador 6/6. JWT vivo P08, CI Android/APK e homologação física pendentes. [P08](docs/P08_SETTLEMENTS.md).

**30/12/2026 — P09:** extrato, comentários, auditoria antes/depois e resumo mensal conectado em dev; SQL 273/273, JS 43/43, JVM 28/28, navegador 6/6. P08 JWT real, pipeline Android/APK e homologação física pendentes. [P09](docs/P09_LEDGER.md).

**Fechamento JWT P08/P09:** 11/11 + 7/7 com login real e fixture autorizada, limpeza integral comprovada. APK debug SDK gerado e assinatura/integridade verificadas; CI Android integral e homologação física ainda pendentes.

**30/12/2026 — P09.1 UX:** navegação original de cinco abas recuperada no frontend conectado; dashboard, movimentos, contas, relatório e menu administrativo usam dados autorizados do servidor. Demo: quatro liquidados, três parciais e dois previstos. 46 testes JS aprovados. Regressão visual/navegador e novo APK Codemagic pendentes; P10 após homologação UX.

**P09.1 — revisão de segurança e QA:** 50/50 JS e 7/7 estáticos; painel e resumo descartam valores quando o escopo muda, aceite de convite carrega o dashboard e CI coleta capturas das cinco raízes. Visual/Android/homologação pendentes nesta revisão; P10 não iniciada.

**P10 — candidata em branch própria:** recorrências T14/T15, calendário, lote inicial de previsões e expansão autenticada, SQL local 25/25 (total 298/298), JS 54/54, estáticos 7/7; sem deploy, cron, APK, JWT real ou homologação. P09.1 ainda condiciona integração na main. P11 permanece planejada.

**P10 — integração dev:** homologação P09.1 confirmada pelo usuário; migration P10 instalada em GestaMax-dev. PostgreSQL WASM 303/303, SQL dev 30/30 sem erro/rollback, JS 54/54, estáticos 7/7. Worker autônomo privado pronto; ativação persistente cron pendente de autorização específica. Android/JWT real pendentes. Pausa/encerramento: preservar todos os lançamentos materializados.

**P11 — candidata isolada:** parcelamentos com divisão inteira do total, edição futura versionada, pausa/retomada/encerramento preservando lançamentos, detalhe autorizado; SQL 325/325 (22 P11), JS 57/57, estáticos 7/7. Não integrada ao dev; CI/JWT da P10 e validações P11 pendentes.


**P12 candidata — 30/12/2026:** calendário e projeções implementados em branch isolada, 12/12 SQL remoto rollback, 9 verificações JS isoladas; P11 ainda candidata. Sem APK, deploy ou homologação. Próximo: gates P10/P11/P12 e P13 relatórios.

**P10 cron ativo:** migration operacional 20261230202312 de main preservada; primeira execução realizada com sucesso às 18h13 BRT. Limpeza fixture P10 e CI Android ainda pendentes.

**31/12/2026 — P13 primeira candidata:** central, DRE, despesas por categoria, caixa e pagar/receber; 10 SQL remoto rollback e 8 verificações JS isoladas. P11/P12 não promovidas; limpeza P10 exige confirmação do conector, executor offline. Comparação anual/anterior, hierarquia, UX/CI/JWT e homologação pendentes.

**02/01/2027 — P13:** comparação por período civil, hierarquia de categorias com filtro de descendentes e subtotal sem duplicação concluídos na candidata; 347 SQL cumulativos, 65 JS, 7 estáticos aprovados localmente. Fixture P10 ainda presente: 2 usuários, 1 ambiente e 3 lançamentos exclusivamente sintéticos. Promoção P11/P12/P13/CI Android/JWT real ainda pendente; P14 próxima após gates.
