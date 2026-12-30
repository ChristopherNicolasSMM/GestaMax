# Compilação e artefatos — GestaMax

[Documentação](README.md) · [Projeto](../README.md) · [Validação](VALIDATION.md)

> P01: 19/19 JS, teste Chromium 3/3 viewports, seis capturas dos dois temas com SHA-256 idêntico à galeria; D02 provisória aceita. P02: 5/5 estáticos, Codemagic #2 BUILD SUCCESSFUL (JUnit/lint/compilação técnica). P03: 59/59 SQL local e suite dev com rollback; HTTP/Auth real pendente. Sem APK/AAB distribuível.

## Baseline em relação ao TermoIO

| Parâmetro | GestaMax P02 | Referência TermoIO |
|---|---|---|
| Namespace / applicationId | io.gestamax.app (provisório) | io.termoio.app |
| Kotlin | 2.2.21 | 2.0.21 |
| AGP | 8.7.3 | 8.7.3 |
| Gradle | 8.9 | 8.9 |
| JDK | 17 | 17 |
| SDK compile / min / target | 35 / 26 / 34 | 35 / 26 / 34 |
| AndroidX WebKit | 1.12.1 | 1.12.1 |
| JUnit | 4.13.2 | 4.13.2 |

Kotlin foi atualizado em relação à referência para faixa oficialmente suportada pelo AGP 8.7.3 e Gradle 8.9; não é alegação de compilação. O alvo 34 replica a distribuição privada de teste TermoIO, evitando adotar exigências de interface Android 15 antes de validação. Não é suficiente para submissão atual de novo app ao Google Play (API 36); revisar SDK, distribuição, segurança, assinatura e dependências no P23/D11. Android 8+ é requisito configurado, não compatibilidade homologada.

Fontes oficiais consultadas em 29/12/2026: [AGP/Gradle](https://developer.android.com/build/releases/about-agp), [JDK](https://developer.android.com/build/jdks), [Kotlin](https://kotlinlang.org/docs/gradle-configure-project.html), [WebKit](https://developer.android.com/jetpack/androidx/releases/webkit), [target Google Play](https://developer.android.com/google/play/requirements/target-sdk), [Codemagic](https://docs.codemagic.io/yaml/building-a-native-android-app/), [checksums Gradle](https://gradle.org/release-checksums/).

## Execução local de verificações (sem APK)

Na raiz, Node e Python 3:

```bash
bash tools/prepare-frontend.sh
python3 tests/android/verify-foundation.py
python3 -m http.server 8080 --directory frontend
```

Para Android: instalar JDK 17, Android SDK platform 35 e build-tools 34.0.0 (ou sdkmanager e licenças aceitas); definir JAVA_HOME/PATH e ANDROID_SDK_ROOT. Executar:

```bash
bash tools/check-android.sh
```

O script prepara SDK, valida JDK, obtém Gradle 8.9 via HTTPS e compara SHA-256 fixo publicado no site Gradle (não baixa checksum junto com distribuição), extrai temporariamente e roda :app:testDebugUnitTest e :app:lintDebug. Nenhum assemble/bundle/install/publicação. Não há wrapper JAR no repositório, seguindo bootstrap TermoIO. É possível indicar ZIP local já obtido via GESTAMAX_GRADLE_ZIP (ainda verificado). SDK local ignorado no Git. A fonte frontend é empacotada diretamente por sourceSets, com verificação de lista de assets no preBuild.

## Codemagic (configuração P02)

| Workflow | Execução | Artefatos |
|---|---|---|
| gestamax-android-check | Manual, Java 17; JS, verificação estática, JUnit e lint | Relatórios testes e lint, não APK/AAB |
| gestamax-docs-check | Manual; Playwright Chromium, regressão e capturas | Log e screenshots reais com manifesto se bem-sucedido |
| gestamax-db | Manual P03, PGlite descartável | Relatório SQL |
| gestamax-android distribuível | Futuro P23 | APK, SHA256, testes e evidências |

O arquivo `codemagic.yaml` não contém triggering, assinatura ou publicação. Codemagic acionado para verificações sem APK; veja VALIDATION.md. Confirmar acesso, franquia e custos antes de iniciar workflow; não usar produção. Primeiro build formal depois das funcionalidades e gate P23, salvo autorização expressa. Ver [roteiro](EXECUTION_PLAN.md). O teste local foi interrompido por ausência de SDK; não considerar a compilação confirmada.

## Capturas

Em ambiente com Chromium/Playwright já instalados, executar:

```bash
GESTAMAX_SCREENSHOTS=test-results/screenshots GESTAMAX_COMMIT=$(git rev-parse HEAD) node tests/frontend/browser-smoke.cjs
```

Disponibilizar Playwright via NODE_PATH se instalado fora do repositório; não é dependência de runtime. Capturas são evidência do navegador, não da instalação Android; revisar temas e responsividade para D02.

P03 CI: `npm ci --prefix tests/p03-deps --ignore-scripts --no-audit --no-fund`; `NODE_PATH="$PWD/tests/p03-deps/node_modules" node tools/test-p03-local.cjs`. Sem conexão remota ou segredos.

P02 Codemagic #2: BUILD SUCCESSFUL, JUnit/lint, 35 tasks. P01 CI timeout no preparo; workflow ajustado para Chrome instalado ou only-shell, ainda não reexecutado; teste local Chromium 3/3 comprovado. [Evidências](VALIDATION.md).

## P04 — configuração do cliente dev
Para habilitar modo conectado, injetar a variável de build `GESTAMAX_SUPABASE_PUBLISHABLE_KEY` com a chave publishable ativa do GestaMax-dev (não inserir service_role, JWT anon legado ou segredo). Sem variável, tarefa JUnit/lint ainda roda e app demo funciona; não usar APK antes de P23. `gestamax-android-check` continua manual, `testDebugUnitTest :app:lintDebug`, nenhum assemble/bundle/publicação. Não versionar chave ou fixture de teste. [P04](P04_AUTH_WORKSPACES.md).

29/12/2026 — Codemagic [P04 #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae9`, workflow JUnit/lint sem assemble: iniciado manualmente e observado aguardando máquina Mac mini M2; nenhum resultado de JUnit/lint remoto ainda. Não solicitar upgrade pago.


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.

## CI Android P05 — 30/12/2026

- [Codemagic Android #5](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3311067824c35614342), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`: **finished**, Mac mini M2, duração 2m09s; etapa Android 1m33s, `BUILD SUCCESSFUL in 1m 23s`, 35 tarefas executadas. Regressão JS 30/30 e verificações estáticas 6/6 repetidas. `compileDebugKotlin`, `compileDebugUnitTestKotlin`, `testDebugUnitTest` e `lintDebug` executadas com sucesso. Relatórios ZIP 36,98 KB; quatro avisos preexistentes de APIs obsoletas, sem assemble/bundle ou APK/AAB. Não equivale à homologação física.
- [Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), mesmo commit: iniciado manualmente, observado aguardando máquina M2 após concluir o Android. Resultado ainda não aprovado. Sem upgrade, prioridade paga ou mudança de conta.
- P05 permanece aberta para navegador, validação conectada de cliente HTTP e homologação/revisão de concorrência. P04 pendências mantidas; P06 não iniciada.

## Regressão visual P05 concluída — 30/12/2026

[Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`, Mac mini M2: **finished** em 1m05s; preparo Playwright 6s, regressão 13s. PASS demo e modo conectado (bridge simulada) 1366×900, 390×844, 320×640: 3/3 + 3/3. Relatórios/capturas ZIP 1,86 MB. As capturas foram geradas pelo workflow; inspeção visual humana integral das capturas não realizada neste turno. Não é execução de WebView físico nem teste do novo cliente com JWT real. Android #5 também aprovado; nenhum APK/AAB, sem mudanças em produção ou início P06. Gate P05 de integração/homologação ainda aberto para execução conectada nativa real e revisão concorrência/acessibilidade integral; P04 permanece com pendências registradas.


**30/12/2026 — evidências complementares P05:** revisão `a72a7db`: JavaScript 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147, cliente Kotlin 45/45 com JWT real via adaptador curl de teste no GestaMax-dev (não transporte Android); corrida de revisão de grupo aprovada. Codemagic navegador #3 e Android #6 finished, sem APK/AAB. Fixture removida e zero registros sintéticos confirmado. Ver [evidências](VALIDATION.md) no repositório. P04/P05 ainda abertas para os gates físicos/recuperação; P06 não iniciada.

### Reexecução manual do smoke conectado P05 (somente dev)

Criar fixture temporária privada (0600) com campos `users`, `members` na ordem owner, admin, titular, membro, estranho; `workspaces` (A e B independentes), `scope` (escopo ativo de A cujo titular é o terceiro membro), `password` e `key` (publishable dev). Cinco usuários sintéticos pré-confirmados com perfil e email `p05-UUID@example.invalid` e associação correspondente. Nunca usar identidades reais ou service_role. Compilar com Kotlin 2.2.21/JVM 17 e org.json 20240303, a partir da raiz:

```bash
SRC=android/app/src/main/java/io/gestamax/app
kotlinc -jvm-target 17 -cp "$JSON_JAR" -include-runtime \\
  "$SRC/AuthService.kt" "$SRC/AccessContract.kt" "$SRC/BridgeProtocol.kt" \\
  tests/android/LiveAccessSmoke.kt -d /tmp/gestamax-p05-smoke.jar
java -cp "/tmp/gestamax-p05-smoke.jar:$JSON_JAR" \\
  io.gestamax.app.LiveAccessSmokeKt "$PRIVATE_FIXTURE"
```

Em executor isolado que disponibiliza HTTPS somente ao curl, acrescentar `--curl` ao comando java: adaptador exclusivo do teste, sem alterar transporte do aplicativo. Não usar em host compartilhado: headers JWT transitam pelos argumentos do subprocesso. Não publicar logs de rede, tirar screenshots de tokens ou anexar fixture. Após executar (mesmo se falhar), revogar sessões e limpar exclusivamente os IDs da fixture e confirmar contagens zero. Não executar contra produção. O teste manual não roda automaticamente no Codemagic.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.


**30/12/2026 — P06 demo real:** Auth demo exclusivo, seed com 3 ambientes, 6 contas e 7 categorias (17 criações incluindo perfil; repetição 0, também testado em usuário temporário distinto). Fixtures e protótipo movidos para testes históricos, fora de frontend/assets; login nativo obrigatório; configuração de cartão integrada pela bridge. JS 37/37, JVM 25/25, estáticos 7/7, SQL local 201/201, navegador local 6/6 (bridge simulada e negativa sem bridge). JWT real via cliente Kotlin em reexecução após timeout de leitura; CI nova ainda pendente. Homologação física diferida, P07 não iniciada, sem APK/AAB. Ver tools/README-seed-demo.md.
