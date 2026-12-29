begin;
-- Índices de cobertura para as FKs compostas indicadas pelo advisor.
create index account_user_grants_holder_fk_idx on public.account_user_grants(workspace_id,account_id,granted_by_member_id);
create index account_group_grants_holder_fk_idx on public.account_group_grants(workspace_id,account_id,granted_by_member_id);
commit;
