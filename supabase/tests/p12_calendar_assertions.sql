-- Apenas DB descartável ou GestaMax-dev, rollback integral. JWT simulado.
begin;
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end$$;
create function pg_temp.assert_denied(statement text,expected text,label text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlstate<>expected then raise exception 'FAIL: % (SQLSTATE %, expected %)',label,sqlstate,expected; end if; raise notice 'PASS: %',label; return; end; raise exception 'FAIL: % (accepted)',label; end$$;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-9100-000000000001','p11-1@example.invalid',now()),('00000000-0000-4000-9100-000000000002','p11-2@example.invalid',now()),('00000000-0000-4000-9100-000000000003','p11-3@example.invalid',now()),('00000000-0000-4000-9100-000000000004','p11-4@example.invalid',now()),('00000000-0000-4000-9100-000000000005','p11-5@example.invalid',now());
insert into public.profiles(id,display_name) select id,'P11 Synthetic' from auth.users where id in ('00000000-0000-4000-9100-000000000001','00000000-0000-4000-9100-000000000002','00000000-0000-4000-9100-000000000003','00000000-0000-4000-9100-000000000004','00000000-0000-4000-9100-000000000005');
insert into public.workspaces(id,name,kind) values('00000000-0000-4000-9100-000000000010','P11 A','family'),('00000000-0000-4000-9100-000000000011','P11 B','family');
insert into public.members(id,workspace_id,profile_id,role) values
('00000000-0000-4000-9100-000000000021','00000000-0000-4000-9100-000000000010','00000000-0000-4000-9100-000000000001','owner'),
('00000000-0000-4000-9100-000000000022','00000000-0000-4000-9100-000000000010','00000000-0000-4000-9100-000000000002','admin'),
('00000000-0000-4000-9100-000000000023','00000000-0000-4000-9100-000000000010','00000000-0000-4000-9100-000000000003','member'),
('00000000-0000-4000-9100-000000000024','00000000-0000-4000-9100-000000000010','00000000-0000-4000-9100-000000000004','member'),
('00000000-0000-4000-9100-000000000025','00000000-0000-4000-9100-000000000011','00000000-0000-4000-9100-000000000005','owner');
select set_config('p11.w','00000000-0000-4000-9100-000000000010',true);
select set_config('p11.h','00000000-0000-4000-9100-000000000023',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p11.a',public.create_financial_account(current_setting('p11.w')::uuid,'00000000-0000-4000-9100-000000000021','Origem','cash',10000,'2024-01-01')::text,true);
select set_config('p11.b',public.create_financial_account(current_setting('p11.w')::uuid,'00000000-0000-4000-9100-000000000021','Destino','savings',20000,'2024-01-01')::text,true);
select set_config('p11.c',public.create_category(current_setting('p11.w')::uuid,null,'expense','Comida','','variable_expense','2024-01-01')::text,true);
select set_config('p11.i',public.create_category(current_setting('p11.w')::uuid,null,'income','Renda','','revenue','2024-01-01')::text,true);



select set_config('p12.s',gen_random_uuid()::text,true);
select public.create_installment(current_setting('p11.w')::uuid,current_setting('p12.s')::uuid,'expense','Calendar installment',1000,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,3,'');
select set_config('p12.e',(select entry_id::text from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p12.s')::uuid) where ordinal=0),true);
select public.apply_entry_event(current_setting('p11.w')::uuid,current_setting('p12.e')::uuid,gen_random_uuid(),1,'settle',100,0,0,current_date,null,'');
select pg_temp.assert_true((select count(*)=2 and sum(amount_cents::bigint) filter(where origin='due')=234 and sum(cash_cents::bigint) filter(where origin='actual')=100 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date) where entry_id=current_setting('p12.e')::uuid),'partial due and actual distinct');
select pg_temp.assert_true((select count(*)=0 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date) where origin='virtual'),'materialized ordinal not duplicated');
select set_config('p12.r',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p11.w')::uuid,current_setting('p12.r')::uuid,'expense','Future calendar',201,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,null,null,'');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p12.r')::uuid,gen_random_uuid(),1,'edit_future',(current_date+interval '14 months')::date,'Updated future',301,0);
select pg_temp.assert_true((select count(*)=1 and bool_and(amount_cents='301' and cash_cents='0' and entry_id is null and origin='virtual') from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date+interval '14 months')::date) where series_id=current_setting('p12.r')::uuid),'virtual version exact, no cash');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p12.r')::uuid,gen_random_uuid(),2,'pause',null,null,null,null);
select pg_temp.assert_true((select count(*)=0 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date+interval '14 months')::date) where series_id=current_setting('p12.r')::uuid),'paused no virtual');
select pg_temp.assert_true((select count(*)=1 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date) where description='Future calendar' and origin='due'),'pause preserves due');
select pg_temp.assert_true((select count(*)=0 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date+1)),'invalid month returns empty');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p12.r')::uuid,gen_random_uuid(),3,'resume',null,null,null,null);
select public.generate_recurring(current_setting('p11.w')::uuid,current_setting('p12.r')::uuid,(current_date+interval '14 months')::date);
select pg_temp.assert_true((select count(*)=1 and bool_and(origin='due' and amount_cents='301' and cash_cents='0') from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date+interval '14 months')::date) where description='Updated future'),'materialization replaces virtual once');
select set_config('p12.t',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p11.w')::uuid,current_setting('p12.t')::uuid,'transfer','Private transfer',100,current_setting('p11.a')::uuid,current_setting('p11.b')::uuid,null,current_date,0,'month',1,null,1,'');
select pg_temp.assert_true((select count(*)=1 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date) where kind='transfer'),'owner sees both-leg transfer');
select set_config('p12.f',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p11.w')::uuid,current_setting('p12.f')::uuid,'expense','Month end',101,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,(date_trunc('year',current_date)+interval '2 years 30 days')::date,0,'month',1,null,3,'');
select pg_temp.assert_true((select count(*)=1 and bool_and(event_date=(date_trunc('year',current_date)+interval '2 years 2 months -1 day')::date and origin='virtual') from public.calendar_events(current_setting('p11.w')::uuid,(date_trunc('year',current_date)+interval '2 years 1 month')::date) where series_id=current_setting('p12.f')::uuid),'month end virtual clamps February');
select public.manage_access(current_setting('p11.w')::uuid,'grant_user','00000000-0000-4000-9100-000000000024',p_account=>current_setting('p11.a')::uuid,p_read=>true,p_write=>false,p_comment=>false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)>0 and not bool_or(kind='transfer') from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date)),'one-leg reader cannot infer transfer');

select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000005',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000005","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date)),'cross workspace denied');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.calendar_events(current_setting('p11.w')::uuid,date_trunc('month',current_date)::date)$q$,'42501','anonymous calendar denied');
reset role;
rollback;
