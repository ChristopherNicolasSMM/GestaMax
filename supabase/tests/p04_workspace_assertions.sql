-- Only disposable database or DEV, with rollback. Auth claims are simulated here.
begin;
create function pg_temp.assert_true(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'FAIL: %',label; end if; raise notice 'PASS: %',label; end $$;
create function pg_temp.assert_denied(statement text,expected text,label text) returns void language plpgsql as $$
begin begin execute statement; exception when others then
 if sqlstate<>expected then raise exception 'FAIL: % (SQLSTATE %, expected %)',label,sqlstate,expected; end if;
 raise notice 'PASS: %',label; return; end;
 raise exception 'FAIL: % (accepted)',label; end $$;
insert into auth.users(id,email,email_confirmed_at) values
('00000000-0000-4000-8100-000000000001','p04-owner@example.invalid',now()),
('00000000-0000-4000-8100-000000000002','p04-guest@example.invalid',now()),
('00000000-0000-4000-8100-000000000003','p04-other@example.invalid',now()),
('00000000-0000-4000-8100-000000000004','p04-unverified@example.invalid',null);
insert into public.profiles(id,display_name) select id,'Synthetic P04' from auth.users where id::text like '00000000-0000-4000-8100-%';
set local role anon;
select pg_temp.assert_denied($q$select public.create_workspace('A','family')$q$,'42501','anonymous cannot create');
select pg_temp.assert_denied('select * from gestamax_private.workspace_invites','42501','anonymous no invite table');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_denied($q$select public.create_workspace('A','family')$q$,'42501','unverified email cannot create');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000001","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_denied($q$select public.create_workspace('','family')$q$,'22023','blank name denied');
select pg_temp.assert_denied($q$select public.create_workspace('A','wrong')$q$,'22023','invalid kind denied');
select set_config('p04.workspace',public.create_workspace('Synthetic P04 A','family')::text,true);
select pg_temp.assert_true((select count(*)=1 from public.workspaces where id=current_setting('p04.workspace')::uuid),'created workspace visible');
select pg_temp.assert_true((select count(*)=1 from public.members where workspace_id=current_setting('p04.workspace')::uuid and role='owner'),'creator atomically owner');
select pg_temp.assert_denied($q$select public.invite_member(current_setting('p04.workspace')::uuid,'bad email')$q$,'22023','invalid email denied');
select pg_temp.assert_denied('select * from gestamax_private.workspace_invites','42501','authenticated cannot read private invites');
select set_config('p04.invite',public.invite_member(current_setting('p04.workspace')::uuid,'P04-GUEST@example.invalid')::text,true);
select pg_temp.assert_true(public.invite_member(current_setting('p04.workspace')::uuid,'p04-guest@example.invalid')=current_setting('p04.invite')::uuid,'repeat invite idempotent');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000003',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000003","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.my_invites()),'other verified email does not see invite');
select pg_temp.assert_denied($q$select public.accept_invite(current_setting('p04.invite')::uuid)$q$,'42501','other email cannot accept guessed id');
select pg_temp.assert_denied($q$select public.invite_member(current_setting('p04.workspace')::uuid,'x@example.invalid')$q$,'42501','outsider cannot invite');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000002',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000002","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=1 from public.my_invites() where id=current_setting('p04.invite')::uuid),'intended guest sees invite');
select pg_temp.assert_true((select count(*)=0 from public.workspaces where id=current_setting('p04.workspace')::uuid),'guest cannot access before acceptance');
select pg_temp.assert_true(public.accept_invite(current_setting('p04.invite')::uuid)=current_setting('p04.workspace')::uuid,'guest accepts invitation');
select pg_temp.assert_true((select count(*)=1 from public.members where workspace_id=current_setting('p04.workspace')::uuid and role='member'),'guest is member only');
select pg_temp.assert_true((select count(*)=1 from public.workspaces where id=current_setting('p04.workspace')::uuid),'guest workspace now visible');
select pg_temp.assert_true((select count(*)=0 from public.my_invites()),'accepted invite disappears');
select pg_temp.assert_denied($q$select public.accept_invite(current_setting('p04.invite')::uuid)$q$,'42501','replay denied');
select pg_temp.assert_denied($q$select public.invite_member(current_setting('p04.workspace')::uuid,'x@example.invalid')$q$,'42501','ordinary member cannot invite');
select pg_temp.assert_denied($q$update public.members set role='owner'$q$,'42501','member cannot elevate');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p04.cancel',public.invite_member(current_setting('p04.workspace')::uuid,'p04-other@example.invalid')::text,true);
select pg_temp.assert_true(public.cancel_invite(current_setting('p04.workspace')::uuid,current_setting('p04.cancel')::uuid),'owner cancels pending invite');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000003',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000003","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.my_invites()),'cancelled invite hidden');
select pg_temp.assert_denied($q$select public.accept_invite(current_setting('p04.cancel')::uuid)$q$,'42501','cancelled invite denied');
-- Expiration is tested with server-side fixture only (not by changing project clock).
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000001","role":"authenticated","is_anonymous":false}',true);
select set_config('p04.expire',public.invite_member(current_setting('p04.workspace')::uuid,'p04-other@example.invalid')::text,true);
reset role;
update gestamax_private.workspace_invites set expires_at=now()-interval '1 second' where id=current_setting('p04.expire')::uuid;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8100-000000000003',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8100-000000000003","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*)=0 from public.my_invites()),'expired invite hidden');
select pg_temp.assert_denied($q$select public.accept_invite(current_setting('p04.expire')::uuid)$q$,'42501','expired invite denied');
reset role;
rollback;
