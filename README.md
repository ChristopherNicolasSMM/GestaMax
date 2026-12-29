# GestaMax — Gerenciador financeiro

**Fase 0.0.1 — proposta de modelagem para validação (29/12/2026).**
Nenhum aplicativo, banco de dados, migration ou build foi implementado nesta fase.

Repositório oficial: https://github.com/ChristopherNicolasSMM/GestaMax.git
Referência técnica: https://github.com/ChristopherNicolasSMM/TermoIO (main, árvore c1bc9a650c47e25905928c194cff9bae8d8c3963).

## 1. Objetivo e escopo
Gestão financeira colaborativa de contas bancárias, investimentos, dinheiro e contas pessoais; usuários, grupos, permissões por conta, lançamentos, recorrências, parcelas, categorias com vigência, atas de decisões, comentários, trilha de auditoria e relatórios mensal/anual/personalizado.
Proposta: cada ambiente financeiro (workspace) isola seus dados. Um usuário pode participar de vários ambientes. Contas pessoais podem ser privadas dentro do ambiente, sem assumir que administrador financeiro possa automaticamente ler todas.

## 2. Arquitetura e padrão de entrega
TermoIO usa Kotlin 2.0.21, AGP 8.7.3, Gradle 8.9, Java 17, compileSdk 35, minSdk 26, targetSdk 34, Android WebView, HTML/CSS/JS puro e NativeBridge, SQLite, JUnit e lint. Codemagic executa scripts de preparação, testes JS, testes Kotlin, lint, assembleDebug e SHA256. A GestaMax preservará o padrão, revisando versões/compatibilidade antes do build e substituindo a autoridade SQLite pela nuvem. Sem BLE, firmware ou modo quiosque.

```mermaid
flowchart LR
    U[Usuário] --> W[Android WebView: HTML CSS JS]
    W <-->|Bridge restrita| K[Kotlin: sessão e repositórios]
    K <-->|HTTPS JWT| A[Supabase Auth e Data API]
    A <--> P[(PostgreSQL: RLS e operações atômicas)]
    J[Agendador no servidor] --> P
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

## 10. Atas e trilha de alterações
Tema/assunto, título, data, participantes, pauta, decisão, responsáveis e prazos opcionais, links para contas/lançamentos e revisões. Estados rascunho, registrada e arquivada; publicação cria revisão imutável, retificação é nova versão. Comentário não edita ata ou valor do lançamento. Registrar quem/o quê/quando/antes/depois/por quê; log server-side no mesmo commit da mudança. Sem alteração/exclusão de logs por usuários comuns. Filtros de histórico por entidade, data, autor e tema.

## 11. Relatórios
DRE gerencial por competência, não demonstração contábil certificada: receitas de trabalho/serviços/rendimentos, despesas fixas e variáveis por categorias, resultado gerencial = receitas - despesas; transferências e saldos iniciais não entram. Classificação por natureza e grupo DRE na versão da categoria, não nome livre apenas. Separar visão de competência prevista vs efetiva (mostrar regra adotada); fluxo de caixa por datas de liquidação, realizado e previsto separados.
- Gastos por categoria, comparação período anterior, participação e detalhamento de lançamentos.
- Visão mensal com dias e semanas; anual com 12 meses; intervalo customizado expandível; filtro de conta, categoria, responsável, situação e tipo.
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

## 13. Roadmap proposto
- 0.0.1: aprovar MER/DER, regras, fluxos, casos de uso.
- 0.1.0: estrutura GitHub, Android/HTML/CSS/JS, Supabase local/teste, Auth, ambientes, grupos, RLS e Codemagic; APK experimental.
- 0.2.0: contas, categorias versionadas, lançamentos avulsos, transferências, liquidação e auditoria.
- 0.3.0: recorrências, parcelamento, projeções e edição por ocorrência.
- 0.4.0: DRE, gastos por categoria, extrato, filtros e relatórios.
- 0.5.0: atas, temas, comentários, revisões e histórico.
- 0.6.0: homologação funcional, revisão de segurança, backup/restore, manual, APK assinado e versão candidata.

Estrutura futura: android/, frontend/, supabase/migrations/, supabase/tests/, docs/ (README, ARCHITECTURE, DATABASE, USE_CASES, BUILD, VALIDATION, USER_GUIDE), tools/, tests/, codemagic.yaml, AGENTS.md, BACKLOG.md, CHANGELOG.md, README.md. Build manual no início para controlar consumo; etapas JS, Kotlin, lint, testes banco/RLS em ambiente isolado, APK, checksum, relatórios. Nunca usar produção como cenário de testes. Sem alegações de compilação/homologação até executar.

## 14. Gates e questões de validação
1. Ambientes pessoais/familiares/empresariais, isolamento e acessos explícitos mesmo para administrador? O administrador pode conceder a si mesmo acesso, com auditoria, ou precisa de consentimento do titular?
2. Cartão de crédito/fatura, compra parcelada e pagamento sem duplicar a despesa: incluir na primeira versão ou etapa seguinte?
3. DRE por competência, fluxo de caixa por liquidação, e previsto separado? Aprovar regra de competência efetiva (por ocorrência/parcela, ou compra integral para compromissos).
4. Pagamento parcial, juros, descontos e estornos: MVP ou evolução? Modelo admite várias liquidações; descontos/juros requerem regra explícita.
5. Atas: acesso geral por ambiente ou somente participantes e contas vinculadas? Aprovação formal/assinaturas?
6. Lançamento manual inicialmente, importação OFX/CSV e integração bancária posterior?
7. Investimentos: controlar aportes, resgates e rendimentos realizados apenas, ou também posição e marcação a mercado?
8. Recorrências: horizonte de 12 meses com expansão sob demanda; regra de fim de mês, cancelamento futuro e valor editável; aprovar.

Testes de aceite essenciais: isolamento entre ambientes; concessões por conta, grupo e revogação; comentários sem escrita; transferências sem dupla contagem e sem vazamento de contraparte; idempotência e edição recorrente; centavos em parcelas; datas de vigência de categoria; reversão auditada; competência versus caixa; relatórios restritos; atualizações concorrentes sem sobrescrita silenciosa.
