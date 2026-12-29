# GestaMax — Gerenciador financeiro

**Fase 0.0.3 — arquitetura de telas e navegação proposta (29/12/2026).**
Nenhum aplicativo, banco de dados, migration ou build foi implementado nesta fase.

Repositório oficial: https://github.com/ChristopherNicolasSMM/GestaMax.git
Referência técnica: https://github.com/ChristopherNicolasSMM/TermoIO (main, árvore c1bc9a650c47e25905928c194cff9bae8d8c3963).

## 1. Objetivo e escopo
Gestão financeira colaborativa de contas bancárias, investimentos, dinheiro e contas pessoais; usuários, grupos, permissões por conta, lançamentos, recorrências, parcelas, categorias com vigência, atas de decisões, comentários, trilha de auditoria e relatórios mensal/anual/personalizado.
Proposta: cada ambiente financeiro (workspace) isola seus dados. Um usuário pode participar de vários ambientes. Contas pessoais podem ser privadas dentro do ambiente, sem assumir que administrador financeiro possa automaticamente ler todas. Ambientes pessoal, familiar e empresarial têm paridade funcional: receitas, despesas, contas, investimentos, DRE gerencial, fluxo de caixa, atas/decisões, grupos, recorrências, relatórios e automações; o tipo personaliza a organização, não limita módulos.

## 2. Arquitetura e padrão de entrega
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

## 3. MER — modelo conceitual
- Ambiente 1:N contas, categorias, grupos, temas, atas e membros. Usuário N:N ambientes (membro); membro N:N grupos.
- Contas N:N membros e grupos por concessão leitura/escrita/comentário; administração de acesso é direito separado.
- Categoria 1:N versões com vigência; versão 1:N lançamentos. Desativar fecha vigência, nunca apaga a história.
- Série de recorrência 1:N versões e 1:N ocorrências; lançamento avulso não tem série. Cada ocorrência pertence a uma única série/posição.
- Lançamento N:1 conta de origem (saída/transferência), N:1 conta destino (entrada/transferência); dois papéis quando transferência, nunca iguais.
- Lançamento 1:N liquidações; liquidação 1:N movimentos de saldo. Transferência liquida as duas pernas em uma transação.
- Tema 1:N atas; ata N:N lançamentos/contas vinculados; atas e lançamentos têm comentários separados. Revisões da ata e auditoria de mudanças mantêm o histórico.

## 4. DER — acesso e governança
```mermaid
erDiagram
    PROFILES ||--o{ MEMBERS : participa
    WORKSPACES ||--o{ MEMBERS : contem
    WORKSPACES ||--o{ ACCOUNTS : possui
    WORKSPACES ||--o{ GROUPS : possui
    MEMBERS ||--o{ GROUP_MEMBERS : integra
    GROUPS ||--o{ GROUP_MEMBERS : reune
    MEMBERS ||--o{ ACCOUNT_USER_GRANTS : recebe
    GROUPS ||--o{ ACCOUNT_GROUP_GRANTS : recebe
    ACCOUNTS ||--o{ ACCOUNT_USER_GRANTS : autoriza
    ACCOUNTS ||--o{ ACCOUNT_GROUP_GRANTS : autoriza
    WORKSPACES ||--o{ TOPICS : organiza
    TOPICS ||--o{ MINUTES : classifica
    MINUTES ||--o{ MINUTE_REVISIONS : versiona
    MINUTES ||--o{ MINUTE_COMMENTS : discute
    MINUTES ||--o{ MINUTE_ENTRIES : vincula
    ENTRIES ||--o{ MINUTE_ENTRIES : referencia
    MINUTES ||--o{ MINUTE_ACCOUNTS : vincula
    ACCOUNTS ||--o{ MINUTE_ACCOUNTS : referencia
    WORKSPACES ||--o{ AUDIT_EVENTS : registra
```

## 5. DER — financeiro
```mermaid
erDiagram
    WORKSPACES ||--o{ CATEGORIES : possui
    CATEGORIES ||--|{ CATEGORY_VERSIONS : versiona
    CATEGORY_VERSIONS o|--o{ ENTRIES : classifica
    WORKSPACES ||--o{ SERIES : programa
    SERIES ||--|{ SERIES_VERSIONS : versiona
    SERIES_VERSIONS o|--o{ ENTRIES : gera
    SERIES o|--o{ ENTRIES : agrupa
    WORKSPACES ||--o{ ENTRIES : possui
    ACCOUNTS o|--o{ ENTRIES : origem
    ACCOUNTS o|--o{ ENTRIES : destino
    ENTRIES ||--o{ SETTLEMENTS : liquida
    MEMBERS ||--o{ SETTLEMENTS : registra
    SETTLEMENTS ||--|{ ACCOUNT_MOVEMENTS : contabiliza
    ACCOUNTS ||--o{ ACCOUNT_MOVEMENTS : movimenta
    ENTRIES ||--o{ ENTRY_COMMENTS : discute
```

## 6. Dicionário lógico preliminar
PK UUID (exceto chaves compostas de junção), FKs com escopo workspace coerente; nomes de tabela em inglês, interface português. Valores BRL numeric(18,2) e BigDecimal/inteiros em centavos no cliente; datas civis date e auditoria timestamptz UTC. Fuso do ambiente America/Sao_Paulo por padrão. Identidades de membros desativáveis, nunca reutilizadas.
| Tabela | Atributos principais (além de PK e workspace_id quando aplicável) |
|---|---|
| profiles | auth_user_id (FK auth.users), nome exibido |
| workspaces | nome, tipo, moeda, fuso, status |
| members | profile_id, role, status, joined_at |
| groups | name, active |
| group_members | group_id, member_id, status |
| accounts | nome, instituição opcional, tipo, moeda, saldo inicial, data do saldo inicial, titular opcional, active |
| account_user_grants | account_id, member_id, can_read, can_write, can_comment |
| account_group_grants | account_id, group_id, can_read, can_write, can_comment |
| categories | identidade permanente, parent_id opcional |
| category_versions | category_id, name, direction, dre_bucket, valid_from, valid_until exclusivo, enabled; sem sobreposição temporal |
| series | tipo (recorrente ou parcelamento), state, created_by |
| series_versions | series_id, vigência, description, kind, account_from_id, account_to_id, category_id ou null para transferência, frequency_unit, interval_count, start_date, anchor_day, end_mode (none/date/count), end_date ou occurrence_count, amount_mode (fixed/base_editable), base_amount, total_amount opcional |
| entries | kind, description, account_from_id, account_to_id, category_version_id, series_id opcional, series_version_id opcional, occurrence_no, due_date, competence_date, amount_due, status, created_by, created_at, updated_by, updated_at, row_version |
| settlements | entry_id, amount, settled_on, recorded_by, payer_member_id ou payer_label (recebedor em receita), created_at, reversal_of_id opcional, idempotency_key |
| account_movements | settlement_id, account_id, signed_amount, effective_date; reversão com sinal oposto |
| entry_comments | entry_id, author_member_id, body, created_at, revision/status |
| topics | nome, assunto pai opcional, active |
| minutes | topic_id, title, meeting_date, status, author_member_id, visibility |
| minute_revisions | minute_id, revision_no, conteúdo, decisões, participantes, changed_by, created_at |
| minute_entries | minute_id, entry_id |
| minute_accounts | minute_id, account_id |
| minute_comments | minute_id, author_member_id, body, timestamps |
| audit_events | actor_member_id (ou origem sistema), entity_type, entity_id, action, before/after, occurred_at, reason, operation_id |
Campos e regras sujeitos à aprovação; não é DDL executável.

## 7. Autorização
Proposta de concessões aditivas por membro e grupos ativos, sem acesso por padrão. Escrita/comentário exigem leitura. Revogar uma concessão não remove outras concedidas por grupos; interface mostra origem de cada acesso. Proprietário administra ambiente e convites; acesso financeiro a contas deve ser concedido explicitamente, inclusive para administrador (decisão a validar; nunca permitir autoelevação silenciosa). Direito de gerir categorias/atas e acesso é separado de escrever lançamentos.
| Perfil exemplificativo | Ler | Escrever | Comentar | Gerenciar acesso |
|---|---|---|---|---|
| Proprietário/administrador | conforme conta | conforme conta | conforme conta | sim, auditado |
| Editor | sim | sim | conforme concessão | não |
| Colaborador | sim | não | sim | não |
| Observador | sim | não | não | não |
| Sem autorização | não | não | não | não |

Transferência: escrever em ambas as contas; dados completos exigem leitura das duas. Extrato/saldo de conta autorizada exibe apenas a própria perna e rótulo genérico quando a contraparte é restrita; jamais revelar nome, descrição sensível ou total das contas ocultas. Relatórios e exportações aplicam o mesmo filtro. Atas vinculadas a contas/lançamentos exigem acesso a todos os vínculos para visualizar conteúdo (ou criação de versão pública explicitamente separada, futura). Auditoria sensível com escopo equivalente; sem acesso genérico a JSON antes/depois. Não excluir membro com história.

## 8. Lançamentos e saldo
Entrada: conta destino obrigatória; saída: conta origem obrigatória; transferência: ambas obrigatórias, diferentes, da mesma moeda e ambiente. Montante positivo; categoria obrigatória para entrada/saída e opcional/nula na transferência. Só conta ativa para novos registros; registros históricos ficam. A data de competência é separada da de vencimento, cadastro, alteração e liquidação. Pessoa pagadora/recebedora é distinta de quem cadastrou. Saldo realizado = saldo inicial na data-base + movimentos liquidados posteriores à data-base; saldo previsto soma pendências por horizonte. Saldo não recalculado somando simultaneamente cabeçalho e pernas. Status: previsto/aberto, parcialmente liquidado, liquidado, cancelado; atrasado derivado da data e saldo em aberto, não estado manual. Reversão de liquidação mediante movimento inverso (sem apagar); cancelamento não apaga histórico. Alterar lançamento liquidado exige estorno ou ajuste autorizado; não sobrescrever um período já liquidado. Valor pago e data de pagamento podem ser derivados das liquidações, incluindo múltiplas. Suporte a parcial é proposta, decidir se entra no MVP.
Exemplo: transferir R$500 de A para B reduz A em R$500 e aumenta B em R$500, sem alterar resultado consolidado. Tarifa separada é despesa. Aporte em investimento é transferência; rendimentos são receitas, resgate do principal transferência (avaliação patrimonial/mercado futura).

## 9. Recorrências e parcelamentos
Avulso (uma ocorrência); recorrente (diária/semanal/mensal/anual e a cada N unidades, sem fim, por data inclusive ou quantidade); parcelado (número definido e total ou valor de parcela).
Regra versionada e ocorrência materializada de modo idempotente, chave única(series_id, occurrence_no), agendador no servidor, horizonte inicial proposto 12 meses e expansão sob demanda. Não gerar infinitas linhas; evitar duplicação entre agendamento e geração manual. Alteração de valor base em um mês só altera aquela ocorrência; mudança de toda a série cria versão futura; ocorrências liquidadas não mudam. Opções de edição: somente esta, esta e futuras; todas não liquidadas (a validar). Fim de mês: âncora 31 vai ao último dia de meses curtos e retoma 31 em meses longos. Parcelas distribuem centavos para somar exatamente o total. Pausar/cancelar série preserva histórico e exige decisão sobre pendências futuras já materializadas. Categoria desativada: evitar novos cadastros fora da vigência, sinalizar recorrências futuras que precisem de substituição; não reclassificar histórico automaticamente. Definir data de vigência por competência (proposta), manter versões antigas.

```mermaid
flowchart TD
    A[Novo lançamento] --> B{Tipo}
    B -->|Entrada| C[Selecionar destino]
    B -->|Saída| D[Selecionar origem]
    B -->|Transferência| E[Selecionar origem e destino]
    C --> F[Preencher valor datas categoria se aplicável]
    D --> F
    E --> F
    F --> G{Frequência}
    G -->|Avulso| H[Uma ocorrência]
    G -->|Recorrente| I[Periodicidade valor base e término]
    G -->|Parcelado| J[Total ou parcela e quantidade]
    I --> K[Validar e criar série e ocorrências]
    J --> K
    H --> L[Validar e salvar]
    K --> L
    L --> M[Auditar e exibir lançamento previsto]
    M --> N{Liquidar agora?}
    N -->|Não| O[Aguardar vencimento ou ação]
    N -->|Sim| P[Registrar valor data e responsável]
    O --> P
    P --> Q[Verificar permissões e saldo pendente]
    Q --> R[Transação atômica: liquidação movimentos e auditoria]
    R --> S[Atualizar extrato saldo e relatórios]
```

### Visão de movimentações e série completa
Ao consultar qualquer ocorrência, acessar todas as ocorrências materializadas da mesma série e a previsão das futuras ainda não geradas, identificadas como projeção. Exibir parcela atual/total, início, vencimentos, término previsto (ou sem término), valor original contratado, total previsto atualizado, saldo pago, saldo a pagar, quantidade quitada, parcial, vencida, futura, cancelada e restante; última/próxima ocorrência e data prevista de fechamento. Para séries sem fim, total de parcelas e data final são indeterminados; mostrar horizonte selecionado. Acesso à série e a cada ocorrência respeita RLS por conta; não expor totais ou registros sem autorização e identificar visão parcial. Alterações futuras e cancelamentos atualizam as projeções sem alterar histórico liquidado. Exemplo: 12 parcelas de R$250, cinco quitadas = R$1.250 pagos e R$1.750 pendentes, sete restantes, incluindo vencidas se houver. Projeções não são movimentos efetivos nem são somadas novamente às ocorrências materializadas.

## 10. Atas e trilha de alterações
Tema/assunto, título, data, participantes, pauta, decisão, responsáveis e prazos opcionais, links para contas/lançamentos e revisões. Estados rascunho, registrada e arquivada; publicação cria revisão imutável, retificação é nova versão. Comentário não edita ata ou valor do lançamento. Registrar quem/o quê/quando/antes/depois/por quê; log server-side no mesmo commit da mudança. Sem alteração/exclusão de logs por usuários comuns. Filtros de histórico por entidade, data, autor e tema.

## 11. Relatórios
DRE gerencial por competência, não demonstração contábil certificada: receitas de trabalho/serviços/rendimentos, despesas fixas e variáveis por categorias, resultado gerencial = receitas - despesas; transferências e saldos iniciais não entram. Classificação por natureza e grupo DRE na versão da categoria, não nome livre apenas. Separar visão de competência prevista vs efetiva (mostrar regra adotada); fluxo de caixa por datas de liquidação, realizado e previsto separados.
- Gastos por categoria, comparação período anterior, participação e detalhamento de lançamentos.
- Visão mensal com dias e semanas; anual com 12 meses; intervalo customizado expandível. Filtros combináveis em movimentações e relatórios: mês/ano/data inicial e final, referência temporal (competência, vencimento, cadastro ou pagamento), conta, categoria, responsável pelo pagamento ou cadastro, tipo (entrada/saída/transferência), modalidade, situação (pago integral, parcial, não pago, vencido, futuro, cancelado), faixa de valor, origem (manual, notificação, SMS, importação), classificação e busca textual; ordenação por valor/datas. Não pago inclui aberto e parcial quando desejado; vencido e futuro são derivados, não mutuamente exclusivos com parcial. Área de triagem separada de relatórios oficiais; itens não classificados são pendências, não movimentos contábeis. Preservar combinações de filtros durante navegação; aplicar autorização no servidor.
- Extrato, saldos por conta, contas a pagar e receber, vencidos, parcelas restantes e projeção de caixa.
- Total consolidado só inclui contas autorizadas; transferências internas não são receitas/despesas. Moeda BRL no MVP; multi-moeda sem soma direta fica para decisão futura.

## 12. Casos de uso
```mermaid
flowchart LR
    ADM[Administrador] --> U1([Gerir usuários grupos e acessos])
    ADM --> U2([Gerir contas categorias e vigências])
    M[Membro com leitura] --> U3([Consultar contas e relatórios])
    E[Membro editor] --> U4([Cadastrar e editar lançamentos])
    E --> U5([Configurar série e parcelas])
    E --> U6([Liquidar ou estornar])
    C[Membro comentarista] --> U7([Comentar registros autorizados])
    A[Gestor de atas] --> U8([Registrar e revisar atas])
    M --> U9([Consultar histórico permitido])
    S[Agendador] --> U10([Gerar ocorrências idempotentes])
    M --> U11([Filtrar movimentos e consultar série])
    E --> U12([Classificar captura pendente])
    E --> U13([Gerir regras de DE-PARA])
    D[Dispositivo autorizado] --> U14([Capturar evento financeiro])
    S --> U15([Notificar vencimento e pendências])
```
| ID | Ator | Caso / critério de sucesso |
|---|---|---|
| UC01 | proprietário | cria ambiente e convida usuários sem expor outro ambiente |
| UC02 | administrador | concede acesso por grupo ou conta; revogação auditada |
| UC03 | gestor financeiro | cadastra conta e saldo/data inicial |
| UC04 | editor | registra entrada, saída ou transferência válida |
| UC05 | editor | programa despesa sem fim ou parcelamento, sem duplicações |
| UC06 | editor | altera ocorrência específica ou versões futuras sem afetar liquidadas |
| UC07 | editor | liquida/estorna com data e pagador, transferência atômica |
| UC08 | gestor de categorias | cria, desativa e reativa categoria sem excluir histórico |
| UC09 | leitor | consulta DRE, despesas e extrato filtrados pelo acesso |
| UC10 | gestor de atas | registra decisão e vincula movimentos, preserva revisões |
| UC11 | comentarista | comenta sem poder editar valor ou decisão |
| UC12 | auditor autorizado | verifica trilha de mudanças do seu escopo |
| UC13 | agendador | gera futuras ocorrências com idempotência |
| UC14 | membro autenticado | troca de ambiente, encerra sessão e perde acesso quando revogado |
| UC15 | leitor | filtra mês/status e consulta todas as parcelas autorizadas, projetando encerramento |
| UC16 | usuário do dispositivo | autoriza/revoga captura por fonte, sem compartilhar mensagens pessoais |
| UC17 | motor de automação | extrai dados, deduplica, aplica regra e concilia ou encaminha à triagem |
| UC18 | editor autorizado | categoriza, confirma, associa a lançamento existente, descarta duplicidade ou ignora captura |
| UC19 | gestor autorizado | cadastra, testa, ordena, ativa/desativa e versiona regras DE-PARA |
| UC20 | sistema | envia alertas configuráveis de vencimento, parcelas, captura pendente e falha de automação |

## 13. Roadmap proposto
- 0.0.1: modelagem inicial.
- 0.0.2: paridade de ambientes, filtros, consulta integral de séries, captura automática, fila de categorização, regras DE-PARA e avisos.
- 0.0.3 (próxima etapa proposta): conceito de telas, mapa de navegação e fluxos de experiência; sem implementação.
- 0.1.0: estrutura GitHub, Android/HTML/CSS/JS, Supabase local/teste, Auth, ambientes, grupos, RLS e Codemagic; APK experimental.
- 0.2.0: contas, categorias versionadas, lançamentos avulsos, transferências, liquidação e auditoria.
- 0.3.0: recorrências, parcelamento, projeções e edição por ocorrência.
- 0.4.0: DRE, gastos por categoria, extrato, filtros e relatórios.
- 0.5.0: atas, temas, comentários, revisões e histórico.
- 0.6.0: captura financeira autorizada, triagem, DE-PARA, conciliação, prevenção de duplicatas e notificações de usuário; SMS condicionado a permissões e políticas.
- 0.7.0: homologação funcional, revisão de segurança, backup/restore, manual, APK assinado e versão candidata.

Estrutura futura: android/, frontend/, supabase/migrations/, supabase/tests/, docs/ (README, ARCHITECTURE, DATABASE, USE_CASES, BUILD, VALIDATION, USER_GUIDE), tools/, tests/, codemagic.yaml, AGENTS.md, BACKLOG.md, CHANGELOG.md, README.md. Build manual no início para controlar consumo; etapas JS, Kotlin, lint, testes banco/RLS em ambiente isolado, APK, checksum, relatórios. Nunca usar produção como cenário de testes. Sem alegações de compilação/homologação até executar.

## 14. Gates e questões de validação
1. Ambientes pessoais/familiares/empresariais, isolamento e acessos explícitos mesmo para administrador? O administrador pode conceder a si mesmo acesso, com auditoria, ou precisa de consentimento do titular?
2. Cartão de crédito/fatura, compra parcelada e pagamento sem duplicar a despesa: incluir na primeira versão ou etapa seguinte?
3. DRE por competência, fluxo de caixa por liquidação, e previsto separado? Aprovar regra de competência efetiva (por ocorrência/parcela, ou compra integral para compromissos).
4. Pagamento parcial, juros, descontos e estornos: MVP ou evolução? Modelo admite várias liquidações; descontos/juros requerem regra explícita.
5. Atas: acesso geral por ambiente ou somente participantes e contas vinculadas? Aprovação formal/assinaturas?
6. Captura automática financeira, fila de triagem e DE-PARA são requisitos confirmados; validar ordem de entrega, modo automático versus revisão, provedores de notificação e viabilidade do SMS. Importação OFX/CSV e integração bancária ficam a decidir.
7. Investimentos: controlar aportes, resgates e rendimentos realizados apenas, ou também posição e marcação a mercado?
8. Recorrências: horizonte de 12 meses com expansão sob demanda; regra de fim de mês, cancelamento futuro e valor editável; aprovar.

Testes de aceite essenciais: isolamento entre ambientes; concessões por conta, grupo e revogação; comentários sem escrita; transferências sem dupla contagem e sem vazamento de contraparte; idempotência e edição recorrente; centavos em parcelas; datas de vigência de categoria; reversão auditada; competência versus caixa; relatórios restritos; atualizações concorrentes sem sobrescrita silenciosa.


## 15. Captura automática, notificações e regras DE-PARA (requisito v0.0.2)
### Escopo e fontes
- Captura de novas notificações de aplicativos financeiros instalados e escolhidos pelo titular, mediante consentimento explícito no dispositivo. Android Kotlin NotificationListenerService, processamento local por pacote autorizado, formatos versionados, sem acesso a credenciais de banco. Não garante cobertura integral de transações, pois depende dos textos publicados, permissões, restrições de sistema e disponibilidade do serviço.
- SMS financeiro: avaliar BroadcastReceiver/RECEIVE_SMS e READ_SMS somente se necessário, tecnicamente autorizável e compatível com estratégia de distribuição. Android restringe essas permissões também no APK direto; exceção Google Play para gestão financeira por SMS é sujeita a revisão/aprovação. Não usar listener ou outras APIs para contornar restrições de SMS. Alternativa: importação/compartilhamento manual de conteúdo financeiro escolhido pelo usuário, sem leitura ampla. Sem leitura de OTP, 2FA, senhas ou mensagens pessoais; SMS não é garantia da versão inicial.
- Avisos da própria GestaMax: vencimento próximo, vencido, pagamento/recebimento identificado, parcela final, série próxima de encerrar, captura pendente de categoria ou erro. Preferências por usuário/ambiente, antecedência configurável, privacidade na tela bloqueada, horários silenciosos e desativação. Permissões específicas de envio de alertas distintas da autorização de captura. Push remoto futuro quando necessário; lembretes locais inicialmente quando viável.
- Captura e processamento via Kotlin, interface de configuração/revisão via frontend WebView. Fila de envio local mínima protegida e com expiração se offline; Supabase recebe somente dados financeiros estruturados indispensáveis, não caixa de SMS ou histórico bruto de notificações.
Referências oficiais: https://developer.android.com/reference/android/service/notification/NotificationListenerService ; https://developer.android.com/reference/android/Manifest.permission#RECEIVE_SMS ; https://support.google.com/googleplay/android-developer/answer/10208820

### Fluxo de classificação e conciliação
1. Consentimento e lista de fontes autorizadas; capturar somente conteúdo financeiro da própria pessoa e descartar imediatamente não financeiro/OTP.
2. Interpretar localmente tipo, valor, moeda, estabelecimento, data/hora, identificador externo se houver, instituição e final de conta/cartão mascarado quando necessário; dados ausentes permanecem desconhecidos. Não inferir uma conta ou ambiente sem base.
3. Usar identificador de evento/transação e chave idempotente estável quando disponível. Indícios semelhantes (valor, data, origem, destinatário) formam candidatos de duplicidade entre SMS/notificação, dispositivos, regras, lançamentos manuais e recorrentes; não descartar automaticamente duas compras legítimas iguais. Confirmar equivalência antes de mesclar.
4. Buscar lançamento já existente/previsto (aluguel, mensalidade, parcela etc.). Se conciliação for inequívoca e autorizada, vincular evidência e liquidar somente quando mensagem indicar efetivo pagamento/recebimento; autorização de cartão não prova pagamento da fatura. Se incerto, enviar para revisão.
5. Aplicar regras DE-PARA vigentes por prioridade (determinística e versionada). Automação pode sugerir ou criar lançamento conforme regra e modo do usuário, somente quando tipo, valor, conta, categoria e demais campos obrigatórios estejam definidos, sem conflito, duplicidade pendente ou violação de permissão; para transferências exigir duas contas e não criar duas entradas independentes.
6. Se não foi possível classificar, enviar proposta/rascunho à área "Lançamentos a categorizar". Antes de confirmar não afeta saldos, DRE ou pagamentos. Capturas não atribuídas a ambiente/conta ficam privadas do titular; publicação no ambiente só após seleção e autorização. Nenhum valor bruto de SMS na área compartilhada.
7. Usuário pode corrigir, confirmar, conciliar com registro existente, marcar duplicado, ignorar, criar regra a partir do exemplo ou processar novamente. A confirmação efetua gravação/ligação e auditoria atômicas. Histórico mantém fonte, regra e versão aplicada, operação, ator, data e justificativas; não altera retroativamente lançamentos confirmados quando regra muda.
8. Emissão de avisos conforme preferências. Sem movimentar dinheiro de verdade ou acessar conta bancária; trata-se de registro financeiro.

```mermaid
flowchart TD
    A[Notificação financeira autorizada ou SMS permitido] --> B[Parser local: somente dados necessários]
    B --> C{É evento financeiro válido?}
    C -->|Não| D[Descartar conteúdo]
    C -->|Sim| E[Checar duplicidade e conciliação]
    E --> F{Duplicidade confirmada?}
    F -->|Sim| G[Vincular evidência sem somar novamente]
    F -->|Não| H{Conciliação segura com existente?}
    H -->|Sim| I[Vincular e liquidar se efetivo]
    H -->|Não| J[Motor de regras DE-PARA]
    J --> K{Classificação completa e inequívoca?}
    K -->|Não| L[Fila privada: lançamentos a categorizar]
    K -->|Sim| M{Modo automático habilitado?}
    M -->|Não| L
    M -->|Sim| N[Validar permissão e criar lançamento]
    L --> O[Revisar, corrigir, conciliar, ignorar ou confirmar]
    O --> N
    N --> P[Auditar operação e atualizar relatórios se aplicável]
    I --> P
    P --> Q[Notificar conforme preferências]
```
Ramo de revisão não cria lançamento se usuário ignorar, vincular existente ou marcar duplicado; somente confirmação de nova ocorrência segue para criação.

### DE-PARA
Cada regra define nome, escopo ambiente, fontes autorizadas, condições explícitas (pacote/instituição, contém, começa com, texto normalizado do estabelecimento, tipo de evento, faixa de valor e final mascarado do cartão/conta), prioridade, vigência, situação, modo (sugerir ou automático), destino (conta origem/destino, categoria, descrição, tipo, responsável quando comprovado, comportamento de conciliação). Permissões revalidadas a cada execução, inclusive regras criadas por membro depois revogado. Ações visíveis, testáveis sobre exemplos sintéticos, sem execução de código arbitrário; conflito entre regras relevantes encaminha à revisão. Versionar alterações/desativações; editar regra não reescreve passado.
Exemplos fictícios: "UBER" -> Transporte; "DROGARIA" -> Saúde; mensagem de PIX recebido identificada de cliente -> Receita de trabalho, conta destino definida pela fonte e regra; mensagem ambígua -> fila privada. Regra de estabelecimento por si só não comprova conta, pagamento ou modalidade.
Página de regras mostra histórico e simulação, ativa/inativa, prioridade, resultado esperado, contador de aplicações e falhas. Opção criar regra ao categorizar; revisão antes de reprocessar pendentes.

### Extensão MER/DER e dicionário
```mermaid
erDiagram
    PROFILES ||--o{ CAPTURE_SOURCES : autoriza
    CAPTURE_SOURCES ||--o{ CAPTURE_EVENTS : gera
    CAPTURE_EVENTS ||--o| CAPTURE_CANDIDATES : normaliza
    WORKSPACES o|--o{ CAPTURE_CANDIDATES : atribui
    WORKSPACES ||--o{ AUTOMATION_RULES : possui
    AUTOMATION_RULES ||--|{ RULE_VERSIONS : versiona
    RULE_VERSIONS ||--o{ RULE_EXECUTIONS : executa
    CAPTURE_CANDIDATES ||--o{ RULE_EXECUTIONS : avalia
    CAPTURE_EVENTS ||--o{ ENTRY_CAPTURE_LINKS : vincula
    ENTRIES ||--o{ ENTRY_CAPTURE_LINKS : referencia
    PROFILES ||--o{ NOTIFICATION_PREFERENCES : configura
    PROFILES ||--o{ APP_ALERTS : recebe
```
| Tabela proposta | Responsabilidade |
|---|---|
| capture_sources | Titular, dispositivo lógico, tipo de fonte, pacote/remetente financeiro autorizado, consentimento e revogação, estado, ambiente sugerido opcional |
| capture_events | Fonte, identificador de evento, chave de idempotência, metadados minimizados, data de captura, versão do parser, resultado, retenção; sem texto pessoal bruto |
| capture_candidates | Evento, titular, workspace_id opcional enquanto privado, descrição sanitizada, valor, tipo/contas/categoria opcionais, data, indícios de duplicidade, estado pending/matched/confirmed/ignored/duplicate/error, motivo |
| automation_rules | Ambiente, proprietário/gestor, nome, estado, prioridade |
| rule_versions | Regra, período de vigência, condições e ações estruturadas, modo, created_by, revisão |
| rule_executions | Candidato, versão, data, resultado, motivo, operation_id |
| entry_capture_links | Evento, lançamento, liquidação opcional, forma de associação; vários eventos de evidência para uma transação sem duplicar saldo |
| notification_preferences | Perfil, ambiente opcional, tipo de aviso, canal, antecedência, horário silencioso, ativo |
| app_alerts | Destinatário, referência autorizada, tipo, agendamento, estado, lido_em, chave antirrepetição |
Escopo de captura inicial é privado ao titular, não ao administrador do ambiente. Aplicar RLS/autorizações também nas relações novas e relatórios. Audit events não contêm SMS/OTP; definir prazo de retenção/dados mínimos e exclusão de capturas irrelevantes sem remover auditoria financeira necessária.

### Testes e aceite adicionais
- Paridade integral de funções entre tipos de ambiente; filtros de mês/status combináveis, navegação até série e encerramento previsto, sem projeção duplicada.
- Consentimento explícito, revogação efetiva, somente fontes permitidas, sem mensagens pessoais/segredos no banco, logs ou notificações.
- Capturas repetidas, compras legítimas com mesmo valor, eventos entre SMS e app, múltiplos dispositivos, recompra, recorrências previstas, mensagens de autorização e estorno; conciliação sem duplicar lançamento/liquidação.
- Classificação incompleta sem impacto no saldo/DRE; não vazar fila privada ao workspace; validar permissões na confirmação e execução.
- Regras com conflito, vigência, alteração, teste, desativação e usuário revogado; revisão da origem da automação.
- Avisos configuráveis, sem conteúdo sensível na tela bloqueada, sem repetição excessiva, testar restrições Android/instalador/Google Play antes de habilitar SMS.

## 16. Próxima fase — conceito de telas
Arquitetura de informação proposta em [docs/SCREENS.md](docs/SCREENS.md): 42 conceitos de telas e estados (incluindo formulários, abas e diálogos), hierarquia de menus, rotas conceituais, campos, permissões, fluxos e critérios transversais. Próxima fase: aprovar relação de telas, decidir pendências e elaborar identidade visual/wireframes; sem construir telas ou código ainda. Incluir dashboard, ambientes, contas, lançamentos, detalhes da série, calendário, relatórios/DRE, atas, categorias, usuários/grupos, notificações, caixa de categorização, regras DE-PARA e configurações de captura/privacidade.
