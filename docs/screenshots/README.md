# Galeria da interface

[Central de documentação](../README.md) · [Projeto](../../README.md)

O protótipo P01 existe em frontend/, mas não há capturas reais: o executável Chromium não estava disponível no ambiente de teste. A P02 repetiu o teste e tentou instalar o navegador: o download foi bloqueado por HTTP 403. A galeria permanece pendente de capturas do frontend executado. O teste versionado pode gerar PNGs + manifesto de origem/viewport/commit com GESTAMAX_SCREENSHOTS, ou pelo workflow manual gestamax-docs-check (não disparado). Não congelar design antes da revisão D02. Os conceitos estão em [SCREENS.md](../SCREENS.md); exemplos conceituais anteriores não são evidências de funcionamento.

| Captura futura | Origem / gate |
|---|---|
| Login, dashboard e navegação | Software real, estado identificado |
| Lançamentos, recorrência e parcelas | Dados sintéticos, sem informações pessoais |
| Relatórios e categorias | Software real, cenários controlados |
| Atas, permissões e automação | Software real; dados financeiros fictícios |

O futuro workflow de docs deverá capturar a interface real, produzir PNGs e manifesto contendo versão, commit, tamanho de viewport e origem (Chromium, emulador ou aparelho físico). Não apresentar mockups ou imagens geradas como evidência. Capturas do Chromium não comprovam instalação ou comportamento nativo Android.
