# Casos de uso

[Central de documentação](README.md) · [Projeto](../README.md)

> Planejamento v0.0.4 · 29/12/2026. Proposta de engenharia; não implementado.

## Casos de uso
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

Consulte [telas e jornadas](SCREENS.md) para os fluxos de navegação associados.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
