# Validação e evidências

[Central de documentação](README.md) · [Projeto](../README.md)

> Fase documental v0.0.5. Nenhum teste funcional, integração, compilação ou homologação foi executado.

## Estado
| Validação | Estado |
|---|---|
| Modelagem e inventário de telas | Documentados; aprovação das decisões pendentes |
| Testes unitários JS/Kotlin | Não implementados |
| Testes SQL/RLS | Não implementados |
| CI e APK | Não configurados / não compilado |
| Captura em Android real | Não testada |
| Homologação de usuário | Pendente |

## Roteiro de aceite
Testes de aceite essenciais: isolamento entre ambientes; concessões por conta, grupo e revogação; comentários sem escrita; transferências sem dupla contagem e sem vazamento de contraparte; idempotência e edição recorrente; centavos em parcelas; datas de vigência de categoria; reversão auditada; competência versus caixa; relatórios restritos; atualizações concorrentes sem sobrescrita silenciosa.

### Testes e aceite adicionais
- Paridade integral de funções entre tipos de ambiente; filtros de mês/status combináveis, navegação até série e encerramento previsto, sem projeção duplicada.
- Consentimento explícito, revogação efetiva, somente fontes permitidas, sem mensagens pessoais/segredos no banco, logs ou notificações.
- Capturas repetidas, compras legítimas com mesmo valor, eventos entre SMS e app, múltiplos dispositivos, recompra, recorrências previstas, mensagens de autorização e estorno; conciliação sem duplicar lançamento/liquidação.
- Classificação incompleta sem impacto no saldo/DRE; não vazar fila privada ao workspace; validar permissões na confirmação e execução.
- Regras com conflito, vigência, alteração, teste, desativação e usuário revogado; revisão da origem da automação.
- Avisos configuráveis, sem conteúdo sensível na tela bloqueada, sem repetição excessiva, testar restrições Android/instalador/Google Play antes de habilitar SMS.

## Gates por entrega
| Gate | Evidência exigida |
|---|---|
| Fundação | Sessão válida/expirada, ambiente isolado, acesso revogado, testes RLS negativos; compilação técnica quando disponível e abertura do APK a confirmar na homologação final |
| Financeiro | cálculos em centavos, pagamentos/estornos/transferências atômicos, sem duplicação, auditoria |
| Planejamento | séries com âncora 31, finais finitos/indeterminados, materialização idempotente e alterações futuras |
| Relatórios | competência/caixa separados, total autorizado, filtros e navegação, reconciliação com extrato |
| Governança | versão imutável de ata, comentários sem escrita e vínculos protegidos |
| Automação | fontes consentidas, deduplicação, triagem sem saldo, regras testáveis, logs mínimos, permissões reais |
| Produção | testes cumulativos, revisão de segurança, backup/restore, APK assinado, checksum, manual e homologação |

Registrar para cada execução: versão/commit, ambiente (sintético/local/aparelho físico), dispositivo e Android quando aplicável, comando, resultado, arquivo de evidência, defeitos e responsável. Não declarar sucesso de testes não executados. Capturas de navegador não provam instalação Android. Não testar com dados financeiros pessoais em logs ou repositório público.

O [plano de execução P01–P26](EXECUTION_PLAN.md) define testes progressivos, build formal após integração e roteiro físico de aceite. Nenhum teste de aplicativo executado nesta revisão documental.
