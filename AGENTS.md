# Diretrizes de engenharia — GestaMax

## Objetivo e sequência
- Entregar MVP integrado ao GestaMax-dev: P06, P07, P08, P09, resumo mensal simples e APK de teste debug após P08. Não há produção em operação; nunca alterar outro projeto.
- Uma etapa por sessão, em fatias verticais, um commit por fatia validada. P07 só após fechamento técnico P06. Homologação física P04/P05/P06 e recuperação P04 adiadas ao marco final, sempre como pendentes, sem bloquear as etapas técnicas.
- Antes de codar: ler AGENTS.md, etapa atual de docs/EXECUTION_PLAN.md e apenas arquivos afetados; não reler histórico do BACKLOG/CHANGELOG. Plano máximo 10 linhas, seguir sem esperar aprovação, perguntar somente sobre dados, dinheiro, segurança ou custo.

## Implementação e segurança
- Kotlin + WebView local, HTML/CSS/JS puro, Supabase PostgreSQL/Auth e Codemagic. Reutilizar padrões sem dependências novas, refatorações fora do escopo, serviços pagos ou force-push.
- Funcionalidade pronta somente com tela, bridge fechada, RPC, RLS, banco e login real. Nada de fixtures ou demo local no produto. Conta de demonstração real Auth, ambientes exclusivos e seed idempotente incremental; jamais afetar outros usuários.
- Senha da demonstração e chave de serviço apenas em variáveis de ambiente; nunca Git, APK ou logs. Não versionar tokens, dados reais, keystore, OTP, SMS pessoais ou logs sensíveis. RLS/grants e validações no servidor; isolar ambiente/conta/usuário.
- BRL em centavos exatos; datas civis separadas de timestamps. Transferências e liquidações atômicas, idempotência e auditoria. Não registrar pagamento presumido. D05: pagamento parcial, estorno, juros/descontos como ajustes registrados; pagamento histórico imutável. D06: competência de cada parcela, DRE e fluxo de caixa separados. Compra no fechamento entra na próxima fatura.
- Migrations sem apagar dados de usuários; testes primeiro de centavos, idempotência, atomicidade, estorno e permissões, inclusive negativas. Fixtures temporários exclusivos ou rollback; nunca testar contra demo ou usuários reais. Corrigir causa da falha; não enfraquecer/pular teste.
- Distinguir implementado, compilado, testado e homologado. Não declarar teste não executado. QA físico depende de instalação/aceite no telefone. Não publicar release sem assinatura/checksum, regressão, RLS e backup/restore aprovados. APK debug dev autorizado após P08, não AAB/produção.

## Documentação
- Máximo 10 linhas por entrega no CHANGELOG, status no BACKLOG, outros docs só quando contrato ou banco mudar. Capturas reais com fonte/versão, sem mockup como evidência.
- Resposta final até 15 linhas: entrega, testes, pendências, dependências do usuário, próxima fase. Estas regras prevalecem sobre instruções anteriores conflitantes.
