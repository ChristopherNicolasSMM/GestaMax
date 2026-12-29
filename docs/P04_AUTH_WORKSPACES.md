# P04 — Sessão, ambientes e convites (incremento 1)
[Plano](EXECUTION_PLAN.md) · [P03](P03_ACCESS.md) · [Validação](VALIDATION.md)

## Estado (29/12/2026)
Backend de ambientes e convites implementado e verificado no GestaMax-dev. Incremento 2 implementa cliente Kotlin e interface conectada separada da demo; testes JVM/HTTP e Chromium simulando bridge aprovados. Compilação Android/Keystore e confirmação/recuperação com e-mail real ainda pendentes, sem homologação física.

## Contrato SQL/API
Migration `20261229165140_p04_workspace_invites.sql` registrada pelo Supabase no projeto dev aprovado. A tabela `gestamax_private.workspace_invites` tem RLS sem policies intencionalmente (nega acesso direto a todos os clientes) e nenhum grant de leitura/escrita. A Data API expõe somente wrappers SECURITY INVOKER com execute para authenticated; a implementação privada SECURITY DEFINER valida auth.uid(), email confirmado e permissões do banco, com search_path vazio e sem SQL dinâmico.

| Ação | Método RPC/Data API | Regra |
|---|---|---|
| Perfil | POST profiles (id,display_name) | Próprio id, P03; email não salvo em profiles |
| Criar ambiente | create_workspace(p_name,p_kind) → uuid | Usuário permanente com email confirmado e perfil; cria workspace e owner atomicamente |
| Listar ambientes | GET workspaces | RLS de membresia ativa da P03 |
| Criar convite | invite_member(p_workspace,p_email) → uuid | Owner/admin ativo, email normalizado; convite exclusivamente para member; reenvio pendente idempotente; limite 20 pendentes por ambiente |
| Listar meus convites | my_invites() → id,workspace_name,expires_at | Apenas email Auth confirmado coincidente; pendentes, válidos, emitente ainda owner/admin ativo |
| Aceitar | accept_invite(p_invite) → uuid | Email confirmado coincidente, convite válido, perfil já criado; cria membro comum, nunca promove nem reativa identidade revogada; uso único |
| Cancelar | cancel_invite(p_workspace,p_invite) → boolean | Owner/admin do ambiente; só pendentes |

**Decisões de implementação provisórias:** validade 7 dias; convite disponibilizado em caixa de entrada do próprio aplicativo, não por disparo de e-mail. O destinatário precisa cadastrar/confirmar o mesmo email. Criação de convite não pesquisa existência da conta (evita enumeração). Promoções, reingresso/revogação de membro, lista administrativa completa e auditoria são P05. Convite não transporta concessões de contas; D01 segue inalterada. Serialização por workspace no fluxo de convites; futuras operações P05 de alteração de cargo/estado devem respeitar a mesma trava. Não usar RPC genérico no cliente.

## Próximo incremento P04 — integração Android
- Disponibilizar entrada real separada da demo (navegador estático continua com fixtures, sem dados reais), usando telas nativas para senha e recuperação, para não fazer senha/token cruzar WebView. Cadastro, confirmação de email e reset de senha devem ser validados com canal de teste controlado; não mudar autenticação global/SMTP sem avaliar configuração. Não coletar senha do usuário pelo chat.
- Camada HTTPS Kotlin com host fixo de dev, somente chave publishable, nunca service_role; HTTP não genérico, redirects bloqueados, limites, erros sanitizados; WebView permanece sem rede. Permissão INTERNET somente para transporte nativo, sem alterar outras permissões.
- Sessão no nativo, refresh token cifrado por chave Android Keystore AES-GCM; refresh serializado e rotação salvando novo token, expiração, falha de rede, logout local/remoto e limpeza de escopo. JWT antigo pode continuar válido até expirar após logout Auth; acesso revogado pela RLS é imediato. Testar relógio/expiração e recuperação end-to-end.
- Bridge allowlist por método, origem/frame/página mantidos; UI recebe somente estado de sessão, perfil e ambientes autorizados; nenhuma credencial/token/HTTP genérico. Limpar estado anterior antes de troca de ambiente/sessão; sem mistura de fixtures com dados reais. Renderizar estado vazio de finanças até P06, sem métricas inventadas.
- Testes Kotlin/JS, regressão HTTP dev e Codemagic JUnit/lint sem assemble. Só avançar P05 após o gate P04 completo.

## Evidências
PGlite PostgreSQL 17.5: 27/27 asserções P04 (Auth simulado), P03 regressão 59/59. Mesma suíte SQL executada no PostgreSQL 17.12 dev, transação rollback, zero fixtures. API HTTPS real: 27/27 verificações com três identidades sintéticas pré-confirmadas, perfis próprios, criação, convite, aceitação, isolamento, replay, cancelamento e logout; limpeza confirmada (usuários, perfis, ambientes, sessões, convites: 0). Não houve envio de e-mail nem criação de projeto. Advisors: INFO RLS enabled/no policy da tabela privada é intencional; WARN leaked password protection preexistente, não alterado.

## Reproduzir de forma controlada
`tools/test-p04-http.mjs /caminho/privado/fixture.json` é somente GestaMax-dev. Um operador autorizado provisiona três usuários sintéticos com email confirmado no padrão p04-UUID@example.invalid, sem profiles, com senha temporária comum e IDs UUID; fixture JSON (modo 0600) contém users (owner, convidado, terceiro), password e key publishable. Não versionar fixture. Script cria perfil/ambiente/convites, valida HTTP e logout; operador remove somente IDs sintéticos após qualquer resultado e confirma contadores zero. A execução registrada usou seed SQL restrito ao dev para evitar disparo de e-mail; não equivale ao fluxo de cadastro/recuperação. Para SQL isolado, ver [migrations](../supabase/migrations/README.md).

## Incremento 2 — implementação

- `AuthService.kt`: sessão sincronizada, refresh antes de expirar (margem 60s), rotação persistida, erros mapeados sem payload, logout local mesmo se remoto falhar. HTTPS fixo e allowlist de paths, redirects proibidos, timeout 10s, resposta limitada, verificação TLS padrão do Android. Sem serviço privilegiado.
- `SecureRefreshStore.kt`: refresh token somente cifrado AES-GCM, chave Android Keystore, IV aleatório, AAD de ambiente, persistência privada sem backup; JWT de acesso só em memória. Nenhum token, senha ou código em WebView. Proteção de screenshot para Activities, login nativo não exportado. A validação de criptografia em aparelho é pendente.
- `AuthActivity.kt`: login/cadastro/confirmação/recovery/reset. Usuário insere código de seis dígitos se template oferece OTP, ou copia endereço original do link Supabase para campo nativo (host/path/tipo validados, hash enviado via POST; não abre link ou navega em domínio externo). Sessão de recuperação nunca persistida. Não alteramos SMTP/templates; entrega/e-mail real depende de canal controlado, não validado. Fluxo de deep link automático não implementado.
- `real.mjs`: rota separada #/real, sem fixtures, estado em memória; perfil, seleção/criação de ambiente, convite por e-mail e inbox, aceite, logout. Ações de administração avançada (lista de convites emitidos/cancelamento na interface) ficam para P05; RPC cancelar já existe. Sem métricas financeiras fictícias. Dados removidos ao sair, carregar, erro e reentrada; membership reconsultado. Demo e real não compartilham workspace.
- Build: variável de ambiente GESTAMAX_SUPABASE_PUBLISHABLE_KEY com a chave **publishable** do projeto dev. Nunca service_role; valor não versionado. Sem variável, modo real indisponível e demo funciona. Configurar no ambiente autorizado antes de build de homologação; até então não há APK.
- `tests/android/LiveAuthSmoke.kt`: execução manual JVM com fixture privado (users=2 IDs UUID pré-confirmados p04b-UUID@example.invalid, password e key publishable), 14/14 observados, com criação/limpeza de fixtures por operador. Em ambiente com proxy TLS, usar truststore temporário do executor — nunca aceitar certificados indiscriminadamente. Relógio injetado confirma refresh, não expiração natural do JWT. Ver VALIDATION.md.

Gate restante: Android JUnit/lint e configuração do build; teste de cadastro, confirmação e recuperação com mailbox controlada (sem alterar plano/SMTP sem autorização), runtime Keystore e expiração natural em teste de sessão. Não declarar P04 totalmente homologada nem antecipar P05.

Compilação técnica local de todas as fontes Kotlin com SDK API 35 e AndroidX WebKit 1.12.1, stubs temporários R/BuildConfig: exit 0; lint/runtime ainda pendentes. Codemagic [P04 #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae9`, workflow JUnit/lint sem assemble: iniciado manualmente e observado aguardando máquina Mac mini M2; nenhum resultado de JUnit/lint remoto ainda. Não solicitar upgrade pago.

29/12/2026 — Cadastro HTTP real pelo AuthService Kotlin com endereço de teste autorizado, sem conta preexistente: aceito, sessão não emitida, confirmação pendente; consulta ao Auth confirmou 1 identidade, 0 confirmadas e 1 `confirmation_sent_at`. Entrega na caixa postal ainda não confirmada pelo titular. Identidade temporária será removida após conclusão dos testes de confirmação/recuperação; nenhum dado financeiro criado. Não versionar endereço, senha, token ou ID do teste.

## Incremento preparatório P05 — 29/12/2026
- **Não aplicado no Supabase.** A migration candidata está em `supabase/pending/`, fora do diretório de migrations normais. P04 permanece aberta.
- Regressão local (PostgreSQL WASM/PGlite, Auth simulado, banco descartável): P03 59/59, P04 27/27, P05 42/42, rollback confirmado; nenhuma conta financeira real.
- Cadastro de teste em GestaMax-dev: solicitação de confirmação registrada pelo Auth, conta ainda não confirmada; entrega na caixa de entrada e recuperação não comprovadas. A identidade temporária será removida após o ciclo de teste.
- Gradle 8.9 verificado por SHA-256; JDK 17 e SDK 35/build-tools 34 preparados. Ajustado `tools/check-android.sh` para identificar a linha de versão Java mesmo com JAVA_TOOL_OPTIONS. Duas tentativas locais falharam durante resolução do plugin Android 8.7.3 (mesmo com proxy configurado); tarefas testDebugUnitTest/lintDebug não chegaram a executar. GET do POM oficial retornou HTTP 200 por curl, portanto a causa exata do Gradle não está confirmada. Codemagic #3 observado aguardando máquina; não é aprovação. Sem APK/AAB.
- Próximo: confirmação/recuperação real, CI Android e homologação da sessão; revisar contrato P05, mover migration para migrations somente após o gate P04, testar Data API e desenvolver telas e configurações.

### Atualização posterior — confirmação real recebida (29/12/2026)
- Titular do canal de teste confirmou recebimento e clicou no e-mail. Banco confirmou `email_confirmed_at`; o redirecionamento padrão do projeto levou ao localhost (sem página ativa). O clique efetivou o cadastro, mas a experiência de retorno não é homologada.
- Login HTTPS por senha no Auth real: HTTP 200. Por precaução, logout global da identidade temporária: HTTP 204; consulta dev confirmou 0 sessões e 0 refresh tokens não revogados, 0 perfis. JWT de acesso já emitido mantém validade até expirar. Nenhum token, e-mail ou identificador do teste é versionado.
- Tentativa de repetir login pelo Kotlin neste executor: NETWORK_ERROR; não contabilizada como aprovação. Pedido de recuperação real por HTTP POST /auth/v1/recover: HTTP 200, banco confirmou recovery_sent_at. Recebimento e redefinição de senha ainda não comprovados; não clicar/repassar links de recuperação ao chat. O fluxo nativo planejado utiliza código ou endereço original copiado diretamente para a tela nativa, sem navegar ao destino web. Não houve mudança de SMTP, templates, Site URL ou lista de redirects. Avaliar aprovação de callback HTTPS dedicado ou fluxo OTP antes de homologação.
