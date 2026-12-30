-- P09: extrato, comentários, auditoria e resumo mensal (dev).
begin;
create table gestamax_private.entry_comments(
 id uuid primary key,workspace_id uuid not null,entry_id uuid not null,actor_member_id uuid not null,
 source_id uuid,destination_id uuid,
 body text not null check(char_length(btrim(body)) between 1 and 254),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(workspace_id,entry_id) references public.entries(workspace_id,id),
 foreign key(workspace_id,actor_member_id) references public.members(workspace_id,id)
);
create index entry_comments_entry on gestamax_private.entry_comments(workspace_id,entry_id,created_at,id);
create index entry_comments_actor on gestamax_private.entry_comments(workspace_id,actor_member_id);
alter table gestamax_private.entry_comments enable row level security;
revoke all on gestamax_private.entry_comments from public,anon,authenticated,service_role;

create function gestamax_private.entry_permission(w uuid,src uuid,dst uuid,perm text) returns boolean
language sql stable security definer set search_path='' as $$
 select (src is not null or dst is not null) and gestamax_private.active_member(w) is not null
 and (src is null or gestamax_private.has_account_permission(w,src,perm))
 and (dst is null or gestamax_private.has_account_permission(w,dst,perm))
$$;

create function gestamax_private.add_entry_comment(p_workspace uuid,p_entry uuid,p_id uuid,p_body text) returns uuid
language plpgsql security definer set search_path='' as $$
declare e public.entries%rowtype; actor uuid; prior gestamax_private.entry_comments%rowtype;
begin
 perform 1 from public.workspaces where id=p_workspace and active for update;
 if not found or gestamax_private.verified_email() is null then raise exception 'ACCESS_DENIED' using errcode='42501';end if;
 actor:=gestamax_private.active_member(p_workspace);
 select * into e from public.entries where workspace_id=p_workspace and id=p_entry for update;
 if not found or not gestamax_private.entry_permission(p_workspace,e.source_id,e.destination_id,'comment') then raise exception 'ACCESS_DENIED' using errcode='42501';end if;
 if p_id is null or p_body is null or char_length(btrim(p_body)) not between 1 and 254 or char_length(p_body)>254 then raise exception 'INVALID_COMMENT' using errcode='22023';end if;
 select * into prior from gestamax_private.entry_comments where id=p_id;
 if found then
 if (prior.workspace_id,prior.entry_id,prior.actor_member_id,prior.body)=(p_workspace,p_entry,actor,btrim(p_body)) then return p_id;end if;
 raise exception 'IDEMPOTENCY_CONFLICT' using errcode='23514';end if;
 insert into gestamax_private.entry_comments(id,workspace_id,entry_id,actor_member_id,source_id,destination_id,body) values(p_id,p_workspace,p_entry,actor,e.source_id,e.destination_id,btrim(p_body));return p_id;
end $$;
create function public.add_entry_comment(p_workspace uuid,p_entry uuid,p_id uuid,p_body text) returns uuid
language sql security invoker set search_path='' as $$select gestamax_private.add_entry_comment(p_workspace,p_entry,p_id,p_body)$$;

create function gestamax_private.list_entry_comments(p_workspace uuid,p_entry uuid,p_offset integer default 0)
returns table(id uuid,body text,author text,created_at timestamptz,can_comment boolean)
language sql stable security definer set search_path='' as $$
 select c.id,c.body,p.display_name,c.created_at,gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'comment')
 from gestamax_private.entry_comments c join public.entries e on (c.workspace_id,c.entry_id)=(e.workspace_id,e.id)
 join public.members m on (m.workspace_id,m.id)=(c.workspace_id,c.actor_member_id) join public.profiles p on p.id=m.profile_id
 where c.workspace_id=p_workspace and c.entry_id=p_entry and gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read')
 and gestamax_private.entry_permission(c.workspace_id,c.source_id,c.destination_id,'read')
 order by c.created_at desc,c.id limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.list_entry_comments(p_workspace uuid,p_entry uuid,p_offset integer default 0)
returns table(id uuid,body text,author text,created_at timestamptz,can_comment boolean)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_entry_comments(p_workspace,p_entry,p_offset)$$;

-- Audit projections exclude actor auth IDs, arbitrary payloads, notes and metadata.
create function gestamax_private.audit_projection(r jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select case when r is null then null else jsonb_build_object('description',r->'description','kind',r->'kind','amount_cents',r->'amount_cents','status',r->'status','revision',r->'revision','competence',r->'competence','due_date',r->'due_date','source_id',r->'source_id','destination_id',r->'destination_id','category_version_id',r->'category_version_id') end
$$;
create function gestamax_private.list_financial_audit(p_workspace uuid,p_entry uuid default null,p_offset integer default 0)
returns table(id text,entry_id uuid,action text,author text,occurred_at timestamptz,before_row jsonb,after_row jsonb)
language sql stable security definer set search_path='' as $$
 select a.id::text,a.entry_id,a.action,p.display_name,a.occurred_at,gestamax_private.audit_projection(a.before_row),gestamax_private.audit_projection(a.after_row)
 from gestamax_private.entry_audit a join public.entries e on (a.workspace_id,a.entry_id)=(e.workspace_id,e.id)
 join public.members m on (a.workspace_id,a.actor_member_id)=(m.workspace_id,m.id) join public.profiles p on p.id=m.profile_id
 where a.workspace_id=p_workspace and (p_entry is null or a.entry_id=p_entry)
 and gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read')
 and (a.before_row is null or gestamax_private.entry_permission(a.workspace_id,(a.before_row->>'source_id')::uuid,(a.before_row->>'destination_id')::uuid,'read'))
 and gestamax_private.entry_permission(a.workspace_id,(a.after_row->>'source_id')::uuid,(a.after_row->>'destination_id')::uuid,'read')
 order by a.occurred_at desc,a.id desc limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.list_financial_audit(p_workspace uuid,p_entry uuid default null,p_offset integer default 0)
returns table(id text,entry_id uuid,action text,author text,occurred_at timestamptz,before_row jsonb,after_row jsonb)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.list_financial_audit(p_workspace,p_entry,p_offset)$$;

-- The ledger includes opening balance as a separate line and signed movements.
create function gestamax_private.account_statement(p_workspace uuid,p_account uuid,p_offset integer default 0)
returns table(id text,entry_id uuid,effective_date date,action text,description text,kind text,delta_cents text,balance_cents text)
language sql stable security definer set search_path='' as $$
 with authorized as(select a.* from public.accounts a where a.workspace_id=p_workspace and a.id=p_account and a.kind<>'credit_card' and gestamax_private.has_account_permission(p_workspace,p_account,'read')),
 ledger as(
 select 'opening'::text id,null::uuid entry_id,a.opening_date effective_date,'opening'::text action,'Saldo de abertura'::text description,'opening'::text kind,a.opening_cents::numeric delta, '-infinity'::timestamptz stamp from authorized a
 union all
 select s.id::text,e.id,s.effective_date,s.action,case when gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read') then e.description else 'Transferência restrita' end,e.kind,
 (case when e.destination_id=a.id then 1 else -1 end)*(case when s.action='reverse' then -1 else 1 end)*s.cash_cents::numeric,s.created_at
 from authorized a join public.entries e on e.workspace_id=a.workspace_id and (e.source_id=a.id or e.destination_id=a.id)
 join gestamax_private.entry_events s on (s.workspace_id,s.entry_id)=(e.workspace_id,e.id) and s.action in ('settle','reverse')
 ), calculated as(select l.*,sum(delta) over(order by l.effective_date,l.stamp,l.id rows unbounded preceding) running from ledger l)
 select c.id,c.entry_id,c.effective_date,c.action,c.description,c.kind,c.delta::text,c.running::text from calculated c
 order by c.effective_date desc,c.stamp desc,c.id desc limit 50 offset greatest(0,least(p_offset,999950))
$$;
create function public.account_statement(p_workspace uuid,p_account uuid,p_offset integer default 0)
returns table(id text,entry_id uuid,effective_date date,action text,description text,kind text,delta_cents text,balance_cents text)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.account_statement(p_workspace,p_account,p_offset)$$;

-- Monthly realized cash uses only dates of actual events, never forecasts.
create function gestamax_private.month_summary(p_workspace uuid,p_month date)
returns table(accounts_count bigint,opening_cents text,closing_cents text,income_cents text,expense_cents text,transfer_cents text,opening_changes_cents text,expected_income_cents text,expected_expense_cents text)
language sql stable security definer set search_path='' as $$
 with bounds as(select p_month lo,(p_month+interval '1 month')::date hi where p_month=date_trunc('month',p_month)::date and p_month between '1900-01-01' and '9999-11-01'),
 ac as(select a.* from public.accounts a,bounds b where a.workspace_id=p_workspace and a.kind<>'credit_card' and gestamax_private.has_account_permission(p_workspace,a.id,'read')),
 legs as(select e.kind,s.effective_date,(case when e.destination_id=a.id then 1 else -1 end)*(case when s.action='reverse' then -1 else 1 end)*s.cash_cents::numeric delta
 from ac a join public.entries e on e.workspace_id=a.workspace_id and (e.source_id=a.id or e.destination_id=a.id)
 join gestamax_private.entry_events s on (s.workspace_id,s.entry_id)=(e.workspace_id,e.id) and s.action in ('settle','reverse')),
 amounts as(select coalesce(sum(delta) filter(where effective_date<b.lo),0) before_delta,
 coalesce(sum(delta) filter(where effective_date<b.hi),0) close_delta,
 coalesce(sum(delta) filter(where effective_date>=b.lo and effective_date<b.hi and kind='income'),0) income,
 coalesce(-sum(delta) filter(where effective_date>=b.lo and effective_date<b.hi and kind='expense'),0) expense,
 coalesce(sum(delta) filter(where effective_date>=b.lo and effective_date<b.hi and kind='transfer'),0) transfer
 from legs cross join bounds b),
 bases as(select count(*) n,coalesce(sum(a.opening_cents::numeric) filter(where a.opening_date<b.lo),0) before_base,
 coalesce(sum(a.opening_cents::numeric) filter(where a.opening_date<b.hi),0) close_base from ac a cross join bounds b),
 planned as(select coalesce(sum(e.amount_cents::numeric) filter(where e.kind='income'),0) inc,coalesce(sum(e.amount_cents::numeric) filter(where e.kind='expense'),0) exp
 from public.entries e cross join bounds b where e.workspace_id=p_workspace and e.status<>'canceled' and e.kind in ('income','expense')
 and e.competence>=b.lo and e.competence<b.hi and gestamax_private.entry_permission(e.workspace_id,e.source_id,e.destination_id,'read'))
 select bases.n,(before_base+before_delta)::text,(close_base+close_delta)::text,income::text,expense::text,transfer::text,(close_base-before_base)::text,inc::text,exp::text
 from bases cross join amounts cross join planned cross join bounds where gestamax_private.active_member(p_workspace) is not null
$$;
create function public.month_summary(p_workspace uuid,p_month date)
returns table(accounts_count bigint,opening_cents text,closing_cents text,income_cents text,expense_cents text,transfer_cents text,opening_changes_cents text,expected_income_cents text,expected_expense_cents text)
language sql stable security invoker set search_path='' as $$select * from gestamax_private.month_summary(p_workspace,p_month)$$;

revoke all on function gestamax_private.entry_permission(uuid,uuid,uuid,text),gestamax_private.audit_projection(jsonb),gestamax_private.add_entry_comment(uuid,uuid,uuid,text),public.add_entry_comment(uuid,uuid,uuid,text),gestamax_private.list_entry_comments(uuid,uuid,integer),public.list_entry_comments(uuid,uuid,integer),gestamax_private.list_financial_audit(uuid,uuid,integer),public.list_financial_audit(uuid,uuid,integer),gestamax_private.account_statement(uuid,uuid,integer),public.account_statement(uuid,uuid,integer),gestamax_private.month_summary(uuid,date),public.month_summary(uuid,date) from public,anon,authenticated,service_role;
grant execute on function gestamax_private.add_entry_comment(uuid,uuid,uuid,text),public.add_entry_comment(uuid,uuid,uuid,text),gestamax_private.list_entry_comments(uuid,uuid,integer),public.list_entry_comments(uuid,uuid,integer),gestamax_private.list_financial_audit(uuid,uuid,integer),public.list_financial_audit(uuid,uuid,integer),gestamax_private.account_statement(uuid,uuid,integer),public.account_statement(uuid,uuid,integer),gestamax_private.month_summary(uuid,date),public.month_summary(uuid,date) to authenticated;
commit;
