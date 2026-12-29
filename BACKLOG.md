# Backlog GestaMax

[README](README.md) · [Documentação](docs/README.md)

> Fase atual: v0.0.5 — plano de execução incremental. Nenhuma funcionalidade de software foi implementada, compilada ou homologada.

| Marco | Estado | Gate |
|---|---|---|
| 0.0.1 | Documentado | Modelagem inicial |
| 0.0.2 | Documentado | Paridade de ambientes, filtros e captura |
| 0.0.3 | Documentado | 42 conceitos de telas e navegação |
| 0.0.4 | Documentado | Central técnica, padrões, rastreabilidade |
| 0.0.5 | Documentado | Plano de execução P01–P26, gates e homologação |
| 0.1.0 | Planejado | Fundação, autenticação, ambientes, RLS, configuração Codemagic |
| 0.2.0 | Planejado | Contas, categorias, lançamentos, liquidação, auditoria |
| 0.3.0 | Planejado | Recorrências, parcelamentos, projeções, calendário |
| 0.4.0 | Planejado | Dashboard, DRE, extratos e relatórios |
| 0.5.0 | Planejado | Atas, comentários, revisões |
| 0.6.0 | Planejado | Captura, fila privada, DE-PARA, conciliação, alertas |
| 0.7.0 | Planejado | Segurança, backup/restore, homologação e APK assinado |
| 1.0.0 | Planejado | Release após aprovação explícita e gates |

## Roadmap proposto
- 0.0.1: modelagem inicial.
- 0.0.2: paridade de ambientes, filtros, consulta integral de séries, captura automática, fila de categorização, regras DE-PARA e avisos.
- 0.0.3: conceito de telas, mapa de navegação e fluxos de experiência (documentado).
- 0.0.4: documentação modular e padrão de engenharia (documentado).
- 0.0.5: plano de execução incremental e manual de homologação.
- 0.1.0: estrutura GitHub, Android/HTML/CSS/JS, Supabase local/teste, Auth, ambientes, grupos, RLS e configuração Codemagic; sem entrega de APK antecipada.
- 0.2.0: contas, categorias versionadas, lançamentos avulsos, transferências, liquidação e auditoria.
- 0.3.0: recorrências, parcelamento, projeções e edição por ocorrência.
- 0.4.0: DRE, gastos por categoria, extrato, filtros e relatórios.
- 0.5.0: atas, temas, comentários, revisões e histórico.
- 0.6.0: captura financeira autorizada, triagem, DE-PARA, conciliação, prevenção de duplicatas e notificações de usuário; SMS condicionado a permissões e políticas.
- 0.7.0: homologação funcional, revisão de segurança, backup/restore, manual, APK assinado e versão candidata.

Estrutura futura: android/, frontend/, supabase/migrations/, supabase/tests/, docs/ (README, ARCHITECTURE, DATABASE, USE_CASES, BUILD, VALIDATION, USER_GUIDE), tools/, tests/, codemagic.yaml, AGENTS.md, BACKLOG.md, CHANGELOG.md, README.md. Configurar pipeline inicialmente; build formal e distribuição APK somente após funcionalidades integradas, salvo autorização posterior do usuário; etapas JS, Kotlin, lint, testes banco/RLS em ambiente isolado, APK, checksum, relatórios. Nunca usar produção como cenário de testes. Sem alegações de compilação/homologação até executar.

## Prioridades antes da implementação
- [x] Organizar [plano de execução](docs/EXECUTION_PLAN.md) com dependências, prompts e critérios de aceite.
- [ ] Resolver as decisões pendentes no marco correspondente; próxima unidade P01.
- [ ] Definir design system, wireframes e protótipo navegável priorizando autenticação, dashboard e movimentos; design final não aprovado.
- [ ] Definir configuração dev/teste/produção, namespace, versões de dependências, estrutura do repositório, Codemagic e estratégia de assinatura. Validar documentação oficial atual.
- [ ] Criar schema/migrations, políticas e testes de RLS em ambiente isolado; revisar segurança antes de qualquer dado real.
- [ ] Implementar incrementos testáveis, atualizar docs e CHANGELOG, publicar evidências reais, verificar APK e checksum.

## Gates e questões de validação
1. Ambientes pessoais/familiares/empresariais, isolamento e acessos explícitos mesmo para administrador? O administrador pode conceder a si mesmo acesso, com auditoria, ou precisa de consentimento do titular?
2. Cartão de crédito/fatura, compra parcelada e pagamento sem duplicar a despesa: incluir na primeira versão ou etapa seguinte?
3. DRE por competência, fluxo de caixa por liquidação, e previsto separado? Aprovar regra de competência efetiva (por ocorrência/parcela, ou compra integral para compromissos).
4. Pagamento parcial, juros, descontos e estornos: MVP ou evolução? Modelo admite várias liquidações; descontos/juros requerem regra explícita.
5. Atas: acesso geral por ambiente ou somente participantes e contas vinculadas? Aprovação formal/assinaturas?
6. Captura automática financeira, fila de triagem e DE-PARA são requisitos confirmados; validar ordem de entrega, modo automático versus revisão, provedores de notificação e viabilidade do SMS. Importação OFX/CSV e integração bancária ficam a decidir.
7. Investimentos: controlar aportes, resgates e rendimentos realizados apenas, ou também posição e marcação a mercado?
8. Recorrências: horizonte de 12 meses com expansão sob demanda; regra de fim de mês, cancelamento futuro e valor editável; aprovar.
9. Telas: validar hierarquia de menus, modo revisão padrão de captura, layout responsivo e design system.

## Critérios de aceite
Veja [Validação](docs/VALIDATION.md). A documentação atual não equivale a aprovação formal das decisões pendentes.

## Controle de execução
**Próxima tarefa: P01 (planejada, não iniciada)** — design system e fundação frontend. [Sequência P01–P26](docs/EXECUTION_PLAN.md). A cada prompt registrar tarefa, estado, commit, verificações executadas, limitações e próximo ID.
