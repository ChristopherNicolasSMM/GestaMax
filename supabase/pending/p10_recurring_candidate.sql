-- P10 candidate: not in deployable migrations until the P09.1 gate.
begin;
create table gestamax_private.recurring_series (
 id uuid primary key, workspace_id uuid not null references public.workspaces(id),
 creator_member_id uuid not null, created_at timestamptz not null default now(),
 unique(workspace_id,id),
 foreign key(workspace_id,creator_member_id) references public.members(workspace_id,id)
);
create table gestamax_private.recurring_versions (
 workspace_id uuid not null, series_id uuid not null, version integer not null check(version>0),
 kind text not null check(kind in ('income','expense','transfer')),
 description text not null check(char_length(btrim(description)) between 1 and 100),
 amount_cents bigint not null check(amount_cents between 1 and 9007199254740991),
 source_id uuid, destination_id uuid, category_id uuid,
 anchor_date date not null check(anchor_date between '1900-01-01' and '9998-12-31'),
 due_offset integer not null check(due_offset between 0 and 365),
 unit text not null check(unit in ('day','week','month','year')),
 step integer not null check(step between 1 and 365),
 end_date date, end_count integer,
 note text not null default '' check(char_length(note)<=254),
 primary key(workspace_id,series_id,version),
 foreign key(workspace_id,series_id) references gestamax_private.recurring_series(workspace_id,id),
 foreign key(workspace_id,source_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,destination_id) references public.accounts(workspace_id,id),
 foreign key(workspace_id,category_id) references public.categories(workspace_id,id),
 check(end_date is null or (end_date>=anchor_date and end_date<='9998-12-31')),
 check(end_count is null or end_count between 1 and 10000),
 check(end_date is null or end_count is null),
 check((kind='income' and source_id is null and destination_id is not null and category_id is not null)
 or (kind='expense' and source_id is not null and destination_id is null and category_id is not null)
 or (kind='transfer' and source_id is not null and destination_id is not null and source_id<>destination_id and category_id is null))
);
create table gestamax_private.recurring_occurrences (
 workspace_id uuid not null, series_id uuid not null, ordinal integer not null check(ordinal>=0),
 version integer not null, scheduled_date date not null, entry_id uuid not null unique,
 primary key(workspace_id,series_id,ordinal),
 foreign key(workspace_id,series_id,version) references gestamax_private.recurring_versions(workspace_id,series_id,version),
 foreign key(workspace_id,entry_id) references public.entries(workspace_id,id)
);
create index recurring_series_creator on gestamax_private.recurring_series(workspace_id,creator_member_id);
create index recurring_versions_source on gestamax_private.recurring_versions(workspace_id,source_id);
create index recurring_versions_destination on gestamax_private.recurring_versions(workspace_id,destination_id);
create index recurring_versions_category on gestamax_private.recurring_versions(workspace_id,category_id);
alter table gestamax_private.recurring_series enable row level security;
alter table gestamax_private.recurring_versions enable row level security;
alter table gestamax_private.recurring_occurrences enable row level security;
revoke all on gestamax_private.recurring_series,gestamax_private.recurring_versions,gestamax_private.recurring_occurrences from public,anon,authenticated,service_role;

-- Always compute from original anchor, never from previous shortened date.
create function gestamax_private.recurrence_date(p_anchor date,p_unit text,p_step integer,p_ordinal integer)
returns date language plpgsql immutable strict set search_path='' as $$
declare result date;
begin
 if p_step not between 1 and 365 or p_ordinal not between 0 and 100000 or p_unit not in ('day','week','month','year')
 then raise exception 'INVALID_RECURRENCE' using errcode='22023'; end if;
 result:=case p_unit when 'day' then p_anchor+(p_step*p_ordinal)
 when 'week' then p_anchor+(7*p_step*p_ordinal)
 when 'month' then (p_anchor+make_interval(months=>p_step*p_ordinal))::date
 when 'year' then (p_anchor+make_interval(years=>p_step*p_ordinal))::date end;
 if result>'9998-12-31'::date then return null; end if;
 return result;
exception when datetime_field_overflow or interval_field_overflow then return null;
end $$;

create function gestamax_private.generate_recurring(p_workspace uuid,p_series uuid,p_through date default null)
returns integer language plpgsql security definer set search_path='' as $$
declare v gestamax_private.recurring_versions%rowtype; actor uuid; n integer; d date; eid uuid; made integer:=0;
 horizon date:=coalesce(p_through,(current_date+interval '12 months')::date);
begin
 perform 1 from public.workspaces where id=p_workspace and active and currency_code='BRL' for update;
 actor:=gestamax_private.active_member(p_workspace);
 if actor is null or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 if horizon> (current_date+interval '60 months')::date or horizon<'1900-01-01' then raise exception 'INVALID_HORIZON' using errcode='22023'; end if;
 select * into v from gestamax_private.recurring_versions where workspace_id=p_workspace and series_id=p_series order by version desc limit 1;
 if not found or not gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'write') then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
 -- No mutable cursor or date advancement that can skip failed occurrences.
 select coalesce(max(ordinal)+1,0) into n from gestamax_private.recurring_occurrences where workspace_id=p_workspace and series_id=p_series;
 while made<400 and n<=100000 loop
  exit when v.end_count is not null and n>=v.end_count;
  d:=gestamax_private.recurrence_date(v.anchor_date,v.unit,v.step,n);
  exit when d is null or d>horizon or (v.end_date is not null and d>v.end_date);
  eid:=gen_random_uuid();
  perform gestamax_private.save_entry(p_workspace,eid,0,v.kind,v.description,v.amount_cents,v.source_id,v.destination_id,v.category_id,d,d+v.due_offset,v.note);
  insert into gestamax_private.recurring_occurrences values(p_workspace,p_series,n,v.version,d,eid);
  n:=n+1; made:=made+1;
 end loop;
 return made;
end $$;

create function gestamax_private.create_recurring(p_workspace uuid,p_series uuid,p_kind text,p_description text,p_amount_cents bigint,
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

create function gestamax_private.list_recurring(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_id uuid,anchor_date date,due_offset integer,unit text,step integer,end_date date,end_count integer,generated_count bigint,next_date date,can_generate boolean)
language sql stable security definer set search_path='' as $$
 with visible as (
 select v.*, o.n,gestamax_private.recurrence_date(v.anchor_date,v.unit,v.step,o.next_ordinal) nd
 from gestamax_private.recurring_versions v
 cross join lateral(select count(*) n,coalesce(max(ordinal)+1,0) next_ordinal from gestamax_private.recurring_occurrences o where o.workspace_id=v.workspace_id and o.series_id=v.series_id) o
 where v.workspace_id=p_workspace and v.version=1 and gestamax_private.active_member(p_workspace) is not null and gestamax_private.verified_email() is not null
 and gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'read'))
 select series_id,kind,description,amount_cents,source_id,destination_id,category_id,anchor_date,due_offset,unit,step,end_date,end_count,n,
 case when (end_count is null or n<end_count) and (end_date is null or nd<=end_date) then nd end,
 gestamax_private.entry_permission(p_workspace,source_id,destination_id,'write')
 from visible order by series_id limit 50 offset greatest(0,least(p_offset,999950))
$$;

create function public.create_recurring(p_workspace uuid,p_series uuid,p_kind text,p_description text,p_amount_cents bigint,p_source uuid,p_destination uuid,p_category uuid,p_anchor date,p_due_offset integer,p_unit text,p_step integer,p_end_date date,p_end_count integer,p_note text)
returns uuid language sql security invoker set search_path='' as $$select gestamax_private.create_recurring(p_workspace,p_series,p_kind,p_description,p_amount_cents,p_source,p_destination,p_category,p_anchor,p_due_offset,p_unit,p_step,p_end_date,p_end_count,p_note)$$;
create function public.generate_recurring(p_workspace uuid,p_series uuid,p_through date default null)
returns integer language sql security invoker set search_path='' as $$select gestamax_private.generate_recurring(p_workspace,p_series,p_through)$$;
create function public.list_recurring(p_workspace uuid,p_offset integer default 0)
returns table(id uuid,kind text,description text,amount_cents bigint,source_id uuid,destination_id uuid,category_id uuid,anchor_date date,due_offset integer,unit text,step integer,end_date date,end_count integer,generated_count bigint,next_date date,can_generate boolean)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_recurring(p_workspace,p_offset)$$;
revoke all on function gestamax_private.recurrence_date(date,text,integer,integer) from public,anon,authenticated,service_role;
revoke all on function gestamax_private.create_recurring(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,date,integer,text),public.create_recurring(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,date,integer,text),gestamax_private.generate_recurring(uuid,uuid,date),public.generate_recurring(uuid,uuid,date),gestamax_private.list_recurring(uuid,integer),public.list_recurring(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.create_recurring(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,date,integer,text),public.create_recurring(uuid,uuid,text,text,bigint,uuid,uuid,uuid,date,integer,text,integer,date,integer,text),gestamax_private.generate_recurring(uuid,uuid,date),public.generate_recurring(uuid,uuid,date),gestamax_private.list_recurring(uuid,integer),public.list_recurring(uuid,integer) to authenticated;
commit;
