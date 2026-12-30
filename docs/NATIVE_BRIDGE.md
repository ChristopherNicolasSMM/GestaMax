# Fundação Android e contrato da bridge — P02

[Documentação](README.md) · [Build](BUILD.md) · [Segurança](SECURITY.md) · [Validação](VALIDATION.md)

> Implementado nas fontes, com teste cliente JS e verificações estáticas; JUnit/lint e integração WebView real não executados. Modo offline de demonstração. Nenhum dado real, Supabase ou APK.

## Arquitetura

```mermaid
flowchart LR
    F[frontend/ assets únicos] --> W[WebViewAssetLoader HTTPS local]
    W --> J[JavaScript: native.mjs]
    J <-->|JSON v1| B[WebMessageListener]
    B --> O[LocalOriginPolicy]
    O --> P[BridgeProtocol]
    P --> A[app.info / appearance.set]
    O --> X[Bloquear origem/frame/rota inválida]
```

- Entry URL: `https://appassets.androidplatform.net/assets/index.html`; rota hash mantém mesma página. `LocalOriginPolicy` limita a origem exata, sem porta explícita, query, userinfo nem caminhos ambíguos, e somente assets enumerados.
- Gradle empacota **frontend/** diretamente, com lista de arquivos revisada. Recursos não permitidos ou ausentes bloqueados, sem fallback de rede; módulo ES servido como text/javascript.
- WebView sem file/content, acesso universal, mixed content, novas janelas, depuração ou rede; manifest sem permissões. SSL cancelado; falha da página principal ou renderer aciona erro nativo e tentativa manual. Voltar usa histórico WebView; ciclo de vida destrói a instância. Sessão demo em memória, descartada ao recriar a Activity; tema salvo localmente pelo frontend.
- Listener registrado via AndroidX `addWebMessageListener` com regra de origem única e conferência adicional de origem, frame principal e URL corrente. Se indisponível, demo continua sem bridge, sem addJavascriptInterface. CSP limita frames e conexões.

## Protocolo v1

Objeto injetado: `GestaMaxNative`. Cliente `createNativeClient` opera opcionalmente no navegador; envia JSON textual, recebe resposta via onmessage e correlaciona id. Limite de 8 requisições pendentes e timeout padrão 1,5 s.

```json
{"v":1,"id":"p02-1","method":"app.info","params":{}}
```

```json
{"v":1,"id":"p02-1","ok":true,"result":{"platform":"android","version":"0.1.0-dev.P02","mode":"demo","bridgeVersion":1}}
```

```json
{"v":1,"id":"p02-2","method":"appearance.set","params":{"theme":"dark"}}
```

```json
{"v":1,"id":"p02-2","ok":true,"result":{"theme":"dark"}}
```

| Método permitido | Parâmetros | Efeito |
|---|---|---|
| app.info | objeto vazio | versão pública, modo demo e versão contrato |
| appearance.set | theme light ou dark (resolvido no frontend) | cor das barras Android, sem operação financeira |

O frontend só exibe Android/bridge v1 em Perfil após resposta válida; caso contrário, modo local sem bridge confirmada. Formato de erro: `{"v":1,"id":"p02-2","ok":false,"error":{"code":"INVALID_PARAMS"}}`. ID nulo se não puder ser validado; não reflete payload, stack trace, token ou valor do usuário. Código: INVALID_MESSAGE, INVALID_REQUEST, UNSUPPORTED_VERSION, INVALID_PARAMS, METHOD_NOT_ALLOWED, INTERNAL_ERROR; cliente acrescenta BRIDGE_UNAVAILABLE, BRIDGE_TIMEOUT, BRIDGE_BUSY e BRIDGE_TRANSPORT_ERROR.

Validação: até 4096 bytes UTF-8 e caracteres, profundidade limitada, ID [A-Za-z0-9_-] de 1–64, chaves exigidas, versão inteira, método em allowlist, tipos/parâmetros exatos. Parser org.json pode ser tolerante quanto à sintaxe; a autorização depende do esquema/método, nunca da forma textual. Sem comandos dinâmicos, SQL, intents, navegação arbitrária, segredos, abertura de arquivos ou operações de finanças.

## Evolução

P03 define segurança servidor e migrations, P04 integra sessão real via contrato específico versionado, com credenciais/token não armazenados em localStorage e autorização no servidor. Internet e armazenamento seguro só deverão ser adicionados quando necessários e revisados. A bridge atual não autentica usuário nem implementa RLS. Qualquer método financeiro futuro exige validação, autorização/idempotência e testes negativos; nunca expor repositório ou RPC genérico.

Referências: [WebViewAssetLoader](https://developer.android.com/reference/androidx/webkit/WebViewAssetLoader), [WebViewCompat](https://developer.android.com/reference/androidx/webkit/WebViewCompat), [riscos de acesso a arquivos WebView](https://developer.android.com/privacy-and-security/risks/webview-unsafe-file-inclusion).

P04 incremento 1 não altera esta bridge; o backend real foi validado separadamente. Contrato de integração nativa pendente em [P04](P04_AUTH_WORKSPACES.md).

## P04 incremento 2 — extensão compatível v1

`app.info` inclui `authConfigured`. `auth.open`, `auth.snapshot`, `auth.logout` não aceitam parâmetros. `profile.create` aceita name; `workspace.create` name/kind; `invite.create` workspace/email; `invite.accept` invite. Somente tipos string e campos exatos; sem credenciais/token/URL/HTTP/SQL genérico. Erros sanitizados. AuthActivity não exportada, `FLAG_SECURE`, solicita credenciais/códigos em widgets nativos. Rede exclusivamente no Kotlin com INTERNET e TLS; WebView continua `blockNetworkLoads=true`, CSP connect-src none, origem/frame/página restritos. Worker serial e fila limitada, resposta só à WebView vigente; método financeiro continua proibido. `auth.snapshot` apresenta estado/nomes/tipos/cargos/convites autorizados, não usuário Auth bruto. [P04](P04_AUTH_WORKSPACES.md).


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.

Métodos v1 novos: `profile.update(name)`, `invite.cancel(workspace,invite)`, `access.list(workspace,account,kind,cursor)` e `access.change(workspace,action,subject,account,member,name,role,active,write,comment,revision)`. Todos os argumentos são strings; campos não utilizados são vazios, validados por ação. Listas fixas: members, invites, groups, associations, accounts, direct, inherited, targets_user, targets_group, effective, audit. Resultado `rows,next`, sem tokens. RPCs de ACL preservam revisão de grupo, flags explícitas e autoria no servidor.


**30/12/2026 — evidências complementares P05:** revisão `a72a7db`: JavaScript 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147, cliente Kotlin 45/45 com JWT real via adaptador curl de teste no GestaMax-dev (não transporte Android); corrida de revisão de grupo aprovada. Codemagic navegador #3 e Android #6 finished, sem APK/AAB. Fixture removida e zero registros sintéticos confirmado. Ver [evidências](VALIDATION.md) no repositório. P04/P05 ainda abertas para os gates físicos/recuperação; P06 não iniciada.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.

### P07
`finance.entry.save`: envelope fechado com workspace/id/revision/kind/name/cents/source/destination/category/competence/due/note, todos strings; revision 0 cria e UUID repetido com o mesmo payload é idempotente. Valores em centavos positivos; UUIDs opcionais convertidos em null. `access.list`, kind entries: RPC fixa list_entries paginada a 50 com projeção redigida pelo servidor. Sem URLs arbitrárias nem credenciais no WebView.

P08: `finance.entry.event` (workspace, entry, id, revision, action, principal, interest, discount, date, reversal, reason) → RPC `apply_entry_event`. Centavos inteiros em strings no envelope. `access.list`: `account_balances`, `entry_amounts` e `entry_events` (scope = id de lançamento); projeções fixas e paginação 50.

P09: `finance.entry.comment` (workspace,entry,id,body) → add_entry_comment. Listagens fechadas: entry_comments (scope lançamento), financial_audit (scope lançamento opcional), account_statement (scope conta), month_summary (scope AAAA-MM). RPCs com projeção fixa e centavos agregados em texto; auditoria JSON com campos explicitamente selecionados no banco.
