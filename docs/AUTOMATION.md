# Captura financeira, conciliação e DE-PARA

[Central de documentação](README.md) · [Projeto](../README.md)

> Planejamento v0.0.4 · 29/12/2026. Proposta de engenharia; não implementado.

## Captura automática, notificações e regras DE-PARA (requisito v0.0.2)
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



## Modelo relacional
A extensão MER/DER e o dicionário das tabelas de captura, regras, evidências e avisos estão em [Banco de dados](DATABASE.md#extensão-de-automação).

### Testes e aceite adicionais
- Paridade integral de funções entre tipos de ambiente; filtros de mês/status combináveis, navegação até série e encerramento previsto, sem projeção duplicada.
- Consentimento explícito, revogação efetiva, somente fontes permitidas, sem mensagens pessoais/segredos no banco, logs ou notificações.
- Capturas repetidas, compras legítimas com mesmo valor, eventos entre SMS e app, múltiplos dispositivos, recompra, recorrências previstas, mensagens de autorização e estorno; conciliação sem duplicar lançamento/liquidação.
- Classificação incompleta sem impacto no saldo/DRE; não vazar fila privada ao workspace; validar permissões na confirmação e execução.
- Regras com conflito, vigência, alteração, teste, desativação e usuário revogado; revisão da origem da automação.
- Avisos configuráveis, sem conteúdo sensível na tela bloqueada, sem repetição excessiva, testar restrições Android/instalador/Google Play antes de habilitar SMS.

[Segurança](SECURITY.md) · [Telas T33–T38](SCREENS.md)
