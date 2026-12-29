# Design system — GestaMax P01/P02

[Documentação](README.md) · [Telas](SCREENS.md) · [Validação](VALIDATION.md)

> Identidade P01 provisória, sujeita a D02. Protótipo local de demonstração, sem registro de dados reais, autenticação, permissões efetivas nem integração financeira.

## Princípios
- Interface financeira sóbria, hierarquia por valores/estado, navegação previsível e paridade dos três tipos de ambiente.
- Separar previsto, liquidado e transferências; explicar dados sintéticos e funções ainda não implementadas.
- Adaptar navegação lateral em desktop (acima de 760 px) e inferior fixa de cinco destinos em mobile; grids passam a uma coluna em telas menores, respeitando safe area. Breakpoints: 1080, 760 e 340 px.
- Texto em português do Brasil, datas dd/mm/aaaa, moeda BRL e números tabulares. Fonte system-ui, sem download externo.

## Tokens e aparência
| Token | Claro | Escuro | Uso |
|---|---|---|---|
| brand | #115e59 | #73d9c7 | ação e navegação |
| bg | #f3f6f7 | #101c25 | fundo |
| surface | #ffffff | #182832 | cartões |
| ink | #152e34 | #edf6f5 | texto |
| positive | #176a3b | #8de4a8 | receita/positivo |
| negative | #a32b31 | #ffaaaa | despesa/vencido |
| warning | #885315 | #ffd08a | pendências |
| info | #205b9b | #accfff | avisos |

Tokens semânticos em [tokens.css](../frontend/css/tokens.css), raios 10/16 px, escala 4/8/12/16/24/32 px. Logo vetorial próprio, fontes e ícones locais. Estados de foco, leitura por texto além de cor, rótulos, navegação semântica, anúncios aria-live e link de salto. Preferência claro/escuro/sistema, salva localmente; estados financeiros não persistidos. A P02 verificou contraste matemático de 16 pares de texto, 2 de foco e texto branco do hero por tema (mínimos 4,5:1 para texto e 3:1 para foco). Ambos os testes passaram; não equivalem a auditoria visual, teclado ou leitor de tela. Nenhum token alterado ou congelado. Chromium ausente, instalação bloqueada HTTP 403.

## Componentes
Cartões, indicador de saldo, métricas, botões, campos/filtros, chips de estado, listas de movimentos, cartões de conta, seleção de período, gráfico SVG com legenda, cabeçalho, menu lateral/inferior, mensagens e estados vazios/erro. Conteúdo dinâmico escapado.

## Navegação e cobertura
| Rota hash | Proposta efetiva P01 |
|---|---|
| /start, /auth/login, /auth/register, /auth/recovery | T01–T04; perfil fictício e explicação de cadastro/recuperação, sem coleta de credenciais |
| /workspaces, /workspaces/edit | T05–T06; escolher pessoal/familiar/empresarial, criar ambiente temporário vazio |
| /home | T07: indicadores e listas fictícias, seletor do mês e ocultar valores |
| /entries, /entries/:id | Lista e detalhe somente leitura, filtros combináveis; criação futura |
| /accounts, /accounts/:id | Contas fictícias, saldo e extrato demonstrativo |
| /reports, /reports/cashflow, /reports/categories, /reports/dre | Caixa e gastos pagos ilustrativos; DRE não implementada |
| /more, /profile, /alerts, /inbox | Menu de módulos, T42 perfil/tema, central de avisos vazia e exemplos de triagem |
| /preview?module=... | Tela explicitamente planejada; sem simular operações |

Cinco raízes: Início, Movimentos, Contas, Relatórios, Mais. Voltar por links e histórico do navegador; filtro de movimentos permanece no estado durante a sessão, troca de ambiente redefine filtros. Rotas sem sessão voltam ao início; IDs de outro ambiente e rotas desconhecidas exibem estados seguros.

## Fixtures
Data-base **15/01/2027** fixa e cenários de novembro/dezembro/ janeiro para teste. 3 ambientes, 7 contas e 21 lançamentos sintéticos; valores em centavos inteiros. Saldo de abertura mais lançamentos liquidados; transferências movem entre contas sem elevar receitas/despesas consolidadas. Mês selecionado altera indicadores por liquidação e pendências por vencimento, não o saldo atual na data-base. Nenhum candidato de triagem altera saldo. Na P06+ as regras de negócio serão implementadas no servidor; os cálculos atuais não são um livro contábil.

## Executar e testar
Na raiz do repositório:

```bash
python3 -m http.server 8080 --directory frontend
# Acesse http://localhost:8080
node --test tests/frontend/*.test.mjs
```

Sem npm/bundler para executar o aplicativo. O teste opcional de navegador requer Playwright e Chromium instalados no ambiente, não no app. Veja [evidências e limitações](VALIDATION.md).

Próximo passo: executar `tests/frontend/browser-smoke.cjs` com Chromium disponível, revisar capturas reais dos dois temas e obter aprovação D02. A P02 Android foi implementada sem alterar os tokens; ícone nativo reproduz a marca vetorial provisória.

## Revisão 29/12/2026
D02 aceita como base provisória. Seis capturas reais revisadas e hashes conferidos, 320/390/1366px nos dois temas; correção em linha de movimentos na menor tela e semântica do gráfico. Contraste dos tokens aprovado nos testes JS. Não é homologação de acessibilidade ou Android. Regressão interativa Chromium local 3/3 PASS; seis imagens reproduzidas byte a byte. Codemagic timeout na instalação do Chromium; alternativa local validada. [Galeria](screenshots/README.md).
