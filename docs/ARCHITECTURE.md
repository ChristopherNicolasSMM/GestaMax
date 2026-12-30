# Arquitetura GestaMax

[Central de documentação](README.md) · [Projeto](../README.md)

> Planejamento v0.0.4 · 29/12/2026. Proposta de engenharia; não implementado.

## Arquitetura e padrão de entrega
TermoIO usa Kotlin 2.0.21, AGP 8.7.3, Gradle 8.9, Java 17, compileSdk 35, minSdk 26, targetSdk 34, Android WebView, HTML/CSS/JS puro e NativeBridge, SQLite, JUnit e lint. Codemagic executa scripts de preparação, testes JS, testes Kotlin, lint, assembleDebug e SHA256. A GestaMax preservará o padrão, revisando versões/compatibilidade antes do build e substituindo a autoridade SQLite pela nuvem. Sem BLE, firmware ou modo quiosque.

```mermaid
flowchart LR
    U[Usuário] --> W[Android WebView: HTML CSS JS]
    W <-->|Bridge restrita| K[Kotlin: sessão e repositórios]
    K <-->|HTTPS JWT| A[Supabase Auth e Data API]
    A <--> P[(PostgreSQL: RLS e operações atômicas)]
    J[Agendador no servidor] --> P
    N[Notificações financeiras Android autorizadas e SMS quando permitido] --> K
    K --> I[Parser local e minimização]
    I --> A
    P --> L[Motor de regras e fila de revisão]
    L --> P
    G[GitHub] --> C[Codemagic: testes lint APK checksum]
```

Kotlin fará autenticação e acesso à API; frontend empacotado localmente, sem páginas externas com acesso à bridge. Tokens guardados com mecanismos de segurança Android, não localStorage; sem chaves privilegiadas no APK, logs ou Git. App online-first; cache offline, se aprovado, não será fonte de verdade. Ações privilegiadas passam por RPC/servidor com autorização explícita, sem confiar no menu do app. RLS e grants em tabelas expostas; views de relatórios com security_invoker ou endpoints autorizados, índices nas colunas usadas em políticas, testes negativos entre ambientes e contas. Sem dados financeiros reais neste repositório público.
Referências: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/database/views ; https://docs.codemagic.io/yaml/building-a-native-android-app/

## Fundação frontend P01 (implementada)

HTML estático, módulos ES nativos e CSS por tokens/componentes/layout; caminhos relativos, sem CDN ou bundler. `app.mjs` coordena rotas hash, eventos e renderização; `store.mjs` contém apenas estado temporário e preferências de demonstração; `fixtures.mjs` fornece dados imutáveis; `model.mjs` concentra cálculos puros em centavos; `ui.mjs` define componentes e escape HTML; `pages.mjs` reúne as telas. O único armazenamento persistente é a preferência de tema. CSP bloqueia conexões externas; guardas locais evitam navegação indevida na demo, não constituem segurança ou RLS. P02 encapsula a origem WebView e define contrato de bridge, mantendo as páginas separadas da futura autoridade financeira. Consulte [Design system](DESIGN_SYSTEM.md).

## Fundação Android P02 (fontes implementadas)

- Namespace/applicationId provisório `io.gestamax.app`; Kotlin, Gradle, Android WebView, sem dependência remota de frontend. O mesmo diretório frontend/ é fonte de assets, sem cópia divergente.
- WebViewAssetLoader em HTTPS reservado, lista fechada de assets, sem navegação externa, sem acesso a arquivos/content, rede ou permissões do sistema. MIME JS explícito para .mjs, bloqueio de frames e ausência de fallback de rede.
- Cliente `native.mjs` opcional; recebe informações públicas da aplicação e sincroniza tema das barras do Android. Nenhum token ou dado financeiro atravessa a bridge no P02.
- Bridge por WebMessageListener disponível somente em origem e frame confiáveis; valida envelope e parâmetros, não expõe interface genérica. Veja [Contrato e limites](NATIVE_BRIDGE.md).
- P02 não comprova execução nativa: SDK ausente no executor, JUnit/lint pendentes. A UI e o design system permanecem provisórios.

## Limites e dependências
- Interface local, empacotada no Android; Supabase é autoridade financeira. Kotlin intermedeia autenticação e operações do frontend por bridge restrita; nenhum segredo privilegiado no cliente.
- Operações financeiras críticas, aprovações e auditoria são transações no servidor. A interface nunca confirma operação antes do servidor.
- O serviço de captura é opcional, individual e revogável. Consulte [Automação](AUTOMATION.md).
- O menu e as rotas seguem [Arquitetura de telas](SCREENS.md). A escolha de bibliotecas e versões será verificada na fase de execução, antes de instalar dependências.

[Modelo relacional](DATABASE.md) · [Segurança](SECURITY.md) · [Compilação](BUILD.md)

## P03
Schema de identidade e ACL no dev; Kotlin → Supabase Auth/API preservado. P04 integra sessão e API autenticada; a bridge atual permanece offline. [P03](P03_ACCESS.md).

## P04 incremento 1
RPCs de ambientes/convites com wrappers invoker e funções privadas validadas. Backend verificado por HTTP real; bridge e app permanecem offline até integração nativa do Auth. [P04](P04_AUTH_WORKSPACES.md).

## P04 incremento 2
AuthActivity nativa e AuthService sincronizado (HTTPS com host fixo, JWT apenas nativo e refresh cifrado via Keystore). Bridge com métodos específicos, JS de modo conectado separado do demo. [P04](P04_AUTH_WORKSPACES.md). Cliente testado no JVM/HTTP dev; Android/e-mail real pendente.


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.
