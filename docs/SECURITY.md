# Segurança, autenticação e privacidade

[Central de documentação](README.md) · [Projeto](../README.md)

> P03: RLS SQL/HTTP verificados. P04 cliente nativo implementado, JVM/HTTP dev verificados, validação Android/entrega e-mail pendentes.

## Limite de confiança da WebView P02

Apenas assets locais em origem HTTPS reservada e lista fechada, sem rede no manifest; CSP bloqueia conexões e frames, sem acesso file/content, mixed content, janelas externas ou depuração WebView. Listener de mensagens restrito à origem, frame principal e página index.html, sem fallback por addJavascriptInterface. Os únicos métodos são informações públicas e tema; nenhum comando, SQL, token, permissão ou dado financeiro. Veja [contrato detalhado](NATIVE_BRIDGE.md). Testes estáticos e simulados passaram; JUnit/lint e verificação nativa permanecem pendentes. Isso não substitui RLS e autorização futura no servidor.

## Autorização
Proposta de concessões aditivas por membro e grupos ativos, sem acesso por padrão. Escrita/comentário exigem leitura. Revogar uma concessão não remove outras concedidas por grupos; interface mostra origem de cada acesso. D01 aprovada: proprietário/administrador ativo lê todas as contas ativas do próprio ambiente; membros comuns acessam apenas por titularidade ou concessão. Escrita/comentário não implícitos; nunca permitir autoelevação silenciosa. Direito de gerir categorias/atas e acesso é separado de escrever lançamentos.
| Perfil exemplificativo | Ler | Escrever | Comentar | Gerenciar acesso |
|---|---|---|---|---|
| Proprietário/administrador | todas as contas ativas do ambiente | conforme conta | conforme conta | sim, auditado |
| Editor | sim | sim | conforme concessão | não |
| Colaborador | sim | não | sim | não |
| Observador | sim | não | não | não |
| Sem autorização | não | não | não | não |

Transferência: escrever em ambas as contas; dados completos exigem leitura das duas. Extrato/saldo de conta autorizada exibe apenas a própria perna e rótulo genérico quando a contraparte é restrita; jamais revelar nome, descrição sensível ou total das contas ocultas. Relatórios e exportações aplicam o mesmo filtro. Atas vinculadas a contas/lançamentos exigem acesso a todos os vínculos para visualizar conteúdo (ou criação de versão pública explicitamente separada, futura). Auditoria sensível com escopo equivalente; sem acesso genérico a JSON antes/depois. Não excluir membro com história.

## Requisitos transversais
- Autenticação Supabase, sessão armazenada com proteção Android; expiração, revogação, validação de sessão e privilégios no servidor, inclusive via links diretos. Não confiar em metadata editável pelo usuário ou no frontend.
- RLS em todas as tabelas expostas, grants mínimos, políticas SELECT/INSERT/UPDATE coerentes, checagem de escopo e permissões de ambas as contas em transferência; relatórios não revelam contas ocultas. Views expostas devem respeitar permissões do leitor (security_invoker quando compatível); funções privilegiadas apenas quando indispensáveis, auditadas e com autorização explícita.
- Chave publishable no cliente; nunca service_role, tokens, senhas, keystore ou chaves de assinatura no Git. Segredos no ambiente CI/administrativo; separar dev/teste/produção.
- Captura previamente consentida pelo titular do dispositivo, fontes permitidas, processamento local, minimização e prazo de retenção a definir. Nunca guardar mensagens pessoais, senhas, OTP ou extratos brutos; não usar APIs alternativas para contornar restrição de SMS. Caixa não atribuída é privada. Alertas sem conteúdo sensível na tela bloqueada por padrão.
- Bridge limitada à origem local confiável, operações enumeradas, validação de argumentos e retorno do servidor, sem acesso para páginas externas.
- Auditoria sem edição comum e sem segredos. Testes negativos de isolamento, revogação, ações diretas na API, concorrência e relatórios antes do uso com finanças reais. Backup, restauração e gestão de retenção deverão ser planejados/testados antes de produção.

[Modelo relacional](DATABASE.md) · [Automação](AUTOMATION.md) · [Validação](VALIDATION.md)

[Implementação P03](P03_ACCESS.md).

P04: email confirmado consultado em auth.users, convite não dá acesso antes do aceite e não promove nem reativa membro; tabela privada sem acesso direto. Logout invalida refresh, não necessariamente access token ainda válido; RLS revoga autorização imediatamente. Proteção contra senhas vazadas segue WARN, não alterada. [P04](P04_AUTH_WORKSPACES.md).

P04 incremento 2: INTERNET somente transporte Kotlin, WebView bloqueada; chave publishable de ambiente, sem chave privilegiada. Tokens nunca cruzam bridge. Refresh cifrado AES-GCM/Keystore e JWT em memória, logout limpa estado e indica falha remota; não pressupor revogação instantânea de JWT já emitido. Nenhum template/SMTP/TTL alterado. [P04](P04_AUTH_WORKSPACES.md).


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
