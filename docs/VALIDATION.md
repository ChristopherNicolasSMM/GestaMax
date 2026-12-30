# Validação e evidências

[Central de documentação](README.md) · [Projeto](../README.md)

> **Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

## Estado
| Validação | Estado |
|---|---|
| Modelagem e inventário de telas | Documentados; aprovação das decisões pendentes |
| Testes unitários JS/Kotlin | JS: 25/25; Kotlin: 16/16 compilados e executados JVM local (Kotlin 2.2.21, JDK 21, alvo JVM17); SDK Android pendente |
| Testes SQL/RLS | P03 59/59 + P04 27/27 local, suites SQL dev com rollback; HTTP real P03 25/25 e P04 27/27 |
| CI e APK | P02 #2 aprovado; P01 CI timeout, alternativa local aprovada; sem APK |
| Captura em Android real | Não testada |
| Homologação de usuário | Pendente |

## Evidências P01 — 29/12/2026

Ambiente executor Linux local, Node v24.24.0, Python 3.12.16; dados exclusivamente sintéticos. Evidência referente ao commit de entrega P01 (a versão deste documento).

| Verificação | Resultado observado |
|---|---|
| `node --test tests/frontend/model.test.mjs` | 12 aprovados, 0 falhas. Centavos, saldos, transferências, filtros, mudança de mês, ambientes, temas, guardas, escape, renderização das raízes e estados vazios. |
| `node --check` nos módulos JS e scripts de teste | Sem erros sintáticos. |
| Servidor HTTP local (Python), requisições aos recursos | 13/13 HTTP 200, conteúdo idêntico e MIME JavaScript correto para .mjs. |
| `node tests/frontend/browser-smoke.cjs` com Playwright disponível via NODE_PATH do executor | Bloqueado antes de abrir página: `browserType.launch: Executable doesn't exist ... chromium_headless_shell-1234`; Chromium do sistema também sem executável. |
| Responsividade visual, cliques, voltar, teclado, contraste real e capturas | Pendentes. CSS e testes de markup não substituem navegador. |
| Supabase, Android, Codemagic, APK | Fora do escopo, não executados. |

Teste de navegador versionado para 1366×900, 390×844 e 320×640: navegação, overflow, filtros, voltar, tema, ambiente vazio e rota inválida. Em ambiente com Node e navegador, instalar Playwright em diretório de testes descartável ou disponibilizá-lo via NODE_PATH; executar `npx playwright install chromium` nesse ambiente, depois `node tests/frontend/browser-smoke.cjs`. Sem alteração de dependências do app. Revisar visualmente temas, contraste, foco e textos em ambos os layouts para fechar P01/D02. Nenhuma captura fabricada; galeria pendente.

## Evidências P02 — 29/12/2026

Executor Linux; Node 24.24.0, Python 3.12.16, Java 21.0.13; nenhum SDK Android, Gradle ou JDK 17 disponível/confirmado. Dados exclusivamente sintéticos. Evidência referente ao commit desta entrega.

| Verificação | Resultado observado |
|---|---|
| `bash tools/prepare-frontend.sh` | **19/19** JS (12 regressão P01, 5 bridge simulada, 2 contraste por tema); sintaxe aprovada. |
| `python3 tests/android/verify-foundation.py` | **4/4** estáticos: assets/lista Gradle, manifest/XML, restrições WebView e ausência de APK/gatilhos CI. Não substituem execução. |
| HTTP Python local | **14/14** recursos retornam 200, bytes idênticos; MIME .mjs JavaScript. |
| YAML PyYAML e `bash -n` (3 scripts) | Sintaxe OK; 2 workflows reconhecidos pelo parser local, não validados no serviço Codemagic. |
| `node tests/frontend/browser-smoke.cjs` com Playwright do executor | Bloqueado antes da página: executável chromium_headless_shell-1234 ausente. Tentativa `playwright install chromium --only-shell` retornou HTTP 403 pelo ambiente de rede. Sem capturas ou cliques validados. |
| `bash tools/check-android.sh` | Interrompido antes de baixar/executar Gradle: SDK Android não encontrado em /usr/local/share/android-sdk; JDK disponível 21 (baseline exige 17). |
| JUnit Kotlin (3 origem + 5 contrato), lint e compilação técnica | **Não executados**. Casos versionados e aguardando SDK/JDK 17. |
| Codemagic, Supabase, APK/AAB e aparelho real | Não disparado, não integrado, não gerado, não homologado. |

A identidade D02 permanece provisória. Teste de contraste estático inclui 16 pares de texto, 2 de foco e branco/hero por tema; não comprova acessibilidade visual/renderizada. O script de browser agora exporta capturas somente se `GESTAMAX_SCREENSHOTS` for informado, com manifesto identificando origem, viewport e commit. Em ambiente adequado, executar workflow manual `gestamax-docs-check` (se autorizado) ou localmente; revisar captura antes de congelar tokens.

Para o gate P02, executar `bash tools/check-android.sh` em SDK/JDK17 ou workflow manual `gestamax-android-check`, confirmar JUnit, lint e verificar posteriormente a comunicação real em WebView no APK final. Não confundir testes simulados/estáticos com teste de integração nativa. A política e o contrato estão em [NATIVE_BRIDGE](NATIVE_BRIDGE.md).

## Roteiro de aceite
Testes de aceite essenciais: isolamento entre ambientes; concessões por conta, grupo e revogação; comentários sem escrita; transferências sem dupla contagem e sem vazamento de contraparte; idempotência e edição recorrente; centavos em parcelas; datas de vigência de categoria; reversão auditada; competência versus caixa; relatórios restritos; atualizações concorrentes sem sobrescrita silenciosa.

### Testes e aceite adicionais
- Paridade integral de funções entre tipos de ambiente; filtros de mês/status combináveis, navegação até série e encerramento previsto, sem projeção duplicada.
- Consentimento explícito, revogação efetiva, somente fontes permitidas, sem mensagens pessoais/segredos no banco, logs ou notificações.
- Capturas repetidas, compras legítimas com mesmo valor, eventos entre SMS e app, múltiplos dispositivos, recompra, recorrências previstas, mensagens de autorização e estorno; conciliação sem duplicar lançamento/liquidação.
- Classificação incompleta sem impacto no saldo/DRE; não vazar fila privada ao workspace; validar permissões na confirmação e execução.
- Regras com conflito, vigência, alteração, teste, desativação e usuário revogado; revisão da origem da automação.
- Avisos configuráveis, sem conteúdo sensível na tela bloqueada, sem repetição excessiva, testar restrições Android/instalador/Google Play antes de habilitar SMS.

## Gates por entrega
| Gate | Evidência exigida |
|---|---|
| Fundação | Sessão válida/expirada, ambiente isolado, acesso revogado, testes RLS negativos; compilação técnica quando disponível e abertura do APK a confirmar na homologação final |
| Financeiro | cálculos em centavos, pagamentos/estornos/transferências atômicos, sem duplicação, auditoria |
| Planejamento | séries com âncora 31, finais finitos/indeterminados, materialização idempotente e alterações futuras |
| Relatórios | competência/caixa separados, total autorizado, filtros e navegação, reconciliação com extrato |
| Governança | versão imutável de ata, comentários sem escrita e vínculos protegidos |
| Automação | fontes consentidas, deduplicação, triagem sem saldo, regras testáveis, logs mínimos, permissões reais |
| Produção | testes cumulativos, revisão de segurança, backup/restore, APK assinado, checksum, manual e homologação |

Registrar para cada execução: versão/commit, ambiente (sintético/local/aparelho físico), dispositivo e Android quando aplicável, comando, resultado, arquivo de evidência, defeitos e responsável. Não declarar sucesso de testes não executados. Capturas de navegador não provam instalação Android. Não testar com dados financeiros pessoais em logs ou repositório público.

O [plano de execução P01–P26](EXECUTION_PLAN.md) define testes progressivos, build formal após integração e roteiro físico de aceite. A regressão P01 é local e não prova integração financeira, controle de acesso real ou instalação nativa.

## Verificação adicional — 29/12/2026

- Regressão local: 19/19 JS, 5/5 estáticos Android; sem falhas. O ambiente local não tem SDK/JDK 17 nem Chromium executável nesta sessão.
- Codemagic P02 build 1 ([log](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33b829a615a2b6036d8c98?open-step=build-step-3)), commit `0796e92`: falhou em lint por `windowLightNavigationBar` exigir API 27 (min 26); 1 erro, 4 avisos. Correção: atributo somente em `values-v27`, estilo base compartilhado, regressão estática adicionada. Segunda execução pendente.
- Design: arquivos de captura pré-existentes no workspace (Chromium 158.0.8127.0, 1366×900, 390×844, 320×640, claro/escuro); hashes das imagens e dos arquivos frontend conferidos. Ajuste de layout em 320px e semântica; revisão visual parcial sem overflow aparente nas capturas examinadas. Nova execução interativa necessária para validar o commit; identidade D02 aprovada como base provisória, não congelada.
- P03: projeto GestaMax-dev identificado e autorizado pelo usuário para desenvolvimento, mas D01 foi rejeitada na proposta original e aguarda nova definição. Não executar migrations, provisionar recursos, alterar configuração ou usar produção até confirmação da política. O SQL preliminar foi testado localmente com Auth simulado (55/55), não indica aceite da política nem teste via API real.
- Nenhum APK/AAB distribuível gerado nesta execução.

## P03 — atualização 29/12/2026
D01 confirmada pelo usuário (owner/admin leitura automática de contas ativas, sem escrita/comentário implícitos). GestaMax-dev autorizado; migrations 20261229134239/20261229134356 já presentes, 20261229140548 aplicada e conferida. Teste PGlite PostgreSQL 17.5, 59/59; SQL no dev com claims simuladas e rollback real: `59 assertions completed; transaction rolled back`, `synthetic_workspace_count=0`. Sem Auth JWT/HTTP real. Advisor segurança: WARN senha vazada desativado; 2 INFO índices sem uso. [P03](P03_ACCESS.md).

Codemagic commit c0cd85d: [P02 #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33bda0a615a2b6036d9000) aguardava máquina; [P01](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33be1b3963c971e26f1d79) aguardava vaga. Não afirmar aprovados. Seis capturas recuperadas, revisadas e hashes conferidos na [galeria](screenshots/README.md).
## Resultado final das verificações P01/P02 (29/12/2026)
- **P02 Codemagic #2** ([build](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33bda0a615a2b6036d9000)), commit c0cd85d, Mac mini M2, 2m30s; etapa Gradle 1m42s, `BUILD SUCCESSFUL in 1m 27s`, 35 tarefas executadas, `compileDebugKotlin`, `testDebugUnitTest`, `lintDebug` executados. Relatórios ZIP 30,73 KB. Três avisos Kotlin de APIs deprecadas (statusBarColor, navigationBarColor, onBackPressed), não bloqueantes; revisar antes de P23. Sem APK/AAB; não é homologação física.
- **P01 Codemagic #1** ([build](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33be1b3963c971e26f1d79)): timeout 15m19s, preparo de Playwright 14m39s após baixar 124,1 MiB de Chromium; regressão não iniciou. Workflow corrigido: usa Chrome já instalado quando disponível, ou `chromium --only-shell`, limite 20min. Correção do CI ainda não reexecutada.
- **P01 ambiente local adequado**: Chromium 158.0.8127.0 via pacote descartável @sparticuz/chromium 158.0.1, Playwright 1.62.1, Node 24.24.0. `GESTAMAX_CHROMIUM_EXECUTABLE=/tmp/chromium GESTAMAX_SCREENSHOTS=test-results/recheck GESTAMAX_COMMIT=c0cd85d4edb4f9412878b90cb1176012dba3f094 node tests/frontend/browser-smoke.cjs` retornou PASS 1366x900, PASS 390x844, PASS 320x640 (exit 0). Navegação, voltar, filtro, tema, vazio, rota inválida, sem erro JS, sem acessos externos e overflow verificados como implementado no teste. As seis capturas de claro/escuro coincidiram byte a byte com as da galeria. P01 gate técnico de navegador aprovado; D02 base provisória aceita, homologação física/acessibilidade integral futura.
- P02 gate técnico unitário/lint aprovado; P03 gate SQL aprovado, falta API autenticada JWT real e configuração Auth, antes de P04. Não gerar APK.

## P03 HTTP e P04 backend — 29/12/2026

- GestaMax-dev, PostgreSQL 17.12. P03 HTTPS real: 16 verificações iniciais (4 logins, credencial inválida, anon, 2 ambientes, D01, exclusão e JWT adulterado), 1 teste com grant no JWT já emitido, 8 pós-revogação (mesmo JWT, refresh, logout e refresh negado). Total 25/25. Quatro usuários temporários, duas áreas, três escopos e grant; logout e limpeza: zero usuários, perfis, ambientes e sessões do fixture. Expiração temporal natural do JWT não aguardada, sem mudar TTL global.
- P04 migration 20261229165140_p04_workspace_invites aplicada e histórico confirmado. 27/27 SQL PGlite local; mesma suite PostgreSQL dev rollback sem erro, contadores do fixture zero. 27/27 HTTP real com três usuários pré-confirmados: perfil, criação, convite, isolamento, aceitação, membro, replay, cancelamento e logout. Limpeza: zero usuários, perfis, ambientes, sessões e convites. Nenhum e-mail foi enviado. [P04](P04_AUTH_WORKSPACES.md).
- Node 24.24.0: regressão JS 19/19; Python 3.12.16: Android estático 5/5. Scripts HTTP sem erro sintático. Nenhum código Android alterado; sem novo build/APK. Gate P04 completo depende da integração nativa, confirmação/cadastro, recuperação, tratamento de expiração e validação de navegação real.
- Advisor segurança pós-migration: INFO RLS sem policy em tabela privada intencionalmente inacessível; WARN proteção de senha vazada desativada preexistente ([remediação](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)). Sem alteração do plano ou configuração Auth.

## P04 incremento 2 — 29/12/2026

- JS 25/25; Android estáticos 6/6; compilação das classes Kotlin puras com Kotlin 2.2.21, JDK 21 (target 17), JUnit 4.13.2: 16/16. Não é compilação Android/Keystore.
- Chromium local real (execução do protótipo): 1366×900, 390×844, 320×640, demo 3/3; modo conectado com transport bridge simulado 3/3: login simulado, perfil, criação, convite, troca, logout, sem requests externos e erros JS. Não é WebView de aparelho.
- O mesmo cliente Kotlin HTTPS (AuthService/SupabaseTransport) compilado e executado em JVM contra GestaMax-dev, 14/14: login real de dois usuários pré-confirmados, perfil, workspace, convite/aceite, isolamento antes de aceite, papel member, refresh real com rotação após avanço do relógio local e logout. A primeira tentativa falhou por CA do proxy executor; truststore temporário recebeu CAs do executor sem alterar verificação TLS no app. Limpeza confirmada: 0 usuários/perfis/workspaces/sessões/convites. Não foram enviados e-mails. Não aguardamos expiração natural do JWT.
- Código nativo de cadastro/confirmar/recover/reset testado em mocks (sem SMTP/entrega real), armazenamento AES-GCM Keystore implementado; validação de runtime real somente no Android. Codemagic P04 JUnit/lint pendente. Não gerado APK.

- Compilação técnica adicional de todas as fontes Kotlin Android contra `android.jar` oficial API 35 (SHA-1 do ZIP conferido no índice SDK) e WebKit 1.12.1 AAR, Kotlin 2.2.21 target JVM 17: exit 0, quatro avisos de APIs depreciadas (onBackPressed nas duas Activities; statusBarColor/navigationBarColor). Usados stubs temporários apenas para R e BuildConfig; não é Gradle/lint, não gera APK.
- Codemagic [P04 #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae9`, workflow JUnit/lint sem assemble: iniciado manualmente e observado aguardando máquina Mac mini M2; nenhum resultado de JUnit/lint remoto ainda. Não solicitar upgrade pago.

29/12/2026 — Cadastro HTTP real pelo AuthService Kotlin com endereço de teste autorizado, sem conta preexistente: aceito, sessão não emitida, confirmação pendente; consulta ao Auth confirmou 1 identidade, 0 confirmadas e 1 `confirmation_sent_at`. Entrega na caixa postal ainda não confirmada pelo titular. Identidade temporária será removida após conclusão dos testes de confirmação/recuperação; nenhum dado financeiro criado. Não versionar endereço, senha, token ou ID do teste.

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

- [Codemagic #4](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33f22fb9707eff9c8c695c), commit `ed8584d1ff00ab9c2effe78a72f4a4666cb93414`: iniciado workflow GestaMax P04 - verificações sem APK, Mac mini M2; observado `waiting for a machine`. Sem alta prioridade ou upgrade. Resultado ainda pendente.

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


## Revalidação de escopo durante carga — 30/12/2026

O cliente conectado passou a reconsultar escopos autorizados e direitos efetivos antes de aplicar a tela de permissões. Se o escopo desaparecer ou os direitos mudarem, descarta seleção e detalhes de concessão já consultados; a RLS/RPC continua autoritativa e não existe snapshot transacional único entre as chamadas. Regressão Node 32/32, estáticos Android 6/6, Kotlin/JVM 23/23 e SQL isolado 147/147 (59+27+61). Não alterada identidade visual, schema, produção ou configuração Auth. Codemagic desta revisão e teste HTTP real de cliente ainda pendentes neste registro. Gates P04/P05 mantidos, P06 não iniciada e sem APK/AAB.


## Evidência complementar P05 — 30/12/2026

Commit funcional testado: `a72a7db5a17bade362b6f30b24a060bc5e53bc56`. Node 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147 (P03 59, P04 27, P05 61). Codemagic [navegador #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34dc0a67357fbc819e21e4) finished, 1m25s, seis cenários PASS (demo e bridge simulada em 1366×900, 390×844, 320×640); ZIP 1,86 MB. [Android #6](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34dc1d67357fbc819e21ea) finished, 2m01s, BUILD SUCCESSFUL em 1m10s, 35 tarefas, compileDebugKotlin, compileDebugUnitTestKotlin, testDebugUnitTest e lintDebug; Node e estáticos repetidos; ZIP de relatórios 37,01 KB, quatro avisos de APIs obsoletas preexistentes. Sem assemble/bundle ou APK/AAB.

**Integração real no GestaMax-dev: 45/45** asserções do smoke Kotlin `tests/android/LiveAccessSmoke.kt`, usando AuthService, AccessContract e BridgeProtocol reais, cinco usuários sintéticos confirmados, JWTs reais e transporte HTTPS experimental curl somente no teste (JVM do executor não resolveu host/conectou ao proxy; não houve desabilitação de TLS). Não é validação de HttpsURLConnection Android nem WebView/Keystore físico. Isolamento entre dois ambientes; roster sem email; promoção/rebaixamento pelo owner e negativas de admin; titular protegido; D01; convite/cancelamento; grupos e associação; concessão direta e herdada, revogação mantendo JWT original, auditoria segregada; perfil PATCH com leitura de retorno; cinco logouts. Corrida em clientes independentes para mudança de associação e reaprovação com revisão anterior: alteração concluída, revisão antiga não permaneceu eficaz, tentativa obsoleta recusada e revisão atual aprovada. Um cenário simultâneo observado, não prova exaustiva de todas as interleavings. Nenhum email real enviado; sem mudança de schema/Auth/produção. Limpeza exata pós-teste verificada: zero usuários, identidades, sessões, perfis, ambientes, membros, grupos, associações, escopos, concessões, convites e auditorias sintéticos; fixture local removida. Nenhuma credencial versionada.

**Gate permanece aberto** para transporte Android conectado, homologação física/Keystore e acessibilidade/inspeção visual integral, além das pendências P04 já registradas (recuperação e login posterior, callback localhost, expiração natural). P06 não iniciada. Nenhum APK/AAB.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.


## CI P06 — evidências de 30/12/2026

Revisão funcional `df2fb3885cedf8c06c564036de6fd548f0430ab8`, versão `0.2.0-dev.P06` (versionCode 6), main exclusivamente destinada ao desenvolvimento nesta entrega.

- [Android #7](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34e6ca67357fbc819e27b9): **finished**, 2m27s; `BUILD SUCCESSFUL in 1m 38s`, compileDebugUnitTestKotlin, testDebugUnitTest e lintDebug executados; ZIP de relatórios 37,22 KB, sem assemble/bundle/APK/AAB.
- [Navegador #4](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34e6da67357fbc819e27c3): **finished**, 1m05s; seis cenários PASS, demo e bridge simulada em 1366×900, 390×844 e 320×640, incluindo contas, detalhes e categorias; ZIP 1,86 MB. Não equivale a WebView físico, JWT real nem inspeção visual integral.
- [SQL isolado #1](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34e75267357fbc819e280b): **finished**, 47s; PostgreSQL descartável, sem acesso remoto, suíte P03–P06 concluída com sucesso; log confirma P05 61/61 e P06 41/41, rollback confirmado, Auth simulado; ZIP 2,30 KB.
- SQL local 188/188 (P03 59, P04 27, P05 61, P06 41), P06 SQL dev executado em transação revertida, sem erro e zero registros sintéticos. HTTP com JWT real P06 não executado: tentativa de conexão HTTPS direta ao dev via executor esgotou tempo (sem alteração TLS e sem criação de fixture adicional). Browser local sem binário, regressão suprida pelo Codemagic com bridge simulada.

Gate P06 permanece aberto para integração HTTP real, homologação/acessibilidade integral e itens de escopo no documento P06. P04/P05 continuam não homologadas, diferidas ao marco final. Não iniciar P07, gerar APK/AAB ou alterar produção. Commit posterior exclusivamente documental não invalida evidência do código testado.

**30/12/2026 — P06: gate técnico confirmado.** Revisão `08c6ed7`: Kotlin/JVM 25/25, JS 37/37, estáticos 7/7, SQL local 201/201, navegador 6/6 e cliente Kotlin com JWT real no GestaMax-dev 21/21 (transporte curl de teste, TLS verificado). Três usuários/6 ambientes exclusivamente sintéticos removidos; zero usuários, ambientes, perfis e sessões da fixture. Homologação física/Keystore e recuperação P04 diferidas; CI Android integral da última revisão não reexecutada. P07 autorizada e iniciada; sem APK/AAB ou produção.

**30/12/2026 — P07:** fatia vertical de lançamentos previstos conectada ao Supabase dev; receitas, despesas, transferências, filtros, edição, RLS/auditoria e seed 9 exemplos. P07 SQL local 23/23; JWT real Kotlin 9/9 e seed de teste 26/0; JS 38/38, JVM 26/26, navegador 6/6. P08 não iniciada; CI integral, homologação física e seed demo principal pendentes. Ver [P07](P07_ENTRIES.md).

**P08 — 30/12/2026:** SQL local 255/255 e remoto P08 rollback sem erro; JS 41/41, JVM 27/27, estáticos 7/7, navegador 6/6 (bridge simulada). Smoke real compilado mas bloqueado no provisionamento de fixture; nenhuma fixture criada. CI Android e APK pendentes. [P08](P08_SETTLEMENTS.md).

**P09 — 30/12/2026:** SQL local 273/273; remoto P09 rollback sem erro; JS 43/43, JVM 28/28, estáticos 7/7, navegador 6/6 (bridge simulada). Android SDK/Gradle instalados; dependências da build em validação. JWT real requer autorização de fixture descartável. [P09](P09_LEDGER.md).

**P08/P09 — validação adicional:** JWT real 18/18 (P08 11, P09 7), fixture eliminada. APK debug SDK com checksum/assinatura verificados, CI Gradle e instalação física pendentes.
