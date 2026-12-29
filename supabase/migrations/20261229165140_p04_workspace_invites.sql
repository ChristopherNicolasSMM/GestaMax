-- P04: workspace creation and email-bound invitations (in-app inbox, no email delivery).
begin;
create table gestamax_private.workspace_invites (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  invited_email text not null check (char_length(invited_email) between 3 and 254 and invited_email=lower(btrim(invited_email))),
  invited_by uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now()+interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references public.profiles(id) on delete restrict,
  cancelled_at timestamptz,
  foreign key(workspace_id,invited_by) references public.members(workspace_id,id) on delete restrict,
  check ((accepted_at is null)=(accepted_by is null)),
  check (accepted_at is null or cancelled_at is null)
);
alter table gestamax_private.workspace_invites enable row level security;
revoke all on gestamax_private.workspace_invites from public,anon,authenticated,service_role;
create index workspace_invites_email_idx on gestamax_private.workspace_invites(invited_email,expires_at);
create index workspace_invites_workspace_idx on gestamax_private.workspace_invites(workspace_id,invited_by);
create index workspace_invites_accepted_by_idx on gestamax_private.workspace_invites(accepted_by);

-- Canonical email from Auth, not client-provided claims or editable metadata.
create function gestamax_private.verified_email() returns text
language sql stable security definer set search_path='' as $$
  select lower(btrim(u.email)) from auth.users u where u.id=(select auth.uid())
    and u.email_confirmed_at is not null and u.email is not null and gestamax_private.is_permanent_user()
$$;
create function gestamax_private.create_workspace(p_name text,p_kind text) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result uuid;
begin
  if gestamax_private.verified_email() is null or not exists(select 1 from public.profiles where id=actor) then
    raise exception 'PROFILE_REQUIRED' using errcode='42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 100
    or p_kind is null or p_kind not in ('personal','family','business','other') then
    raise exception 'INVALID_WORKSPACE' using errcode='22023';
  end if;
  insert into public.workspaces(name,kind) values (btrim(p_name),p_kind) returning id into result;
  insert into public.members(workspace_id,profile_id,role) values(result,actor,'owner');
  return result;
end $$;
create function gestamax_private.invite_member(p_workspace uuid,p_email text) returns uuid
language plpgsql security definer set search_path='' as $$
declare email_normal text:=lower(btrim(p_email)); result uuid; actor uuid;
begin
  if gestamax_private.verified_email() is null then raise exception 'AUTH_REQUIRED' using errcode='42501'; end if;
  -- Serialize creation, cancellation and acceptance in this workspace.
  perform 1 from public.workspaces where id=p_workspace and active for update;
  if not found or not gestamax_private.can_administer(p_workspace) then
    raise exception 'ACCESS_DENIED' using errcode='42501';
  end if;
  actor:=gestamax_private.active_member(p_workspace);
  if email_normal is null or char_length(email_normal) not between 3 and 254
    or email_normal !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    or email_normal=gestamax_private.verified_email() then raise exception 'INVALID_EMAIL' using errcode='22023'; end if;
  select id into result from gestamax_private.workspace_invites
    where workspace_id=p_workspace and invited_email=email_normal and accepted_at is null and cancelled_at is null and expires_at>now()
    order by created_at desc limit 1;
  if result is not null then return result; end if;
  if (select count(*) from gestamax_private.workspace_invites where workspace_id=p_workspace
      and accepted_at is null and cancelled_at is null and expires_at>now())>=20 then
    raise exception 'INVITE_LIMIT' using errcode='22023';
  end if;
  insert into gestamax_private.workspace_invites(workspace_id,invited_email,invited_by)
    values(p_workspace,email_normal,actor) returning id into result;
  return result;
end $$;
create function gestamax_private.my_invites() returns table(id uuid,workspace_name text,expires_at timestamptz)
language sql stable security definer set search_path='' as $$
  select i.id,w.name,i.expires_at from gestamax_private.workspace_invites i
  join public.workspaces w on w.id=i.workspace_id and w.active
  join public.members m on (m.workspace_id,m.id)=(i.workspace_id,i.invited_by)
  where i.invited_email=gestamax_private.verified_email() and i.expires_at>now()
    and i.accepted_at is null and i.cancelled_at is null
    and m.status='active' and m.role in ('owner','admin')
  order by i.created_at desc
$$;
create function gestamax_private.accept_invite(p_invite uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); email_normal text:=gestamax_private.verified_email();
  target uuid; item gestamax_private.workspace_invites%rowtype;
begin
  if email_normal is null or not exists(select 1 from public.profiles where id=actor) then
    raise exception 'PROFILE_REQUIRED' using errcode='42501';
  end if;
  select workspace_id into target from gestamax_private.workspace_invites where id=p_invite and invited_email=email_normal;
  perform 1 from public.workspaces where id=target and active for update;
  if not found then raise exception 'INVITE_UNAVAILABLE' using errcode='42501'; end if;
  select * into item from gestamax_private.workspace_invites where id=p_invite and invited_email=email_normal
    and expires_at>now() and accepted_at is null and cancelled_at is null for update;
  if not found or not exists(select 1 from public.members where workspace_id=target and id=item.invited_by
    and status='active' and role in ('owner','admin')) then raise exception 'INVITE_UNAVAILABLE' using errcode='42501'; end if;
  -- No promotion or reinstatement, even if a stale invite exists.
  if exists(select 1 from public.members where workspace_id=target and profile_id=actor) then
    raise exception 'MEMBERSHIP_EXISTS' using errcode='23505';
  end if;
  insert into public.members(workspace_id,profile_id,role) values(target,actor,'member');
  update gestamax_private.workspace_invites set accepted_at=now(),accepted_by=actor where id=p_invite;
  return target;
end $$;
create function gestamax_private.cancel_invite(p_workspace uuid,p_invite uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.workspaces where id=p_workspace and active for update;
  if not found or gestamax_private.verified_email() is null or not gestamax_private.can_administer(p_workspace) then
    raise exception 'ACCESS_DENIED' using errcode='42501';
  end if;
  update gestamax_private.workspace_invites set cancelled_at=now()
    where workspace_id=p_workspace and id=p_invite and accepted_at is null and cancelled_at is null;
  return found;
end $$;
-- API wrappers are invokers, privileged implementations remain in the non-exposed schema.
create function public.create_workspace(p_name text,p_kind text) returns uuid
language sql security invoker set search_path='' as $$select gestamax_private.create_workspace(p_name,p_kind)$$;
create function public.invite_member(p_workspace uuid,p_email text) returns uuid
language sql security invoker set search_path='' as $$select gestamax_private.invite_member(p_workspace,p_email)$$;
create function public.my_invites() returns table(id uuid,workspace_name text,expires_at timestamptz)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.my_invites()$$;
create function public.accept_invite(p_invite uuid) returns uuid
language sql security invoker set search_path='' as $$select gestamax_private.accept_invite(p_invite)$$;
create function public.cancel_invite(p_workspace uuid,p_invite uuid) returns boolean
language sql security invoker set search_path='' as $$select gestamax_private.cancel_invite(p_workspace,p_invite)$$;
revoke all on function gestamax_private.verified_email(),gestamax_private.create_workspace(text,text),
gestamax_private.invite_member(uuid,text),gestamax_private.my_invites(),gestamax_private.accept_invite(uuid),
gestamax_private.cancel_invite(uuid,uuid),public.create_workspace(text,text),public.invite_member(uuid,text),
public.my_invites(),public.accept_invite(uuid),public.cancel_invite(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.create_workspace(text,text),gestamax_private.invite_member(uuid,text),
gestamax_private.my_invites(),gestamax_private.accept_invite(uuid),gestamax_private.cancel_invite(uuid,uuid),
public.create_workspace(text,text),public.invite_member(uuid,text),public.my_invites(),public.accept_invite(uuid),
public.cancel_invite(uuid,uuid) to authenticated;
commit;
