-- P07: avulsos previstos. Nenhuma operação bancária ou alteração de saldo.
begin;
create table public.entries (
 id uuid primary key,
 workspace_id uuid not null references public.workspaces(id),
 kind text not null check(kind in ('income','expense','transfer')),
 description text not null check(char_length(btrim(description)) between 1 and 100),
 amount_cents bigint not null check(amount_cents between 1 and 9007199254740991),
 source_id uuid, destination_id uuid, category_version_id uuid,
 competence date not null check(competence between '1900-01-01' and '9999-12-31'),
 due_date date not null check(due_date between '1900-01-01' and '9999-12-31'),
 note text not null default '' check(char_length(note)<=254),
 status text not null default 'planned' check(status='planned'),
 revision bigint not null default 1 check(revision>0),
 created_by uuid not null, updated_by uuid not null,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace_id,id),
 foreign key(workspace_id,source_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,destination_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,category_version_id) references public.category_versions(workspace_id,id),
 foreign key(workspace_id,created_by) references public.members(workspace_id,id),
 foreign key(workspace_id,updated_by) references public.members(workspace_id,id),
 check((kind='income' and source_id is null and destination_id is not null and category_version_id is not null) or
       (kind='expense' and source_id is not null and destination_id is null and category_version_id is not null) or
       (kind='transfer' and source_id is not null and destination_id is not null and source_id<>destination_id and category_version_id is null))
);
create index entries_by_competence on public.entries(workspace_id,competence,id);
create index entries_by_due on public.entries(workspace_id,due_date,id);
create index entries_source on public.entries(workspace_id,source_id);
create index entries_destination on public.entries(workspace_id,destination_id);
create index entries_category on public.entries(workspace_id,category_version_id);
create index entries_creator on public.entries(workspace_id,created_by);
create index entries_editor on public.entries(workspace_id,updated_by);
alter table public.entries enable row level security;
revoke all on public.entries from public,anon,authenticated,service_role;
grant select on public.entries to authenticated;
create policy entry_full_read on public.entries for select to authenticated using (
 (source_id is null or gestamax_private.has_account_permission(workspace_id,source_id,'read')) and
 (destination_id is null or gestamax_private.has_account_permission(workspace_id,destination_id,'read'))
);
create table gestamax_private.entry_audit (
 id bigint generated always as identity primary key,
 workspace_id uuid not null, entry_id uuid not null, actor_member_id uuid not null,
 action text not null check(action in ('create','update')),
 before_row jsonb, after_row jsonb not null, occurred_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,entry_id) references public.entries(workspace_id,id),
 foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id)
);
create index entry_audit_entry on gestamax_private.entry_audit(workspace_id,entry_id);
create index entry_audit_actor on gestamax_private.entry_audit(workspace_id,actor_member_id);
alter table gestamax_private.entry_audit enable row level security;
revoke all on gestamax_private.entry_audit from public,anon,authenticated,service_role;
-- Bloqueia encurtamento retroativo de versão já utilizada.
create function gestamax_private.guard_entry_category() returns trigger language plpgsql set search_path='' as $$
begin
 if exists(select 1 from public.entries e where e.workspace_id=old.workspace_id and e.category_version_id=old.id
 and (e.competence<new.valid_from or (new.valid_until is not null and e.competence>=new.valid_until) or not new.enabled))
 then raise exception 'CATEGORY_VERSION_IN_USE' using errcode='23514'; end if;
 return new;
end $$;
create trigger entry_category_guard before update on public.category_versions for each row execute function gestamax_private.guard_entry_category();

create function gestamax_private.save_entry(p_workspace uuid,p_id uuid,p_revision bigint,p_kind text,p_description text,p_amount_cents bigint,
 p_source uuid,p_destination uuid,p_category uuid,p_competence date,p_due_date date,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; old_entry public.entries%rowtype; saved public.entries%rowtype; ver uuid; aid uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 actor:=gestamax_private.active_member(p_workspace);
 if not found or actor is null or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if p_id is null or p_revision is null or p_revision<0 or p_kind is null or p_kind not in ('income','expense','transfer')
 or p_amount_cents is null or p_amount_cents not between 1 and 9007199254740991 or p_competence is null or p_due_date is null
 or (p_kind='income' and (p_source is not null or p_destination is null or p_category is null))
 or (p_kind='expense' and (p_source is null or p_destination is not null or p_category is null))
 or (p_kind='transfer' and (p_source is null or p_destination is null or p_source=p_destination or p_category is not null))
 then raise exception 'INVALID_ENTRY' using errcode='22023'; end if;
 foreach aid in array array[p_source,p_destination] loop
 if aid is not null then
   if not gestamax_private.has_account_permission(p_workspace,aid,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   if not exists(select 1 from public.accounts where workspace_id=p_workspace and id=aid and archived_at is null and kind<>'credit_card' and opening_date<=p_competence)
   then raise exception 'INVALID_ACCOUNT' using errcode='22023'; end if;
 end if;
 end loop;
 if p_kind<>'transfer' then
 select id into ver from public.category_versions where workspace_id=p_workspace and category_id=p_category and direction=p_kind
 and enabled and valid_from<=p_competence and (valid_until is null or valid_until>p_competence);
 if not found then raise exception 'INVALID_CATEGORY' using errcode='22023'; end if;
 end if;
 select * into old_entry from public.entries where workspace_id=p_workspace and id=p_id for update;
 if found then
   if (old_entry.source_id is not null and not gestamax_private.has_account_permission(p_workspace,old_entry.source_id,'write'))
   or (old_entry.destination_id is not null and not gestamax_private.has_account_permission(p_workspace,old_entry.destination_id,'write'))
   then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   if (old_entry.kind,old_entry.description,old_entry.amount_cents,old_entry.source_id,old_entry.destination_id,old_entry.category_version_id,old_entry.competence,old_entry.due_date,old_entry.note)
   is not distinct from (p_kind,btrim(p_description),p_amount_cents,p_source,p_destination,ver,p_competence,p_due_date,coalesce(p_note,'')) then return p_id; end if;
   if p_revision<>old_entry.revision or old_entry.status<>'planned' then raise exception 'STALE_ENTRY' using errcode='23514'; end if;
   update public.entries set kind=p_kind,description=btrim(p_description),amount_cents=p_amount_cents,source_id=p_source,destination_id=p_destination,
   category_version_id=ver,competence=p_competence,due_date=p_due_date,note=coalesce(p_note,''),revision=revision+1,updated_by=actor,updated_at=clock_timestamp()
   where workspace_id=p_workspace and id=p_id returning * into saved;
 else
   if p_revision<>0 then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
   insert into public.entries(id,workspace_id,kind,description,amount_cents,source_id,destination_id,category_version_id,competence,due_date,note,created_by,updated_by)
   values(p_id,p_workspace,p_kind,btrim(p_description),p_amount_cents,p_source,p_destination,ver,p_competence,p_due_date,coalesce(p_note,''),actor,actor) returning * into saved;
 end if;
 insert into gestamax_private.entry_audit(workspace_id,entry_id,actor_member_id,action,before_row,after_row)
 values(p_workspace,p_id,actor,case when old_entry.id is null then 'create' else 'update' end,
 case when old_entry.id is null then null else to_jsonb(old_entry) end,to_jsonb(saved));
 return p_id;
end $$;
create function public.save_entry(p_workspace uuid,p_id uuid,p_revision bigint,p_kind text,p_description text,p_amount_cents bigint,
 p_source uuid,p_destination uuid,p_category uuid,p_competence date,p_due_date date,p_note text)
returns uuid language sql security invoker set search_path='' as $$
 select gestamax_private.save_entry(p_workspace,p_id,p_revision,p_kind,p_description,p_amount_cents,p_source,p_destination,p_category,p_competence,p_due_date,p_note)
$$;
-- Projeção mínima: se só uma perna é visível, não retorna a contraparte,
-- sua descrição/observação ou autores. Filtros são aplicados no cliente após paginação.
create function gestamax_private.list_entries(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_version_id uuid,
 competence date,due_date date,note text,status text,revision bigint,created_at timestamptz,updated_at timestamptz,partial boolean,can_write boolean)
language sql stable security definer set search_path='' as $$
 with visible as (
 select e.*, (e.source_id is null or gestamax_private.has_account_permission(e.workspace_id,e.source_id,'read')) sr,
 (e.destination_id is null or gestamax_private.has_account_permission(e.workspace_id,e.destination_id,'read')) dr
 from public.entries e where e.workspace_id=p_workspace and gestamax_private.active_member(p_workspace) is not null
 )
 select e.id,e.kind,case when sr and dr then e.description else 'Transferência restrita' end,e.amount_cents,
 case when sr then e.source_id end,case when dr then e.destination_id end,
 case when sr and dr then e.category_version_id end,e.competence,e.due_date,case when sr and dr then e.note else '' end,
 e.status,e.revision,e.created_at,e.updated_at,not(sr and dr),
 sr and dr and (e.source_id is null or gestamax_private.has_account_permission(e.workspace_id,e.source_id,'write'))
 and (e.destination_id is null or gestamax_private.has_account_permission(e.workspace_id,e.destination_id,'write'))
 from visible e where (e.source_id is not null and sr) or (e.destination_id is not null and dr)
 order by e.competence desc,e.id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.list_entries(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_version_id uuid,
 competence date,due_date date,note text,status text,revision bigint,created_at timestamptz,updated_at timestamptz,partial boolean,can_write boolean)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_entries(p_workspace,p_offset)$$;
revoke all on function public.save_entry(uuid,uuid,bigint,text,text,bigint,uuid,uuid,uuid,date,date,text),gestamax_private.save_entry(uuid,uuid,bigint,text,text,bigint,uuid,uuid,uuid,date,date,text),public.list_entries(uuid,integer),gestamax_private.list_entries(uuid,integer),gestamax_private.guard_entry_category() from public,anon,authenticated,service_role;
grant execute on function public.save_entry(uuid,uuid,bigint,text,text,bigint,uuid,uuid,uuid,date,date,text),gestamax_private.save_entry(uuid,uuid,bigint,text,text,bigint,uuid,uuid,uuid,date,date,text),public.list_entries(uuid,integer),gestamax_private.list_entries(uuid,integer) to authenticated;
commit;
