-- P03: Migration inicial de acesso. Aplicar somente em ambiente autorizado.
-- Relações financeiras e operações de administração ficam para P05/P06.
begin;
create schema gestamax_private;
revoke all on schema gestamax_private from public, anon, authenticated;
grant usage on schema gestamax_private to authenticated;
-- Schema privado não deve integrar os schemas expostos pela Data API.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  kind text not null check (kind in ('personal','family','business','other')),
  currency_code text not null default 'BRL' check (currency_code ~ '^[A-Z]{3}$'),
  timezone text not null default 'America/Sao_Paulo' check (char_length(timezone) between 1 and 100),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  role text not null check (role in ('owner','admin','member')),
  status text not null default 'active' check (status in ('active','revoked')),
  joined_at timestamptz not null default now(),
  unique (workspace_id,id),
  unique (workspace_id,profile_id)
);
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  active boolean not null default true,
  -- Alterar associação/estado invalida concessões do grupo até o titular aprovar a revisão.
  membership_revision bigint not null default 1 check (membership_revision > 0),
  created_at timestamptz not null default now(),
  unique (workspace_id,id),
  unique (workspace_id,name)
);
create table public.group_members (
  workspace_id uuid not null,
  group_id uuid not null,
  member_id uuid not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (workspace_id,group_id,member_id),
  foreign key (workspace_id,group_id) references public.groups(workspace_id,id) on delete restrict,
  foreign key (workspace_id,member_id) references public.members(workspace_id,id) on delete restrict
);
-- Identidade mínima de ACL, SEM nome, saldo ou instituição. P06 adicionará accounts com FK composta.
create table public.account_access_scopes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  holder_member_id uuid not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(workspace_id,id),
  unique(workspace_id,id,holder_member_id),
  foreign key(workspace_id,holder_member_id) references public.members(workspace_id,id) on delete restrict
);
create table public.account_user_grants (
  workspace_id uuid not null,
  account_id uuid not null,
  member_id uuid not null,
  granted_by_member_id uuid not null,
  can_read boolean not null default false,
  can_write boolean not null default false,
  can_comment boolean not null default false,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key(workspace_id,account_id,member_id),
  foreign key(workspace_id,account_id,granted_by_member_id)
    references public.account_access_scopes(workspace_id,id,holder_member_id) on delete restrict,
  foreign key(workspace_id,member_id) references public.members(workspace_id,id) on delete restrict,
  check(can_read or (not can_write and not can_comment)),
  check(revoked_at is null or revoked_at >= granted_at)
);
create table public.account_group_grants (
  workspace_id uuid not null,
  account_id uuid not null,
  group_id uuid not null,
  granted_by_member_id uuid not null,
  approved_membership_revision bigint not null check (approved_membership_revision > 0),
  can_read boolean not null default false,
  can_write boolean not null default false,
  can_comment boolean not null default false,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key(workspace_id,account_id,group_id),
  foreign key(workspace_id,account_id,granted_by_member_id)
    references public.account_access_scopes(workspace_id,id,holder_member_id) on delete restrict,
  foreign key(workspace_id,group_id) references public.groups(workspace_id,id) on delete restrict,
  check(can_read or (not can_write and not can_comment)),
  check(revoked_at is null or revoked_at >= granted_at)
);

-- Índices de FK e de procura por sujeito; PKs cobrem as procuras pelo recurso.
create index members_profile_idx on public.members(profile_id,workspace_id);
create index group_members_member_idx on public.group_members(workspace_id,member_id,group_id);
create index account_scopes_holder_idx on public.account_access_scopes(workspace_id,holder_member_id);
create index account_user_grants_member_idx on public.account_user_grants(workspace_id,member_id,account_id);
create index account_group_grants_group_idx on public.account_group_grants(workspace_id,group_id,account_id);

-- Impedir reativação silenciosa de identidade revogada ou alteração dos seus vínculos.
-- Reingresso com histórico será projetado na P05, não por reativação do mesmo membro.
create function gestamax_private.guard_member_identity() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id,new.workspace_id,new.profile_id) is distinct from (old.id,old.workspace_id,old.profile_id)
     or (old.status='revoked' and new.status<>'revoked') then
    raise exception 'Identidade de membro imutável ou revogada' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_member_identity before update on public.members
for each row execute function gestamax_private.guard_member_identity();

create function gestamax_private.guard_group_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.id,new.workspace_id) is distinct from (old.id,old.workspace_id) then
    raise exception 'Identidade de grupo imutável' using errcode='23514';
  end if;
  if new.active is distinct from old.active then
    new.membership_revision := old.membership_revision + 1;
  elsif new.membership_revision < old.membership_revision then
    raise exception 'Revisão de grupo não pode retroceder' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_group_revision before update on public.groups
for each row execute function gestamax_private.guard_group_revision();

create function gestamax_private.bump_group_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op='UPDATE' then
    if (new.workspace_id,new.group_id,new.member_id) is distinct from (old.workspace_id,old.group_id,old.member_id) then
      raise exception 'Associação de grupo imutável' using errcode='23514';
    end if;
    if new.active is not distinct from old.active then return new; end if;
  end if;
  if tg_op='DELETE' then
    update public.groups set membership_revision=membership_revision+1
      where workspace_id=old.workspace_id and id=old.group_id;
    return old;
  end if;
  update public.groups set membership_revision=membership_revision+1
    where workspace_id=new.workspace_id and id=new.group_id;
  return new;
end $$;
create trigger bump_group_revision after insert or update or delete on public.group_members
for each row execute function gestamax_private.bump_group_revision();

-- Não permitir aprovar uma revisão futura do grupo, nem trocar identidade de concessão.
-- A trava serializa com alterações de associação; uma mudança posterior invalida a revisão.
create function gestamax_private.guard_group_grant_revision() returns trigger
language plpgsql set search_path = '' as $$
declare actual_revision bigint;
begin
  if tg_op='UPDATE' then
    if (new.workspace_id,new.account_id,new.group_id,new.granted_by_member_id) is distinct from
      (old.workspace_id,old.account_id,old.group_id,old.granted_by_member_id) then
      raise exception 'Identidade de concessão de grupo imutável' using errcode='23514';
    end if;
    if new.approved_membership_revision=old.approved_membership_revision and
      (new.can_read,new.can_write,new.can_comment,new.revoked_at) is not distinct from
      (old.can_read,old.can_write,old.can_comment,old.revoked_at) then return new; end if;
    -- Revogar uma concessão obsoleta é permitido.
    if new.revoked_at is not null then return new; end if;
  end if;
  select membership_revision into actual_revision from public.groups
    where workspace_id=new.workspace_id and id=new.group_id and active for share;
  if actual_revision is null or new.approved_membership_revision<>actual_revision then
    raise exception 'Revisão de grupo não corresponde à associação atual' using errcode='23514';
  end if;
  return new;
end $$;
create trigger guard_group_grant_revision before insert or update on public.account_group_grants
for each row execute function gestamax_private.guard_group_grant_revision();

-- Invocadores normais nunca administram estas tabelas na P03.
-- Helpers privados SECURITY DEFINER são SOMENTE leitura, escopo do próprio auth.uid(),
-- sem SQL dinâmico, search_path vazio; resolvem ciclos RLS (members/groups/grants).
create function gestamax_private.is_permanent_user() returns boolean
language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and coalesce((auth.jwt()->>'is_anonymous')='true',false)=false
$$;
create function gestamax_private.active_member(p_workspace uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m join public.workspaces w on w.id=m.workspace_id
  where m.workspace_id=p_workspace and m.profile_id=(select auth.uid())
    and m.status='active' and w.active and gestamax_private.is_permanent_user()
$$;
create function gestamax_private.can_administer(p_workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.members m
    where m.workspace_id=p_workspace and m.id=gestamax_private.active_member(p_workspace)
      and m.role in ('owner','admin'))
$$;
create function gestamax_private.in_group(p_workspace uuid,p_group uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.group_members gm
    join public.groups g on (g.workspace_id,g.id)=(gm.workspace_id,gm.group_id)
    where gm.workspace_id=p_workspace and gm.group_id=p_group and gm.active and g.active
      and gm.member_id=gestamax_private.active_member(p_workspace))
$$;
create function gestamax_private.is_holder(p_workspace uuid,p_account uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.account_access_scopes a
    where a.workspace_id=p_workspace and a.id=p_account and a.active
      and a.holder_member_id=gestamax_private.active_member(p_workspace))
$$;
create function gestamax_private.has_account_permission(p_workspace uuid,p_account uuid,p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  -- A titularidade dá acesso apenas ao titular ativo; administrador não é titular por cargo.
  with actor as (select gestamax_private.active_member(p_workspace) as id)
  select coalesce(p_permission in ('read','write','comment'),false) and exists (
    select 1 from public.account_access_scopes a cross join actor
    where a.workspace_id=p_workspace and a.id=p_account and a.active and actor.id is not null
      and exists(select 1 from public.members holder where (holder.workspace_id,holder.id)=(a.workspace_id,a.holder_member_id) and holder.status='active')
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
      )
  )
$$;
-- Não permitir execução de funções privadas por PUBLIC/anon, inclusive triggers.
revoke all on all functions in schema gestamax_private from public, anon, authenticated;
grant execute on function gestamax_private.is_permanent_user(),gestamax_private.active_member(uuid),
  gestamax_private.can_administer(uuid),gestamax_private.in_group(uuid,uuid),
  gestamax_private.is_holder(uuid,uuid),gestamax_private.has_account_permission(uuid,uuid,text) to authenticated;

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.members enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.account_access_scopes enable row level security;
alter table public.account_user_grants enable row level security;
alter table public.account_group_grants enable row level security;
-- Revogar grants automáticos; service_role é exclusivamente do backend controlado.
revoke all on table public.profiles,public.workspaces,public.members,public.groups,public.group_members,
  public.account_access_scopes,public.account_user_grants,public.account_group_grants from public,anon,authenticated,service_role;
grant select on table public.profiles,public.workspaces,public.members,public.groups,public.group_members,
  public.account_access_scopes,public.account_user_grants,public.account_group_grants to authenticated;
grant insert(id,display_name),update(display_name) on public.profiles to authenticated;
grant select,insert,update on table public.profiles,public.workspaces,public.members,public.groups,public.group_members,
  public.account_access_scopes,public.account_user_grants,public.account_group_grants to service_role;

create policy profiles_own_select on public.profiles for select to authenticated
using (id=(select auth.uid()) and (select gestamax_private.is_permanent_user()));
create policy profiles_own_insert on public.profiles for insert to authenticated
with check (id=(select auth.uid()) and (select gestamax_private.is_permanent_user()));
create policy profiles_own_update on public.profiles for update to authenticated
using (id=(select auth.uid()) and (select gestamax_private.is_permanent_user()))
with check (id=(select auth.uid()) and (select gestamax_private.is_permanent_user()));
create policy workspaces_member_select on public.workspaces for select to authenticated
using (gestamax_private.active_member(id) is not null);
create policy members_self_or_admin_select on public.members for select to authenticated
using (id=gestamax_private.active_member(workspace_id) or gestamax_private.can_administer(workspace_id));
create policy groups_member_or_admin_select on public.groups for select to authenticated
using (gestamax_private.in_group(workspace_id,id) or gestamax_private.can_administer(workspace_id));
create policy group_members_self_or_admin_select on public.group_members for select to authenticated
using ((member_id=gestamax_private.active_member(workspace_id) and active
  and gestamax_private.in_group(workspace_id,group_id)) or gestamax_private.can_administer(workspace_id));
create policy scopes_read_select on public.account_access_scopes for select to authenticated
using (gestamax_private.has_account_permission(workspace_id,id,'read'));
create policy user_grants_visible_select on public.account_user_grants for select to authenticated
using (gestamax_private.is_holder(workspace_id,account_id)
  or (member_id=gestamax_private.active_member(workspace_id) and revoked_at is null and can_read
    and gestamax_private.has_account_permission(workspace_id,account_id,'read')));
create policy group_grants_visible_select on public.account_group_grants for select to authenticated
using (gestamax_private.is_holder(workspace_id,account_id)
  or (revoked_at is null and can_read and gestamax_private.in_group(workspace_id,group_id)
    and gestamax_private.has_account_permission(workspace_id,account_id,'read')
    and exists (select 1 from public.groups g where (g.workspace_id,g.id)=
      (account_group_grants.workspace_id,account_group_grants.group_id)
      and g.active and g.membership_revision=account_group_grants.approved_membership_revision)));
-- Não há políticas de escrita em ACL/contas. RPCs validados, convites e auditoria chegarão P04/P05.
commit;
