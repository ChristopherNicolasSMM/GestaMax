-- P08: eventos imutáveis e saldo derivado do livro-caixa, apenas GestaMax-dev.
begin;
alter table public.entries drop constraint entries_status_check;
alter table public.entries add constraint entries_status_check check(status in ('planned','partial','paid','canceled'));
create table gestamax_private.entry_events (
 id uuid primary key,
 workspace_id uuid not null,
 entry_id uuid not null,
 actor_member_id uuid not null,
 action text not null check(action in ('settle','reverse','cancel')),
 requested_revision bigint not null check(requested_revision>0),
 principal_cents bigint not null check(principal_cents between 0 and 9007199254740991),
 interest_cents bigint not null check(interest_cents between 0 and 9007199254740991),
 discount_cents bigint not null check(discount_cents between 0 and 9007199254740991),
 cash_cents bigint not null check(cash_cents between 0 and 9007199254740991),
 effective_date date not null check(effective_date between '1900-01-01' and '9999-12-31'),
 reversal_of uuid,
 reason text not null default '' check(char_length(reason)<=254),
 created_at timestamptz not null default clock_timestamp(),
 unique(workspace_id,entry_id,id),
 foreign key(workspace_id,entry_id) references public.entries(workspace_id,id),
 foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id),
 foreign key(workspace_id,entry_id,reversal_of) references gestamax_private.entry_events(workspace_id,entry_id,id),
 check(cash_cents::numeric=principal_cents::numeric+interest_cents::numeric-discount_cents::numeric),
 check((action='settle' and principal_cents>0 and reversal_of is null) or
       (action='reverse' and principal_cents>0 and reversal_of is not null and char_length(btrim(reason))>0) or
       (action='cancel' and principal_cents=0 and interest_cents=0 and discount_cents=0 and reversal_of is null and char_length(btrim(reason))>0))
);
create unique index entry_events_one_reverse on gestamax_private.entry_events(reversal_of) where reversal_of is not null;
create index entry_events_entry on gestamax_private.entry_events(workspace_id,entry_id,effective_date,id);
create index entry_events_actor on gestamax_private.entry_events(workspace_id,actor_member_id);
create index entry_events_reverse_fk on gestamax_private.entry_events(workspace_id,entry_id,reversal_of);
alter table gestamax_private.entry_events enable row level security;
revoke all on gestamax_private.entry_events from public,anon,authenticated,service_role;
-- Evento histórico não é editável mesmo se todos os pagamentos forem revertidos.
create function gestamax_private.guard_settled_entry() returns trigger language plpgsql set search_path='' as $$
begin
 if (new.id,new.workspace_id,new.kind,new.description,new.amount_cents,new.source_id,new.destination_id,new.category_version_id,new.competence,new.due_date,new.note,new.created_by,new.created_at)
 is distinct from (old.id,old.workspace_id,old.kind,old.description,old.amount_cents,old.source_id,old.destination_id,old.category_version_id,old.competence,old.due_date,old.note,old.created_by,old.created_at)
 and exists(select 1 from gestamax_private.entry_events v where v.workspace_id=old.workspace_id and v.entry_id=old.id)
 then raise exception 'ENTRY_HAS_HISTORY' using errcode='23514'; end if;
 return new;
end $$;
create trigger entry_has_history_guard before update on public.entries for each row execute function gestamax_private.guard_settled_entry();
-- Não conceder UPDATE/DELETE de evento a nenhum cliente. Auditoria usa os próprios eventos e before/after.
alter table gestamax_private.entry_audit drop constraint entry_audit_action_check;
alter table gestamax_private.entry_audit add constraint entry_audit_action_check check(action in ('create','update','settle','reverse','cancel'));

create function gestamax_private.apply_entry_event(p_workspace uuid,p_entry uuid,p_id uuid,p_revision bigint,p_action text,
 p_principal bigint,p_interest bigint,p_discount bigint,p_date date,p_reversal uuid,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; zone text; e public.entries%rowtype; before_e public.entries%rowtype; original gestamax_private.entry_events%rowtype;
 existing gestamax_private.entry_events%rowtype; paid numeric; cash numeric; principal bigint; interest bigint; discount bigint; aid uuid;
begin
 select timezone into zone from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 if not found or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 select * into e from public.entries where workspace_id=p_workspace and id=p_entry for update;
 if not found or (e.source_id is not null and not gestamax_private.has_account_permission(p_workspace,e.source_id,'write')) or
 (e.destination_id is not null and not gestamax_private.has_account_permission(p_workspace,e.destination_id,'write')) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if p_id is null or p_revision is null or p_revision<1 or p_action is null or p_action not in ('settle','reverse','cancel')
 or p_principal is null or p_interest is null or p_discount is null or least(p_principal,p_interest,p_discount)<0
 or greatest(p_principal,p_interest,p_discount)>9007199254740991 or p_date is null or p_date<'1900-01-01'
 or p_date>(clock_timestamp() at time zone zone)::date or char_length(coalesce(p_reason,''))>254
 or (p_action='settle' and (p_principal=0 or p_reversal is not null))
 or (p_action<>'settle' and (p_principal<>0 or p_interest<>0 or p_discount<>0 or char_length(btrim(coalesce(p_reason,'')))=0))
 or (p_action='reverse' and p_reversal is null) or (p_action='cancel' and p_reversal is not null)
 then raise exception 'INVALID_EVENT' using errcode='22023'; end if;
 select * into existing from gestamax_private.entry_events where workspace_id=p_workspace and entry_id=p_entry and id=p_id;
 if found then
   if (existing.action,existing.requested_revision,existing.effective_date,existing.reversal_of,existing.reason)
   is not distinct from (p_action,p_revision,p_date,p_reversal,coalesce(p_reason,'')) and
   (p_action<>'settle' or (existing.principal_cents,existing.interest_cents,existing.discount_cents)=(p_principal,p_interest,p_discount))
   then return p_id; end if;
   raise exception 'IDEMPOTENCY_CONFLICT' using errcode='23514';
 end if;
 if e.revision<>p_revision or e.status='canceled' then raise exception 'STALE_OR_CANCELED_ENTRY' using errcode='23514'; end if;
 before_e:=e;
 select coalesce(sum(case action when 'settle' then principal_cents when 'reverse' then -principal_cents else 0 end),0)
 into paid from gestamax_private.entry_events where workspace_id=p_workspace and entry_id=p_entry;
 if p_action='settle' then
   if paid+p_principal>e.amount_cents or (e.kind='transfer' and (p_interest<>0 or p_discount<>0)) then raise exception 'INVALID_SETTLEMENT' using errcode='22023'; end if;
   foreach aid in array array[e.source_id,e.destination_id] loop
      if aid is not null and not exists(select 1 from public.accounts where workspace_id=p_workspace and id=aid and archived_at is null and kind<>'credit_card' and opening_date<=p_date)
      then raise exception 'INVALID_ACCOUNT_OR_DATE' using errcode='22023'; end if;
   end loop;
   principal:=p_principal;interest:=p_interest;discount:=p_discount;cash:=principal::numeric+interest-discount;
   if cash<0 or cash>9007199254740991 then raise exception 'INVALID_CASH' using errcode='22023'; end if;
   paid:=paid+principal;
 elsif p_action='reverse' then
   select * into original from gestamax_private.entry_events where workspace_id=p_workspace and entry_id=p_entry and id=p_reversal and action='settle';
   if not found or p_date<original.effective_date or exists(select 1 from gestamax_private.entry_events where reversal_of=p_reversal) then raise exception 'INVALID_REVERSAL' using errcode='23514'; end if;
   principal:=original.principal_cents;interest:=original.interest_cents;discount:=original.discount_cents;cash:=original.cash_cents;
   paid:=paid-principal;
 else
   if paid<>0 then raise exception 'REVERSE_BEFORE_CANCEL' using errcode='23514'; end if;
   -- Cancelamento não pode preceder estornos já registrados.
   if exists(select 1 from gestamax_private.entry_events where workspace_id=p_workspace and entry_id=p_entry and effective_date>p_date) then raise exception 'INVALID_CANCEL_DATE' using errcode='22023'; end if;
   principal:=0;interest:=0;discount:=0;cash:=0;
 end if;
 insert into gestamax_private.entry_events(id,workspace_id,entry_id,actor_member_id,action,requested_revision,principal_cents,interest_cents,discount_cents,cash_cents,effective_date,reversal_of,reason)
 values(p_id,p_workspace,p_entry,actor,p_action,p_revision,principal,interest,discount,cash,p_date,p_reversal,coalesce(p_reason,''));
 update public.entries set status=case when p_action='cancel' then 'canceled' when paid=0 then 'planned' when paid=amount_cents then 'paid' else 'partial' end,
 revision=revision+1,updated_by=actor,updated_at=clock_timestamp() where workspace_id=p_workspace and id=p_entry returning * into e;
 insert into gestamax_private.entry_audit(workspace_id,entry_id,actor_member_id,action,before_row,after_row)
 values(p_workspace,p_entry,actor,p_action,to_jsonb(before_e),to_jsonb(e));
 return p_id;
end $$;
create function public.apply_entry_event(p_workspace uuid,p_entry uuid,p_id uuid,p_revision bigint,p_action text,
 p_principal bigint,p_interest bigint,p_discount bigint,p_date date,p_reversal uuid,p_reason text)
returns uuid language sql security invoker set search_path='' as $$
 select gestamax_private.apply_entry_event(p_workspace,p_entry,p_id,p_revision,p_action,p_principal,p_interest,p_discount,p_date,p_reversal,p_reason)
$$;

-- Uma transferência gera duas pernas de mesmo valor em uma única transação.
-- Saldo atual é calculado do saldo-base e eventos, nunca do valor previsto.
create function gestamax_private.account_balances(p_workspace uuid,p_offset integer default 0)
returns table(account_id uuid,balance_cents text)
language sql stable security definer set search_path='' as $$
 select a.id,(a.opening_cents::numeric+coalesce(v.delta,0))::text
 from public.accounts a left join lateral(
 select sum((case when e.destination_id=a.id then 1 else -1 end)*(case when s.action='reverse' then -1 else 1 end)*s.cash_cents::numeric) delta
 from public.entries e join gestamax_private.entry_events s on (s.workspace_id,s.entry_id)=(e.workspace_id,e.id)
 where e.workspace_id=a.workspace_id and (e.source_id=a.id or e.destination_id=a.id) and s.action in ('settle','reverse')
 ) v on true
 where a.workspace_id=p_workspace and a.kind<>'credit_card' and gestamax_private.has_account_permission(p_workspace,a.id,'read')
 order by a.id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.account_balances(p_workspace uuid,p_offset integer default 0)
returns table(account_id uuid,balance_cents text) language sql stable security invoker set search_path='' as $$select * from gestamax_private.account_balances(p_workspace,p_offset)$$;
create function gestamax_private.entry_amounts(p_workspace uuid,p_offset integer default 0)
returns table(entry_id uuid,settled_cents bigint,remaining_cents bigint,cash_cents text,has_history boolean,last_effective_date date,revision bigint)
language sql stable security definer set search_path='' as $$
 select e.id,coalesce(s.principal,0)::bigint,(case when e.status='canceled' then 0 else e.amount_cents-coalesce(s.principal,0) end)::bigint,coalesce(s.cash,0)::text,
 coalesce(s.n,0)>0,s.last_date,e.revision from public.entries e
 left join lateral(select sum(case action when 'reverse' then -principal_cents else principal_cents end) principal,
 sum(case action when 'reverse' then -cash_cents else cash_cents end) cash,count(*) n,max(effective_date) filter(where action in ('settle','reverse')) last_date
 from gestamax_private.entry_events where workspace_id=e.workspace_id and entry_id=e.id) s on true
 where e.workspace_id=p_workspace and ((e.source_id is not null and gestamax_private.has_account_permission(p_workspace,e.source_id,'read')) or
 (e.destination_id is not null and gestamax_private.has_account_permission(p_workspace,e.destination_id,'read')))
 order by e.competence desc,e.id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.entry_amounts(p_workspace uuid,p_offset integer default 0)
returns table(entry_id uuid,settled_cents bigint,remaining_cents bigint,cash_cents text,has_history boolean,last_effective_date date,revision bigint)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.entry_amounts(p_workspace,p_offset)$$;
create function gestamax_private.list_entry_events(p_workspace uuid,p_entry uuid,p_offset integer default 0)
returns table(id uuid,action text,principal_cents bigint,interest_cents bigint,discount_cents bigint,cash_cents bigint,effective_date date,reversal_of uuid,reason text,reversed boolean,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select s.id,s.action,s.principal_cents,s.interest_cents,s.discount_cents,s.cash_cents,s.effective_date,s.reversal_of,s.reason,
 exists(select 1 from gestamax_private.entry_events r where r.reversal_of=s.id),s.created_at
 from gestamax_private.entry_events s join public.entries e on (s.workspace_id,s.entry_id)=(e.workspace_id,e.id)
 where e.workspace_id=p_workspace and e.id=p_entry and (e.source_id is null or gestamax_private.has_account_permission(p_workspace,e.source_id,'read'))
 and (e.destination_id is null or gestamax_private.has_account_permission(p_workspace,e.destination_id,'read'))
 order by s.created_at desc,s.id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.list_entry_events(p_workspace uuid,p_entry uuid,p_offset integer default 0)
returns table(id uuid,action text,principal_cents bigint,interest_cents bigint,discount_cents bigint,cash_cents bigint,effective_date date,reversal_of uuid,reason text,reversed boolean,created_at timestamptz)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_entry_events(p_workspace,p_entry,p_offset)$$;
revoke all on function gestamax_private.guard_settled_entry(),gestamax_private.apply_entry_event(uuid,uuid,uuid,bigint,text,bigint,bigint,bigint,date,uuid,text),public.apply_entry_event(uuid,uuid,uuid,bigint,text,bigint,bigint,bigint,date,uuid,text),gestamax_private.account_balances(uuid,integer),public.account_balances(uuid,integer),gestamax_private.entry_amounts(uuid,integer),public.entry_amounts(uuid,integer),gestamax_private.list_entry_events(uuid,uuid,integer),public.list_entry_events(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.apply_entry_event(uuid,uuid,uuid,bigint,text,bigint,bigint,bigint,date,uuid,text),public.apply_entry_event(uuid,uuid,uuid,bigint,text,bigint,bigint,bigint,date,uuid,text),gestamax_private.account_balances(uuid,integer),public.account_balances(uuid,integer),gestamax_private.entry_amounts(uuid,integer),public.entry_amounts(uuid,integer),gestamax_private.list_entry_events(uuid,uuid,integer),public.list_entry_events(uuid,uuid,integer) to authenticated;
commit;
