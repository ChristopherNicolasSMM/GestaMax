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


select set_config('p11.s',gen_random_uuid()::text,true);
select public.create_installment(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,'expense','Parcelada',1000,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,3,'');
select pg_temp.assert_true((select sum(amount_cents)=1000 and array_agg(amount_cents order by competence)=array[334,333,333]::bigint[] from public.entries where description='Parcelada'),'exact installment remainder to earliest');
select pg_temp.assert_true((select total_cents='1000' and generated_count=3 and state='active' from public.list_series_v2(current_setting('p11.w')::uuid) where id=current_setting('p11.s')::uuid),'series total and count');
select pg_temp.assert_true(public.create_installment(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,'expense','Parcelada',1000,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,3,'')=current_setting('p11.s')::uuid,'installment idempotent');
select pg_temp.assert_denied($q$select public.create_installment(current_setting('p11.w')::uuid,gen_random_uuid(),'expense','Invalid',2,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,3,'')$q$,'22023','cannot make zero cent installments');
select set_config('p11.paid',(select entry_id::text from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid) where ordinal=0),true);
select public.apply_entry_event(current_setting('p11.w')::uuid,current_setting('p11.paid')::uuid,gen_random_uuid(),1,'settle',100,0,0,current_date,null,'');
select set_config('p11.cmd',gen_random_uuid()::text,true);
select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,current_setting('p11.cmd')::uuid,1,'edit_future',current_date,'Parcelada nova',null,2);
select pg_temp.assert_true((select count(*)=2 and sum(amount_cents)=666 from public.entries where description='Parcelada nova'),'edit future preserves paid/partial and total');
select pg_temp.assert_true((select amount_cents=334 and status='partial' and description='Parcelada' from public.entries where id=current_setting('p11.paid')::uuid),'partial occurrence untouched');
select pg_temp.assert_true(public.change_series(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,current_setting('p11.cmd')::uuid,1,'edit_future',current_date,'Parcelada nova',null,2)=current_setting('p11.cmd')::uuid,'edit retry idempotent');
select pg_temp.assert_denied($q$select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,gen_random_uuid(),2,'edit_future',current_date,'Parcelada',400,0)$q$,'22023','installment total cannot change via future edit');
select pg_temp.assert_true((select sum(amount_cents)=1000 and sum(settled_cents::bigint)=100 from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid)),'details show partial settlement exact');
select set_config('p11.r',gen_random_uuid()::text,true);
select public.create_recurring(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,'expense','Mensal',201,current_setting('p11.a')::uuid,null,current_setting('p11.c')::uuid,current_date,0,'month',1,null,null,'');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,gen_random_uuid(),1,'pause',null,null,null,null);
select pg_temp.assert_true(public.generate_recurring(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,(current_date+interval '14 months')::date)=0,'pause blocks manual generation');
select pg_temp.assert_true((select count(*)=13 from public.entries where description='Mensal'),'pause preserves previously generated entries');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,gen_random_uuid(),2,'resume',null,null,null,null);
select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,gen_random_uuid(),3,'edit_future',(current_date+interval '13 months')::date,'Mensal revisada',301,1);
select pg_temp.assert_true(public.generate_recurring(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,(current_date+interval '14 months')::date)=2,'resume materializes future');
select pg_temp.assert_true((select count(*)=2 and bool_and(amount_cents=301 and due_date=competence+1) from public.entries where description='Mensal revisada'),'future version applied on generation');
select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,gen_random_uuid(),4,'end',null,null,null,null);
select pg_temp.assert_true(public.generate_recurring(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,(current_date+interval '15 months')::date)=0,'end blocks generation');
select pg_temp.assert_true((select count(*)=15 from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid)),'end preserves all materialized');
select pg_temp.assert_denied($q$select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid,gen_random_uuid(),5,'resume',null,null,null,null)$q$,'23514','ended cannot resume');
select public.manage_access(current_setting('p11.w')::uuid,'grant_user','00000000-0000-4000-9100-000000000024',p_account=>current_setting('p11.a')::uuid,p_read=>true,p_write=>false,p_comment=>false);
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_denied($q$select public.change_series(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid,gen_random_uuid(),2,'pause',null,null,null,null)$q$,'42501','read only cannot pause');
select pg_temp.assert_true((select count(*)=3 from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid)),'viewer sees only authorized details');
select set_config('request.jwt.claim.sub','00000000-0000-4000-9100-000000000005',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-9100-000000000005","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.series_occurrences(current_setting('p11.w')::uuid,current_setting('p11.s')::uuid)),'cross workspace cannot see occurrence details');
reset role;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
select pg_temp.assert_true(gestamax_private.worker_generate_recurring(current_setting('p11.w')::uuid,current_setting('p11.r')::uuid)=0,'ended also blocks autonomous worker');
set local role authenticated;
select pg_temp.assert_denied('select * from gestamax_private.recurring_commands','42501','command audit private');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.list_series_v2(current_setting('p11.w')::uuid)$q$,'42501','anonymous series details denied');
reset role;
rollback;
