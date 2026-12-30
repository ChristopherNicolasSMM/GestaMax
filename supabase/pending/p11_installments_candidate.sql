-- P11 candidate; preserve every materialized occurrence on pause/end.
begin;
alter table gestamax_private.recurring_series add column state text not null default 'active' check(state in ('active','paused','ended'));
alter table gestamax_private.recurring_series add column revision bigint not null default 1 check(revision>0);
alter table gestamax_private.recurring_series add column total_cents bigint check(total_cents between 1 and 9007199254740991);
alter table gestamax_private.recurring_versions add column effective_from date not null default '1900-01-01';
create table gestamax_private.recurring_commands(
 id uuid primary key,workspace_id uuid not null,series_id uuid not null,actor_member_id uuid not null,
 payload jsonb not null,created_at timestamptz not null default now(),
 foreign key(workspace_id,series_id) references gestamax_private.recurring_series(workspace_id,id),
 foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id)
);
alter table gestamax_private.recurring_commands enable row level security;
revoke all on gestamax_private.recurring_commands from public,anon,authenticated,service_role;
create index recurring_commands_series on gestamax_private.recurring_commands(workspace_id,series_id);
create index recurring_commands_actor on gestamax_private.recurring_commands(workspace_id,actor_member_id);
create function gestamax_private.occurrence_value(total bigint,base bigint,qty integer,n integer)
returns bigint language sql immutable set search_path='' as $$
 select case when total is null then base else total/qty+case when n<total%qty then 1 else 0 end end
$$;
revoke all on function gestamax_private.occurrence_value(bigint,bigint,integer,integer) from public,anon,authenticated,service_role;

create or replace function gestamax_private.generate_recurring(p_workspace uuid,p_series uuid,p_through date default null)
returns integer language plpgsql security definer set search_path='' as $$
declare v gestamax_private.recurring_versions%rowtype; actor uuid; series gestamax_private.recurring_series%rowtype; n integer; d date; eid uuid; made integer:=0;
 horizon date:=coalesce(p_through,(current_date+interval '12 months')::date);
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if horizon> (current_date+interval '60 months')::date or horizon<'1900-01-01' then raise exception 'INVALID_HORIZON' using errcode='22023'; end if;
 select * into series from gestamax_private.recurring_series where workspace_id=p_workspace and id=p_series;
 select * into v from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series order by version desc limit 1;
 if not found or not gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if series.state<>'active' then return 0; end if;
 -- No mutable cursor or date advancement that can skip failed occurrences.
 select coalesce(max(ordinal)+1,0) into n from gestamax_private.recurring_occurrences where workspace_id=p_workspace and series_id=p_series;
 while made<400 and n<=100000 loop
  exit when v.end_count is not null and n>=v.end_count;
  d:=gestamax_private.recurrence_date(v.anchor_date,v.unit,v.step,n);
  exit when d is null or d>horizon or (v.end_date is not null and d>v.end_date);
  select * into v from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series and effective_from<=d order by version desc limit 1;
  eid:=gen_random_uuid();
  perform gestamax_private.save_entry(p_workspace,eid,0,v.kind,v.description,gestamax_private.occurrence_value(series.total_cents,v.amount_cents,v.end_count,n),v.source_id,v.destination_id,v.category_id,d,d+v.due_offset,v.note);
  insert into gestamax_private.recurring_occurrences values(p_workspace,p_series,n,v.version,d,eid);
  n:=n+1; made:=made+1;
 end loop;
 return made;
end $$;
create or replace function gestamax_private.worker_generate_recurring(w uuid,s uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare v gestamax_private.recurring_versions%rowtype; e public.entries%rowtype; actor uuid; series gestamax_private.recurring_series%rowtype; a uuid; n integer; d date; today date; horizon date; ver uuid; made integer:=0;
begin
 select (clock_timestamp() at time zone timezone)::date into today from public.workspaces where id=w and active and currency_code='BRL' for update;
 if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 select * into series from gestamax_private.recurring_series where workspace_id=w and id=s;
 actor:=series.creator_member_id;
 select * into v from gestamax_private.recurring_versions where workspace_id=w and series_id=s order by version desc limit 1;
 if not found or actor is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 foreach a in array array[v.source_id,v.destination_id] loop
  if a is not null and not gestamax_private.recurring_actor_write(w,a,actor) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 end loop;
 if series.state<>'active' then return 0; end if;
 horizon:=(today+interval '12 months')::date;
 select coalesce(max(ordinal)+1,0) into n from gestamax_private.recurring_occurrences where workspace_id=w and series_id=s;
 while made<400 and n<=100000 loop
  exit when v.end_count is not null and n>=v.end_count;
  d:=gestamax_private.recurrence_date(v.anchor_date,v.unit,v.step,n);
  exit when d is null or d>horizon or (v.end_date is not null and d>v.end_date);
  select * into v from gestamax_private.recurring_versions where workspace_id=w and series_id=s and effective_from<=d order by version desc limit 1;
  foreach a in array array[v.source_id,v.destination_id] loop
   if a is not null and not exists(select 1 from public.accounts where workspace_id=w and id=a and archived_at is null and kind<>'credit_card' and opening_date<=d) then raise exception 'INVALID_ACCOUNT' using errcode='22023'; end if;
  end loop;
  ver:=null;
  if v.kind<>'transfer' then
   select id into ver from public.category_versions where workspace_id=w and category_id=v.category_id and direction=v.kind and enabled and valid_from<=d and (valid_until is null or d<valid_until);
   if not found then raise exception 'INVALID_CATEGORY' using errcode='22023'; end if;
  end if;
  insert into public.entries(id,workspace_id,kind,description,amount_cents,source_id,destination_id,category_version_id,competence,due_date,note,created_by,updated_by)
   values(gen_random_uuid(),w,v.kind,v.description,gestamax_private.occurrence_value(series.total_cents,v.amount_cents,v.end_count,n),v.source_id,v.destination_id,ver,d,d+v.due_offset,v.note,actor,actor) returning * into e;
  insert into gestamax_private.entry_audit(workspace_id,entry_id,actor_member_id,action,before_row,after_row) values(w,e.id,actor,'create',null,to_jsonb(e));
  insert into gestamax_private.recurring_occurrences values(w,s,n,v.version,d,e.id);
  n:=n+1; made:=made+1;
 end loop;
 return made;
end $$;

create or replace function gestamax_private.create_recurring(p_workspace uuid,p_series uuid,p_kind text,p_description text,p_amount_cents bigint,
 p_source uuid,p_destination uuid,p_category uuid,p_anchor date,p_due_offset integer,p_unit text,p_step integer,p_end_date date,p_end_count integer,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; old gestamax_private.recurring_versions%rowtype; aid uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if p_series is null or p_kind is null or p_kind not in ('income','expense','transfer') or p_anchor is null
 or p_anchor not between '1900-01-01' and '9998-12-31' or p_unit is null or p_unit not in ('day','week','month','year')
 or p_step is null or p_step not between 1 and 365 or p_due_offset is null or p_due_offset not between 0 and 365
 or p_amount_cents is null or p_amount_cents not between 1 and 9007199254740991
 or p_description is null or char_length(btrim(p_description)) not between 1 and 100 or char_length(coalesce(p_note,''))>254
 or (p_end_date is not null and (p_end_date<p_anchor or p_end_date>'9998-12-31')) or (p_end_count is not null and p_end_count not between 1 and 10000)
 or (p_end_date is not null and p_end_count is not null)
 or (p_kind='income' and (p_source is not null or p_destination is null or p_category is null))
 or (p_kind='expense' and (p_source is null or p_destination is not null or p_category is null))
 or (p_kind='transfer' and (p_source is null or p_destination is null or p_source=p_destination or p_category is not null))
 then raise exception 'INVALID_RECURRENCE' using errcode='22023'; end if;
 if not gestamax_private.entry_permission(p_workspace,p_source,p_destination,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 select * into old from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series and version=1;
 if found then
  if exists(select 1 from gestamax_private.recurring_series where workspace_id=p_workspace and id=p_series and total_cents is not null) then raise exception 'SERIES_ID_CONFLICT' using errcode='23514'; end if;
  if not gestamax_private.entry_permission(p_workspace,old.source_id,old.destination_id,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  if (old.kind,old.description,old.amount_cents,old.source_id,old.destination_id,old.category_id,old.anchor_date,old.due_offset,old.unit,old.step,old.end_date,old.end_count,old.note)
   is distinct from (p_kind,btrim(p_description),p_amount_cents,p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_end_date,p_end_count,coalesce(p_note,''))
   then raise exception 'SERIES_ID_CONFLICT' using errcode='23514'; end if;
  return p_series;
 end if;
 foreach aid in array array[p_source,p_destination] loop
  if aid is not null and not exists(select 1 from public.accounts where workspace_id=p_workspace and id=aid and archived_at is null and kind<>'credit_card' and opening_date<=p_anchor)
  then raise exception 'INVALID_ACCOUNT' using errcode='22023'; end if;
 end loop;
 if p_category is not null and not exists(select 1 from public.category_versions where workspace_id=p_workspace and category_id=p_category and direction=p_kind and enabled and valid_from<=p_anchor and (valid_until is null or valid_until>p_anchor))
 then raise exception 'INVALID_CATEGORY' using errcode='22023'; end if;
 insert into gestamax_private.recurring_series(id,workspace_id,creator_member_id) values(p_series,p_workspace,actor);
 insert into gestamax_private.recurring_versions values(p_workspace,p_series,1,p_kind,btrim(p_description),p_amount_cents,p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_end_date,p_end_count,coalesce(p_note,''));
 perform gestamax_private.generate_recurring(p_workspace,p_series);
 return p_series;
end $$;

create function gestamax_private.create_installment(p_workspace uuid,p_series uuid,p_kind text,p_description text,p_total bigint,
 p_source uuid,p_destination uuid,p_category uuid,p_anchor date,p_due_offset integer,p_unit text,p_step integer,p_count integer,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid; old gestamax_private.recurring_versions%rowtype; total bigint; a uuid;
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null or gestamax_private.verified_email() is null or not gestamax_private.entry_permission(p_workspace,p_source,p_destination,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if p_series is null or p_total is null or p_count is null or p_count not between 1 and 10000 or p_total not between p_count and 9007199254740991
 or p_anchor is null or p_kind is null or p_kind not in ('income','expense','transfer')
 or p_description is null or p_unit is null or p_step is null or p_due_offset is null
 then raise exception 'INVALID_INSTALLMENT' using errcode='22023';end if;
 if gestamax_private.recurrence_date(p_anchor,p_unit,p_step,p_count-1) is null then raise exception 'INVALID_INSTALLMENT_END' using errcode='22023'; end if;
 select * into old from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series and version=1;
 if found then
  if not gestamax_private.entry_permission(p_workspace,old.source_id,old.destination_id,'write') then raise exception 'ACCESS_DENIED' using errcode='42501';end if;
  select total_cents into total from gestamax_private.recurring_series where id=p_series;
  if (total,old.kind,old.description,old.source_id,old.destination_id,old.category_id,old.anchor_date,old.due_offset,old.unit,old.step,old.end_count,old.note)
  is distinct from (p_total,p_kind,btrim(p_description),p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_count,coalesce(p_note,'')) then raise exception 'SERIES_ID_CONFLICT' using errcode='23514';end if;
  return p_series;
 end if;
 foreach a in array array[p_source,p_destination] loop
  if a is not null and not exists(select 1 from public.accounts where workspace_id=p_workspace and id=a and archived_at is null and kind<>'credit_card' and opening_date<=p_anchor)
  then raise exception 'INVALID_ACCOUNT' using errcode='22023'; end if;
 end loop;
 if p_category is not null and not exists(select 1 from public.category_versions where workspace_id=p_workspace and category_id=p_category and direction=p_kind and enabled and valid_from<=p_anchor and (valid_until is null or p_anchor<valid_until)) then raise exception 'INVALID_CATEGORY' using errcode='22023';end if;
 insert into gestamax_private.recurring_series(id,workspace_id,creator_member_id,total_cents) values(p_series,p_workspace,actor,p_total);
 insert into gestamax_private.recurring_versions(workspace_id,series_id,version,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_count,note)
 values(p_workspace,p_series,1,p_kind,btrim(p_description),p_total/p_count,p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_count,coalesce(p_note,''));
 perform gestamax_private.generate_recurring(p_workspace,p_series,null);
 return p_series;
end $$;

create function gestamax_private.change_series(p_workspace uuid,p_series uuid,p_command uuid,p_revision bigint,p_action text,p_from date,p_description text,p_amount bigint,p_due_offset integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare s gestamax_private.recurring_series%rowtype; v gestamax_private.recurring_versions%rowtype; prev record; actor uuid; today date; payload jsonb; existing jsonb; amount bigint;
begin
 select (clock_timestamp() at time zone timezone)::date into today from public.workspaces where id=p_workspace and active for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501';end if;
 select * into s from gestamax_private.recurring_series where workspace_id=p_workspace and id=p_series for update;
 select * into v from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series order by version desc limit 1;
 if not found or not gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'write') then raise exception 'ACCESS_DENIED' using errcode='42501';end if;
 if p_command is null or p_revision is null or p_action is null or p_action not in ('pause','resume','end','edit_future') then raise exception 'INVALID_SERIES_ACTION' using errcode='22023';end if;
 payload:=jsonb_build_array(p_revision,p_action,p_from,p_description,p_amount,p_due_offset);
 select c.payload into existing from gestamax_private.recurring_commands c where c.workspace_id=p_workspace and c.series_id=p_series and c.id=p_command and c.actor_member_id=actor;
 if found then if existing=payload then return p_command;else raise exception 'COMMAND_CONFLICT' using errcode='23514';end if;end if;
 if s.revision<>p_revision or s.state='ended' then raise exception 'STALE_SERIES' using errcode='23514';end if;
 if p_action='edit_future' then
  if p_from is null or p_from<today or p_from<v.effective_from or p_description is null or char_length(btrim(p_description)) not between 1 and 100
  or p_due_offset is null or p_due_offset not between 0 and 365 or (s.total_cents is null and (p_amount is null or p_amount not between 1 and 9007199254740991))
  or (s.total_cents is not null and p_amount is not null) then raise exception 'INVALID_FUTURE_EDIT' using errcode='22023';end if;
  amount:=coalesce(p_amount,v.amount_cents);
  insert into gestamax_private.recurring_versions(workspace_id,series_id,version,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,note,effective_from)
  values(p_workspace,p_series,v.version+1,v.kind,btrim(p_description),amount,v.source_id,v.destination_id,v.category_id,v.anchor_date,p_due_offset,v.unit,v.step,v.end_date,v.end_count,v.note,p_from);
  -- Only untouched, future, unliquidated occurrences; no deletion or event edits.
  for prev in select o.ordinal,o.entry_id,e.revision,e.competence,e.due_date,e.description,e.amount_cents,e.note,e.source_id,e.destination_id,e.kind,cv.category_id current_category,
   prior.description prior_desc,prior.amount_cents prior_amount,prior.due_offset prior_due,prior.note prior_note,prior.source_id prior_src,prior.destination_id prior_dst,prior.kind prior_kind,prior.end_count prior_count,prior.category_id prior_category
   from gestamax_private.recurring_occurrences o join public.entries e on e.id=o.entry_id
   left join public.category_versions cv on cv.id=e.category_version_id and cv.workspace_id=e.workspace_id
   join gestamax_private.recurring_versions prior on (prior.workspace_id,prior.series_id,prior.version)=(o.workspace_id,o.series_id,o.version)
   where o.workspace_id=p_workspace and o.series_id=p_series and o.scheduled_date>=p_from and e.competence=o.scheduled_date and e.status='planned'
   and not exists(select 1 from gestamax_private.entry_events ev where ev.entry_id=e.id)
  loop
   if (prev.description,prev.amount_cents,prev.due_date,prev.note,prev.source_id,prev.destination_id,prev.kind,prev.current_category) is distinct from
    (prev.prior_desc,gestamax_private.occurrence_value(s.total_cents,prev.prior_amount,prev.prior_count,prev.ordinal),prev.competence+prev.prior_due,prev.prior_note,prev.prior_src,prev.prior_dst,prev.prior_kind,prev.prior_category) then continue;end if;
   perform gestamax_private.save_entry(p_workspace,prev.entry_id,prev.revision,v.kind,btrim(p_description),gestamax_private.occurrence_value(s.total_cents,amount,v.end_count,prev.ordinal),v.source_id,v.destination_id,v.category_id,prev.competence,prev.competence+p_due_offset,v.note);
   update gestamax_private.recurring_occurrences set version=v.version+1 where workspace_id=p_workspace and series_id=p_series and ordinal=prev.ordinal;
  end loop;
 else
  if p_from is not null or p_description is not null or p_amount is not null or p_due_offset is not null then raise exception 'INVALID_SERIES_ACTION' using errcode='22023';end if;
  if (p_action='pause' and s.state<>'active') or (p_action='resume' and s.state<>'paused') then raise exception 'INVALID_TRANSITION' using errcode='23514';end if;
  update gestamax_private.recurring_series set state=case p_action when 'pause' then 'paused' when 'resume' then 'active' else 'ended' end where id=p_series;
 end if;
 update gestamax_private.recurring_series set revision=revision+1,last_attempt_at=null where id=p_series;
 insert into gestamax_private.recurring_commands(id,workspace_id,series_id,actor_member_id,payload) values(p_command,p_workspace,p_series,actor,payload);
 return p_command;
end $$;
-- New list preserves the P10 wire contract for older builds.
create function gestamax_private.list_series_v2(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_id uuid,anchor_date date,due_offset integer,unit text,step integer,end_date date,end_count integer,generated_count bigint,next_date date,can_generate boolean,state text,revision bigint,total_cents text)
language sql stable security definer set search_path='' as $$
 with latest as(select distinct on (v.series_id) v.* from gestamax_private.recurring_versions v where v.workspace_id=p_workspace order by v.series_id,v.version desc),
 visible as(select v.*,s.state,s.revision,s.total_cents,o.n,gestamax_private.recurrence_date(v.anchor_date,v.unit,v.step,o.next_ordinal) nd
 from latest v join gestamax_private.recurring_series s on s.id=v.series_id and s.workspace_id=v.workspace_id
 cross join lateral(select count(*) n,coalesce(max(ordinal)+1,0) next_ordinal from gestamax_private.recurring_occurrences o where o.workspace_id=v.workspace_id and o.series_id=v.series_id) o
 where gestamax_private.active_member(p_workspace) is not null and gestamax_private.verified_email() is not null and gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'read'))
 select series_id,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,n,
 case when (end_count is null or n<end_count) and (end_date is null or nd<=end_date) then nd end,
 gestamax_private.entry_permission(p_workspace,source_id,destination_id,'write'),state,revision,total_cents::text
 from visible order by series_id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create or replace function gestamax_private.list_recurring(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_id uuid,anchor_date date,due_offset integer,unit text,step integer,end_date date,end_count integer,generated_count bigint,next_date date,can_generate boolean)
language sql stable security definer set search_path='' as $$
 select id,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,generated_count,case when state='active' then next_date end,can_generate and state='active'
 from gestamax_private.list_series_v2(p_workspace,p_offset)
$$;
create function gestamax_private.series_occurrences(p_workspace uuid,p_series uuid,p_offset integer default 0)
returns table(entry_id uuid,ordinal integer,competence date,due_date date,amount_cents bigint,status text,settled_cents text)
language sql stable security definer set search_path='' as $$
 select e.id,o.ordinal,e.competence,e.due_date,e.amount_cents,e.status,
 coalesce((select sum(case ev.action when 'settle' then ev.principal_cents when 'reverse' then -ev.principal_cents else 0 end) from gestamax_private.entry_events ev where ev.entry_id=e.id),0)::text
 from gestamax_private.recurring_occurrences o join public.entries e on (e.workspace_id,e.id)=(o.workspace_id,o.entry_id)
 join gestamax_private.recurring_versions v on (v.workspace_id,v.series_id,v.version)=(o.workspace_id,o.series_id,o.version)
 where o.workspace_id=p_workspace and o.series_id=p_series and gestamax_private.verified_email() is not null
 and gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'read') and gestamax_private.entry_permission(p_workspace,e.source_id,e.destination_id,'read')
 order by o.ordinal limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.create_installment(p_workspace uuid,p_series uuid,p_kind text,p_description text,p_total bigint,p_source uuid,p_destination uuid,p_category uuid,p_anchor date,p_due_offset integer,p_unit text,p_step integer,p_count integer,p_note text)
returns uuid language sql security invoker set search_path='' as $$select gestamax_private.create_installment(p_workspace,p_series,p_kind,p_description,p_total,p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_count,p_note)$$;
create function public.change_series(p_workspace uuid,p_series uuid,p_command uuid,p_revision bigint,p_action text,p_from date,p_description text,p_amount bigint,p_due_offset integer)
returns uuid language sql security invoker set search_path='' as $$select gestamax_private.change_series(p_workspace,p_series,p_command,p_revision,p_action,p_from,p_description,p_amount,p_due_offset)$$;
create function public.list_series_v2(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_id uuid,anchor_date date,due_offset integer,unit text,step integer,end_date date,end_count integer,generated_count bigint,next_date date,can_generate boolean,state text,revision bigint,total_cents text)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_series_v2(p_workspace,p_offset)$$;
create function public.series_occurrences(p_workspace uuid,p_series uuid,p_offset integer default 0)
returns table(entry_id uuid,ordinal integer,competence date,due_date date,amount_cents bigint,status text,settled_cents text)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.series_occurrences(p_workspace,p_series,p_offset)$$;
revoke all on function gestamax_private.create_installment(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,integer,text),public.create_installment(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,integer,text),gestamax_private.change_series(uuid,uuid,uuid,bigint,text,date,text,bigint,integer),public.change_series(uuid,uuid,uuid,bigint,text,date,text,bigint,integer),gestamax_private.list_series_v2(uuid,integer),public.list_series_v2(uuid,integer),gestamax_private.series_occurrences(uuid,uuid,integer),public.series_occurrences(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.create_installment(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,integer,text),public.create_installment(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,integer,text),gestamax_private.change_series(uuid,uuid,uuid,bigint,text,date,text,bigint,integer),public.change_series(uuid,uuid,uuid,bigint,text,date,text,bigint,integer),gestamax_private.list_series_v2(uuid,integer),public.list_series_v2(uuid,integer),gestamax_private.series_occurrences(uuid,uuid,integer),public.series_occurrences(uuid,uuid,integer) to authenticated;
commit;
