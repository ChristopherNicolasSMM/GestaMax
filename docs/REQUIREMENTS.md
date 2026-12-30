# Requisitos e regras de negócio

[Central de documentação](README.md) · [Projeto](../README.md)

> Planejamento v0.0.4 · 29/12/2026. Proposta de engenharia; não implementado.

## Objetivo e escopo
Gestão financeira colaborativa de contas bancárias, investimentos, dinheiro e contas pessoais; usuários, grupos, permissões por conta, lançamentos, recorrências, parcelas, categorias com vigência, atas de decisões, comentários, trilha de auditoria e relatórios mensal/anual/personalizado.
Proposta: cada ambiente financeiro (workspace) isola seus dados. Um usuário pode participar de vários ambientes. Contas pessoais podem ser privadas dentro do ambiente, sem assumir que administrador financeiro possa automaticamente ler todas. Ambientes pessoal, familiar e empresarial têm paridade funcional: receitas, despesas, contas, investimentos, DRE gerencial, fluxo de caixa, atas/decisões, grupos, recorrências, relatórios e automações; o tipo personaliza a organização, não limita módulos.

## Lançamentos e saldo
Entrada: conta destino obrigatória; saída: conta origem obrigatória; transferência: ambas obrigatórias, diferentes, da mesma moeda e ambiente. Montante positivo; categoria obrigatória para entrada/saída e opcional/nula na transferência. Só conta ativa para novos registros; registros históricos ficam. A data de competência é separada da de vencimento, cadastro, alteração e liquidação. Pessoa pagadora/recebedora é distinta de quem cadastrou. Saldo realizado = saldo inicial na data-base + movimentos liquidados posteriores à data-base; saldo previsto soma pendências por horizonte. Saldo não recalculado somando simultaneamente cabeçalho e pernas. Status: previsto/aberto, parcialmente liquidado, liquidado, cancelado; atrasado derivado da data e saldo em aberto, não estado manual. Reversão de liquidação mediante movimento inverso (sem apagar); cancelamento não apaga histórico. Alterar lançamento liquidado exige estorno ou ajuste autorizado; não sobrescrever um período já liquidado. Valor pago e data de pagamento podem ser derivados das liquidações, incluindo múltiplas. Suporte a parcial é proposta, decidir se entra no MVP.
Exemplo: transferir R$500 de A para B reduz A em R$500 e aumenta B em R$500, sem alterar resultado consolidado. Tarifa separada é despesa. Aporte em investimento é transferência; rendimentos são receitas, resgate do principal transferência (avaliação patrimonial/mercado futura).

## Recorrências e parcelamentos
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

## Atas e trilha de alterações
Tema/assunto, título, data, participantes, pauta, decisão, responsáveis e prazos opcionais, links para contas/lançamentos e revisões. Estados rascunho, registrada e arquivada; publicação cria revisão imutável, retificação é nova versão. Comentário não edita ata ou valor do lançamento. Registrar quem/o quê/quando/antes/depois/por quê; log server-side no mesmo commit da mudança. Sem alteração/exclusão de logs por usuários comuns. Filtros de histórico por entidade, data, autor e tema.

## Relatórios
DRE gerencial por competência, não demonstração contábil certificada: receitas de trabalho/serviços/rendimentos, despesas fixas e variáveis por categorias, resultado gerencial = receitas - despesas; transferências e saldos iniciais não entram. Classificação por natureza e grupo DRE na versão da categoria, não nome livre apenas. Separar visão de competência prevista vs efetiva (mostrar regra adotada); fluxo de caixa por datas de liquidação, realizado e previsto separados.
- Gastos por categoria, comparação período anterior, participação e detalhamento de lançamentos.
- Visão mensal com dias e semanas; anual com 12 meses; intervalo customizado expandível. Filtros combináveis em movimentações e relatórios: mês/ano/data inicial e final, referência temporal (competência, vencimento, cadastro ou pagamento), conta, categoria, responsável pelo pagamento ou cadastro, tipo (entrada/saída/transferência), modalidade, situação (pago integral, parcial, não pago, vencido, futuro, cancelado), faixa de valor, origem (manual, notificação, SMS, importação), classificação e busca textual; ordenação por valor/datas. Não pago inclui aberto e parcial quando desejado; vencido e futuro são derivados, não mutuamente exclusivos com parcial. Área de triagem separada de relatórios oficiais; itens não classificados são pendências, não movimentos contábeis. Preservar combinações de filtros durante navegação; aplicar autorização no servidor.
- Extrato, saldos por conta, contas a pagar e receber, vencidos, parcelas restantes e projeção de caixa.
- Total consolidado só inclui contas autorizadas; transferências internas não são receitas/despesas. Moeda BRL no MVP; multi-moeda sem soma direta fica para decisão futura.

## Requisitos associados
[Automação](AUTOMATION.md) · [Acesso e segurança](SECURITY.md) · [Casos de uso](USE_CASES.md) · [Telas](SCREENS.md) · [Pendências e decisões](../BACKLOG.md).


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
