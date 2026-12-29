begin;
create or replace function gestamax_private.has_account_permission(p_workspace uuid,p_account uuid,p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  -- D01: owner/admin ativos podem ler os escopos do próprio ambiente, sem escrita/comentário implícitos.
  with actor as (select gestamax_private.active_member(p_workspace) as id)
  select coalesce(p_permission in ('read','write','comment'),false) and exists (
    select 1 from public.account_access_scopes a cross join actor
    where a.workspace_id=p_workspace and a.id=p_account and a.active and actor.id is not null
      and ((p_permission='read' and gestamax_private.can_administer(p_workspace))
      or (exists(select 1 from public.members holder where (holder.workspace_id,holder.id)=(a.workspace_id,a.holder_member_id) and holder.status='active')
      and (a.holder_member_id=actor.id
        or exists(select 1 from public.account_user_grants u
          where (u.workspace_id,u.account_id)=(a.workspace_id,a.id) and u.member_id=actor.id
            and u.revoked_at is null and u.can_read
            and case p_permission when 'read' then true when 'write' then u.can_write when 'comment' then u.can_comment else false end)
        or exists(select 1 from public.account_group_grants gg
          join public.groups g on (g.workspace_id,g.id)=(gg.workspace_id,gg.group_id)
          join public.group_members gm on (gm.workspace_id,gm.group_id)=(g.workspace_id,g.id)
          where (gg.workspace_id,gg.account_id)=(a.workspace_id,a.id) and gm.member_id=actor.id
            and g.active and gm.active and gg.revoked_at is null
            and gg.approved_membership_revision=g.membership_revision and gg.can_read
            and case p_permission when 'read' then true when 'write' then gg.can_write when 'comment' then gg.can_comment else false end)
      )))
  )
$$;
commit;
