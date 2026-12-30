# Banco de dados — MER, DER e dicionário

[Central de documentação](README.md) · [Projeto](../README.md)

> Planejamento v0.0.4 · 29/12/2026. Proposta de engenharia; não implementado.

## MER — modelo conceitual
- Ambiente 1:N contas, categorias, grupos, temas, atas e membros. Usuário N:N ambientes (membro); membro N:N grupos.
- Contas N:N membros e grupos por concessão leitura/escrita/comentário; administração de acesso é direito separado.
- Categoria 1:N versões com vigência; versão 1:N lançamentos. Desativar fecha vigência, nunca apaga a história.
- Série de recorrência 1:N versões e 1:N ocorrências; lançamento avulso não tem série. Cada ocorrência pertence a uma única série/posição.
- Lançamento N:1 conta de origem (saída/transferência), N:1 conta destino (entrada/transferência); dois papéis quando transferência, nunca iguais.
- Lançamento 1:N liquidações; liquidação 1:N movimentos de saldo. Transferência liquida as duas pernas em uma transação.
- Tema 1:N atas; ata N:N lançamentos/contas vinculados; atas e lançamentos têm comentários separados. Revisões da ata e auditoria de mudanças mantêm o histórico.

## DER — acesso e governança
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

## DER — financeiro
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

## Dicionário lógico preliminar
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

## Extensão de automação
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



## Invariantes a validar em migrações
- FKs devem impedir vínculos entre ambientes; identidade de captura sem ambiente permanece privada ao titular. Identidades e versões históricas não são reutilizadas.
- Valor financeiro positivo na entrada, sinais no movimento, precisão decimal; liquidação/estorno e auditoria atômicos; transferência sem dupla contagem.
- Unicidade da ocorrência por série, da chave idempotente de operação e dos identificadores externos que sejam realmente únicos. Eventos similares são candidatos de revisão, não duplicatas por definição.
- Versões de categoria e série sem sobreposição de vigência; relatórios não reclassificam passado silenciosamente. Índices em FKs e colunas filtradas por RLS e período, a validar com testes/planos de execução.
- Não há DDL executável nesta fase. A schema migration será elaborada e testada em ambiente isolado antes de produção.

## Implementação P03
Oito tabelas de identidade e ACL no dev; contas financeiras futuras. D01: owner/admin ativo lê todos os escopos ativos do ambiente; demais por titularidade/grant. [P03](P03_ACCESS.md).

## Implementação P04 (backend parcial)
Tabela privada workspace_invites com FK do ambiente e emissor (membro), email normalizado, validade, aceite/cancelamento. Não acessível diretamente pelo cliente; RPCs de criação de workspace/owner e convite/aceite/cancelamento, com email confirmado, cargo comum e prevenção de replay. [P04](P04_AUTH_WORKSPACES.md).


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
