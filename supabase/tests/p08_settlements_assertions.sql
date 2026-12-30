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
select set_config('p08.s1','00000000-0000-4000-8800-000000000061',true);
select set_config('p08.s2','00000000-0000-4000-8800-000000000062',true);
select set_config('p08.r1','00000000-0000-4000-8800-000000000063',true);
select pg_temp.assert_true((select balance_cents='10000' from public.account_balances(current_setting('p08.w')::uuid) where account_id=current_setting('p08.a')::uuid),'planned no balance change');
select pg_temp.assert_true(public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.s1')::uuid,1,'settle',400,25,5,'2026-12-30',null,'')=current_setting('p08.s1')::uuid,'partial with explicit adjustments');
select pg_temp.assert_true((select status='partial' and revision=2 from public.entries where id=current_setting('p08.e')::uuid),'partial status');
select pg_temp.assert_true((select settled_cents=400 and remaining_cents=600 and cash_cents='420' from public.entry_amounts(current_setting('p08.w')::uuid) where entry_id=current_setting('p08.e')::uuid),'principal and cash distinct');
select pg_temp.assert_true((select balance_cents='9580' from public.account_balances(current_setting('p08.w')::uuid) where account_id=current_setting('p08.a')::uuid),'expense balance exact');
select pg_temp.assert_true(public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.s1')::uuid,1,'settle',400,25,5,'2026-12-30',null,'')=current_setting('p08.s1')::uuid,'same operation id retries without duplicate');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.s1')::uuid,1,'settle',401,25,5,'2026-12-30',null,'')$q$,'23514','same key different payload denied');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),2,'settle',601,0,0,'2026-12-30',null,'')$q$,'22023','overpayment denied');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),1,'settle',10,0,0,'2026-12-30',null,'')$q$,'23514','stale revision denied');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),2,'cancel',0,0,0,'2026-12-30',null,'Motivo')$q$,'23514','cannot cancel paid part');
select pg_temp.assert_true(public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.s2')::uuid,2,'settle',600,0,0,'2026-12-30',null,'')=current_setting('p08.s2')::uuid,'second payment');
select pg_temp.assert_true((select status='paid' from public.entries where id=current_setting('p08.e')::uuid),'paid status');
select pg_temp.assert_true(public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.r1')::uuid,3,'reverse',0,0,0,'2026-12-30',current_setting('p08.s1')::uuid,'Correção')=current_setting('p08.r1')::uuid,'reverse original immutable event');
select pg_temp.assert_true((select balance_cents='9400' from public.account_balances(current_setting('p08.w')::uuid) where account_id=current_setting('p08.a')::uuid),'reverse exact adjustments');
select pg_temp.assert_true(public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,current_setting('p08.r1')::uuid,3,'reverse',0,0,0,'2026-12-30',current_setting('p08.s1')::uuid,'Correção')=current_setting('p08.r1')::uuid,'reverse replay');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),4,'reverse',0,0,0,'2026-12-30',current_setting('p08.s1')::uuid,'Correção')$q$,'23514','duplicate reversal rejected');
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),4,'reverse',0,0,0,'2026-12-30',current_setting('p08.s2')::uuid,'Correção');
select pg_temp.assert_true((select status='planned' from public.entries where id=current_setting('p08.e')::uuid),'after reverse reopens entry');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,5,'expense','Alterado',900,current_setting('p08.a')::uuid,null,current_setting('p08.c')::uuid,'2026-12-30','2026-12-31','')$q$,'23514','historical entry cannot be edited after reversal');
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),5,'cancel',0,0,0,'2026-12-30',null,'Cancelamento');
select pg_temp.assert_true((select status='canceled' from public.entries where id=current_setting('p08.e')::uuid),'cancel retains record');
select pg_temp.assert_true((select remaining_cents=0 and settled_cents=0 from public.entry_amounts(current_setting('p08.w')::uuid) where entry_id=current_setting('p08.e')::uuid),'cancel remaining zero');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid,gen_random_uuid(),6,'settle',1,0,0,'2026-12-30',null,'')$q$,'23514','canceled payment denied');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,gen_random_uuid(),1,'settle',500,1,0,'2026-12-30',null,'')$q$,'22023','transfer cannot carry adjustment');
select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,gen_random_uuid(),1,'settle',500,0,0,'2026-12-30',null,'');
select pg_temp.assert_true((select balance_cents='9500' from public.account_balances(current_setting('p08.w')::uuid) where account_id=current_setting('p08.a')::uuid),'transfer debits origin');
select pg_temp.assert_true((select balance_cents='20500' from public.account_balances(current_setting('p08.w')::uuid) where account_id=current_setting('p08.b')::uuid),'transfer credits destination');
select pg_temp.assert_true((select count(*)=5 from public.list_entry_events(current_setting('p08.w')::uuid,current_setting('p08.e')::uuid)),'immutable payment history');
select public.manage_access(current_setting('p08.w')::uuid,'grant_user','00000000-0000-4000-8800-000000000024',p_account=>current_setting('p08.a')::uuid,p_read=>true,p_write=>true,p_comment=>false);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8800-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8800-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=1 from public.account_balances(current_setting('p08.w')::uuid)),'only authorized balances');
select pg_temp.assert_true((select count(*)=0 from public.list_entry_events(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid)),'partial transfer history hidden');
select pg_temp.assert_denied($q$select public.apply_entry_event(current_setting('p08.w')::uuid,current_setting('p08.t')::uuid,gen_random_uuid(),2,'cancel',0,0,0,'2026-12-30',null,'X')$q$,'42501','transfer both account write required');
select pg_temp.assert_denied('select * from gestamax_private.entry_events','42501','private events denied');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.account_balances(current_setting('p08.w')::uuid)$q$,'42501','anonymous balances denied');
reset role;
select pg_temp.assert_true((select count(*)=6 from gestamax_private.entry_events where workspace_id=current_setting('p08.w')::uuid),'only six successful events');
rollback;
