-- P05: approved for GestaMax-dev only; outstanding P04 homologation is not waived.
begin;
create table gestamax_private.access_audit (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id),
  actor_member_id uuid not null,
  action text not null,
  subject_id uuid not null,
  account_id uuid,
  details jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default clock_timestamp(),
  foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id),
  foreign key(workspace_id,account_id) references public.account_access_scopes(workspace_id,id)
);
alter table gestamax_private.access_audit enable row level security;
revoke all on table gestamax_private.access_audit from public, anon, authenticated, service_role;
create index access_audit_workspace_idx on gestamax_private.access_audit(workspace_id,id);
create index access_audit_actor_idx on gestamax_private.access_audit(workspace_id,actor_member_id);
create index access_audit_account_idx on gestamax_private.access_audit(workspace_id,account_id);

-- Explicit action dispatch; no dynamic SQL. Workspace lock serializes ACL, role and group changes.
create function gestamax_private.manage_access(
 p_workspace uuid,p_action text,p_subject uuid,p_account uuid,p_member uuid,
 p_name text,p_role text,p_active boolean,p_read boolean,p_write boolean,p_comment boolean,p_revision bigint
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; actor_role text; target_role text; result uuid:=p_subject; revision bigint;
 detail jsonb:='{}'::jsonb; audit_account uuid;
begin
 if gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 perform 1 from public.workspaces where id=p_workspace and active for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 select role into actor_role from public.members where workspace_id=p_workspace and id=actor;
 if p_action in ('member_role','member_revoke','group_create','group_state','group_member') then
   if actor_role not in ('owner','admin') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   case p_action
   when 'member_role','member_revoke' then
     select role into target_role from public.members where workspace_id=p_workspace and id=p_subject and status='active';
     if target_role is null or target_role='owner' or actor=p_subject
        or (actor_role='admin' and (target_role<>'member' or p_action='member_role')) then
       raise exception 'ACCESS_DENIED' using errcode='42501';
     end if;
     if p_action='member_role' then
       if p_role is null or p_role not in ('admin','member') then raise exception 'INVALID_ROLE' using errcode='22023'; end if;
       update public.members set role=p_role where workspace_id=p_workspace and id=p_subject;
       detail:=jsonb_build_object('old_role',target_role,'role',p_role);
     else
       if exists(select 1 from public.account_access_scopes where workspace_id=p_workspace and holder_member_id=p_subject and active) then
         raise exception 'HOLDER_TRANSFER_REQUIRED' using errcode='23514';
       end if;
       update public.members set status='revoked' where workspace_id=p_workspace and id=p_subject;
       update public.group_members set active=false where workspace_id=p_workspace and member_id=p_subject and active;
     end if;
   when 'group_create' then
     if p_name is null or char_length(btrim(p_name)) not between 1 and 100 then raise exception 'INVALID_GROUP' using errcode='22023'; end if;
     insert into public.groups(workspace_id,name) values(p_workspace,btrim(p_name)) returning id into result;
   when 'group_state' then
     if p_active is null then raise exception 'INVALID_STATE' using errcode='22023'; end if;
     update public.groups set active=p_active where workspace_id=p_workspace and id=p_subject;
     if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
     detail:=jsonb_build_object('active',p_active);
   when 'group_member' then
     if p_active is null then raise exception 'INVALID_STATE' using errcode='22023'; end if;
     if not exists(select 1 from public.groups where workspace_id=p_workspace and id=p_subject and active)
        or not exists(select 1 from public.members where workspace_id=p_workspace and id=p_member and status='active') then
       raise exception 'ACCESS_DENIED' using errcode='42501';
     end if;
     insert into public.group_members(workspace_id,group_id,member_id,active)
       values(p_workspace,p_subject,p_member,p_active)
       on conflict(workspace_id,group_id,member_id) do update set active=excluded.active;
     detail:=jsonb_build_object('member_id',p_member,'active',p_active);
   end case;
 elsif p_action in ('grant_user','revoke_user','grant_group','revoke_group') then
   if not gestamax_private.is_holder(p_workspace,p_account) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   audit_account:=p_account;
   if p_action in ('grant_user','grant_group') then
     if p_read is distinct from true or p_write is null or p_comment is null then raise exception 'INVALID_PERMISSION' using errcode='22023'; end if;
     detail:=jsonb_build_object('read',p_read,'write',p_write,'comment',p_comment);
   end if;
   case p_action
   when 'grant_user' then
     if not exists(select 1 from public.members where workspace_id=p_workspace and id=p_subject and status='active') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
     insert into public.account_user_grants(workspace_id,account_id,member_id,granted_by_member_id,can_read,can_write,can_comment)
       values(p_workspace,p_account,p_subject,actor,p_read,p_write,p_comment)
       on conflict(workspace_id,account_id,member_id) do update set can_read=excluded.can_read,can_write=excluded.can_write,can_comment=excluded.can_comment,granted_at=clock_timestamp(),revoked_at=null;
   when 'revoke_user' then
     update public.account_user_grants set revoked_at=clock_timestamp() where workspace_id=p_workspace and account_id=p_account and member_id=p_subject and revoked_at is null;
     if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   when 'grant_group' then
     select membership_revision into revision from public.groups where workspace_id=p_workspace and id=p_subject and active;
     if revision is null or p_revision is distinct from revision then raise exception 'STALE_GROUP_REVISION' using errcode='23514'; end if;
     insert into public.account_group_grants(workspace_id,account_id,group_id,granted_by_member_id,approved_membership_revision,can_read,can_write,can_comment)
       values(p_workspace,p_account,p_subject,actor,revision,p_read,p_write,p_comment)
       on conflict(workspace_id,account_id,group_id) do update set approved_membership_revision=excluded.approved_membership_revision,can_read=excluded.can_read,can_write=excluded.can_write,can_comment=excluded.can_comment,granted_at=clock_timestamp(),revoked_at=null;
     detail:=detail||jsonb_build_object('revision',revision);
   when 'revoke_group' then
     update public.account_group_grants set revoked_at=clock_timestamp() where workspace_id=p_workspace and account_id=p_account and group_id=p_subject and revoked_at is null;
     if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   end case;
 else raise exception 'INVALID_ACTION' using errcode='22023';
 end if;
 insert into gestamax_private.access_audit(workspace_id,actor_member_id,action,subject_id,account_id,details)
 values(p_workspace,actor,p_action,result,audit_account,detail);
 return result;
end $$;
create function public.manage_access(
 p_workspace uuid,p_action text,p_subject uuid default null,p_account uuid default null,p_member uuid default null,
 p_name text default null,p_role text default null,p_active boolean default null,
 p_read boolean default null,p_write boolean default null,p_comment boolean default null,p_revision bigint default null
) returns uuid language sql security invoker set search_path='' as $$
 select gestamax_private.manage_access(p_workspace,p_action,p_subject,p_account,p_member,p_name,p_role,p_active,p_read,p_write,p_comment,p_revision)
$$;
create function gestamax_private.read_access_audit(p_workspace uuid,p_before bigint,p_limit integer)
returns table(id bigint,workspace_id uuid,actor_member_id uuid,action text,subject_id uuid,account_id uuid,details jsonb,occurred_at timestamptz) language sql stable security definer set search_path='' as $$
 select a.* from gestamax_private.access_audit a
 where a.workspace_id=p_workspace and gestamax_private.verified_email() is not null
   and (p_before is null or a.id<p_before)
   and ((a.account_id is null and gestamax_private.can_administer(p_workspace))
      or (a.account_id is not null and gestamax_private.is_holder(p_workspace,a.account_id)))
 order by a.id desc limit greatest(1,least(coalesce(p_limit,50),100))
$$;
create function public.read_access_audit(p_workspace uuid,p_before bigint default null,p_limit integer default 50)
returns table(id bigint,workspace_id uuid,actor_member_id uuid,action text,subject_id uuid,account_id uuid,details jsonb,occurred_at timestamptz) language sql stable security invoker set search_path='' as $$
 select * from gestamax_private.read_access_audit(p_workspace,p_before,p_limit)
$$;
revoke all on function gestamax_private.manage_access(uuid,text,uuid,uuid,uuid,text,text,boolean,boolean,boolean,boolean,bigint),
 public.manage_access(uuid,text,uuid,uuid,uuid,text,text,boolean,boolean,boolean,boolean,bigint),
 gestamax_private.read_access_audit(uuid,bigint,integer),public.read_access_audit(uuid,bigint,integer)
 from public,anon,authenticated,service_role;
grant execute on function gestamax_private.manage_access(uuid,text,uuid,uuid,uuid,text,text,boolean,boolean,boolean,boolean,bigint),
 public.manage_access(uuid,text,uuid,uuid,uuid,text,text,boolean,boolean,boolean,boolean,bigint),
 gestamax_private.read_access_audit(uuid,bigint,integer),public.read_access_audit(uuid,bigint,integer) to authenticated;
-- Listagens mínimas para a interface futura; nenhum e-mail de membros.
create function gestamax_private.admin_roster(p_workspace uuid,p_after uuid,p_limit integer)
returns table(member_id uuid,display_name text,member_role text,member_status text)
language sql stable security definer set search_path='' as $$
 select m.id,p.display_name,m.role,m.status
 from public.members m join public.profiles p on p.id=m.profile_id
 where m.workspace_id=p_workspace and gestamax_private.verified_email() is not null
   and gestamax_private.can_administer(p_workspace)
   and (p_after is null or m.id>p_after)
 order by m.id limit greatest(1,least(coalesce(p_limit,50),100))
$$;
create function public.admin_roster(p_workspace uuid,p_after uuid default null,p_limit integer default 50)
returns table(member_id uuid,display_name text,member_role text,member_status text)
language sql stable security invoker set search_path='' as $$
 select * from gestamax_private.admin_roster(p_workspace,p_after,p_limit)
$$;
-- Apenas convites ainda acionáveis; o e-mail é necessário para identificar o convite.
create function gestamax_private.admin_pending_invites(p_workspace uuid,p_after uuid,p_limit integer)
returns table(invite_id uuid,invited_email text,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
 select i.id,i.invited_email,i.expires_at from gestamax_private.workspace_invites i
 where i.workspace_id=p_workspace and gestamax_private.verified_email() is not null
   and gestamax_private.can_administer(p_workspace) and i.accepted_at is null
   and i.cancelled_at is null and i.expires_at>now() and (p_after is null or i.id>p_after)
 order by i.id limit greatest(1,least(coalesce(p_limit,50),100))
$$;
create function public.admin_pending_invites(p_workspace uuid,p_after uuid default null,p_limit integer default 50)
returns table(invite_id uuid,invited_email text,expires_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select * from gestamax_private.admin_pending_invites(p_workspace,p_after,p_limit)
$$;
-- Somente titular pode consultar alvos ativos de concessão: nomes mínimos, sem perfil/e-mail.
create function gestamax_private.grant_targets(p_workspace uuid,p_account uuid,p_kind text,p_after uuid,p_limit integer)
returns table(subject_id uuid,display_name text,group_revision bigint)
language sql stable security definer set search_path='' as $$
 select t.id,t.name,t.revision from (
   select m.id,p.display_name as name,null::bigint as revision
   from public.members m join public.profiles p on p.id=m.profile_id
   where p_kind='member' and m.workspace_id=p_workspace and m.status='active'
   union all
   select g.id,g.name,g.membership_revision from public.groups g
   where p_kind='group' and g.workspace_id=p_workspace and g.active
 ) t
 where gestamax_private.verified_email() is not null and gestamax_private.is_holder(p_workspace,p_account)
   and (p_after is null or t.id>p_after)
 order by t.id limit greatest(1,least(coalesce(p_limit,50),100))
$$;
create function public.grant_targets(p_workspace uuid,p_account uuid,p_kind text,p_after uuid default null,p_limit integer default 50)
returns table(subject_id uuid,display_name text,group_revision bigint)
language sql stable security invoker set search_path='' as $$
 select * from gestamax_private.grant_targets(p_workspace,p_account,p_kind,p_after,p_limit)
$$;
-- Sem consultar outro usuário: funções P03 são a fonte dos direitos efetivos.
create function public.my_account_permissions(p_workspace uuid,p_account uuid)
returns table(can_read boolean,can_write boolean,can_comment boolean,is_holder boolean,is_admin boolean)
language sql stable security invoker set search_path='' as $$
 select true,gestamax_private.has_account_permission(p_workspace,p_account,'write'),
   gestamax_private.has_account_permission(p_workspace,p_account,'comment'),
   gestamax_private.is_holder(p_workspace,p_account),gestamax_private.can_administer(p_workspace)
 where gestamax_private.has_account_permission(p_workspace,p_account,'read')
$$;
revoke all on function gestamax_private.admin_roster(uuid,uuid,integer),public.admin_roster(uuid,uuid,integer),
 gestamax_private.admin_pending_invites(uuid,uuid,integer),public.admin_pending_invites(uuid,uuid,integer),
 gestamax_private.grant_targets(uuid,uuid,text,uuid,integer),public.grant_targets(uuid,uuid,text,uuid,integer),
 public.my_account_permissions(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.admin_roster(uuid,uuid,integer),public.admin_roster(uuid,uuid,integer),
 gestamax_private.admin_pending_invites(uuid,uuid,integer),public.admin_pending_invites(uuid,uuid,integer),
 gestamax_private.grant_targets(uuid,uuid,text,uuid,integer),public.grant_targets(uuid,uuid,text,uuid,integer),
 public.my_account_permissions(uuid,uuid) to authenticated;
commit;
