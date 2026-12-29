<p align="center">
  <img src="docs/assets/gestamax-banner.svg" alt="GestaMax — gestão financeira colaborativa" width="900">
</p>
<p align="center"><strong>Organize suas finanças. Planeje compromissos. Decida em conjunto.</strong></p>
<p align="center">
  <img alt="Fundação 0.1.0-dev.P02" src="https://img.shields.io/badge/fundação-P02-0D9488">
  <img alt="Android fontes" src="https://img.shields.io/badge/Android-fontes-3DDC84">
  <img alt="Kotlin" src="https://img.shields.io/badge/Kotlin-fontes-7F52FF">
  <img alt="Supabase PostgreSQL" src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E">
  <img alt="Estado protótipo" src="https://img.shields.io/badge/estado-demo-F59E0B">
</p>
<p align="center">
  <a href="#visão-geral">Visão geral</a> ·
  <a href="#tour-da-interface">Interface</a> ·
  <a href="#arquitetura">Arquitetura</a> ·
  <a href="docs/README.md">Documentação</a> ·
  <a href="BACKLOG.md">Roadmap</a>
</p>

---

## Visão geral

**GestaMax** é um gerenciador financeiro colaborativo planejado para uso pessoal, familiar e empresarial. A proposta une contas, receitas, despesas, transferências, recorrências, DRE gerencial, decisões registradas e automação financeira, respeitando permissões individuais e por grupos.

> **Estado da entrega — v0.1.0-dev.P02:** frontend demonstrativo e fundação Android Kotlin/Gradle/WebView local implementados, bridge v1 restrita e configuração Codemagic manual sem APK. Testes JS 19/19, estrutura estática 4/4, HTTP 14/14. Chromium indisponível (download bloqueado), SDK Android ausente e build/lint/JUnit nativos não executados. Identidade provisória (D02); sem Supabase, APK ou homologação.

## Por que usar

| Organização | Planejamento | Colaboração |
|---|---|---|
| Contas, receitas, despesas, categorias e filtros por período/situação. | Recorrências, parcelas, vencimentos, previsão de encerramento, fluxo de caixa e DRE gerencial. | Ambientes independentes, acesso por conta, atas, comentários, regras DE-PARA e auditoria. |

### Um ambiente para cada contexto

| Pessoal | Familiar | Empresarial |
|---|---|---|
| Contas e compromissos pessoais | Gestão compartilhada e decisões familiares | Receitas, despesas e controle gerencial |

Todos os tipos terão os **mesmos módulos**. O que muda é a organização dos dados e as permissões de cada participante.

## Tour da interface

O inventário inicial inclui **42 conceitos de telas**, entre páginas, formulários, painéis e diálogos.

| Módulo | O que será possível fazer |
|---|---|
| Dashboard | Indicadores, saldo, vencimentos e atalhos |
| Movimentos | Receitas, despesas, transferências, pagamentos e filtros |
| Contas | Cadastro, extrato, saldo e acesso por conta |
| Recorrências e calendário | Séries, parcelas, projeções e encerramento |
| Relatórios | DRE gerencial, gastos, caixa e patrimônio |
| Atas e categorias | Decisões, temas, revisões e classificação com vigência |
| Automações | Captura autorizada, lançamentos a categorizar, regras e conciliação |
| Administração | Usuários, grupos, permissões e auditoria |

[Mapa de navegação e campos por tela](docs/SCREENS.md) · [Galeria de capturas reais (pendente)](docs/screenshots/README.md)

## Início rápido

### Para conhecer o projeto

```bash
git clone https://github.com/ChristopherNicolasSMM/GestaMax.git
cd GestaMax
```

Para explorar o protótipo, execute na raiz (requer Python 3; não abra por `file://`):

```bash
python3 -m http.server 8080 --directory frontend
# Abra http://localhost:8080
bash tools/prepare-frontend.sh
python3 tests/android/verify-foundation.py
```

Escolha **Acessar demonstração**, entre com o perfil fictício e selecione um ambiente. Não cadastre dados reais. Para conhecer os requisitos, leia a [Central de documentação](docs/README.md), [Requisitos](docs/REQUIREMENTS.md) e [Backlog](BACKLOG.md).

### Fundação Android (P02)

A fundação segue o padrão do [TermoIO](https://github.com/ChristopherNicolasSMM/TermoIO), adaptado para uma aplicação financeira offline de demonstração. O `codemagic.yaml` está versionado, sem disparo automático. Em máquina com SDK Android e JDK 17, `bash tools/check-android.sh` executará testes unitários e lint, sem assemble, APK ou publicação.

| Workflow | Artefatos |
|---|---|
| gestamax-android-check | Regressão JS, testes Kotlin, lint; sem APK |
| gestamax-db (futuro P03) | Testes de migrations e RLS em ambiente isolado |
| gestamax-docs-check | Teste interativo Chromium, capturas reais e manifesto se executado |

[Compilação](docs/BUILD.md) · [Instalação](docs/INSTALLATION.md) · [Validação](docs/VALIDATION.md)

## Arquitetura

```mermaid
flowchart LR
    U[Usuário] --> W[Android WebView: HTML CSS JS]
    W <--> K[Kotlin / bridge]
    K <-->|HTTPS + sessão| A[Supabase Auth e API]
    A <--> P[(PostgreSQL + RLS)]
    N[Fontes financeiras autorizadas] -. proposta .-> K
    J[Agendador e regras] -. proposta .-> P
    G[GitHub] -. build futuro .-> C[Codemagic]
```

**O Supabase será a autoridade financeira.** O aplicativo será a interface de gestão; registros previstos não movimentam saldos realizados e transferências não são entradas ou despesas na DRE consolidada. Operações críticas serão validadas e auditadas no servidor.

[Arquitetura](docs/ARCHITECTURE.md) · [MER/DER](docs/DATABASE.md) · [Segurança](docs/SECURITY.md) · [Captura financeira](docs/AUTOMATION.md)

## Estado das funcionalidades

| Funcionalidade | Estado |
|---|---|
| Requisitos, MER/DER, casos de uso e fluxos | Documentados |
| Conceito de telas e navegação | Documentado |
| Identidade final, design system e protótipo | P01 implementado; identidade e gate visual pendentes |
| Android/Kotlin, frontend e Supabase | Frontend e fontes Android implementados; Supabase planejado |
| Gestão financeira, relatórios e governança | Planejados |
| Captura, categorização e DE-PARA | Planejados; SMS condicionado à viabilidade |
| Build, testes e homologação | JS 19/19, estrutura 4/4, HTTP 14/14; navegador e SDK ausentes; CI não disparada |

## Tecnologias

| Camada | Tecnologia proposta |
|---|---|
| Aplicativo | Android Kotlin / WebView |
| Frontend | HTML5, CSS3 e JavaScript puro |
| Autenticação | Supabase Auth |
| Dados | PostgreSQL / Supabase |
| Segurança | RLS, privilégios mínimos, auditoria |
| Automação | Kotlin e motor de regras; SMS quando autorizado |
| Build | Gradle, JDK, Codemagic |
| Versionamento | GitHub |

Versões P02 e justificativas em [Build](docs/BUILD.md); compatibilidade técnica ainda depende da execução Gradle, e target/assinatura serão revistos antes de distribuição.

## Estrutura do projeto

```text
GestaMax/
├── README.md                # Apresentação
├── AGENTS.md                # Diretrizes de engenharia
├── BACKLOG.md               # Marcos, decisões e gates
├── CHANGELOG.md             # Histórico
├── frontend/                # HTML/CSS/JS puro, assets locais
├── android/                 # Kotlin, Gradle, WebView e JUnit
├── tools/                   # Preparação e verificação sem APK
├── tests/                   # Regressão frontend e estrutura Android
├── codemagic.yaml            # Workflows manuais de validação
└── docs/                    # Central técnica, requisitos, telas e manuais
```

Estrutura futura: `supabase/migrations/`, `supabase/tests/`.

## Documentação e desenvolvimento

| Manual e experiência | Engenharia |
|---|---|
| [Primeiros passos](docs/INSTALLATION.md) | [Requisitos](docs/REQUIREMENTS.md) |
| [Guia do usuário](docs/USER_GUIDE.md) | [Arquitetura](docs/ARCHITECTURE.md) |
| [Mapa de telas](docs/SCREENS.md) | [Banco de dados / MER e DER](docs/DATABASE.md) |
| [Galeria](docs/screenshots/README.md) | [Casos de uso](docs/USE_CASES.md) |
| [FAQ](docs/FAQ.md) | [Automação / DE-PARA](docs/AUTOMATION.md) |
| [Compilação](docs/BUILD.md) | [Segurança](docs/SECURITY.md) |
| [Central de documentação](docs/README.md) | [Validação](docs/VALIDATION.md) |

[Plano de execução](docs/EXECUTION_PLAN.md) · [Backlog](BACKLOG.md) · [Changelog](CHANGELOG.md) · [Diretrizes de engenharia](AGENTS.md)

A contribuição deverá distinguir dados simulados de reais, preservar histórico financeiro e registrar evidências de teste. O projeto não tem licença explícita definida nesta fase.

---

<p align="center">
  <strong>GestaMax</strong> · Gestão financeira colaborativa<br>
  Android • Kotlin • Supabase • Codemagic
</p>

**Próximo passo:** fechar pendências visuais P01/D02 e execução nativa P02 em ambiente adequado; então [P03 — Supabase Auth, migrations e RLS em dev/teste](docs/EXECUTION_PLAN.md), mediante definição D01 e ambiente autorizado. [Contrato da bridge](docs/NATIVE_BRIDGE.md).
