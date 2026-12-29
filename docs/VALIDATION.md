# Validação e evidências

[Central de documentação](README.md) · [Projeto](../README.md)

> v0.1.0-dev.P01 — testes do frontend demonstrativo executados; sem integração, compilação Android ou homologação.

## Estado
| Validação | Estado |
|---|---|
| Modelagem e inventário de telas | Documentados; aprovação das decisões pendentes |
| Testes unitários JS/Kotlin | JS: 12/12; Kotlin: não implementado |
| Testes SQL/RLS | Não implementados |
| CI e APK | Não configurados / não compilado |
| Captura em Android real | Não testada |
| Homologação de usuário | Pendente |

## Evidências P01 — 29/12/2026

Ambiente executor Linux local, Node v24.24.0, Python 3.12.16; dados exclusivamente sintéticos. Evidência referente ao commit de entrega P01 (a versão deste documento).

| Verificação | Resultado observado |
|---|---|
| `node --test tests/frontend/model.test.mjs` | 12 aprovados, 0 falhas. Centavos, saldos, transferências, filtros, mudança de mês, ambientes, temas, guardas, escape, renderização das raízes e estados vazios. |
| `node --check` nos módulos JS e scripts de teste | Sem erros sintáticos. |
| Servidor HTTP local (Python), requisições aos recursos | 13/13 HTTP 200, conteúdo idêntico e MIME JavaScript correto para .mjs. |
| `node tests/frontend/browser-smoke.cjs` com Playwright disponível via NODE_PATH do executor | Bloqueado antes de abrir página: `browserType.launch: Executable doesn't exist ... chromium_headless_shell-1234`; Chromium do sistema também sem executável. |
| Responsividade visual, cliques, voltar, teclado, contraste real e capturas | Pendentes. CSS e testes de markup não substituem navegador. |
| Supabase, Android, Codemagic, APK | Fora do escopo, não executados. |

Teste de navegador versionado para 1366×900, 390×844 e 320×640: navegação, overflow, filtros, voltar, tema, ambiente vazio e rota inválida. Em ambiente com Node e navegador, instalar Playwright em diretório de testes descartável ou disponibilizá-lo via NODE_PATH; executar `npx playwright install chromium` nesse ambiente, depois `node tests/frontend/browser-smoke.cjs`. Sem alteração de dependências do app. Revisar visualmente temas, contraste, foco e textos em ambos os layouts para fechar P01/D02. Nenhuma captura fabricada; galeria pendente.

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

O [plano de execução P01–P26](EXECUTION_PLAN.md) define testes progressivos, build formal após integração e roteiro físico de aceite. A regressão P01 é local e não prova integração financeira, controle de acesso real ou instalação nativa.
