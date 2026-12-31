-- P13 candidate: report records read-only; competence, cash and pending obligations never mixed.
begin;
create function gestamax_private.report_rows(p_workspace uuid,p_from date,p_to date,p_offset integer default 0)
returns table(row_id text,origin text,report_date date,kind text,entry_id uuid,account_id uuid,source_id uuid,destination_id uuid,category_id uuid,category_name text,bucket text,responsible_id uuid,description text,status text,planned_cents text,principal_cents text,cash_cents text,remaining_cents text)
language sql stable security definer set search_path='' as $$
with b as (select p_from lo,p_to hi where p_from between '1901-01-01' and '9998-12-31' and p_to between p_from and '9998-12-31' and p_to-p_from<=366
 and gestamax_private.active_member(p_workspace) is not null and gestamax_private.verified_email() is not null),
 ac as (select a.* from public.accounts a cross join b where a.workspace_id=p_workspace and a.kind<>'credit_card' and gestamax_private.has_account_permission(p_workspace,a.id,'read')),
 visible as (select e.*,v.category_id,v.name cat_name,v.dre_bucket bucket,
 coalesce(s.principal,0) principal
 from public.entries e cross join b
 left join public.category_versions v on (v.workspace_id,v.id)=(e.workspace_id,e.category_version_id)
 left join lateral(select sum(case ev.action when 'settle' then ev.principal_cents when 'reverse' then -ev.principal_cents else 0 end)::numeric principal from gestamax_private.entry_events ev where (ev.workspace_id,ev.entry_id)=(e.workspace_id,e.id))s on true
 where e.workspace_id=p_workspace and e.kind in('income','expense') and e.status<>'canceled' and gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read')
 and (e.competence between b.lo and b.hi or e.due_date between b.lo and b.hi)),
 competence as (
 select 'competence:'||e.id row_id,'competence'::text origin,e.competence report_date,e.kind,e.id entry_id,coalesce(e.source_id,e.destination_id) account_id,e.source_id,e.destination_id,e.category_id,e.cat_name category_name,e.bucket,e.created_by responsible_id,e.description,e.status,e.amount_cents::text planned_cents,e.principal::text principal_cents,'0'::text cash_cents,(e.amount_cents::numeric-e.principal)::text remaining_cents
 from visible e cross join b where e.competence between b.lo and b.hi),
 due as (
 select 'due:'||e.id,'due',e.due_date,e.kind,e.id,coalesce(e.source_id,e.destination_id),e.source_id,e.destination_id,e.category_id,e.cat_name,e.bucket,e.created_by,e.description,
 case when e.due_date<(statement_timestamp() at time zone w.timezone)::date then 'overdue' else e.status end,e.amount_cents::text,e.principal::text,'0',(e.amount_cents::numeric-e.principal)::text
 from visible e join public.workspaces w on w.id=e.workspace_id cross join b where e.due_date between b.lo and b.hi and e.amount_cents::numeric>e.principal),
 legs as (
 select a.id account_id,e.id entry_id,e.kind,e.source_id,e.destination_id,e.category_version_id,e.created_by,e.description,e.status,ev.id event_id,ev.effective_date,ev.action,
 (case when e.destination_id=a.id then 1 else -1 end)::numeric*(case when ev.action='reverse' then -1 else 1 end)*ev.cash_cents::numeric delta,
 gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read') full_read
 from ac a join public.entries e on e.workspace_id=a.workspace_id and (e.source_id=a.id or e.destination_id=a.id)
 join gestamax_private.entry_events ev on (ev.workspace_id,ev.entry_id)=(e.workspace_id,e.id) and ev.action in('settle','reverse')),
 cash as (
 select 'cash:'||l.event_id||':'||l.account_id,'cash',l.effective_date,l.kind,case when l.full_read then l.entry_id end,l.account_id,
 case when l.source_id=l.account_id or l.full_read then l.source_id end,case when l.destination_id=l.account_id or l.full_read then l.destination_id end,
 case when l.full_read then v.category_id end,case when l.full_read then v.name end,case when l.full_read then v.dre_bucket end,case when l.full_read then l.created_by end,
 case when l.full_read then l.description else 'Transferência restrita' end,l.action,'0','0',l.delta::text,'0'
 from legs l cross join b left join public.category_versions v on v.workspace_id=p_workspace and v.id=l.category_version_id where l.effective_date between b.lo and b.hi),
 balances as (
 select 'opening:'||a.id,'opening',b.lo,'balance',null::uuid,a.id,null::uuid,null::uuid,null::uuid,null::text,null::text,null::uuid,a.name,'opening','0','0',
 ((case when a.opening_date<b.lo then a.opening_cents else 0 end)::numeric+coalesce((select sum(l.delta) from legs l where l.account_id=a.id and l.effective_date<b.lo),0))::text,'0'
 from ac a cross join b
 union all
 select 'base:'||a.id,'base',a.opening_date,'balance',null::uuid,a.id,null::uuid,null::uuid,null::uuid,null::text,null::text,null::uuid,a.name,'base','0','0',a.opening_cents::text,'0'
 from ac a cross join b where a.opening_date between b.lo and b.hi),
 all_rows as(select * from competence union all select * from due union all select * from cash union all select * from balances)
 select * from all_rows order by report_date,row_id limit 50 offset greatest(0,least(coalesce(p_offset,0),999950))
$$;
create function public.report_rows(p_workspace uuid,p_from date,p_to date,p_offset integer default 0)
returns table(row_id text,origin text,report_date date,kind text,entry_id uuid,account_id uuid,source_id uuid,destination_id uuid,category_id uuid,category_name text,bucket text,responsible_id uuid,description text,status text,planned_cents text,principal_cents text,cash_cents text,remaining_cents text)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.report_rows(p_workspace,p_from,p_to,p_offset)$$;
revoke all on function gestamax_private.report_rows(uuid,date,date,integer),public.report_rows(uuid,date,date,integer) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.report_rows(uuid,date,date,integer),public.report_rows(uuid,date,date,integer) to authenticated;
commit;
