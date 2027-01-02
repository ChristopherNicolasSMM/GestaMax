# Changelog

## P05 — backend dev e validação (30/12/2026)
**Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

## Atualização de 30/12/2026 — P05, backend validado em desenvolvimento

- Decisão expressa do usuário: autorizar P05 em GestaMax-dev apesar das pendências de homologação P04; manter SMTP atual, link original e registrar retorno para localhost, redefinição/login após recuperação, expiração e teste físico/Keystore como não aprovados. Nenhum novo e-mail disparado ou ajuste de Auth, SMTP, plano ou URL.
- D01 permanece: owner/admin lê contas ativas do próprio ambiente automaticamente, sem escrita/comentário implícitos; membro comum somente próprias/autorizadas. Regras P05 aprovadas: só proprietário promove/rebaixa administradores, administrador revoga somente membro comum, titular ativo não pode ser removido antes de transferência, mudança de grupo invalida concessão herdada até nova autorização do titular. Reingresso e transferência operacional ficam para escopo próprio.
- Migration `20261230091329_p05_admin_access.sql` aplicada com sucesso exclusivamente em GestaMax-dev (ACTIVE_HEALTHY, PostgreSQL 17.12), histórico remoto confirmado. Ajustes antes do deploy: retorno tabular explícito da auditoria para PostgREST, índices de FK e fixtures delimitadas por UUID. A suite passa a ser obrigatória no runner padrão e workflow manual gestamax-db, sem APK.
- SQL local (PostgreSQL WASM/PGlite; Auth simulado) P03 **59/59**, P04 **27/27**, P05 **61/61**, total **147/147**, rollback confirmado; P05 mesma suite SQL executada no PostgreSQL dev em transação com rollback e sem erro, incluindo controles de negação. Dados sintéticos do teste SQL: zero após rollback.
- API HTTPS real P05: **37/37** (cinco identidades Auth sintéticas pré-confirmadas, password grant e JWT reais). HTTP 401 anônimo; 403 escalonamento/admin, alteração direta e associação cruzada; 400 titular protegido/revisão obsoleta; 200 demais consultas/ações esperadas. Verificados roster sem e-mails, isolamento, D01 somente leitura, concessão herdada com comentário, invalidação imediata no JWT original, trilha segregada admin/titular e revogação. Cinco logouts HTTP 204. Script `tools/test-p05-http.mjs` recebe fixture privada com users/members/workspaces/scope/password/key, nunca commitada.
- Limpeza HTTP confirmada por consulta: zero usuários, sessões, refresh tokens e ambientes sintéticos; contagens preexistentes intactas antes/depois: ambientes 1, perfis 2, membros 2, escopos 1; grupos, grants de usuário/grupo e auditoria 0. Nenhuma conta real modificada.
- Advisors: INFO RLS sem policy em workspace_invites/access_audit (privadas, intencionalmente vedadas ao cliente); WARN proteção de senhas vazadas desativada (pré-existente, revisar antes de produção); INFO índices ainda não usados (incluindo novos FK, manter). [RLS](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [senhas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [índices](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
- Gate P05 ainda aberto: T39/T40 integrar administração/grupos/concessões ao cliente nativo com bridge fechada e consulta de direitos; T42 perfil/configurações/preferências/logout e T07 shell sem métricas fictícias, menu por papel, testes JS/JVM/Android, acessibilidade/revisão de concorrência. Nenhum novo Codemagic Android executado neste incremento exclusivamente backend; último #4 aprovado na P04. Não gerar APK/AAB nem avançar P06 antes dos gates aplicáveis.

## P04/P05 — CI e consultas administrativas candidatas (29/12/2026)
- Codemagic #4 aprovado, sem APK. Templates OTP indisponíveis sem SMTP próprio/Pro/hook; nenhuma configuração alterada.
- P05 candidata inclui roster, convites acionáveis, seletor de concessões e direitos próprios efetivos. Testes locais 61/61 (+19) e regressões P03/P04 59/59 e 27/27. Sem deploy.

## P04 — proteção de vínculo de identidade (29/12/2026)
- Confirmar/reset: e-mail retornado pelo Auth precisa corresponder ao selecionado; divergência revoga sessão temporária.
- JUnit 19/19, Kotlin Android compilado com stubs, JS 25/25, estáticos 6/6. Replay real pendente; novo recover limitado HTTP 429, sem configuração alterada.

## P04 — CI e e-mails reais (29/12/2026)
- Codemagic #3: BUILD SUCCESSFUL, Kotlin, testes Android e lintDebug, frontend 25/25, estáticos 6/6. Sem APK/AAB.
- Confirmação de cadastro e recebimento do e-mail de recuperação comprovados; redefinição/login real e retorno ainda pendentes. Diagnóstico privado local preparado, sem deploy.

## P05 — preparação local (29/12/2026)
- Candidato segregado para administração e ACL, sem deploy; 42/42 testes locais + regressões P03 59/59 e P04 27/27. P04 gate aberto.
- Corrigida detecção de JDK sob JAVA_TOOL_OPTIONS; resolução AGP 8.7.3 continua bloqueando lint/teste Gradle local; e-mail real ainda não confirmado.

## 0.1.0-dev.P04 — integração cliente (29/12/2026)
- AuthActivity nativa para credenciais, cadastro, confirmação, recuperação e redefinição; serviço HTTPS Kotlin fixo no dev, refresh token cifrado Android Keystore e sessão em memória.
- Bridge allowlist de sessão/perfil/ambientes/convites, UI conectada independente dos dados demo; logout e erros sem cache cruzado. Chave publishable injetada via variável de build, ausência mantém demo.
- 25/25 JS, 16/16 JUnit JVM, 6/6 estáticos, Chromium demo 3/3 e conectado bridge simulada 3/3, Kotlin real HTTPS dev 14/14; fixtures limpos. Compilação técnica Kotlin Android/API 35/WebKit aprovada (stubs R/BuildConfig); Codemagic #3 iniciado, aguardando máquina; lint/runtime e e-mail real pendentes. Sem APK.

## 0.1.0-dev.P04 — backend parcial (29/12/2026)
- P03: 25/25 HTTP reais; JWT emitido pelo Auth, D01, isolamento, concessão/revogação imediata, refresh e logout. Expiração temporal não aguardada.
- P04: migration 20261229165140, criação atômica de ambientes/owner e convites por email confirmado, sem envio de email; 27/27 SQL local, suite dev rollback, 27/27 HTTP reais. Fixtures removidos, contadores zero.
- Regressão P03 SQL 59/59, JS 19/19, Android estático 5/5. Android permanece demo; integração real das telas e recuperação/sessão segura pendentes. Nenhum APK.

## Verificação final P01/P02 — 29/12/2026
- P02 Codemagic #2 BUILD SUCCESSFUL, JUnit/lint/compilação Kotlin, sem APK; 3 avisos de APIs Kotlin deprecadas.
- P01 CI timeout no download; corrigido workflow para reutilizar Chrome ou instalar only-shell. Alternativa local Chromium 3/3 PASS, seis capturas idênticas. Gate P01 técnico e P02 técnico aprovados. P03 HTTP pendente.

## 0.1.0-dev.P03 — fundação de acesso (29/12/2026)
- D01: leitura administrativa automática no próprio ambiente; membros comuns por titularidade/grant; escrita/comentário não implícitos. D02 provisória aceita.
- 3 migrations, 8 tabelas RLS, 59/59 testes locais e suite SQL dev concluída com rollback. Tokens HTTP reais ainda não testados.
- Seis capturas revisadas, workflows P01/P02 em fila e P03 CI local configurada. Sem APK.

## 0.1.0-dev.P02 — revisão técnica (29/12/2026)
- Corrige atributo Android API 27 em recurso qualificado e inclui teste estático; ajustes responsivos/semânticos para tela estreita.
- 19/19 JS, 5/5 estrutura estática; Codemagic build 1 falhou por NewApi; reexecução pendente. D02 base provisória aceita. D01 ainda não aprovada; nenhuma alteração Supabase nesta execução.

## 0.1.0-dev.P02 — fundação Android (29/12/2026)
- Android Kotlin/Gradle, WebViewAssetLoader HTTPS local, lista fechada de assets, MIME explícito para módulos ES, ausência de permissões de rede/arquivos/SMS, navegação restrita e tratamento de falha local.
- Bridge v1 via WebMessageListener com escopo de origem/frame/página, mensagens limitadas, schemas de parâmetros, respostas correlacionadas e somente app.info/appearance.set; sem fallback inseguro. Cliente JS opcional, perfil mostra execução Android somente após resposta.
- Scripts Gradle 8.9 com SHA-256 fixado, preparação SDK, verificação frontend/estrutura e Codemagic manual (testes/lint/capturas, nenhum APK/AAB).
- 19/19 testes JS (inclui contraste dos tokens), 4/4 testes estáticos da fundação, 14/14 HTTP; YAML/XML e sintaxe verificados. 8 casos JUnit escritos, não executados (SDK inexistente, JDK disponível 21 em vez de 17). Chromium ausente, tentativa de download 403; visual e D02 pendentes. Sem Supabase, APK, CI disparada ou homologação.

## 0.1.0-dev.P01 — fundação frontend (29/12/2026)
- Design system provisório (verde-petróleo), temas claro/escuro/sistema e layout adaptativo com cinco raízes.
- Frontend HTML/CSS/JS puro, navegação local, sessão fictícia, ambientes, dashboard, filtros, contas, extratos e relatórios ilustrativos; demais módulos sinalizados como planejados.
- Fixtures determinísticas, cálculos em centavos e transferências neutras no consolidado; nenhum dado real ou persistência financeira.
- 12 testes JS aprovados, checagem de sintaxe e 13 recursos HTTP servidos; Chromium indisponível, teste visual/interativo pendente. Sem Supabase, Kotlin, Codemagic ou APK. Próximo P02 após gate visual/D02.

## 0.0.5 — plano de execução (29/12/2026)
- Roteiro P01–P26 com dependências, critérios de aceite e decisões a resolver por etapa; próximo prompt P01.
- Build APK formal após integração das funcionalidades, seguido de homologação no telefone e ciclo de correções.
- Alteração exclusivamente documental: nenhum código, teste funcional ou build executado.

## 0.0.4 — documentação (29/12/2026)
- README visual de apresentação, central técnica, diretrizes de engenharia, backlog e changelog no padrão TermoIO.
- Modelagem existente reorganizada por assunto; requisitos, DER/MER, telas, segurança, automações, build e validação documentados. Manual e galeria descrevem estado de planejamento.
- Nenhum código de aplicativo, migration, build ou homologação executado. Próximo passo: planejamento da execução e design/protótipos.

## 0.0.3 — conceito de telas (29/12/2026)
- 42 conceitos de telas, menu, rotas, campos, jornadas e estados transversais em docs/SCREENS.md.

## 0.0.2 — revisão de requisitos (29/12/2026)
- Paridade dos ambientes, filtros combináveis, detalhes de série e previsão de término; captura financeira, fila privada de categorização, regras DE-PARA, conciliação e notificações.

## 0.0.1 — modelagem inicial (29/12/2026)
- MER, DER, casos de uso, arquitetura de referência TermoIO, contas, lançamentos, recorrências, categorias, atas, permissões, relatórios e roadmap.


## Incremento cliente P05 — 30/12/2026

Base: `02b013f8f00d0dccac3154b5111c2f2327349295`. Somente GestaMax-dev. P05 cliente implementado, gate ainda aberto até CI e homologação. Sem APK/AAB, sem P06.

- T39: roster administrativo, promoção/rebaixamento por owner, revogação conforme cargo, criação e cancelamento de convites. Histórico de membro revogado permanece visível ao administrador; convite não envia e-mail.
- T40: grupos, estado, associação/desassociação, escopos autorizados, direitos efetivos por RPC, concessões individuais/coletivas e revogação somente pelo titular, leitura obrigatória, flags de escrita/comentário independentes, revisão vigente do grupo e aviso de invalidação. Auditoria de acesso somente leitura, com RLS/RPC. Identificador técnico do escopo até P06; sem nomes/saldos fictícios. Origem direta/grupo exibida nos registros disponíveis por RLS, não inferida pelo cargo. Transferência/reingresso ficam fora do escopo.
- T42: edição de nome próprio, tema claro/escuro/sistema (preferência local ao dispositivo), logout já nativo, tela de configurações inclusive sem ambiente. Outros ajustes futuros (troca de senha em sessão, sessões, ambiente padrão, preferências financeiras/alertas e privacidade/captura) não são apresentados como funcionais.
- T07: shell responsivo com ambiente e papel reais, menu administrativo condicionado ao cargo, estados vazios e sem métricas financeiras inventadas; dashboard financeiro completo fica para as etapas do plano.
- Bridge v1 mantém métodos fechados, sessão JWT exclusivamente nativa, sem URL arbitrária, credencial ou SQL; chamadas GET projetadas e RPCs fixas, escrita de nome próprio por PATCH. Paginação de 50 e teto explícito de 1.000 por lista, falha sem dados parciais. Reconsulta de sessão/cargo antes/depois da carga; geração descarta respostas após saída/invalidação; alteração de ACL exige diálogo local e confirmação. Direitos são validados pelo servidor, não pelo menu. Nenhuma migration ou configuração de Auth alterada.
- Evidências deste incremento: Node 30/30; estáticos Android 6/6; SQL local P03 59/59, P04 27/27, P05 61/61 (147/147), rollback; P05 SQL repetido no PostgreSQL dev com claims simuladas, sem erro, zero usuários e ambientes sintéticos após rollback. Histórico de migrations e assinaturas RPC conferidos no dev. HTTP real 37/37 do incremento backend anterior não foi reexecutado pelo novo cliente.
- Limitações atuais: Chromium local não iniciou (binário ausente), Gradle local não iniciou (SDK ausente); testes Kotlin adicionados mas ainda não executados neste incremento; executar workflows manuais Codemagic sem APK. Revisão física/acessibilidade e concorrência real permanecem pendentes. P04 mantém redefinição/login pós-recuperação, callback localhost, expiração e Keystore/homologação física sem aprovação. Não avançar P06.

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

- 30/12/2026: P06 gate técnico confirmado: 21/21 JWT real, 25/25 JVM, 37/37 JS, 7/7 estáticos, 201/201 SQL, 6/6 navegador; limpeza confirmada. Homologação física diferida; CI Android integral última revisão pendente.

- 30/12/2026: P07 lançamentos avulsos previstos, filtros, edição, RLS, auditoria e nove exemplos no seed; SQL P07 23/23, JWT real 9/9 e seed idempotente 26/0. Sem liquidação, APK ou produção; CI integral e seed demo principal pendentes.

**30/12/2026 — P08**: RPCs de eventos, liquidação total/parcial com ajustes, estorno e cancelamento, saldo exato e transferência atômica. WebView conecta histórico, filtros e saldos; versão 0.2.0-dev.P08. Migration aplicada somente em dev; SQL 255/255, JS 41/41, JVM 27/27, navegador 6/6. Demo P07 provisionada sem senha; CI integral/JWT vivo/APK físico pendentes.

**30/12/2026 — P09**: extrato por conta, comentários com permissão independente, auditoria financeira projetada e resumo mensal de caixa/competência; versão 0.2.0-dev.P09, migration aplicada só em dev. SQL 273/273, JS 43/43, JVM 28/28, navegador 6/6. Workflow APK debug manual acrescentado, build/CI/JWT real/homologação pendentes.

## P09.1 — reintegração visual (30/12/2026)
- Shell original responsivo de cinco abas: Início, Movimentos, Contas, Relatórios e Mais; operações anteriores preservadas, dados do servidor, filtros recolhíveis e gráficos de caixa efetivo.
- Seed incremental restrito à demo autenticada: sete liquidações sintéticas, quatro integrais e três parciais; dois previstos preservados. Testes de idempotência/escopo em fixture local.
- JS 46/46 aprovados; execução visual bloqueada por ausência do binário Chromium e download indisponível. CI Codemagic e homologação física do APK 0.2.0-dev.P09.1 (versionCode 10) pendentes.
- Revisão P09.1: escopo de contas conferido antes/depois dos dados financeiros, agregados descartados em caso de alteração, abertura do painel após convite, rótulos de competência explícitos e capturas/overflow das cinco abas no CI. JS 50/50, estáticos 7/7; navegador e APK desta revisão pendentes.

## P10 — candidata isolada (30/12/2026)
- Cadastro/listagem de séries recorrentes, frequência N unidades, término por data/quantidade/indeterminado, prévia e vencimentos, materialização prevista idempotente, RLS/RPC e bridge. 298 SQL + 54 JS + 7 estáticos aprovados localmente. Sem deploy/cron/APK; P09.1 visual e CI/JWT real pendentes.
- P10 integrada exclusivamente em GestaMax-dev: SQL remoto com rollback, 303 SQL locais, worker privado sem forjar JWT, versão Android 0.3.0-dev.P10; cron ainda desativado, Android/JWT real pendentes. P09.1 homologada pelo usuário.

## P11 — candidata (30/12/2026)
- Parcelamentos exatos, detalhe das ocorrências, alterações futuras auditadas, pausa/retomada/encerramento preservando previsões materializadas. SQL 325/325, JS 57/57, estáticos 7/7; teste Android escrito, não executado; sem deploy P11 ou APK.


### P12 — candidata
- Calendário financeiro T17, projeções virtuais versionadas, caixa real separado e filtros/atalhos de navegação.
- 12 assertivas SQL remotas com rollback; 9 verificações JS isoladas; demais gates pendentes por executor offline.

- Cron P10 autorizado na main, job 1 ativo, primeira execução 18h13 BRT bem-sucedida; arquivo operacional preservado.

### P13 — primeira candidata (31/12/2026)
- Relatórios T21–T25, centavos exatos, segregação competência/caixa/pendências, filtros e ACL.
- 10 SQL remoto rollback, 8 JS isolados; sem deploy, APK ou homologação.

### P13 — Comparativos e hierarquia (02/01/2027)
- Comparação de períodos equivalentes e hierarquia de categorias com subtotais e drill-down seguros; 347 SQL, 65 JS, 7 verificações estáticas.
