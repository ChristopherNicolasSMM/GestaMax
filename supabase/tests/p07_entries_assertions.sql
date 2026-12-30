-- Apenas DB descartável ou GestaMax-dev, rollback integral. JWT simulado.
begin;
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end$$;
create function pg_temp.assert_denied(statement text,expected text,label text) returns void language plpgsql as $$begin begin execute statement; exception when others then if sqlstate<>expected then raise exception 'FAIL: % (SQLSTATE %, expected %)',label,sqlstate,expected; end if; raise notice 'PASS: %',label; return; end; raise exception 'FAIL: % (accepted)',label; end$$;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8700-000000000001','p07-1@example.invalid',now()),('00000000-0000-4000-8700-000000000002','p07-2@example.invalid',now()),('00000000-0000-4000-8700-000000000003','p07-3@example.invalid',now()),('00000000-0000-4000-8700-000000000004','p07-4@example.invalid',now()),('00000000-0000-4000-8700-000000000005','p07-5@example.invalid',now());
insert into public.profiles(id,display_name) select id,'P07 Synthetic' from auth.users where id in ('00000000-0000-4000-8700-000000000001','00000000-0000-4000-8700-000000000002','00000000-0000-4000-8700-000000000003','00000000-0000-4000-8700-000000000004','00000000-0000-4000-8700-000000000005');
insert into public.workspaces(id,name,kind) values('00000000-0000-4000-8700-000000000010','P07 A','family'),('00000000-0000-4000-8700-000000000011','P07 B','family');
insert into public.members(id,workspace_id,profile_id,role) values
('00000000-0000-4000-8700-000000000021','00000000-0000-4000-8700-000000000010','00000000-0000-4000-8700-000000000001','owner'),
('00000000-0000-4000-8700-000000000022','00000000-0000-4000-8700-000000000010','00000000-0000-4000-8700-000000000002','admin'),
('00000000-0000-4000-8700-000000000023','00000000-0000-4000-8700-000000000010','00000000-0000-4000-8700-000000000003','member'),
('00000000-0000-4000-8700-000000000024','00000000-0000-4000-8700-000000000010','00000000-0000-4000-8700-000000000004','member'),
('00000000-0000-4000-8700-000000000025','00000000-0000-4000-8700-000000000011','00000000-0000-4000-8700-000000000005','owner');
select set_config('p07.w','00000000-0000-4000-8700-000000000010',true);
select set_config('p07.h','00000000-0000-4000-8700-000000000023',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8700-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8700-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p07.a',public.create_financial_account(current_setting('p07.w')::uuid,'00000000-0000-4000-8700-000000000021','Origem','cash',10000,'2026-01-01')::text,true);
select set_config('p07.b',public.create_financial_account(current_setting('p07.w')::uuid,'00000000-0000-4000-8700-000000000021','Destino','savings',20000,'2026-01-01')::text,true);
select set_config('p07.c',public.create_category(current_setting('p07.w')::uuid,null,'expense','Comida','','variable_expense','2026-01-01')::text,true);
select set_config('p07.i',public.create_category(current_setting('p07.w')::uuid,null,'income','Renda','','revenue','2026-01-01')::text,true);
select set_config('p07.e','00000000-0000-4000-8700-000000000051',true);
select set_config('p07.t','00000000-0000-4000-8700-000000000052',true);
select pg_temp.assert_true(public.save_entry(current_setting('p07.w')::uuid,current_setting('p07.e')::uuid,0,'expense','Almoço',1234,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2026-12-30','2026-12-31','')=current_setting('p07.e')::uuid,'expense saved');
select pg_temp.assert_true(public.save_entry(current_setting('p07.w')::uuid,current_setting('p07.e')::uuid,0,'expense','Almoço',1234,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2026-12-30','2026-12-31','')=current_setting('p07.e')::uuid,'retry idempotent');
select pg_temp.assert_true(public.save_entry(current_setting('p07.w')::uuid,current_setting('p07.t')::uuid,0,'transfer','Reserva',500,current_setting('p07.a')::uuid,current_setting('p07.b')::uuid,null,'2026-12-30','2026-12-30','privada')=current_setting('p07.t')::uuid,'transfer one record');
select pg_temp.assert_true(public.save_entry(current_setting('p07.w')::uuid,'00000000-0000-4000-8700-000000000053',0,'income','Renda',50000,null,current_setting('p07.a')::uuid,current_setting('p07.i')::uuid,'2026-12-30','2026-12-30','')='00000000-0000-4000-8700-000000000053','income saved');
select pg_temp.assert_true((select count(*)=3 and sum(amount_cents)=51734 from public.entries),'exact cents no duplicate');
select pg_temp.assert_true((select sum(opening_cents)=30000 from public.accounts),'planned does not change base');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,current_setting('p07.e')::uuid,0,'expense','X',1,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2026-12-30','2026-12-31','')$q$,'23514','wrong revision rejected');
select pg_temp.assert_true(public.save_entry(current_setting('p07.w')::uuid,current_setting('p07.e')::uuid,1,'expense','Almoço editado',1000,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2026-12-30','2026-12-31','')=current_setting('p07.e')::uuid,'edit revision');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'transfer','X',10,current_setting('p07.a')::uuid,current_setting('p07.a')::uuid,null,'2026-12-30','2026-12-31','')$q$,'22023','same account rejected');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'expense','X',10,current_setting('p07.a')::uuid,null,current_setting('p07.i')::uuid,'2026-12-30','2026-12-31','')$q$,'22023','category direction mismatch');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'expense','X',0,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2026-12-30','2026-12-31','')$q$,'22023','zero rejected');
select pg_temp.assert_denied($q$select public.version_category(current_setting('p07.w')::uuid,current_setting('p07.c')::uuid,(select id from public.category_versions where category_id=current_setting('p07.c')::uuid),'X','','variable_expense','2026-12-30',true)$q$,'23514','historical category protected');
select pg_temp.assert_denied('update public.entries set amount_cents=0','42501','direct update denied');
select pg_temp.assert_true((select count(*)=3 from public.list_entries(current_setting('p07.w')::uuid)),'list full');
select public.update_financial_account(current_setting('p07.w')::uuid,current_setting('p07.b')::uuid,1,'Destino','','',true);
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'transfer','X',10,current_setting('p07.a')::uuid,current_setting('p07.b')::uuid,null,'2026-12-30','2026-12-31','')$q$,'22023','archived account rejected');
select public.update_financial_account(current_setting('p07.w')::uuid,current_setting('p07.b')::uuid,2,'Destino','','',false);
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'expense','X',10,current_setting('p07.a')::uuid,null,current_setting('p07.c')::uuid,'2025-12-30','2026-12-31','')$q$,'22023','before opening rejected');
select public.manage_access(current_setting('p07.w')::uuid,'grant_user','00000000-0000-4000-8700-000000000024',p_account=>current_setting('p07.a')::uuid,p_read=>true,p_write=>true,p_comment=>false);
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8700-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8700-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select partial and destination_id is null and note='' and description='Transferência restrita' and not can_write from public.list_entries(current_setting('p07.w')::uuid) where id=current_setting('p07.t')::uuid),'partial transfer redacted');
select pg_temp.assert_true((select count(*)=0 from public.entries where id=current_setting('p07.t')::uuid),'direct transfer hidden');
select pg_temp.assert_denied($q$select public.save_entry(current_setting('p07.w')::uuid,gen_random_uuid(),0,'transfer','X',10,current_setting('p07.a')::uuid,current_setting('p07.b')::uuid,null,'2026-12-30','2026-12-31','')$q$,'42501','both write permissions required');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8700-000000000005',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8700-000000000005","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.list_entries(current_setting('p07.w')::uuid)),'outsider sees no entries');
reset role;
set local role anon;
select pg_temp.assert_denied($q$select * from public.list_entries(current_setting('p07.w')::uuid)$q$,'42501','anon RPC denied');
select pg_temp.assert_denied('select * from public.entries','42501','anon direct list denied');
reset role;
select pg_temp.assert_true((select count(*)=4 from gestamax_private.entry_audit where workspace_id=current_setting('p07.w')::uuid),'audit exactly one per mutation');
rollback;
