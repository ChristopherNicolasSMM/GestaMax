-- Apenas DB descartável ou GestaMax-dev, rollback integral. JWT simulado.
begin;
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end$$;
create function pg_temp.assert_denied(statement text,expected text,label text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlstate<>expected then raise exception 'FAIL: % (SQLSTATE %, expected %)',label,sqlstate,expected; end if; raise notice 'PASS: %',label; return; end; raise exception 'FAIL: % (accepted)',label; end$$;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-9000-000000000001','p10-1@example.invalid',now()),('00000000-0000-4000-9000-000000000002','p10-2@example.invalid',now()),('00000000-0000-4000-9000-000000000003','p10-3@example.invalid',now()),('00000000-0000-4000-9000-000000000004','p10-4@example.invalid',now()),('00000000-0000-4000-9000-000000000005','p10-5@example.invalid',now());
insert into public.profiles(id,display_name) select id,'P10 Synthetic' from auth.users where id in ('00000000-0000-4000-9000-000000000001','00000000-0000-4000-9000-000000000002','00000000-0000-4000-9000-000000000003','00000000-0000-4000-9000-000000000004','00000000-0000-4000-9000-000000000005');
insert into public.workspaces(id,name,kind) values('00000000-0000-4000-9000-000000000010','P10 A','family'),('00000000-0000-4000-9000-000000000011','P10 B','family');
insert into public.members(id,workspace_id,profile_id,role) values
('00000000-0000-4000-9000-000000000021','00000000-0000-4000-9000-000000000010','00000000-0000-4000-9000-000000000001','owner'),
('00000000-0000-4000-9000-000000000022','00000000-0000-4000-9000-000000000010','00000000-0000-4000-9000-000000000002','admin'),
('00000000-0000-4000-9000-000000000023','00000000-0000-4000-9000-000000000010','00000000-0000-4000-9000-000000000003','member'),
('00000000-0000-4000-9000-000000000024','00000000-0000-4000-9000-000000000010','00000000-0000-4000-9000-000000000004','member'),
('00000000-0000-4000-9000-000000000025','00000000-0000-4000-9000-000000000011','00000000-0000-4000-9000-000000000005','owner');
select set_config('p10.w','00000000-0000-4000-9000-000000000010',true);
select set_config('p10.h','00000000-0000-4000-9000-000000000023',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9000-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p10.a',public.create_financial_account(current_setting('p10.w')::uuid,'00000000-0000-4000-9000-000000000021','Origem','cash',10000,'2024-01-01')::text,true);
select set_config('p10.b',public.create_financial_account(current_setting('p10.w')::uuid,'00000000-0000-4000-9000-000000000021','Destino','savings',20000,'2024-01-01')::text,true);
select set_config('p10.c',public.create_category(current_setting('p10.w')::uuid,null,'expense','Comida','','variable_expense','2024-01-01')::text,true);
select set_config('p10.i',public.create_category(current_setting('p10.w')::uuid,null,'income','Renda','','revenue','2024-01-01')::text,true);

select set_config('p10.s',gen_random_uuid()::text,true);
select pg_temp.assert_true(public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.s')::uuid,'expense','Mensalidade',12345,current_setting('p10.a')::uuid,null,current_setting('p10.c')::uuid,'2024-01-31',2,'month',1,null,4,'')=current_setting('p10.s')::uuid,'create monthly finite');
select pg_temp.assert_true((select array_agg(competence order by competence)=array['2024-01-31','2024-02-29','2024-03-31','2024-04-30']::date[] from public.entries where description='Mensalidade'),'month end anchor returns after leap February');
select pg_temp.assert_true((select count(*)=4 and bool_and(due_date=competence+2 and amount_cents=12345 and status='planned') from public.entries where description='Mensalidade'),'exact cents due offset and no settlement');
select pg_temp.assert_true((select count(*)=1 and bool_and(generated_count=4 and next_date is null) from public.list_recurring(current_setting('p10.w')::uuid)),'series completed by quantity');
select pg_temp.assert_true(public.generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.s')::uuid)=0,'generation retry is empty');
select pg_temp.assert_true(public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.s')::uuid,'expense','Mensalidade',12345,current_setting('p10.a')::uuid,null,current_setting('p10.c')::uuid,'2024-01-31',2,'month',1,null,4,'')=current_setting('p10.s')::uuid,'creation retry same UUID');
select pg_temp.assert_denied($q$select public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.s')::uuid,'expense','Changed',12345,current_setting('p10.a')::uuid,null,current_setting('p10.c')::uuid,'2024-01-31',2,'month',1,null,4,'')$q$,'23514','changed retry rejected');
select pg_temp.assert_true((select balance_cents='10000' from public.account_balances(current_setting('p10.w')::uuid) where account_id=current_setting('p10.a')::uuid),'recurrence does not touch cash');
select set_config('p10.t',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.t')::uuid,'transfer','Reserva',501,current_setting('p10.a')::uuid,current_setting('p10.b')::uuid,null,'2024-02-29',0,'year',1,'2025-02-28',null,'');
select pg_temp.assert_true((select array_agg(competence order by competence)=array['2024-02-29','2025-02-28']::date[] from public.entries where description='Reserva'),'year leap and inclusive end date');
select set_config('p10.daily',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.daily')::uuid,'income','Diária',1,null,current_setting('p10.a')::uuid,current_setting('p10.i')::uuid,greatest(current_date,'2024-01-01'),0,'day',2,null,null,'');
select pg_temp.assert_true((select generated_count between 182 and 184 and next_date>current_date+interval '12 months' from public.list_recurring(current_setting('p10.w')::uuid) where id=current_setting('p10.daily')::uuid),'indefinite every two days bounded at twelve months');
select pg_temp.assert_true(public.generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.daily')::uuid,(current_date+interval '13 months')::date)>0,'extend indefinite horizon');
select pg_temp.assert_true(public.generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.daily')::uuid,(current_date+interval '13 months')::date)=0,'extension retry idempotent');
select pg_temp.assert_denied($q$select public.generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.daily')::uuid,(current_date+interval '61 months')::date)$q$,'22023','unbounded horizon rejected');
select pg_temp.assert_denied($q$select public.create_recurring(current_setting('p10.w')::uuid,gen_random_uuid(),'income','Invalid',1,null,current_setting('p10.a')::uuid,current_setting('p10.i')::uuid,current_date,0,'day',0,null,null,'')$q$,'22023','zero step rejected');
select pg_temp.assert_denied($q$select public.create_recurring(current_setting('p10.w')::uuid,gen_random_uuid(),'income','Invalid',1,null,current_setting('p10.a')::uuid,current_setting('p10.i')::uuid,current_date,0,'week',1,current_date,2,'')$q$,'22023','two end rules rejected');
select public.create_recurring(current_setting('p10.w')::uuid,gen_random_uuid(),'expense','Quinzenal',205,current_setting('p10.a')::uuid,null,current_setting('p10.c')::uuid,'2024-01-01',0,'week',2,null,3,'');
select pg_temp.assert_true((select array_agg(competence order by competence)=array['2024-01-01','2024-01-15','2024-01-29']::date[] from public.entries where description='Quinzenal'),'custom fortnight frequency');
select set_config('p10.atomiccat',public.create_category(current_setting('p10.w')::uuid,null,'expense','Temporária','','variable_expense','2024-01-01')::text,true);
select set_config('p10.atomicver',(select id::text from public.category_versions where category_id=current_setting('p10.atomiccat')::uuid),true);
select public.version_category(current_setting('p10.w')::uuid,current_setting('p10.atomiccat')::uuid,current_setting('p10.atomicver')::uuid,'Temporária','','variable_expense','2024-02-01',false);
select set_config('p10.atomic',gen_random_uuid()::text,true);
select pg_temp.assert_denied($q$select public.create_recurring(current_setting('p10.w')::uuid,current_setting('p10.atomic')::uuid,'expense','Atomic',100,current_setting('p10.a')::uuid,null,current_setting('p10.atomiccat')::uuid,'2024-01-01',0,'month',1,null,2,'')$q$,'22023','invalid future category rolls back batch');
select pg_temp.assert_true((select count(*)=0 from public.entries where description='Atomic'),'failed batch leaves no entries');
select pg_temp.assert_true((select count(*)=0 from public.list_recurring(current_setting('p10.w')::uuid) where id=current_setting('p10.atomic')::uuid),'failed create leaves no series');
select pg_temp.assert_denied('select * from gestamax_private.recurring_series','42501','series private tables denied');
select pg_temp.assert_denied('select * from gestamax_private.recurring_occurrences','42501','occurrence mapping private');

-- Worker cannot be called by clients, and no JWT is needed or fabricated inside the privileged job.
select pg_temp.assert_denied('select gestamax_private.run_recurring_worker()','42501','authenticated worker denied');
select set_config('p10.worker',gen_random_uuid()::text,true);

reset role;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
-- Private synthetic fixture with zero materialized occurrences, to simulate a due worker.
insert into gestamax_private.recurring_series(id,workspace_id,creator_member_id) values(current_setting('p10.worker')::uuid,current_setting('p10.w')::uuid,'00000000-0000-4000-9000-000000000021');
insert into gestamax_private.recurring_versions(workspace_id,series_id,version,kind,description,amount_cents,source_id,category_id,anchor_date,due_offset,unit,step)
values(current_setting('p10.w')::uuid,current_setting('p10.worker')::uuid,1,'expense','Worker scheduled',39,current_setting('p10.a')::uuid,current_setting('p10.c')::uuid,current_date,0,'month',1);
select pg_temp.assert_true(gestamax_private.run_recurring_worker()>0,'worker creates future forecasts without JWT');
select pg_temp.assert_true(gestamax_private.worker_generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.worker')::uuid)=0,'worker retry no duplicate');
select pg_temp.assert_true((select bool_and(status='planned' and amount_cents=39) from public.entries where description='Worker scheduled'),'worker only planned exact cents');
update public.account_access_scopes set active=false where id=current_setting('p10.a')::uuid;
select pg_temp.assert_denied($q$select gestamax_private.worker_generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.worker')::uuid)$q$,'42501','worker respects account scope revocation');
update public.account_access_scopes set active=true where id=current_setting('p10.a')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9000-000000000001","role":"authenticated","is_anonymous":false}',true);
select public.manage_access(current_setting('p10.w')::uuid,'grant_user','00000000-0000-4000-9000-000000000024',p_account=>current_setting('p10.a')::uuid,p_read=>true,p_write=>false,p_comment=>false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9000-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=4 and bool_and(not can_generate) from public.list_recurring(current_setting('p10.w')::uuid)),'viewer cannot generate and partial transfer series hidden');
select pg_temp.assert_denied($q$select public.generate_recurring(current_setting('p10.w')::uuid,current_setting('p10.daily')::uuid)$q$,'42501','viewer generation denied');
select pg_temp.assert_true((select count(*)=0 from public.list_recurring('00000000-0000-4000-9000-000000000011')),'other workspace hidden');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.list_recurring(current_setting('p10.w')::uuid)$q$,'42501','anonymous denied');
reset role;
rollback;
