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




select set_config('p13.s',gen_random_uuid()::text,true);
select public.create_installment(current_setting('p11.w')::uuid,current_setting('p13.s')::uuid,'expense','Report expense',1000,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,1,'');
select set_config('p13.e',(select entry_id::text from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p13.s')::uuid) where ordinal=0),true);
select public.apply_entry_event(current_setting('p11.w')::uuid,current_setting('p13.e')::uuid,gen_random_uuid(),1,'settle',400,25,10,current_date,null,'');
select pg_temp.assert_true((select count(*)=1 and bool_and(planned_cents='1000' and principal_cents='400' and remaining_cents='600' and cash_cents='0') from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where origin='competence'),'DRE principal separate from cash');
select pg_temp.assert_true((select count(*)=1 and bool_and(cash_cents='-415') from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where origin='cash'),'cash nets interest and discount');
select pg_temp.assert_true((select count(*)=1 and bool_and(remaining_cents='600') from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where origin='due'),'payables only remaining');
select set_config('p13.t',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p11.w')::uuid,current_setting('p13.t')::uuid,'transfer','Private report transfer',300,current_setting('p11.a')::uuid,current_setting('p11.b')::uuid,null,current_date,0,'month',1,null,1,'');
select set_config('p13.te',(select entry_id::text from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p13.t')::uuid) where ordinal=0),true);
select public.apply_entry_event(current_setting('p11.w')::uuid,current_setting('p13.te')::uuid,gen_random_uuid(),1,'settle',300,0,0,current_date,null,'');
select pg_temp.assert_true((select count(*)=2 and sum(cash_cents::numeric)=0 from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where kind='transfer' and origin='cash'),'transfer net zero across both accounts');
select pg_temp.assert_true((select count(*)=0 from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where kind='transfer' and origin in('due','competence')),'transfers excluded from DRE and payable');
select pg_temp.assert_true((select sum(cash_cents::numeric)=29585 from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where origin in('opening','base','cash')),'cash reconciles opening and real movements');
select public.manage_access(current_setting('p11.w')::uuid,'grant_user','00000000-0000-4000-9100-000000000024',p_account=>current_setting('p11.a')::uuid,p_read=>true,p_write=>false,p_comment=>false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=1 and bool_and(entry_id is null and destination_id is null and description='Transferência restrita' and cash_cents='-300') from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where kind='transfer'),'restricted leg mask and scoped cash');
select pg_temp.assert_true((select sum(cash_cents::numeric)=9285 from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date) where origin in('opening','base','cash')),'one leg scoped balance');
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000005',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000005","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date)),'foreign workspace denied');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.report_rows(current_setting('p11.w')::uuid,current_date,current_date)$q$,'42501','anonymous report denied');
reset role;
rollback;
