# Diretrizes de engenharia — GestaMax

- Seguir a arquitetura Kotlin + WebView local, HTML/CSS/JavaScript puro e Supabase PostgreSQL/Auth; preservar fluxo Codemagic, sem substituir tecnologias sem decisão registrada.
- Antes de implementar, conferir BACKLOG, README, docs/README e os documentos do módulo; validar dependências, versões e documentação oficial. Não introduzir serviço pago sem aprovação.
- Código modular, nomes técnicos consistentes e comentários em português que expliquem decisões, invariantes e riscos. Datas civis e timestamps separados; valores monetários exatos e testes de centavos. Supabase é autoridade financeira, não o frontend.
- RLS/grants e validação no servidor em todos os caminhos, inclusive relatórios e automação. Isolar ambiente, conta e usuário. Transferência e liquidação atômicas, operações idempotentes e auditoria. Não registrar dado não confirmado como pagamento.
- Nunca versionar credenciais, tokens, chaves privilegiadas, keystore, dados financeiros reais, SMS pessoais, códigos OTP ou logs sensíveis. Captura consentida do próprio dispositivo, somente fontes autorizadas, minimização local e sem contornar restrições de SMS.
- Não executar migrations ou testes contra produção sem autorização específica. Usar dados sintéticos. Distinguir planejado, implementado, compilado, testado e homologado; não declarar testes não executados como sucesso.
- Atualizar README, docs/README, documentos afetados, BACKLOG, CHANGELOG e evidências de testes em cada entrega. Capturas devem vir do software real, identificando origem e versão; não usar mockups/imagens geradas como evidência.
- Antes de publicar release, verificar assinatura, checksum, regressão, RLS, backup/restore, validação do usuário e decisões pendentes. Repositório público: não expor informações pessoais. Não acrescentar licença sem autorização do titular.

- Em cada prompt, consultar [plano de execução](docs/EXECUTION_PLAN.md), selecionar próximo ID pendente, respeitar dependências e registrar evidências/limitações e próximo passo. Configurar CI durante fundação; não iniciar build distribuível formal até integração das etapas, salvo autorização expressa do usuário. A homologação física depende de execução e aceite no telefone do usuário.
