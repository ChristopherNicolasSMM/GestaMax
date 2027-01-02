# Plano de execução — GestaMax
[Central de documentação](README.md) · [Backlog](../BACKLOG.md) · [Projeto](../README.md)

> **Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

## Estratégia e acordo de execução
O desenvolvimento ocorrerá prompt após prompt no repositório GestaMax. Cada incremento deve ler AGENTS.md, esta sequência e BACKLOG, conferir branch/head, selecionar tarefa pendente, implementar somente escopo acordado, testar o que for possível, documentar resultados reais, registrar commit e indicar bloqueios e próximo ID. Um prompt pode exigir divisão adicional se o tamanho/risco justificar; não pular dependências nem fingir aprovação. Sem cronograma de prazo fictício. Manter main consistente, sem force-push; commits identificados por tarefa, mudanças de contrato e migrações explícitas. Não usar dados financeiros reais, nem inserir credenciais no Git. Não introduzir serviço pago sem aprovação.
A entrega e instalação formal do APK no telefone ocorrerá somente após todas as funcionalidades do escopo e testes de integração possíveis, conforme solicitação do usuário. Verificações estáticas, unitárias, SQL/RLS e compilação técnica de validação local quando disponível não equivalem a APK homologado. Não disparar builds distribuíveis no Codemagic antecipadamente sem aprovação. Configurar pipeline durante fundação; executar build formal no marco final. Se ambiente impedir teste, registrar pendência, nunca declarar aprovado.

## Dependências
```mermaid
flowchart TD
    P[0.0.5 Plano] --> A[0.1 Fundação e interface]
    A --> B[0.2 Núcleo financeiro]
    B --> C[0.3 Recorrências e parcelas]
    C --> D[0.4 Dashboard e relatórios]
    D --> E[0.5 Governança]
    E --> F[0.6 Automação e alertas]
    F --> G[0.7 Integração e segurança]
    G --> H[Build Codemagic]
    H --> I[APK e homologação Android]
    I --> J{Aprovado?}
    J -->|Não| K[Correção e regressão]
    K --> G
    J -->|Sim| L[1.0 Release]
```

## Decisões antes dos respectivos módulos
Estas são propostas conservadoras, não aprovação formal de requisitos ainda abertos. Para reduzir bloqueios, decidir cada questão antes do incremento que dela depende.
| DEC | Proposta para discussão e aceitação | Até |
|---|---|---|
| D01 | Aprovada: owner/admin ativo lê todas as contas ativas do ambiente; membro comum por titularidade/concessão. Escrita/comentário não automáticos. | P03 |
| D02 | Design system responsivo Android: verde-petróleo como base provisória, claro/escuro, alto contraste e navegação por cinco raízes; confirmar marca e telas antes de congelar tokens. | P01 |
| D03 | BRL, precisão decimal/centavos, fuso por ambiente, competência/vencimento/liquidação separados; saldos de conta não editáveis diretamente após movimento, ajuste auditado. | P06 |
| D04 | Cartão de crédito/fatura e compra parcelada: definir se entra no escopo formal inicial; se aprovado, modelar obrigação e pagamento sem dupla contagem antes do núcleo financeiro. | P06 |
| D05 | Pagamento parcial e estorno no núcleo, juros/descontos com ajuste registrado se aprovados; sem alterar pagamento histórico. | P08 |
| D06 | Regra de competência da parcela versus compra inteira, resultado de competência e fluxo de caixa claramente separados, previsão não soma mais de uma vez. | P10 |
| D07 | Âncora 31 retorna ao dia 31 em meses longos, horizonte padrão 12 meses expansível, término por data/quantidade, edição futura versionada e política explícita para pendências ao encerrar. | P10 |
| D08 | Investimentos: aporte/resgate como movimentação entre contas, rendimentos realizados separados; decidir cotação/marcação a mercado, integração externa e cartão/fatura conforme escopo. | P06/P14 |
| D09 | Atas: acesso por escopo e vínculos, publicação e retificação versionada; decidir se haverá aprovação formal/assinatura. | P15 |
| D10 | Captura em modo sugestão inicialmente; automação somente com regra explícita e inequívoca, fontes financeiras consentidas, SMS condicionado a autorização e distribuição. OFX/CSV e integração bancária são decisões adicionais, não promessas. | P17 |
| D11 | Namespace Android, SDK, Gradle, dependências, modalidade de distribuição (privada ou loja), assinatura e destino de build. Revisar documentação oficial antes de escrever configuração. | P02/P23 |

## Sequência de prompts / unidades de trabalho
Status atual: **Estado em 30/12/2026:** P01–P03 gates técnicos aprovados. P04 backend/cliente e Codemagic #4 aprovados tecnicamente; confirmação e entrega de e-mails comprovadas. Redefinição/login pós-recuperação, retorno (localhost), expiração e homologação física/Keystore continuam pendentes por decisão do usuário; não são testes aprovados. Usuário autorizou antecipar P05 exclusivamente no GestaMax-dev. Backend P05 instalado e SQL local/dev aprovado; cliente T39/T40/T42/T07 implementado; CI Android #5 e navegador #2 aprovados; integração conectada real e homologação restantes. Sem APK/AAB.

### 0.1.0 — Fundação (P01–P05)
| ID | Escopo | Dependência | Gate de aceite técnico |
|---|---|---|---|
| P01 | Design system + frontend navegável de demonstração, cinco raízes e componentes; primeiro conjunto T01–T07/T42 | D02 | tokens e layouts responsivos claro/escuro, navegação/voltar e estados vazios/erro; fixtures rotuladas, sem gravar finanças reais, teste de regressão JS |
| P02 | Estrutura Android Kotlin/Gradle/WebView local, bridge com contratos, scripts e configuração Codemagic | P01/D11 | frontend empacotado, origem confiável, bloqueio de páginas externas, validação de argumentos, testes Kotlin e lint/compilação técnica quando possível, pipeline documentada sem disparar APK formal |
| P03 | Supabase Auth, dev/teste isolados, migrations iniciais profiles/workspaces/members/groups/grants, RLS e testes negativos | P02/D01 | dois ambientes isolados, usuário sem grant negado, revogação efetiva via API; sem usar produção ou criar projeto pago sem aprovação |
| P04 | Integrar T01–T06: sessão, cadastro/login/recuperação, seleção/criação de ambiente e convites | P03 | estados de sessão, troca de ambiente sem vazamento/cache cruzado; erros e expiração; integração real em dev, sem secrets no APK |
| P05 | T39/T40 administração, T42 configurações, shell do dashboard T07 sem métricas inventadas e controle de menus | P04 técnico; exceção de homologação autorizada | grupos, ler/escrever/comentar, acesso direto/herdado, revogação e trilha de concessões; perfil, logout e preferências; tests positivos e negativos |
 
### 0.2.0 — Núcleo financeiro (P06–P09)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P06 | contas T18/T19/T20; categorias e versões T27/T28; decidir cartão/investimento e competência primeiro | P05/D03/04/08 | saldo inicial e data-base, categoria inativa preservada, vigências sem sobreposição, contas autorizadas exclusivamente |
| P07 | lançamentos avulsos T08/T09/T10/T11, tipo e filtros, CRUD e status | P06 | entradas/saídas/transferências válidas, prevista não muda saldo; filtros combináveis, detalhe e retorno preservado; escrita protegida |
| P08 | liquidação, reversão, cancelamento T12/T13; movimentos de saldo, transferências atômicas, idempotência | P07/D05 | operação repetida não duplica, pagamento parcial se aprovado, estorno reverso, centavos exatos e data efetiva; conta origem/destino protegidas |
| P09 | auditoria financeira T41, extrato integrado, comentários de lançamentos e histórico T11 | P08 | before/after sem segredos, comentários sem direito de editar valor; concorrência detectada; totais e extrato reconciliados; regressão 0.1/0.2 |

### 0.3.0 — Recorrências e planejamento (P10–P12)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P10 | modelar série/versões/ocorrências, agendador idempotente e T14/T15 | P09/D06/07 | diária, semanal, mensal, anual e N unidades; término por quantidade/data/indefinido; âncora fim de mês e diferenciação previsto/efetivo |
| P11 | parcelamentos e detalhe da série T16; edição ocorrência/futuras, pausar/encerrar e resolver futuros pendentes | P10 | soma de centavos exata, parcelas pagas/parciais/vencidas/restantes, término previsto, histórico pago imutável e sem informações ocultas |
| P12 | calendário T17, projeções materializadas e virtuais, filtros por mês/situação | P11 | navegar para movimentos, filtrar com permissões, não duplicar previsão ou incluir caixa inexistente, cenários de fim de mês e mudança de regra |

### 0.4.0 — Dashboard e relatórios (P13–P14)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P13 | relatórios T21/T22/T23/T24/T25: DRE gerencial, despesas, fluxo caixa, pagar/receber | P12 | competência/caixa separados, realizado/previsto, transferências fora da DRE consolidada, filtros combináveis e drill-down coerentes com extrato |
| P14 | patrimônio/projeções T26, dashboard T07 com dados reais do ambiente dev e indicadores clicáveis | P13/D08 | totais apenas do escopo permitido, saldos financeiros reconciliados, sem misturar ganho de mercado não registrado, regressão dos relatórios e séries |

### 0.5.0 — Atas e colaboração (P15–P16)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P15 | temas, atas T29/T30/T31, participantes e vínculos de contas/movimentos | P14/D09 | rascunho/registro, tema/histórico, vincular apenas objetos autorizados |
| P16 | T32 revisões, comentários e histórico, retificação, acesso a atas e busca | P15 | publicar versão imutável; comentário não altera decisão; link e trilha não revelam entidade privada |

### 0.6.0 — Automações (P17–P21)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P17 | schema capture_sources/events/candidates, consentimento, T37 e parser local para fontes financeiras autorizadas | P16/D10 | amostras sintéticas versionadas; descartar pessoal/OTP; dados mínimos, sem capturar por padrão ou compartilhar inbox privada |
| P18 | T33/T34 triagem privada, sugestão, correção, vínculo/novo/ignorar, estados e conciliação | P17 | classificação incompleta não afeta caixa, conta/categoria validadas, possível duplicata não é prova; mesmos valor/data legítimos não excluídos |
| P19 | T35/T36 motor de regras DE-PARA, priority/vigência/versionamento, teste seco, histórico e reprocessamento explícito | P18 | regra em conflito exige revisão; autorização vigente; histórico não reescrito; automático só com campos inequívocos e opção habilitada |
| P20 | integrar listener nativo de notificações financeiras, persistência idempotente e avaliar SMS nas condições autorizadas | P19 | testes com fixtures, flags de permissão/revogação, sem burlar restrições SMS; capacidade SMS física/loja fica condicional a viabilidade e aceite; sem promessa universal |
| P21 | alertas próprios T38, preferências, vencimento, captura pendente, falha e encerramento de parcela | P20 | autorização distinta da captura, sem duplicata/spam, tela bloqueada privada, deep-link respeita acesso; SMS/push condicionado às capacidades escolhidas |

### 0.7.0 — Integração, build e homologação (P22–P25)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P22 | integração cumulativa, matriz de testes, RLS/views/RPC, concorrência, auditoria, backup/restore em dev, revisão de segurança | P21 | regressão dos módulos, permissões diretas/herdadas, dados sintéticos restauráveis; corrigir bloqueios críticos; decisões pendentes resolvidas ou exclusões explicitamente aprovadas |
| P23 | preparar release candidata, pipeline, configuração de ambiente, assinatura e versão; executar build formal Codemagic após gates de implementação | P22/D11 | testes e lint registrados, APK autêntico, SHA-256, commit, logs, versão e ambiente de teste; se falhar corrigir e repetir, não declarar sucesso/fornecer APK inexistente |
| P24 | instalar APK no telefone do usuário, homologação manual com dados fictícios e cenários de captura permitida | P23 | usuário executa roteiro e informa resultado, modelo/Android e defeitos; não alegar teste físico remoto; validar notificações/revogação e SMS se viável |
| P25 | corrigir erros/UX encontrados, repetir regressão, recompilar e repetir cenários no telefone | P24 | defeitos críticos/altos corrigidos, documentação, evidências e aceite explícito. Pode repetir P25 conforme necessário |

### 1.0.0 — Release (P26)
| ID | Escopo | Dependência | Gate |
|---|---|---|---|
| P26 | consolidar versão estável, documentação, APK assinado confiável/canal escolhido e plano de uso com dados reais | P25 | aprovação explícita do usuário, todos os gates obrigatórios e testes físicos aplicáveis concluídos, backup/restore e política de privacidade; nunca rotular estável se funcionalidade obrigatória falhou |

## Controle da execução
| Marco | Prompts | Estado | Próximo |
|---|---|---|---|
| 0.0.5 | plano | Documentado | P01 entregue |
| 0.1.0 | P01–P05 | Backend P05 aplicado/verificado em dev; cliente implementado; P04 com homologação diferida | CI e homologação P05; pendências P04 |
| 0.2.0 | P06–P09 | Planejado | — |
| 0.3.0 | P10–P12 | Planejado | — |
| 0.4.0 | P13–P14 | Planejado | — |
| 0.5.0 | P15–P16 | Planejado | — |
| 0.6.0 | P17–P21 | Planejado | — |
| 0.7.0 | P22–P25 | Planejado | — |
| 1.0.0 | P26 | Planejado | — |

Cada entrega atualiza [BACKLOG](../BACKLOG.md), [CHANGELOG](../CHANGELOG.md), README/centrais se houver mudanças, documentação afetada e [VALIDATION](VALIDATION.md) com evidências. Registrar estado: planejado, em execução, implementado (sem prova automática), verificado (nome/ambiente de teste), compilado (commit/artefato), homologado (resultado do usuário), bloqueado (motivo/próxima ação). Não converter unidade em concluída sem evidência exigida. Se decisão tem impacto financeiro/privacidade, não presumir aprovação; trabalhar módulo independente em caso de bloqueio, registrando mudança de ordem.

## Homologação no telefone — roteiro de aceitação
Usar build de teste, ambiente isolado, duas identidades de teste controladas pelo titular e dados sintéticos. Registrar versão, commit, APK/SHA-256, modelo/Android, data e resultados. Testes:
1. Instalação, abertura, sessão expirada, Login/cadastro/recuperação, troca de ambiente e logout.
2. Criar ambientes pessoal/familiar/empresarial com mesmos recursos; usuários/grupos, conceder/revogar leitura/escrita/comentário, confirmar que acesso direto API não revela conta restrita (testes CI complementares).
3. Cadastrar contas com saldo conhecido, categoria versionada, receitas, saídas e transferência; realizar pagamento parcial/estorno quando aprovado; verificar saldo e DRE.
4. Criar parcela com centavos, recorrência 31/jan, mudança de valor apenas futura, série sem fim e finita; conferir próxima data, total/restante, calendário, encerramento e edição.
5. Filtrar mês/ano/status/conta/categoria, navegar entre dashboard, extrato, DRE/fluxo e detalhes; reconciliação de totais.
6. Criar ata, vincular movimento, comentar, retificar e consultar auditoria; testar acesso restrito.
7. Autorizar fonte própria de teste, capturar evento financeiro autorizado, categorizar/conciliar, criar/testar regra, testar duplicata, conflito e revogação; simular ausência de fonte e caso SMS inviável; nunca utilizar OTP real.
8. Alertas, privacidade na tela bloqueada, retomada após fechar aplicativo, indisponibilidade/reconexão, tema claro/escuro e uso com teclado/voltar.
9. Verificar logs sem dados pessoais e evidências de teste/backup/restore, duplicação de toque, falhas parciais e atualização/migração quando aplicável.
10. Listar erros com passos, esperado, observado e captura sanitizada; corrigir e repetir. Homologação só pelo usuário no aparelho, não por captura do navegador.

## Próximo prompt sugerido
P04 gate final permanece aberto: redefinição/login, callback, expiração e runtime Keystore. Exceção expressa autoriza P05 em dev sem marcar P04 homologada. Revisar proteção contra senhas vazadas antes de uso real. Sem APK; D11 em P23.

## Histórico — incremento preparatório P05 (29/12/2026, antes do deploy)
- **Não aplicado no Supabase.** A migration candidata está em `supabase/pending/`, fora do diretório de migrations normais. P04 permanece aberta.
- Regressão local (PostgreSQL WASM/PGlite, Auth simulado, banco descartável): P03 59/59, P04 27/27, P05 42/42, rollback confirmado; nenhuma conta financeira real.
- Cadastro de teste em GestaMax-dev: solicitação de confirmação registrada pelo Auth, conta ainda não confirmada; entrega na caixa de entrada e recuperação não comprovadas. A identidade temporária será removida após o ciclo de teste.
- Gradle 8.9 verificado por SHA-256; JDK 17 e SDK 35/build-tools 34 preparados. Ajustado `tools/check-android.sh` para identificar a linha de versão Java mesmo com JAVA_TOOL_OPTIONS. Duas tentativas locais falharam durante resolução do plugin Android 8.7.3 (mesmo com proxy configurado); tarefas testDebugUnitTest/lintDebug não chegaram a executar. GET do POM oficial retornou HTTP 200 por curl, portanto a causa exata do Gradle não está confirmada. Codemagic #3 observado aguardando máquina; não é aprovação. Sem APK/AAB.
- Próximo: confirmação/recuperação real, CI Android e homologação da sessão; revisar contrato P05, mover migration para migrations somente após o gate P04, testar Data API e desenvolver telas e configurações.

## Atualização P04 — Codemagic e recebimento de recuperação (29/12/2026)
- [Codemagic #3](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33ea7bd453491484462d7d), commit `3949ae913d4524c1cc050615681da4fd5d38bfbc`: status finished, duração total 4m03s, Gradle BUILD SUCCESSFUL em 2m19s, 35 tarefas executadas. `compileDebugKotlin`, `testDebugUnitTest` e `lintDebug` concluídas, 4 avisos de API obsoleta, sem assemble/bundle. Regressão JS 25/25 + estáticos 6/6. Artefato de relatórios ZIP 34,59 KB. Validação local ainda não resolveu AGP; CI substitui a pendência de compilação técnica, não teste físico.
- Usuário confirmou recebimento real do e-mail de recuperação após HTTP 200 e registro no Auth. Recebimento comprovado; redefinição da senha e login pós-recuperação NÃO executados ainda. Sem alterações de SMTP, plano, templates ou URL.
- Preparado diagnóstico HTML local privado (fora do Git por ser restrito à identidade temporária). Recebe o endereço original de recuperação somente no navegador do usuário, fixa endpoint do GestaMax-dev e a identidade descartável, gera senha aleatória em memória, verifica, redefine, valida login e efetua logout global; não exibe credenciais nem usa storage. CORS preflight para quatro rotas do Auth (Origin null) respondeu HTTP 200, sintaxe JS aprovada; simulação de sucesso e identidade divergente (2/2), quatro entradas de link inválidas rejeitadas em cada cenário. O usuário deve executar com o e-mail original; registrar apenas os quatro status. Não é APK, não é funcionalidade de produção e não usa o link ou senha no chat.
- Próximo gate P04: resultado real da redefinição e login, revisão do retorno (OTP ou callback aprovado), expiracão de sessão e homologação física no marco P24. P05 candidata mantém-se fora das migrations normais e sem deploy até o gate técnico.

## Atualização de 29/12/2026 — P04 CI e P05 consultas candidatas
- [Codemagic #4](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b33f22fb9707eff9c8c695c), commit `ed8584d1ff00ab9c2effe78a72f4a4666cb93414`: finalizado; compilação Kotlin, testDebugUnitTest e lintDebug executados, BUILD SUCCESSFUL em 1m59s, 35 tarefas; duração total 3m10s. Relatórios ZIP 34,80 KB; sem APK/AAB. A correção de identidade P04 passou no CI.
- GestaMax-dev confirmado ACTIVE_HEALTHY. Dashboard autenticado mostra "Set up custom SMTP to edit templates"; assunto/corpo padrão somente leitura, botão Save changes e Source desabilitados. Alternativas exibidas: SMTP próprio, Pro ou Send Email hook. Não alterados templates, SMTP, plano, hooks, URLs ou outros projetos. OTP autorizado como objetivo, mas bloqueado pela configuração atual; decidir entre manter link original para finalizar P04 agora ou autorizar infraestrutura de envio separadamente. Não repetir disparos antes de janela de rate limit; recuperação anterior consumida e nova requisição anterior HTTP 429. Redefinição real permanece pendente, nenhum novo e-mail disparado nesta atualização.
- P05 candidata (fora de migrations e sem deploy): `admin_roster` lista nomes, cargo e estado apenas de membros do ambiente administrado, sem e-mails; `admin_pending_invites` lista convites acionáveis com e-mail e validade, somente administradores; `grant_targets` lista alvos ativos e revisão atual do grupo somente ao titular; `my_account_permissions` devolve direitos efetivos do próprio usuário sem revelar conta inacessível, preservando D01. Paginação por UUID, limites 1–100, funções privadas verificam acesso e wrappers invoker; sem alterações de RLS remoto.
- Decisões conservadoras deste incremento: exibir nome de membros revogados no roster administrativo para histórico, nomes de membros/grupos ativos no seletor do titular (sem e-mails), e e-mails apenas de convites acionáveis a administradores. Revisar antes de aplicar. Origem detalhada direta/herdada ainda não implementada na consulta própria; frontend ainda pendente.
- Regressão em PostgreSQL WASM descartável com Auth simulado: P03 59/59, P04 27/27, P05 61/61 (+19), rollback confirmado. Inclui negação anônima, cruzamento de workspace, não inferência de contas, titularidade, listagem e paginação. Não é teste HTTP real nem homologação da P05. Próximo: fechar gate P04, revisar decisões da P05, testes HTTP e telas administrativas.

## Atualização de 30/12/2026 — P05, backend validado em desenvolvimento

- Decisão expressa do usuário: autorizar P05 em GestaMax-dev apesar das pendências de homologação P04; manter SMTP atual, link original e registrar retorno para localhost, redefinição/login após recuperação, expiração e teste físico/Keystore como não aprovados. Nenhum novo e-mail disparado ou ajuste de Auth, SMTP, plano ou URL.
- D01 permanece: owner/admin lê contas ativas do próprio ambiente automaticamente, sem escrita/comentário implícitos; membro comum somente próprias/autorizadas. Regras P05 aprovadas: só proprietário promove/rebaixa administradores, administrador revoga somente membro comum, titular ativo não pode ser removido antes de transferência, mudança de grupo invalida concessão herdada até nova autorização do titular. Reingresso e transferência operacional ficam para escopo próprio.
- Migration `20261230091329_p05_admin_access.sql` aplicada com sucesso exclusivamente em GestaMax-dev (ACTIVE_HEALTHY, PostgreSQL 17.12), histórico remoto confirmado. Ajustes antes do deploy: retorno tabular explícito da auditoria para PostgREST, índices de FK e fixtures delimitadas por UUID. A suite passa a ser obrigatória no runner padrão e workflow manual gestamax-db, sem APK.
- SQL local (PostgreSQL WASM/PGlite; Auth simulado) P03 **59/59**, P04 **27/27**, P05 **61/61**, total **147/147**, rollback confirmado; P05 mesma suite SQL executada no PostgreSQL dev em transação com rollback e sem erro, incluindo controles de negação. Dados sintéticos do teste SQL: zero após rollback.
- API HTTPS real P05: **37/37** (cinco identidades Auth sintéticas pré-confirmadas, password grant e JWT reais). HTTP 401 anônimo; 403 escalonamento/admin, alteração direta e associação cruzada; 400 titular protegido/revisão obsoleta; 200 demais consultas/ações esperadas. Verificados roster sem e-mails, isolamento, D01 somente leitura, concessão herdada com comentário, invalidação imediata no JWT original, trilha segregada admin/titular e revogação. Cinco logouts HTTP 204. Script `tools/test-p05-http.mjs` recebe fixture privada com users/members/workspaces/scope/password/key, nunca commitada.
- Limpeza HTTP confirmada por consulta: zero usuários, sessões, refresh tokens e ambientes sintéticos; contagens preexistentes intactas antes/depois: ambientes 1, perfis 2, membros 2, escopos 1; grupos, grants de usuário/grupo e auditoria 0. Nenhuma conta real modificada.
- Advisors: INFO RLS sem policy em workspace_invites/access_audit (privadas, intencionalmente vedadas ao cliente); WARN proteção de senhas vazadas desativada (pré-existente, revisar antes de produção); INFO índices ainda não usados (incluindo novos FK, manter). [RLS](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy), [senhas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection), [índices](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).
- Gate P05 ainda aberto: T39/T40 integrar administração/grupos/concessões ao cliente nativo com bridge fechada e consulta de direitos; T42 perfil/configurações/preferências/logout e T07 shell sem métricas fictícias, menu por papel, testes JS/JVM/Android, acessibilidade/revisão de concorrência. Nenhum novo Codemagic Android executado neste incremento exclusivamente backend; último #4 aprovado na P04. Não gerar APK/AAB nem avançar P06 antes dos gates aplicáveis.


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.

## CI Android P05 — 30/12/2026

- [Codemagic Android #5](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3311067824c35614342), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`: **finished**, Mac mini M2, duração 2m09s; etapa Android 1m33s, `BUILD SUCCESSFUL in 1m 23s`, 35 tarefas executadas. Regressão JS 30/30 e verificações estáticas 6/6 repetidas. `compileDebugKotlin`, `compileDebugUnitTestKotlin`, `testDebugUnitTest` e `lintDebug` executadas com sucesso. Relatórios ZIP 36,98 KB; quatro avisos preexistentes de APIs obsoletas, sem assemble/bundle ou APK/AAB. Não equivale à homologação física.
- [Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), mesmo commit: iniciado manualmente, observado aguardando máquina M2 após concluir o Android. Resultado ainda não aprovado. Sem upgrade, prioridade paga ou mudança de conta.
- P05 permanece aberta para navegador, validação conectada de cliente HTTP e homologação/revisão de concorrência. P04 pendências mantidas; P06 não iniciada.

## Regressão visual P05 concluída — 30/12/2026

[Codemagic navegador #2](https://codemagic.io/app/6b33abaaaa8d15f132d0e86d/build/6b34d3551067824c35614355), commit `2cbc42fed0e81d58663227a081b94c3c46a0914c`, Mac mini M2: **finished** em 1m05s; preparo Playwright 6s, regressão 13s. PASS demo e modo conectado (bridge simulada) 1366×900, 390×844, 320×640: 3/3 + 3/3. Relatórios/capturas ZIP 1,86 MB. As capturas foram geradas pelo workflow; inspeção visual humana integral das capturas não realizada neste turno. Não é execução de WebView físico nem teste do novo cliente com JWT real. Android #5 também aprovado; nenhum APK/AAB, sem mudanças em produção ou início P06. Gate P05 de integração/homologação ainda aberto para execução conectada nativa real e revisão concorrência/acessibilidade integral; P04 permanece com pendências registradas.


**30/12/2026 — revalidação P05:** cliente conectado descarta escopo/detalhes se direitos mudarem durante a carga. Node 32/32, JVM 23/23, estáticos 6/6 e SQL local 147/147. CI anterior permanece válido somente para seu commit; nova CI e validação conectada pendentes. Gate P05 aberto; pendências P04 preservadas; sem P06 ou APK/AAB.


**30/12/2026 — evidências complementares P05:** revisão `a72a7db`: JavaScript 32/32, estáticos 6/6, Kotlin/JVM 23/23, SQL local 147/147, cliente Kotlin 45/45 com JWT real via adaptador curl de teste no GestaMax-dev (não transporte Android); corrida de revisão de grupo aprovada. Codemagic navegador #3 e Android #6 finished, sem APK/AAB. Fixture removida e zero registros sintéticos confirmado. Ver [evidências](VALIDATION.md) no repositório. P04/P05 ainda abertas para os gates físicos/recuperação; P06 não iniciada.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.


**30/12/2026 — fechamento técnico P06 em andamento:** migration `20261230112951_p06_card_metadata.sql` aplicada no GestaMax-dev, edição de configuração pelo titular com revisão otimista/auditoria e preservação das faturas existentes; calendário civil aprovado (compra no fechamento entra na próxima fatura, dia inexistente ajustado ao fim do mês e vencimento estritamente posterior). P06 SQL 54/54 local e suíte remota com claims simuladas/rollback sem erro; zero fixtures restantes. Alterações do cliente, JWT real, remoção da demo local e seed ainda não validados/entregues: executor ficou offline. P07 não iniciada; homologação física P04/P05/P06 diferida ao marco final por aprovação. D05 parcial/estorno/juros/descontos registrados; D06 competência por parcela; APK debug dev autorizado somente após P08.

**30/12/2026 — P06: gate técnico confirmado.** Revisão `08c6ed7`: Kotlin/JVM 25/25, JS 37/37, estáticos 7/7, SQL local 201/201, navegador 6/6 e cliente Kotlin com JWT real no GestaMax-dev 21/21 (transporte curl de teste, TLS verificado). Três usuários/6 ambientes exclusivamente sintéticos removidos; zero usuários, ambientes, perfis e sessões da fixture. Homologação física/Keystore e recuperação P04 diferidas; CI Android integral da última revisão não reexecutada. P07 autorizada e iniciada; sem APK/AAB ou produção.

**30/12/2026 — P07:** fatia vertical de lançamentos previstos conectada ao Supabase dev; receitas, despesas, transferências, filtros, edição, RLS/auditoria e seed 9 exemplos. P07 SQL local 23/23; JWT real Kotlin 9/9 e seed de teste 26/0; JS 38/38, JVM 26/26, navegador 6/6. P08 não iniciada; CI integral, homologação física e seed demo principal pendentes. Ver [P07](P07_ENTRIES.md).

**30/12/2026 — P08:** liquidação, estorno, cancelamento, saldo efetivo e auditoria privada; P07 demo provisionada e retry corrigido. Validação SQL/cliente concluída; JWT real, CI Android/APK e homologação pendentes. [P08](P08_SETTLEMENTS.md).

**30/12/2026 — P09:** extrato, comentários, histórico financeiro e resumo mensal implementados; regressão SQL/cliente aprovada. Gates JWT real, Android CI/APK e homologação física permanecem pendentes. [P09](P09_LEDGER.md).

**P08/P09:** smoke JWT real 18/18, fixture eliminada e APK debug SDK verificado em 30/12/2026. CI Gradle completo e teste físico seguem pendentes.

**P09.1 — gate corretivo de UX antes de P10:** restaurar shell original e cinco raízes com dados reais, sem fixtures no produto; seed incremental da demo autenticada com liquidações sintéticas. Aprovar testes JS, regressão em navegador desktop/mobile, build APK e validação física do usuário. Módulos futuros sinalizados; não considerar P10 iniciado.

**P09.1 — revisão durante build:** proteção de escopo do dashboard/resumo e carregamento após aceite de convite, testes JS 50/50 e estáticos 7/7. Capturas das cinco raízes previstas no smoke em três resoluções; Chromium local indisponível, execução no CI e homologação permanecem abertas. Build em curso não contém esta revisão posterior. P10 continua condicionada ao gate visual.

**P10 — continuidade isolada autorizada:** fatia candidata em branch própria, SQL em `supabase/pending/` (não deployável), tela/bridge/RPC e testes isolados. Ver [P10](P10_RECURRING.md). Não considerar P09.1 homologada nem P10 integrada; revisão D07 de encerramento e agendador autônomo permanecem abertos.

**P09.1 homologação confirmada pelo usuário; P10 aplicada em GestaMax-dev.** Worker privado implementado, 303/303 SQL local e 30/30 SQL dev com rollback, sem alterar dados existentes. Ativação cron aguarda autorização persistente específica; CI Android e JWT real pendentes. D07 decidido: preservar previsões materializadas ao pausar/encerrar. P11 pode ser preparada isoladamente.

**P11 candidata:** [parcelamentos, T16 e ciclo de séries](P11_INSTALLMENTS.md), testes isolados aprovados. Preservação de materializados conforme decisão do usuário; alteração futura versionada sem histórico. P10 integrada; gate de cron/JWT/CI ainda pendente; P11 não aplicada.


**P12 — candidata iniciada:** calendário mensal/semana/lista, vencimentos, caixa efetivo e projeções virtuais não duplicadas; 12 assertivas SQL remotas com rollback conjunto P11/P12 e 9 verificações JS isoladas aprovadas. Pendentes executor/CI Android, JWT real, cleanup P10 e regressão cumulativa antes do deploy. P13–P26 permanecem no escopo oficial acima.

**P13 — primeira fatia candidata (31/12/2026):** central de relatórios, DRE, gastos, caixa, pendências; 10 SQL dev rollback e 8 verificações JS isoladas. Comparação/hierarquia e gates Android/JWT/CI pendentes; promoção P11/P12 condicionada ao encerramento de P10 QA e gates técnicos.

**02/01/2027 — P13 candidata:** comparação de períodos e categorias hierárquicas implementadas; regressão cumulativa local SQL 347/347, JS 65/65 e estáticos 7/7. Dev permanente/Android/JWT real ainda pendentes, fixture P10 não removida. P14 segue após fechamento dos gates.
