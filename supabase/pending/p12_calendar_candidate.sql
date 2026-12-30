-- P12 candidate: read-only calendar; due/actual/virtual are separate event classes.
begin;
create function gestamax_private.calendar_ordinal(p_anchor date,p_unit text,p_step integer,p_date date)
returns integer language sql immutable strict set search_path='' as $$
 select greatest(0,least(100001,case p_unit
 when 'day' then (p_date-p_anchor)/p_step
 when 'week' then (p_date-p_anchor)/(7*p_step)
 when 'month' then ((extract(year from p_date)::int-extract(year from p_anchor)::int)*12+extract(month from p_date)::int-extract(month from p_anchor)::int)/p_step-1
 when 'year' then (extract(year from p_date)::int-extract(year from p_anchor)::int)/p_step-1 end))
$$;
revoke all on function gestamax_private.calendar_ordinal(date,text,integer,date) from public,anon,authenticated,service_role;

create function gestamax_private.calendar_events(p_workspace uuid,p_month date,p_offset integer default 0)
returns table(event_id text,entry_id uuid,series_id uuid,source_id uuid,destination_id uuid,kind text,description text,event_date date,competence date,due_date date,status text,origin text,amount_cents text,cash_cents text)
language sql stable security definer set search_path='' as $$
 with bounds as (
 select p_month lo,(p_month+interval '1 month')::date hi
 where p_month=date_trunc('month',p_month)::date and p_month between '1901-01-01' and '9998-12-01'
 and gestamax_private.active_member(p_workspace) is not null and gestamax_private.verified_email() is not null),
 visible_entries as (
 select e.* from public.entries e cross join bounds b
 where e.workspace_id=p_workspace and gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read')
 and (e.due_date>=b.lo and e.due_date<b.hi or exists(select 1 from gestamax_private.entry_events ev where ev.workspace_id=e.workspace_id and ev.entry_id=e.id and ev.action in('settle','reverse') and ev.effective_date>=b.lo and ev.effective_date<b.hi))
 ),
 due as (
 select 'due:'||e.id as event_id,e.id entry_id,null::uuid series_id,e.source_id,e.destination_id,e.kind,e.description,e.due_date event_date,e.competence,e.due_date,
 case when e.status in('planned','partial') and e.due_date<(statement_timestamp() at time zone w.timezone)::date then 'overdue' else e.status end status,
 'due'::text origin,
 (case when e.status in('canceled','paid') then 0 else greatest(0,e.amount_cents::numeric-coalesce((select sum(case ev.action when 'settle' then ev.principal_cents when 'reverse' then -ev.principal_cents else 0 end) from gestamax_private.entry_events ev where ev.workspace_id=e.workspace_id and ev.entry_id=e.id),0)) end)::text amount_cents,'0'::text cash_cents
 from visible_entries e join public.workspaces w on w.id=e.workspace_id cross join bounds b where e.due_date>=b.lo and e.due_date<b.hi),
 actual as (
 select 'cash:'||ev.id,e.id,null::uuid,e.source_id,e.destination_id,e.kind,e.description,ev.effective_date,e.competence,e.due_date,ev.action,'actual'::text,
 (case when ev.action='reverse' then -ev.principal_cents else ev.principal_cents end)::text,
 (case when ev.action='reverse' then -ev.cash_cents else ev.cash_cents end)::text
 from visible_entries e join gestamax_private.entry_events ev on (ev.workspace_id,ev.entry_id)=(e.workspace_id,e.id)
 cross join bounds b where ev.action in ('settle','reverse') and ev.effective_date>=b.lo and ev.effective_date<b.hi),
 active_series as (
 select s.id,s.total_cents,v.anchor_date,v.unit,v.step,v.end_count,v.end_date,
 coalesce((select max(o.ordinal)+1 from gestamax_private.recurring_occurrences o where (o.workspace_id,o.series_id)=(s.workspace_id,s.id)),0) next_n
 from gestamax_private.recurring_series s cross join bounds b
 cross join lateral(select v.* from gestamax_private.recurring_versions v where (v.workspace_id,v.series_id)=(s.workspace_id,s.id) order by version desc limit 1)v
 where s.workspace_id=p_workspace and s.state='active'
 and gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'read')),
 candidates as (
 select s.*,g.n,gestamax_private.recurrence_date(s.anchor_date,s.unit,s.step,g.n) d
 from active_series s cross join bounds b
 cross join lateral generate_series(greatest(s.next_n,gestamax_private.calendar_ordinal(s.anchor_date,s.unit,s.step,b.lo-365)),
 least(100000,coalesce(s.end_count-1,100000),gestamax_private.calendar_ordinal(s.anchor_date,s.unit,s.step,b.hi)+3))g(n)),
 virtual as (
 select 'virtual:'||s.id||':'||s.n,null::uuid,s.id,v.source_id,v.destination_id,v.kind,v.description,s.d+v.due_offset,s.d,s.d+v.due_offset,
 'virtual'::text,'virtual'::text,
 gestamax_private.occurrence_value(s.total_cents,v.amount_cents,v.end_count,s.n)::text,'0'::text
 from candidates s cross join bounds b
 cross join lateral (select v.* from gestamax_private.recurring_versions v where v.workspace_id=p_workspace and v.series_id=s.id and v.effective_from<=s.d order by v.version desc limit 1)v
 where s.d is not null and (s.end_date is null or s.d<=s.end_date) and (s.d+v.due_offset)>=b.lo and (s.d+v.due_offset)<b.hi
 and gestamax_private.entry_permission(p_workspace,v.source_id,v.destination_id,'read')
 and not exists(select 1 from gestamax_private.recurring_occurrences o where o.workspace_id=p_workspace and o.series_id=s.id and o.ordinal=s.n)),
 events as (select * from due union all select * from actual union all select * from virtual)
 select * from events order by event_date,event_id limit 50 offset greatest(0,least(coalesce(p_offset,0),999950))
$$;
create function public.calendar_events(p_workspace uuid,p_month date,p_offset integer default 0)
returns table(event_id text,entry_id uuid,series_id uuid,source_id uuid,destination_id uuid,kind text,description text,event_date date,competence date,due_date date,status text,origin text,amount_cents text,cash_cents text)
language sql stable security invoker set search_path='' as $$
 select * from gestamax_private.calendar_events(p_workspace,p_month,p_offset)
$$;
revoke all on function gestamax_private.calendar_events(uuid,date,integer),public.calendar_events(uuid,date,integer) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.calendar_events(uuid,date,integer),public.calendar_events(uuid,date,integer) to authenticated;
commit;
