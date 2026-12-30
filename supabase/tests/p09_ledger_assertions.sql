-- Apenas DB descartável ou GestaMax-dev, rollback integral. JWT simulado.
begin;
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end$$;
create function pg_temp.assert_denied(statement text,expected text,label text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlstate<>expected then raise exception 'FAIL: % (SQLSTATE %, expected %)',label,sqlstate,expected; end if; raise notice 'PASS: %',label; return; end; raise exception 'FAIL: % (accepted)',label; end$$;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8800-000000000001','p08-1@example.invalid',now()),('00000000-0000-4000-8800-000000000002','p08-2@example.invalid',now()),('00000000-0000-4000-8800-000000000003','p08-3@example.invalid',now()),('00000000-0000-4000-8800-000000000004','p08-4@example.invalid',now()),('00000000-0000-4000-8800-000000000005','p08-5@example.invalid',now());
insert into public.profiles(id,display_name) select id,'P08 Synthetic' from auth.users where id in ('00000000-0000-4000-8800-000000000001','00000000-0000-4000-8800-000000000002','00000000-0000-4000-8800-000000000003','00000000-0000-4000-8800-000000000004','00000000-0000-4000-8800-000000000005');
insert into public.workspaces(id,name,kind) values('00000000-0000-4000-8800-000000000010','P08 A','family'),('00000000-0000-4000-8800-000000000011','P08 B','family');
insert into public.members(id,workspace_id,profile_id,role) values
('00000000-0000-4000-8800-000000000021','00000000-0000-4000-8800-000000000010','00000000-0000-4000-8800-000000000001','owner'),
('00000000-0000-4000-8800-000000000022','00000000-0000-4000-8800-000000000010','00000000-0000-4000-8800-000000000002','admin'),
('00000000-0000-4000-8800-000000000023','00000000-0000-4000-8800-000000000010','00000000-0000-4000-8800-000000000003','member'),
('00000000-0000-4000-8800-000000000024','00000000-0000-4000-8800-000000000010','00000000-0000-4000-8800-000000000004','member'),
('00000000-0000-4000-8800-000000000025','00000000-0000-4000-8800-000000000011','00000000-0000-4000-8800-000000000005','owner');
select set_config('p08.w','00000000-0000-4000-8800-000000000010',true);
select set_config('p08.h','00000000-0000-4000-8800-000000000023',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8800-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8800-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p08.a',public.create_financial_account(current_setting('p08.w')::uuid,'00000000-0000-4000-8800-000000000021','Origem','cash',10000,'2026-01-01')::text,true);
select set_config('p08.b',public.create_financial_account(current_setting('p08.w')::uuid,'00000000-0000-4000-8800-000000000021','Destino','savings',20000,'2026-01-01')::text,true);
select set_config('p08.c',public.create_category(current_setting('p08.w')::uuid,null,'expense','Comida','','variable_expense','2026-01-01')::text,true);
select set_config('p08.i',public.create_category(current_setting('p08.w')::uuid,null,'income','Renda','','revenue','2026-01-01')::text,true);
select set_config('p08.e','00000000-0000-4000-8800-000000000051',true);
select set_config('p08.t','00000000-0000-4000-8800-000000000052',true);
select public.save_entry(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,0,'expense','Almoço',1000,current_setting('p08.a')::uuid,null,current_setting('p08.c')::uuid,'2026-12-30','2026-12-31','');
select public.save_entry(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,0,'transfer','Reserva',500,current_setting('p08.a')::uuid,current_setting('p08.b')::uuid,null,'2026-12-30','2026-12-31','');

select set_config('p08.s1',gen_random_uuid()::text,true);
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.s1')::uuid,1,'settle',400,25,5,'2026-12-30',null,'');
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,gen_random_uuid(),1,'settle',500,0,0,'2026-12-30',null,'');
select pg_temp.assert_true((select balance_cents='9080' and delta_cents='-500' from public.account_statement(current_setting('p08.w')::uuid,current_setting('p08.a')::uuid) limit 1),'statement latest reconciles');
select pg_temp.assert_true((select count(*)=3 from public.account_statement(current_setting('p08.w')::uuid,current_setting('p08.a')::uuid)),'opening plus two movements');
select pg_temp.assert_true((select closing_cents='29580' and expense_cents='420' and transfer_cents='0' and opening_cents='30000' and expected_expense_cents='1000' from public.month_summary(current_setting('p08.w')::uuid,'2026-12-01')),'month separates cash and expected, transfers net zero');
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),2,'reverse',0,0,0,'2026-12-30',current_setting('p08.s1')::uuid,'Correction');
select pg_temp.assert_true((select closing_cents='30000' and expense_cents='0' from public.month_summary(current_setting('p08.w')::uuid,'2026-12-01')),'reversal reconciles month');
select pg_temp.assert_true((select count(*)=3 and bool_and(not(after_row ? 'note') and not(after_row ? 'created_by')) from public.list_financial_audit(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid)),'audit before after projected');
select set_config('p09.comment',gen_random_uuid()::text,true);
select pg_temp.assert_true(public.add_entry_comment(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p09.comment')::uuid,' Teste ')=current_setting('p09.comment')::uuid,'add comment');
select pg_temp.assert_true(public.add_entry_comment(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p09.comment')::uuid,'Teste')=current_setting('p09.comment')::uuid,'comment retry');
select pg_temp.assert_true((select count(*)=1 and bool_and(body='Teste') from public.list_entry_comments(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid)),'comment once');
select pg_temp.assert_denied($q$select public.add_entry_comment(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p09.comment')::uuid,'Changed')$q$,'23514','changed comment rejected');
select public.manage_access(current_setting('p08.w')::uuid,'grant_user','00000000-0000-4000-8800-000000000024',p_account=>current_setting('p08.a')::uuid,p_read=>true,p_write=>false,p_comment=>true);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8800-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8800-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true(public.add_entry_comment(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),'Comment only') is not null,'comment without write');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),3,'settle',50,0,0,'2026-12-30',null,'')$q$,'42501','comment does not grant write');
select pg_temp.assert_denied($q$select public.add_entry_comment(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,gen_random_uuid(),'Blocked')$q$,'42501','partial transfer comments forbidden');
select pg_temp.assert_true((select count(*)=0 from public.list_financial_audit(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid)),'partial transfer audit hidden');
select pg_temp.assert_true((select count(*)=0 from public.account_statement(current_setting('p08.w')::uuid,current_setting('p08.b')::uuid)),'unreadable account hidden');
select pg_temp.assert_true((select count(*)=1 from public.account_statement(current_setting('p08.w')::uuid,current_setting('p08.a')::uuid) where description='Transferência restrita'),'partial transfer ledger masked');
select pg_temp.assert_true((select accounts_count=1 and closing_cents='9500' and transfer_cents='-500' from public.month_summary(current_setting('p08.w')::uuid,'2026-12-01')),'partial summary scope reconciles');
select pg_temp.assert_denied('select * from gestamax_private.entry_comments','42501','private comments denied');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.month_summary(current_setting('p08.w')::uuid,'2026-12-01')$q$,'42501','anonymous summary denied');
reset role;
rollback;
