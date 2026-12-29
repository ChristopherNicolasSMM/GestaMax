# P04 — Sessão, ambientes e convites (incremento 1)
[Plano](EXECUTION_PLAN.md) · [P03](P03_ACCESS.md) · [Validação](VALIDATION.md)

## Estado (29/12/2026)
Backend de ambientes e convites implementado e verificado no GestaMax-dev. Aplicativo Android e protótipo continuam offline/demo: a integração de Auth e navegação real é o próximo incremento, não homologado.

## Contrato SQL/API
Migration `20261229165140_p04_workspace_invites.sql` registrada pelo Supabase no projeto dev aprovado. A tabela `gestamax_private.workspace_invites` tem RLS sem policies intencionalmente (nega acesso direto a todos os clientes) e nenhum grant de leitura/escrita. A Data API expõe somente wrappers SECURITY INVOKER com execute para authenticated; a implementação privada SECURITY DEFINER valida auth.uid(), email confirmado e permissões do banco, com search_path vazio e sem SQL dinâmico.

| Ação | Método RPC/Data API | Regra |
|---|---|---|
| Perfil | POST profiles (id,display_name) | Próprio id, P03; email não salvo em profiles |
| Criar ambiente | create_workspace(p_name,p_kind) → uuid | Usuário permanente com email confirmado e perfil; cria workspace e owner atomicamente |
| Listar ambientes | GET workspaces | RLS de membresia ativa da P03 |
| Criar convite | invite_member(p_workspace,p_email) → uuid | Owner/admin ativo, email normalizado; convite exclusivamente para member; reenvio pendente idempotente; limite 20 pendentes por ambiente |
| Listar meus convites | my_invites() → id,workspace_name,expires_at | Apenas email Auth confirmado coincidente; pendentes, válidos, emitente ainda owner/admin ativo |
| Aceitar | accept_invite(p_invite) → uuid | Email confirmado coincidente, convite válido, perfil já criado; cria membro comum, nunca promove nem reativa identidade revogada; uso único |
| Cancelar | cancel_invite(p_workspace,p_invite) → boolean | Owner/admin do ambiente; só pendentes |

**Decisões de implementação provisórias:** validade 7 dias; convite disponibilizado em caixa de entrada do próprio aplicativo, não por disparo de e-mail. O destinatário precisa cadastrar/confirmar o mesmo email. Criação de convite não pesquisa existência da conta (evita enumeração). Promoções, reingresso/revogação de membro, lista administrativa completa e auditoria são P05. Convite não transporta concessões de contas; D01 segue inalterada. Serialização por workspace no fluxo de convites; futuras operações P05 de alteração de cargo/estado devem respeitar a mesma trava. Não usar RPC genérico no cliente.

## Próximo incremento P04 — integração Android
- Disponibilizar entrada real separada da demo (navegador estático continua com fixtures, sem dados reais), usando telas nativas para senha e recuperação, para não fazer senha/token cruzar WebView. Cadastro, confirmação de email e reset de senha devem ser validados com canal de teste controlado; não mudar autenticação global/SMTP sem avaliar configuração. Não coletar senha do usuário pelo chat.
- Camada HTTPS Kotlin com host fixo de dev, somente chave publishable, nunca service_role; HTTP não genérico, redirects bloqueados, limites, erros sanitizados; WebView permanece sem rede. Permissão INTERNET somente para transporte nativo, sem alterar outras permissões.
- Sessão no nativo, refresh token cifrado por chave Android Keystore AES-GCM; refresh serializado e rotação salvando novo token, expiração, falha de rede, logout local/remoto e limpeza de escopo. JWT antigo pode continuar válido até expirar após logout Auth; acesso revogado pela RLS é imediato. Testar relógio/expiração e recuperação end-to-end.
- Bridge allowlist por método, origem/frame/página mantidos; UI recebe somente estado de sessão, perfil e ambientes autorizados; nenhuma credencial/token/HTTP genérico. Limpar estado anterior antes de troca de ambiente/sessão; sem mistura de fixtures com dados reais. Renderizar estado vazio de finanças até P06, sem métricas inventadas.
- Testes Kotlin/JS, regressão HTTP dev e Codemagic JUnit/lint sem assemble. Só avançar P05 após o gate P04 completo.

## Evidências
PGlite PostgreSQL 17.5: 27/27 asserções P04 (Auth simulado), P03 regressão 59/59. Mesma suíte SQL executada no PostgreSQL 17.12 dev, transação rollback, zero fixtures. API HTTPS real: 27/27 verificações com três identidades sintéticas pré-confirmadas, perfis próprios, criação, convite, aceitação, isolamento, replay, cancelamento e logout; limpeza confirmada (usuários, perfis, ambientes, sessões, convites: 0). Não houve envio de e-mail nem criação de projeto. Advisors: INFO RLS enabled/no policy da tabela privada é intencional; WARN leaked password protection preexistente, não alterado.

## Reproduzir de forma controlada
`tools/test-p04-http.mjs /caminho/privado/fixture.json` é somente GestaMax-dev. Um operador autorizado provisiona três usuários sintéticos com email confirmado no padrão p04-UUID@example.invalid, sem profiles, com senha temporária comum e IDs UUID; fixture JSON (modo 0600) contém users (owner, convidado, terceiro), password e key publishable. Não versionar fixture. Script cria perfil/ambiente/convites, valida HTTP e logout; operador remove somente IDs sintéticos após qualquer resultado e confirma contadores zero. A execução registrada usou seed SQL restrito ao dev para evitar disparo de e-mail; não equivale ao fluxo de cadastro/recuperação. Para SQL isolado, ver [migrations](../supabase/migrations/README.md).
