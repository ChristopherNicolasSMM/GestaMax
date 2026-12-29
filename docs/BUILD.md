# Compilação e artefatos

[Central de documentação](README.md) · [Projeto](../README.md)

> v0.1.0-dev.P01 · 29/12/2026. Frontend local disponível; build Android e pipeline planejados.

## Estado atual
Existem fontes frontend/ e tests/frontend/. Não existem fontes Android, migrations ou codemagic.yaml. Não há APK para instalar. Para explorar o frontend: `python3 -m http.server 8080 --directory frontend`; abra `http://localhost:8080`. Ver [Design system](DESIGN_SYSTEM.md) e [Validação](VALIDATION.md). As rotinas Android abaixo ainda são propostas.

## Referência TermoIO
Kotlin 2.0.21, AGP 8.7.3, Gradle 8.9, JDK 17, compileSdk 35, minSdk 26, targetSdk 34 eram as versões encontradas na referência. São baseline para avaliação, não versões confirmadas da GestaMax. Validar compatibilidade, requisitos de distribuição e versões antes de fixar build.

## Codemagic (proposto)
| Workflow | Etapas / artefatos |
|---|---|
| gestamax-android | Preparar frontend, regressão JS, SDK, JUnit, lint, assembleDebug, APK e SHA256SUMS.txt |
| gestamax-db | Testes migrations e RLS em ambiente isolado, relatório SQL |
| gestamax-docs | Capturas reais do frontend, manifesto e galeria, sem dados pessoais |

Criar codemagic.yaml na raiz na fundação, sem disparar build distribuível formal antes do P23 conforme [plano de execução](EXECUTION_PLAN.md), fixar versões e checksums, usar build manual inicialmente e revisar franquia/custos antes de aumentar automação. Release assinado depende de keystore protegida e gate de segurança. Não versionar segredo de Supabase ou assinatura. Publicação do APK debug não significa homologação.

## Etapas previstas de execução
1. Aprovar arquitetura de módulos e telas; definir namespace e SDK.
2. Criar estrutura Android/WebView, frontend HTML/CSS/JS puro, bridge e testes; preparar ambiente Supabase de desenvolvimento isolado.
3. Configurar scripts e pipeline, validar testes localmente e no CI, registrar resultados e relatório técnico; executar build distribuível somente após integração e gate P23, salvo autorização expressa.
4. Registrar instalação e experiência real, corrigir falhas, repetir testes.

[Documentação Android nativo no Codemagic](https://docs.codemagic.io/yaml/building-a-native-android-app/) · [Validação](VALIDATION.md)
