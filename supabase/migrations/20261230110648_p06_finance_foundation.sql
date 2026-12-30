-- P06: fundação financeira BRL; aplicar exclusivamente ao GestaMax-dev.
begin;
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- A identidade de ACL P03 é a identidade da conta. Escopos antigos sem conta
-- não são convertidos em dados financeiros nem recebem saldo fictício.
create table public.accounts (
  id uuid primary key,
  workspace_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  institution text not null default '' check (char_length(institution)<=100),
  kind text not null check (kind in ('checking','digital','savings','investment','cash','personal','business','other','credit_card')),
  currency_code text not null default 'BRL' check (currency_code='BRL'),
  opening_cents bigint not null check(opening_cents between -9007199254740991 and 9007199254740991),
  opening_date date not null check(opening_date between date '1900-01-01' and date '9999-12-31'),
  note text not null default '' check(char_length(note)<=254),
  archived_at timestamptz,
  revision bigint not null default 1 check(revision>0),
  created_at timestamptz not null default now(),
  unique(workspace_id,id),
  foreign key(workspace_id,id) references public.account_access_scopes(workspace_id,id) on delete restrict,
  check(kind<>'credit_card' or opening_cents=0)
);
-- Configuração de cartão (não é dinheiro disponível). Faturas e parcelas terão
-- datas civis explícitas e movimentos operacionais em fases dependentes.
create table public.credit_cards (
  account_id uuid primary key,
  workspace_id uuid not null,
  closing_day smallint not null check(closing_day between 1 and 31),
  due_day smallint not null check(due_day between 1 and 31),
  credit_limit_cents bigint check(credit_limit_cents between 0 and 9007199254740991),
  unique(workspace_id,account_id),
  foreign key(workspace_id,account_id) references public.accounts(workspace_id,id) on delete restrict
);
create table public.card_invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  card_id uuid not null,
  closing_date date not null,
  due_date date not null check(due_date>closing_date),
  unique(workspace_id,id),unique(workspace_id,card_id,closing_date),
  foreign key(workspace_id,card_id) references public.credit_cards(workspace_id,account_id) on delete restrict
);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete restrict,
  parent_id uuid,
  direction text not null check(direction in ('income','expense')),
  created_at timestamptz not null default now(),
  unique(workspace_id,id),
  unique(workspace_id,id,direction),
  foreign key(workspace_id,parent_id,direction) references public.categories(workspace_id,id,direction) on delete restrict,
  check(parent_id is null or parent_id<>id)
);
create index categories_parent_idx on public.categories(workspace_id,parent_id,direction);
create table public.category_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  category_id uuid not null,
  direction text not null check(direction in ('income','expense')),
  name text not null check(char_length(btrim(name)) between 1 and 100),
  description text not null default '' check(char_length(description)<=254),
  dre_bucket text not null,
  valid_from date not null check(valid_from between date '1900-01-01' and date '9999-12-31'),
  valid_until date check(valid_until>valid_from and valid_until<=date '9999-12-31'),
  enabled boolean not null default true,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique(workspace_id,id),
  foreign key(workspace_id,category_id,direction) references public.categories(workspace_id,id,direction) on delete restrict,
  foreign key(workspace_id,created_by) references public.members(workspace_id,id) on delete restrict,
  check((direction='income' and dre_bucket='revenue') or (direction='expense' and dre_bucket in ('fixed_expense','variable_expense','financial_expense','other_expense'))),
  exclude using gist (category_id extensions.gist_uuid_ops with =, daterange(valid_from,valid_until,'[)') with &&)
);
create index category_versions_workspace_idx on public.category_versions(workspace_id,category_id,valid_from desc);
create index category_versions_actor_idx on public.category_versions(workspace_id,created_by);
-- Auditoria sem payload financeiro sensível em superfícies P05. Mesma transação.
create table gestamax_private.finance_audit (
 id bigint generated always as identity primary key,
 workspace_id uuid not null references public.workspaces(id),
 actor_member_id uuid not null,
 account_id uuid,
 category_id uuid,
 action text not null,
 occurred_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id),
 foreign key(workspace_id,account_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,category_id) references public.categories(workspace_id,id),
 check((account_id is null)<>(category_id is null))
);
create index finance_audit_actor_idx on gestamax_private.finance_audit(workspace_id,actor_member_id);
create index finance_audit_account_idx on gestamax_private.finance_audit(workspace_id,account_id);
create index finance_audit_category_idx on gestamax_private.finance_audit(workspace_id,category_id);

alter table public.accounts enable row level security;
alter table public.credit_cards enable row level security;
alter table public.card_invoices enable row level security;
alter table public.categories enable row level security;
alter table public.category_versions enable row level security;
alter table gestamax_private.finance_audit enable row level security;
revoke all on public.accounts,public.credit_cards,public.card_invoices,public.categories,public.category_versions,gestamax_private.finance_audit from public,anon,authenticated,service_role;
grant select on public.accounts,public.credit_cards,public.card_invoices,public.categories,public.category_versions to authenticated;
create policy accounts_read on public.accounts for select to authenticated
 using(gestamax_private.has_account_permission(workspace_id,id,'read'));
create policy credit_cards_read on public.credit_cards for select to authenticated
 using(gestamax_private.has_account_permission(workspace_id,account_id,'read'));
create policy card_invoices_read on public.card_invoices for select to authenticated
 using(gestamax_private.has_account_permission(workspace_id,card_id,'read'));
create policy categories_read on public.categories for select to authenticated
 using(gestamax_private.active_member(workspace_id) is not null);
create policy versions_read on public.category_versions for select to authenticated
 using(gestamax_private.active_member(workspace_id) is not null);

-- Impedir mudança de identidade, moeda, tipo e saldo/data-base por update.
-- Ajuste financeiro futuro será operação distinta, não sobrescrita do saldo.
create function gestamax_private.guard_account_base() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.id,new.workspace_id,new.kind,new.currency_code,new.opening_cents,new.opening_date)
 is distinct from (old.id,old.workspace_id,old.kind,old.currency_code,old.opening_cents,old.opening_date)
 then raise exception 'IMMUTABLE_ACCOUNT_BASE' using errcode='23514'; end if;
 return new;
end $$;
create trigger account_base_guard before update on public.accounts for each row execute function gestamax_private.guard_account_base();

-- A trava do workspace é a mesma utilizada por P05, impedindo corrida
-- com revogação/alteração de cargo durante operação financeira.
create function gestamax_private.create_financial_account(
 p_workspace uuid,p_holder uuid,p_name text,p_kind text,p_opening_cents bigint,p_opening_date date,
 p_institution text,p_note text,p_closing_day integer,p_due_day integer,p_limit_cents bigint
) returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; result uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 if not found or gestamax_private.verified_email() is null or not gestamax_private.can_administer(p_workspace) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 if not exists(select 1 from public.members where workspace_id=p_workspace and id=p_holder and status='active') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if p_kind='credit_card' then
  if p_opening_cents is distinct from 0 or p_closing_day is null or p_due_day is null then raise exception 'INVALID_CARD' using errcode='22023'; end if;
 elsif p_closing_day is not null or p_due_day is not null or p_limit_cents is not null then raise exception 'INVALID_CARD' using errcode='22023'; end if;
 insert into public.account_access_scopes(workspace_id,holder_member_id) values(p_workspace,p_holder) returning id into result;
 insert into public.accounts(id,workspace_id,name,kind,opening_cents,opening_date,institution,note)
 values(result,p_workspace,btrim(p_name),p_kind,p_opening_cents,p_opening_date,coalesce(btrim(p_institution),''),coalesce(p_note,''));
 if p_kind='credit_card' then insert into public.credit_cards(workspace_id,account_id,closing_day,due_day,credit_limit_cents)
 values(p_workspace,result,p_closing_day,p_due_day,p_limit_cents); end if;
 insert into gestamax_private.finance_audit(workspace_id,actor_member_id,account_id,action) values(p_workspace,actor,result,'account_create');
 return result;
end $$;
create function gestamax_private.update_financial_account(p_workspace uuid,p_account uuid,p_revision bigint,p_name text,p_institution text,p_note text,p_archived boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; updated uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active for update;
 if not found or gestamax_private.verified_email() is null or not gestamax_private.is_holder(p_workspace,p_account) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 -- Arquivamento é estado financeiro: não desliga ACL nem apaga a história.
 if p_archived is null then raise exception 'INVALID_STATE' using errcode='22023'; end if;
 update public.accounts set name=btrim(p_name),institution=coalesce(btrim(p_institution),''),note=coalesce(p_note,''),
 archived_at=case when p_archived then coalesce(archived_at,clock_timestamp()) else null end,revision=revision+1
 where workspace_id=p_workspace and id=p_account and revision=p_revision returning id into updated;
 if not found then raise exception 'STALE_ACCOUNT' using errcode='23514'; end if;
 insert into gestamax_private.finance_audit(workspace_id,actor_member_id,account_id,action) values(p_workspace,actor,updated,'account_update');
 return updated;
end $$;
create function gestamax_private.create_category(p_workspace uuid,p_parent uuid,p_direction text,p_name text,p_description text,p_bucket text,p_from date)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; result uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active for update;
 if not found or gestamax_private.verified_email() is null or not gestamax_private.can_administer(p_workspace) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 if p_parent is not null and not exists(select 1 from public.category_versions where workspace_id=p_workspace and category_id=p_parent and direction=p_direction and enabled and valid_from<=p_from and (valid_until is null or valid_until>p_from)) then raise exception 'INVALID_PARENT' using errcode='22023'; end if;
 insert into public.categories(workspace_id,parent_id,direction) values(p_workspace,p_parent,p_direction) returning id into result;
 insert into public.category_versions(workspace_id,category_id,direction,name,description,dre_bucket,valid_from,created_by)
 values(p_workspace,result,p_direction,btrim(p_name),coalesce(p_description,''),p_bucket,p_from,actor);
 insert into gestamax_private.finance_audit(workspace_id,actor_member_id,category_id,action) values(p_workspace,actor,result,'category_create');
 return result;
end $$;
create function gestamax_private.version_category(p_workspace uuid,p_category uuid,p_previous uuid,p_name text,p_description text,p_bucket text,p_from date,p_enabled boolean)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; previous public.category_versions%rowtype; result uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active for update;
 if not found or gestamax_private.verified_email() is null or not gestamax_private.can_administer(p_workspace) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 select * into previous from public.category_versions where workspace_id=p_workspace and category_id=p_category and id=p_previous and valid_until is null for update;
 if not found or p_from is null or p_from<=previous.valid_from or p_enabled is null then raise exception 'STALE_OR_INVALID_VERSION' using errcode='23514'; end if;
 update public.category_versions set valid_until=p_from where id=previous.id;
 insert into public.category_versions(workspace_id,category_id,direction,name,description,dre_bucket,valid_from,enabled,created_by)
 values(p_workspace,p_category,previous.direction,btrim(p_name),coalesce(p_description,''),p_bucket,p_from,p_enabled,actor) returning id into result;
 insert into gestamax_private.finance_audit(workspace_id,actor_member_id,category_id,action) values(p_workspace,actor,p_category,'category_version');
 return result;
end $$;
-- Seleção por competência: versão desativada não serve para um novo lançamento.
create function public.category_for_competence(p_workspace uuid,p_category uuid,p_competence date) returns uuid
language sql stable security invoker set search_path='' as $$
 select id from public.category_versions where workspace_id=p_workspace and category_id=p_category and enabled
 and valid_from<=p_competence and (valid_until is null or valid_until>p_competence)
$$;
create function public.create_financial_account(p_workspace uuid,p_holder uuid,p_name text,p_kind text,p_opening_cents bigint,p_opening_date date,p_institution text default '',p_note text default '',p_closing_day integer default null,p_due_day integer default null,p_limit_cents bigint default null)
returns uuid language sql security invoker set search_path='' as $$ select gestamax_private.create_financial_account(p_workspace,p_holder,p_name,p_kind,p_opening_cents,p_opening_date,p_institution,p_note,p_closing_day,p_due_day,p_limit_cents) $$;
create function public.update_financial_account(p_workspace uuid,p_account uuid,p_revision bigint,p_name text,p_institution text,p_note text,p_archived boolean)
returns uuid language sql security invoker set search_path='' as $$ select gestamax_private.update_financial_account(p_workspace,p_account,p_revision,p_name,p_institution,p_note,p_archived) $$;
create function public.create_category(p_workspace uuid,p_parent uuid,p_direction text,p_name text,p_description text,p_bucket text,p_from date)
returns uuid language sql security invoker set search_path='' as $$ select gestamax_private.create_category(p_workspace,p_parent,p_direction,p_name,p_description,p_bucket,p_from) $$;
create function public.version_category(p_workspace uuid,p_category uuid,p_previous uuid,p_name text,p_description text,p_bucket text,p_from date,p_enabled boolean)
returns uuid language sql security invoker set search_path='' as $$ select gestamax_private.version_category(p_workspace,p_category,p_previous,p_name,p_description,p_bucket,p_from,p_enabled) $$;
revoke all on function gestamax_private.guard_account_base() from public,anon,authenticated,service_role;
revoke all on function gestamax_private.create_financial_account(uuid,uuid,text,text,bigint,date,text,text,integer,integer,bigint),
gestamax_private.update_financial_account(uuid,uuid,bigint,text,text,text,boolean),gestamax_private.create_category(uuid,uuid,text,text,text,text,date),
gestamax_private.version_category(uuid,uuid,uuid,text,text,text,date,boolean),
public.create_financial_account(uuid,uuid,text,text,bigint,date,text,text,integer,integer,bigint),public.update_financial_account(uuid,uuid,bigint,text,text,text,boolean),
public.create_category(uuid,uuid,text,text,text,text,date),public.version_category(uuid,uuid,uuid,text,text,text,date,boolean),public.category_for_competence(uuid,uuid,date)
from public,anon,authenticated,service_role;
grant execute on function gestamax_private.create_financial_account(uuid,uuid,text,text,bigint,date,text,text,integer,integer,bigint),
gestamax_private.update_financial_account(uuid,uuid,bigint,text,text,text,boolean),gestamax_private.create_category(uuid,uuid,text,text,text,text,date),
gestamax_private.version_category(uuid,uuid,uuid,text,text,text,date,boolean),
public.create_financial_account(uuid,uuid,text,text,bigint,date,text,text,integer,integer,bigint),public.update_financial_account(uuid,uuid,bigint,text,text,text,boolean),
public.create_category(uuid,uuid,text,text,text,text,date),public.version_category(uuid,uuid,uuid,text,text,text,date,boolean),public.category_for_competence(uuid,uuid,date)
to authenticated;
commit;
