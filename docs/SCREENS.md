# GestaMax — Arquitetura de informação e conceito de telas
**v0.1.0-dev.P01 — conceitos e implementação inicial (29/12/2026).** Os 42 conceitos abaixo continuam sendo requisitos, não telas completas. A P01 implementa protótipo T01–T07/T42 e visualização demonstrativa de movimentos, contas, relatórios e fila. Veja [Design system](DESIGN_SYSTEM.md) para escopo efetivo e limites.

## 1. Navegação e padrões
Mobile: barra inferior fixa nas raízes com Início, Movimentos, Contas, Relatórios, Mais; em formulário/detalhe usar voltar, título, ações contextuais e evitar perder rascunho. Cabeçalho com ambiente ativo, caixa privada de categorização (contador próprio), sino de alertas, perfil; botão + rápido nas áreas financeiras (receita, despesa, transferência; atalhos opcionais nova ata/conta conforme permissão). Em telas largas, proposta de menu lateral com os mesmos destinos.
Menu Mais: Planejamento (Recorrências, Parcelamentos, Calendário); Organização (Categorias, Atas e assuntos); Automação (A categorizar, Regras DE-PARA, Fontes de captura); Administração (Ambientes, Usuários/convites, Grupos, Permissões, Auditoria); Configurações (Perfil, Preferências, Notificações, Privacidade, Sobre). Raízes e submenus mostram só opções autorizadas; ocultar não substitui RLS. Todos os ambientes têm os mesmos módulos.
Navegação por pilha; detalhes abertos de relatórios, conta, calendário, ata ou caixa retornam ao contexto com filtros e posição preservados; notificações abrem destino autorizado. Troca de ambiente limpa contexto/consultas anteriores e pede confirmação de rascunho não salvo. Inbox sem ambiente fica privada ao titular; não aparece em triagens de outros usuários. Ações de pagamento/estorno/confirmação usam tela/bottom sheet/modal conforme complexidade, não necessariamente páginas separadas. URLs abaixo são rotas conceituais, não implementadas.
```mermaid
flowchart TD
    A[Abertura] --> B{Sessão válida?}
    B -->|Não| C[Login cadastro recuperação]
    B -->|Sim| D[Ambiente]
    C --> D
    D --> H[Início]
    H --> M[Movimentos]
    H --> W[Contas]
    H --> R[Relatórios]
    H --> X[Mais]
    H --> I[Caixa privada]
    H --> N[Notificações]
    M --> MD[Detalhe de lançamento]
    M --> MF[Novo lançamento]
    M --> MC[Calendário]
    MD --> MS[Série e parcelas]
    MD --> MP[Liquidação]
    W --> WD[Extrato e detalhe]
    WD --> MD
    R --> RD[Relatório detalhado]
    RD --> MD
    X --> CAT[Categorias]
    X --> ATA[Atas e assuntos]
    X --> AM[Automações]
    X --> AD[Administração e auditoria]
    X --> CFG[Configurações]
    I --> IR[Revisar captura]
    IR --> AM
    IR --> MD
    N --> MD
    N --> I
```

## 2. Inventário de telas
42 conceitos (páginas, formulários e diálogos). Os IDs são estáveis no backlog; títulos finais e design sujeitos à aprovação.
| ID | Tela | Rota conceitual | Tipo |
|---|---|---|---|
| T01 | Abertura e sessão | /start | transitória |
| T02 | Login | /auth/login | página |
| T03 | Cadastro / convite | /auth/register | página |
| T04 | Recuperar senha | /auth/recovery | página |
| T05 | Ambientes / seleção | /workspaces | página/seletor |
| T06 | Criar/editar ambiente | /workspaces/edit | formulário |
| T07 | Dashboard | /home | raiz |
| T08 | Movimentações | /entries | raiz |
| T09 | Filtros de movimentos | /entries/filters | painel |
| T10 | Novo/editar lançamento | /entries/edit | formulário |
| T11 | Detalhe de lançamento | /entries/id | página |
| T12 | Liquidar / receber | /entries/id/settle | formulário |
| T13 | Estorno/cancelamento | /entries/id/reverse | diálogo |
| T14 | Gestão de recorrências | /series | página |
| T15 | Cadastro/edição de série | /series/edit | formulário |
| T16 | Detalhe série/parcelamento | /series/id | página |
| T17 | Calendário financeiro | /calendar | página |
| T18 | Contas | /accounts | raiz |
| T19 | Cadastro/edição de conta | /accounts/edit | formulário |
| T20 | Extrato/detalhe da conta | /accounts/id | página |
| T21 | Central de relatórios | /reports | raiz |
| T22 | DRE gerencial | /reports/dre | página |
| T23 | Gastos por categoria | /reports/categories | página |
| T24 | Fluxo de caixa | /reports/cashflow | página |
| T25 | Contas a pagar/receber | /reports/due | página |
| T26 | Patrimônio / projeções | /reports/assets | página |
| T27 | Categorias | /categories | página |
| T28 | Cadastro/versões de categoria | /categories/id | formulário/página |
| T29 | Atas e decisões | /minutes | página |
| T30 | Temas/assuntos | /topics | página |
| T31 | Criar/editar ata | /minutes/edit | formulário |
| T32 | Detalhe/revisões da ata | /minutes/id | página |
| T33 | Lançamentos a categorizar | /inbox | página |
| T34 | Revisão e conciliação de captura | /inbox/id | formulário/página |
| T35 | Regras DE-PARA | /automation/rules | página |
| T36 | Criar/testar/editar regra | /automation/rules/edit | formulário |
| T37 | Fontes de captura e privacidade | /automation/sources | página |
| T38 | Notificações e preferências | /alerts | página/aba |
| T39 | Usuários e convites | /admin/members | página/formulário |
| T40 | Grupos e permissões | /admin/access | página/abas |
| T41 | Auditoria | /audit | página |
| T42 | Mais, perfil e configurações | /more | raiz/subpáginas |

## 3. Sessão, ambientes, dashboard
### T01 Abertura e sessão
Validar sessão (nenhum dado financeiro antes da autorização), carregar ambiente escolhido e permissões; estados carregando, sessão expirada, offline, erro/retry; destino login ou ambientes/dashboard.
### T02 Login
Campos e-mail, senha, mostrar senha, botão entrar, recuperar senha, cadastro, convite; erros acessíveis sem revelar se e-mail existe; não guardar senha. Destino T05/T07.
### T03 Cadastro / convite
Nome, e-mail, senha/confirmação, termo/privacidade, token de convite quando houver; verificar e-mail, aceitar/recusar convite, voltar login. Membro convidado não recebe acesso financeiro implícito. T05 após validação.
### T04 Recuperar senha
E-mail, solicitar link, tela de confirmação genérica, nova senha/confirmação pelo link válido, expiração/reenvio; retorno T02.
### T05 Ambientes
Lista nome, tipo, papel, situação, última seleção; buscar, trocar, criar ambiente (se permitido), abrir convites. Ambiente pessoal/familiar/empresarial tem módulos iguais.
### T06 Criar/editar ambiente
Nome, tipo (pessoal/familiar/empresarial/outro), moeda BRL inicial, fuso, preferências de período, status; salvar/arquivar com confirmação, gerir usuários em T39. Sem excluir histórico. Administração autorizada.
### T07 Dashboard
Cabeçalho: ambiente, mês/ano e período personalizado, seletor de contas autorizadas. Indicadores: saldo realizado, receitas/despesas no período, resultado gerencial, a pagar/receber, vencidos, saldo previsto até data selecionada e patrimônio financeiro registrado; distinguir competência/caixa, realizado/previsto. Gráficos: evolução, categorias. Listas: próximos vencimentos, últimas movimentações, pendências de categorização próprias, parcela/série terminando, últimas decisões autorizadas. Cada indicador abre lista/relatório com filtro correspondente. Esconder/rotular parcial conforme escopo; saldo não é receita; previsão não é caixa disponível.

## 4. Movimentos, recorrências, calendário
### T08 Movimentações
Cabeçalho mês/ano com anterior/próximo, pesquisa, filtros (T09), agrupamento por data, resumo receita/despesa/transferência separados. Linha/cartão: descrição, conta permitida, categoria, vencimento/liquidação conforme referência, valor previsto/realizado/restante, situação, marcador origem e parcela X/Y. Ações: abrir T11, criar T10, liquidar T12 se permitido, editar, selecionar filtros. Sem exclusão definitiva. Paginação; exportação futura se aprovada.
### T09 Filtros
Período (dia/semana/mês/ano/custom), base da data (competência/vencimento/cadastro/pagamento), situação (pago/parcial/não pago/vencido/futuro/cancelado), tipos, modalidade, contas permitidas múltiplas, categorias/subcategorias, responsável que pagou/cadastrou, origem manual/notificação/SMS/importação, classificação, faixa de valor, texto, ordenação, limpar/aplicar. Parcial pode compor pendentes; vencido é derivado; escolher combinação explícita. Fila de categorização separada dos movimentos confirmados; filtro classificação pode abrir inbox própria sem somar em relatórios.
### T10 Novo/editar lançamento
Tipo entrada/saída/transferência (controla conta destino/origem/ambas); descrição, valor previsto, categoria e versão válida (não obrigatória transferência), competência, vencimento, observação, modalidade avulso/recorrente/parcelado. Para série, abrir T15 ou seção integrada. Opção registrar pagamento agora abre T12; sem pré-marcar. Campos de auditoria somente leitura em edição. Para recorrência: editar só esta, futuras, todas não liquidadas (se aprovado). Lançamento já liquidado exige ajuste/estorno aprovado. Validar valores positivos, contas diferentes mesma moeda/ambiente, categoria vigente, acesso de escrita em ambas na transferência. Salvar/cancelar/rascunho local temporário; voltar T08/T11/contexto.
### T11 Detalhe do lançamento
Descrição, tipo, situação, valor devido/pago/restante, datas (cadastro, edição, competência, vencimento e liquidações), contas/categoria, responsável cadastro/alteração e pagador/recebedor, origem e evidências mínimas, série/parcela X/Y, próxima e encerramento previsto (ou sem fim). Abas: Geral, Pagamentos/recebimentos, Série/parcelas (atalho T16), Comentários, Histórico, Atas vinculadas. Ações condicionais: editar, liquidar, estornar/cancelar, comentar, ver série, vincular ata, ver conta. Para transferência com contraparte restrita mostrar perna autorizada sem dados ocultos; detalhe completo requer leitura das duas.
### T12 Liquidação
Valor pendente informado; valor a liquidar (parcial se aprovado), data efetiva, conta (conforme origem/destino), pagador/recebedor, observação; juros/desconto condicionais (regra a aprovar). Confirmar resumo do efeito no saldo, validar saldo em aberto e permissões; idempotência contra toque repetido. Sucesso retorna T11, falha preserva formulário. Não confundir registro de pagamento com ordem bancária real.
### T13 Estorno/cancelamento
Selecionar liquidação ou lançamento aberto, motivo obrigatório, data efetiva quando aplicável, resumo do efeito, confirmar. Cancelar não apaga dados; valor liquidado exige reversão; manter auditoria e confirmação. Sem estorno silencioso.
### T14 Recorrências e parcelamentos
Abas Recorrentes / Parcelamentos; filtros ativos/pausados/encerrados, conta, categoria, vencimento, pesquisa; resumo da série, frequência, valor base ou total, próxima data, quantidade realizada/restante, fim previsto; abrir T16, criar T15, pausar/encerrar com confirmação.
### T15 Configurar série
Modalidade recorrente/parcelada; descrição, tipo, contas, categoria, periodicidade diária/semanal/quinzenal/mensal/bimestral/trimestral/anual/a cada N unidades; início, âncora, regra de fim do mês, valor fixo ou base editável; término sem prazo/data/quantidade. Parcelamento: total ou valor por parcela, quantidade, primeira data, frequência, distribuição de centavos e prévia. Exibir tabela de ocorrências, número previsto, última data, soma do contrato quando finito. Editar a série por versionamento futuro, decidir pendências existentes ao pausar/encerrar; não gerar infinitamente. Salvar/voltar ao contexto.
### T16 Detalhe da série
Identidade, modalidade, conta/categoria, regra atual e versões, data início, fim previsto ou indeterminado, valor base/contratado, total previsto atualizado, pago/restante, contagem quitadas/parciais/vencidas/canceladas/futuras, próxima data, progresso. Linha do tempo: todas as ocorrências autorizadas e projeções distinguíveis (não materializadas), filtro mês/situação, expansão sob demanda; abrir ocorrência T11. Ações editar base/futuro, pausar/retomar/encerrar (role), registrar pagamento de parcela específica (T12). Se acesso parcial, não revelar total oculto; séries indefinidas sem total/encerramento fictício.
### T17 Calendário
Mês/semana/lista, marcações de vencimentos e liquidações, filtro contas/tipo/status, seleção do dia com receitas/despesas/transferências separadas; tocar evento T11, tocar data + T10 com vencimento inicial sugerido. Alertas de semana e atrasos; apenas dados permitidos.

## 5. Contas
### T18 Contas
Lista agrupada por tipo/titular opcional; nome, instituição, saldo realizado, previsto até data selecionada, status, acesso efetivo; total somente autorizado, filtro tipo/ativa/inativa, pesquisa. Criar T19, abrir T20, transferência rápida T10, ocultar valores visualmente (não substitui acesso).
### T19 Conta
Nome, tipo (corrente/digital/poupança/investimento/dinheiro/pessoal/empresarial/outros), instituição, titular opcional, moeda BRL, saldo inicial e data-base, observação, situação; salvar, arquivar/desativar, gerir acesso T40. Não alterar saldo inicial silenciosamente após movimentos; ajuste auditado com regra a validar. Cartões/faturas e marcação a mercado são decisões pendentes; não prometer integração automática.
### T20 Extrato
Nome e tipo, saldo inicial e atual, entradas/saídas/transferências do período e projeção, lista de movimentos liquidados e aba pendentes, mês/filtros, conciliação quando captura existente; abrir T11 com escopo permitido, criar T10 predefinindo conta, editar T19, gerir acesso T40 se autorizado. Contraparte restrita mascarada.

## 6. Relatórios
### T21 Central de relatórios
Cards/linhas DRE, gastos por categoria, fluxo de caixa, contas a pagar/receber, patrimônio e projeção; período compartilhado e contas autorizadas; tocar abre detalhe. Relatórios respeitam filtros e RLS; sem valores de contas ocultas.
### T22 DRE gerencial
Período anual por padrão (12 colunas/tabela adaptada ao celular; mês e período personalizado), filtros conta/responsável/categoria e visão competência com valores previstos e efetivos identificados. Receitas, despesas fixas/variáveis/financeiras, resultado, comparação, expansão por classificação/categoria e link T08/T11 com filtros. Transferências internas e saldo inicial não entram; não declarar DRE contábil certificada.
### T23 Gastos por categoria
Período, conta, situação, responsável, hierarquia; total, distribuição por categoria, participação, comparação período anterior, gráfico e tabela com drill-down para subcategoria/T08; separar realizado de previsto.
### T24 Fluxo de caixa
Período, contas, granularidade dia/semana/mês, saldo inicial/abertura, entradas e saídas liquidadas, transferência interna líquida no escopo, saldo final; previsão separada com pendências e saldo projetado, identificar datas de corte e hipóteses. Abrir dia/mês T08/T17.
### T25 A pagar e receber
Abas pagar/receber; vencimento, vencidos, próximos, parcial, aberto, conta, categoria, responsável; totais, lista de valores pendentes, ações abrir T11/liquidar T12, calendário T17.
### T26 Patrimônio e projeções
Saldos registrados de contas/investimentos autorizados, evolução histórica, composição por tipo e ambiente atual; horizonte configurável (mês/ano/personalizado), compromissos futuros materializados e projetados sem dupla contagem; premissas e alerta de cobertura parcial. Investimentos: valores registrados, não cotação de mercado até aprovação de módulo específico.

## 7. Categorias, atas e assuntos
### T27 Categorias
Abas receita/despesa, hierarquia, busca, ativas/inativas/vigência, utilização e grupo DRE. Abrir/editar T28, cadastrar subcategoria, desativar/reativar por vigência, nunca excluir.
### T28 Categoria e versões
Nome, descrição, categoria pai, tipo, classificação DRE, início/fim de vigência, ativa/inativa; versões anteriores, data, autor, impacto em recorrências vigentes; salvar nova versão, não reclassificar histórico silenciosamente.
### T29 Atas e decisões
Lista por tema, status, período, palavras-chave, participantes, contas/movimentos vinculados; título, data, resumo, situação, responsável e revisão; criar T31, abrir T32, administrar temas T30. Apenas conteúdo autorizado.
### T30 Temas e assuntos
Hierarquia de temas, nome, descrição, pai opcional, status, quantidade de atas autorizadas; criar/editar/desativar, abrir lista filtrada T29.
### T31 Ata
Título, tema, data da reunião, participantes, pauta, decisões, responsáveis/prazos, observação, vínculos múltiplos com contas e lançamentos permitidos, visibilidade conforme política aprovada; salvar rascunho, registrar, retificar (nova versão), cancelar edição. Publicação exige autorização de todos os vínculos.
### T32 Detalhe de ata
Conteúdo, situação, data, participantes, decisões/prazos, contas e operações vinculadas; abas resumo, comentários, revisões, histórico. Ações comentar (não muda ata), registrar/retificar/arquivar conforme papel, abrir conta ou lançamento mediante acesso. Não divulgar título/conteúdo restrito via busca/alerta.

## 8. Automação, captura e avisos
### T33 Lançamentos a categorizar
Fila privada do titular, contador, data, fonte/instituição, valor e descrição sanitizada, campos identificados e faltantes, motivo, estado (pendente, possível duplicidade, possível conciliação, erro); filtros por mês/fonte/status/tipo; abrir T34; seleção limitada para ignorar/revisar, nunca confirmar em massa sem validação explícita. Abas histórico próprio (confirmado/conciliado/ignorado/duplicado); nenhum pendente entra no saldo/DRE.
### T34 Revisão/Conciliação de captura
Apresentar fonte, data, valor, tipo sugerido, estabelecimento, final mascarado opcional e dados financeiros mínimos; destino ambiente, origem/destino, categoria, competência/vencimento, pessoa responsável quando identificada; sugerir regra e versão; candidatos a lançamento existente, coincidência por valor/data e diferenças, indício de duplicidade (não prova). Ações: confirmar novo, associar existente/liquidar apenas com evidência efetiva e permissão, marcar duplicado/ignorar, corrigir, criar regra T36 com campos preenchidos, reprocessar. Mostrar impacto antes de confirmar, retorna fila ou T11. Falta de categoria/conta mantém fila; não força correspondência.
### T35 Regras DE-PARA
Lista por ambiente, nome, fonte, condições resumidas, destino, prioridade, vigência, modo sugerir/automático, estado, aplicações, conflitos e falhas; filtros e busca; criar T36, editar nova versão, ativar/desativar, ordenar prioridade, testar, ver histórico de execuções autorizadas. Não modificar lançamentos anteriormente confirmados.
### T36 Criar/testar regra
Nome, ambiente, fontes/pacotes/sender permitido, filtros AND explícitos (texto contém/prefixo, estabelecimento normalizado, natureza, faixa de valor, conta/cartão mascarado), prioridade, início/fim, modo sugerir ou automático, destino (tipo, conta origem/destino, categoria, descrição, responsável quando comprovado, conciliar existente), condições obrigatórias. Teste com evento sintético ou exemplo financeiro sanitizado autorizado: mostra campos extraídos, regra vencedora, conflito, destino e se faltante, sem salvar lançamento. Salvar/ativar conforme permissão; histórico de versões; reprocessamento pendente por ação expressa.
### T37 Fontes de captura e privacidade
Consentimento individual no dispositivo (não administrador remoto), ativar/desativar captura, lista apps financeiros autorizados, estado da permissão de NotificationListenerService, última captura, erros/diagnóstico, destino sugerido e modo padrão, revogar e remover fonte prospectivamente. SMS: disponibilidade técnica e política de distribuição, habilitar somente quando permitido, sem contornar restrições; alternativa compartilhamento manual. Sem armazenar/mostrar SMS pessoal, OTP, senha; processamento local, transmissão de dados financeiros mínimos. Controle de retenção/limpeza de capturas privadas conforme regra. Não enviar extrato bruto.
### T38 Notificações
Abas pendentes/lidas e preferências. Tipos: vencimento próximo, vencido, pagamento/recebimento registrado, captura a categorizar, parcela final/recorrência encerrando, falha/confirmação de regra. Linha título genérico, data, estado e referência autorizada; marcar lida, abrir T11/T16/T33/T35 conforme tipo. Preferências: por ambiente/tipo, antecedência, horários silenciosos, permitir conteúdo sensível ou não (padrão: não), autorização do sistema para enviar alerta, modo local/push futuro; consentimento separado da leitura de notificações. Não vazar dados em tela bloqueada/alertas de usuário revogado.

## 9. Administração
### T39 Usuários/convites
Lista membros, nome, e-mail visível apenas autorizado, papel, grupos, status, data ingresso; abas ativos, pendentes, desativados; convidar por e-mail, papel, grupos, conceder individualmente em T40; reenviar/cancelar convite; desativar/revogar, preservar histórico, impedir autoelevação ou último proprietário sem substituto. Não solicitar senha de outro usuário.
### T40 Grupos e permissões
Abas Grupos (nome, descrição, membros, estado), Permissões por conta e por usuário/grupo. Matriz Ler/Escrever/Comentar (escrita/comentário pressupõem leitura), origem direta/herdada, permissões efetivas e explicação; direitos administrativos separados (gestão de contas/categorias/atas/regras/usuários). Se revogar uma concessão, mostrar possíveis acessos restantes; salvar com auditoria, validar conflitos e autorização; nenhuma alteração de permissão apenas no cliente. Privacidade do admin ainda pendente de decisão.
### T41 Auditoria
Filtros período, autor, tipo de entidade, operação, conta/tema permitido, origem manual/sistema/automação; lista data/ação/objeto/autor, detalhe antes/depois sanitizado, justificativa e operation_id; link entidade autorizada, somente leitura, sem editar/excluir; acesso por escopo inclusive nos resultados de busca, sem conteúdo privado de SMS.
### T42 Mais, perfil e configurações
Menu agrupado; perfil nome/e-mail, alteração de senha com Auth, sessões/encerrar sessão, ambiente padrão, fuso/idioma/formatação BRL, tema claro/escuro/sistema (proposta), preferências de filtros, alertas T38, privacidade/captura T37, ajuda/manual, versão/build, política de privacidade e sair. Sem credenciais/tokens em logs/interface. Backup/exportação administrativa futura condicionada a escopo e aprovação; não mostrar controles que não funcionam.

## 10. Jornadas prioritárias
- Despesa manual: Dashboard + -> T10 -> salvar previsto -> T11 -> T12 -> T08 filtrado; saldo do dia muda só na liquidação.
- Compra parcelada: T10 parcelado -> T15 prévia -> T16 -> parcela -> T11 -> T12; volta à série com saldos e encerramento atualizado.
- Recebimento automático: T37 autorizado -> evento -> regra T35/T36 -> candidato inequívoco + modo automático -> T11; se faltante/conflito -> T33 -> T34 -> confirmar/conciliar -> T11; sem duplicação.
- Revisão do mês: T07 selecionar mês -> T22 DRE -> categoria -> T08 com filtros -> T11; voltar mantém mês e rolagem.
- Ata de decisão: T29 -> T31 -> vincular contas e lançamentos autorizados -> T32; abrir vínculo e voltar retorna ata.
- Gestão de acesso: T39 membro -> T40 grupo/permissões -> revisar acesso efetivo -> salvar -> auditar T41; revogação deve também impedir acesso por URL/alerta antigos.
```mermaid
flowchart LR
    A[Captura autorizada] --> B{Regra inequívoca e segura?}
    B -->|Sim: automático| C[Confirmar ou conciliar]
    B -->|Não ou modo sugestão| D[T33: A categorizar]
    D --> E[T34: revisar]
    E --> F[T36: criar regra opcional]
    F --> E
    E --> C
    E --> G[Ignorar ou marcar duplicado]
    C --> H[T11: detalhe]
```

## 11. Estados e regras transversais
- Carregando com placeholder; vazio com ação autorizada; offline/erro com retry sem duplicar operações; sucesso após confirmação do servidor; permissões negadas com mensagem genérica, sem vazar existência de registros; alterações concorrentes mostram conflito e recarregamento, sem sobrescrever.
- Campos obrigatórios e validações contextuais, rascunho/aviso ao sair, exibição de valores BRL e datas pt-BR, máscaras acessíveis, contraste, fontes legíveis, alvos de toque adequados; não usar apenas cor para estados. Modo claro/escuro/sistema implementado no protótipo P01; identidade provisória aguardando aprovação D02.
- Filtros consistentes entre dashboard, listas e relatórios; permitir limpar, mostrar chips dos aplicados, preservar estado na volta, não misturar competência/vencimento/liquidação. Paginação e projeções claramente rotuladas.
- Separar direito de ler, escrever/comentar, de administrar acesso/categorias/atas/regras. Rotas e consultas autorizadas no servidor; leitura por ambas as contas para detalhe completo da transferência, perna permitida mascarada para conta individual. Seletores só listam contas elegíveis; nenhum conteúdo privado de captura em workspace até atribuição validada.
- Evitar botões sem operação real, confirmação de ações destrutivas/reversão, feedback auditável; nenhum lançamento automático com campos essenciais faltantes. Não executar transferência bancária real. Não apresentar dados simulados como reais.

## 12. Próxima aprovação
Validar menus e 42 conceitos, incluindo decidir navegação em tela larga, cartões/faturas e tratamento de parcelamentos, direitos administrativos de contas privadas, pagamento parcial/juros/descontos, definição de DRE por competência, modo padrão de automação (proposta: revisão até regra explícita), SMS condicionado à viabilidade, exportação e marcação a mercado. O protótipo P01 já apresenta o design system provisório; confirmar D02 antes de congelar a identidade. As 42 entradas não equivalem a 42 páginas independentes; formulários, painéis de filtro, abas ou diálogos poderão compartilhar estrutura. Testes JS/HTTP executados na P01; teste visual/interativo pendente, sem build Android.


## P05 — cliente (30/12/2026)
Cliente em desenvolvimento integrado às RPCs dev: membros/convites, grupos, ACL efetiva, auditoria, perfil, tema e shell sem métricas fictícias. Ver [contrato, validação e limitações](P05_ADMIN_CANDIDATE.md). Gate ainda aberto; P04 permanece com as pendências registradas. Sem APK/AAB e sem P06.


**30/12/2026 — P06 iniciada por autorização expressa:** D03 competência para vigência da categoria; D04 cartão/fatura/parcelas no escopo inicial sem dupla contagem; D08 investimentos por saldo registrado, aporte/resgate como transferência e rendimento como receita, sem cotação automática; owner/admin cria conta com titular ativo, titular edita metadados. Fundação financeira aplicada em GestaMax-dev: contas BRL de centavos exatos, cartão/estrutura de faturas, categorias/versionamento, RLS e RPCs auditadas, telas conectadas sem saldo/extrato fictício. SQL local 188/188, P06 SQL dev com rollback sem erro, zero dados sintéticos; JS 35/35, estáticos 6/6. CI da revisão e HTTP JWT real P06 pendentes. Ver **[P06 — fundação financeira](P06_FINANCE.md)**. Gates P04/P05 físicos/recuperação diferidos ao marco final, P06 ainda aberta, P07 não iniciada, sem APK/AAB nem produção.
