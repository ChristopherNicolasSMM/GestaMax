# Central de documentação — GestaMax

[Voltar ao README](../README.md) · [Backlog](../BACKLOG.md) · [Changelog](../CHANGELOG.md)

> P01/P02/P03 gates técnicos aprovados. P04: backend (27/27 SQL + 27/27 HTTP anteriores) e integração cliente implementados; 25/25 JS, 16/16 JUnit JVM, 6/6 estáticos, Chromium 3/3 demo + 3/3 bridge simulada, 14/14 HTTP Kotlin dev. Compilação Android/Keystore em aparelho e e-mail real de cadastro/recuperação pendentes. Sem APK/AAB distribuível.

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
- [P05 — candidato local de administração/ACL (sem deploy)](P05_ADMIN_CANDIDATE.md)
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

## Incremento preparatório P05 — 29/12/2026
- **Não aplicado no Supabase.** A migration candidata está em `supabase/pending/`, fora do diretório de migrations normais. P04 permanece aberta.
- Regressão local (PostgreSQL WASM/PGlite, Auth simulado, banco descartável): P03 59/59, P04 27/27, P05 42/42, rollback confirmado; nenhuma conta financeira real.
- Cadastro de teste em GestaMax-dev: solicitação de confirmação registrada pelo Auth, conta ainda não confirmada; entrega na caixa de entrada e recuperação não comprovadas. A identidade temporária será removida após o ciclo de teste.
- Gradle 8.9 verificado por SHA-256; JDK 17 e SDK 35/build-tools 34 preparados. Ajustado `tools/check-android.sh` para identificar a linha de versão Java mesmo com JAVA_TOOL_OPTIONS. Duas tentativas locais falharam durante resolução do plugin Android 8.7.3 (mesmo com proxy configurado); tarefas testDebugUnitTest/lintDebug não chegaram a executar. GET do POM oficial retornou HTTP 200 por curl, portanto a causa exata do Gradle não está confirmada. Codemagic #3 observado aguardando máquina; não é aprovação. Sem APK/AAB.
- Próximo: confirmação/recuperação real, CI Android e homologação da sessão; revisar contrato P05, mover migration para migrations somente após o gate P04, testar Data API e desenvolver telas e configurações.
