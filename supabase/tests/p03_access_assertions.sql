-- Execute somente em DB DESCARTÁVEL com DDL P03 candidato já instalado.
-- Os fixtures são fictícios e revertidos. Testes SQL usam os mesmos roles/políticas reais;
-- no PGlite os helpers auth.* são mocks, não emissão de token/Auth real.
begin;
create function pg_temp.assert_true(ok boolean, label text) returns void language plpgsql security invoker as $$
begin
  if ok is distinct from true then raise exception 'FAIL: %', label; end if;
  raise notice 'PASS: %',label;
end $$;
create function pg_temp.assert_denied(statement text, expected text, label text) returns void
language plpgsql security invoker as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected then raise exception 'FAIL: % (SQLSTATE %, esperado %)', label, sqlstate, expected; end if;
    raise notice 'PASS: %',label;
    return;
  end;
  raise exception 'FAIL: % (comando indevidamente aceito)',label;
end $$;

-- Identidades: titular A, admin A (não titular), leitor A, editor via grupo A, externo B,
-- novo membro A sem concessão. Não há emails/senhas reais.
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000000001','holder-a@example.invalid'),
('00000000-0000-4000-8000-000000000002','admin-a@example.invalid'),
('00000000-0000-4000-8000-000000000003','reader-a@example.invalid'),
('00000000-0000-4000-8000-000000000004','group-a@example.invalid'),
('00000000-0000-4000-8000-000000000005','holder-b@example.invalid'),
('00000000-0000-4000-8000-000000000006','new-a@example.invalid'),
('00000000-0000-4000-8000-000000000007','profile-only@example.invalid');
insert into public.profiles(id,display_name)
select id,'Synthetic '||right(id::text,1) from auth.users
where id in ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003',
'00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006');
insert into public.workspaces(id,name,kind) values
('10000000-0000-4000-8000-000000000001','Synthetic family','family'),
('10000000-0000-4000-8000-000000000002','Synthetic business','business');
insert into public.members(id,workspace_id,profile_id,role) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','owner'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','admin'),
('20000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','member'),
('20000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004','member'),
('20000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000005','owner'),
('20000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000006','member');
insert into public.groups(id,workspace_id,name) values
('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Synthetic editors'),
('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Synthetic other group');
insert into public.group_members(workspace_id,group_id,member_id) values
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004');
insert into public.account_access_scopes(id,workspace_id,holder_member_id) values
('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001'),
('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000005');
insert into public.account_user_grants(workspace_id,account_id,member_id,granted_by_member_id,can_read,can_comment) values
('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001',true,true);
insert into public.account_group_grants(workspace_id,account_id,group_id,granted_by_member_id,approved_membership_revision,can_read,can_write)
select workspace_id,'40000000-0000-4000-8000-000000000001',id,'20000000-0000-4000-8000-000000000001',membership_revision,true,true
from public.groups where id='30000000-0000-4000-8000-000000000001';

-- Restrições mesmo para fixture privilegiado.
select pg_temp.assert_denied($q$insert into public.group_members(workspace_id,group_id,member_id)
values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000005')$q$,'23503','cross-workspace group member');
select pg_temp.assert_denied($q$insert into public.account_user_grants(workspace_id,account_id,member_id,granted_by_member_id,can_read)
values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001',true)$q$,'23503','cross-workspace user grant');
select pg_temp.assert_denied($q$insert into public.account_user_grants(workspace_id,account_id,member_id,granted_by_member_id,can_read)
values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',true)$q$,'23503','non-holder grant attribution');
select pg_temp.assert_denied($q$insert into public.account_user_grants(workspace_id,account_id,member_id,granted_by_member_id,can_write)
values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001',true)$q$,'23514','write requires read');
select pg_temp.assert_denied($q$update public.account_group_grants set approved_membership_revision=9999$q$,'23514','future group revision rejected');

set local role anon;
select pg_temp.assert_denied('select * from public.profiles','42501','anon profile denied');
select pg_temp.assert_denied('select * from public.workspaces','42501','anon workspace denied');
select pg_temp.assert_denied('select * from public.members','42501','anon member denied');
select pg_temp.assert_denied('select * from public.groups','42501','anon group denied');
select pg_temp.assert_denied('select * from public.group_members','42501','anon association denied');
select pg_temp.assert_denied('select * from public.account_access_scopes','42501','anon scope denied');
select pg_temp.assert_denied('select * from public.account_user_grants','42501','anon direct grants denied');
select pg_temp.assert_denied('select * from public.account_group_grants','42501','anon group grants denied');
reset role;

-- Em simulação SQL, set_config representa claims já verificadas pelo gateway, não Auth real.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.profiles)=1,'holder sees own profile only');
select pg_temp.assert_true((select count(*) from public.workspaces)=1,'holder sees workspace A only');
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=2,'holder has two own account scopes only');
select pg_temp.assert_true((select count(*) from public.account_user_grants)=1,'holder sees own direct grants');
select pg_temp.assert_true((select count(*) from public.account_group_grants)=1,'holder sees own group grants');
select pg_temp.assert_true(gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','write'),'holder can write own account');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','delete'),'unknown permission rejected');

-- D01: admin não titular lê todos os escopos ativos do ambiente, mas não altera nem comenta implicitamente.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.members)=5,'admin roster A only');
select pg_temp.assert_true((select count(*) from public.groups)=1,'admin groups A only');
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=2,'admin reads all active scopes in A by role');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','write'),'admin role does not imply write');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','comment'),'admin role does not imply comment');
select pg_temp.assert_true(not exists(select 1 from public.account_access_scopes where workspace_id='10000000-0000-4000-8000-000000000002'),'admin cannot read workspace B');
select pg_temp.assert_true((select count(*) from public.account_user_grants)=0 and (select count(*) from public.account_group_grants)=0,'admin cannot reveal account ACL');
select pg_temp.assert_denied('update public.members set role=''owner''','42501','admin cannot elevate self via API');
select pg_temp.assert_denied('insert into public.group_members select * from public.group_members','42501','admin cannot modify group directly');
select pg_temp.assert_denied('insert into public.account_user_grants select * from public.account_user_grants','42501','admin cannot self-grant directly');
select pg_temp.assert_denied('delete from public.workspaces','42501','client cannot delete workspace');
select pg_temp.assert_denied('update public.groups set membership_revision=1','42501','client cannot roll back membership revision');

-- Leitor comenta sem poder escrever; a conta B e a segunda conta A permanecem invisíveis.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=1,'direct reader only authorized scope');
select pg_temp.assert_true(gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','comment'),'comment permitted');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','write'),'comment does not imply write');
select pg_temp.assert_true((select count(*) from public.account_user_grants)=1 and (select count(*) from public.account_group_grants)=0,'reader sees own direct grant, not other group');
select pg_temp.assert_denied('update public.account_user_grants set can_write=true','42501','reader cannot change grant');
select pg_temp.assert_denied('update public.profiles set id=''00000000-0000-4000-8000-000000000007''','42501','profile identity cannot be changed');
update public.profiles set display_name='Reader updated';
select pg_temp.assert_true((select display_name from public.profiles)='Reader updated','own profile name editable');

-- Editor por grupo.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=1,'group editor sees one scope');
select pg_temp.assert_true(gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','write'),'group editor write flag');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','comment'),'write does not imply comment');
select pg_temp.assert_true((select count(*) from public.account_group_grants)=1,'group editor sees only applicable grant');

-- Externo, usuário sem concessão, auth anônimo e bootstrap de perfil.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.workspaces)=1 and (select count(*) from public.account_access_scopes)=1,'B isolated');
select pg_temp.assert_true(not exists(select 1 from public.account_access_scopes where workspace_id='10000000-0000-4000-8000-000000000001'),'B cannot select A id directly');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=0,'member without grant denied');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated","is_anonymous":true}',true);
select pg_temp.assert_true((select count(*) from public.profiles)=0 and (select count(*) from public.workspaces)=0,'anonymous sign-in claim denied');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000007',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_denied($q$insert into public.profiles(id,display_name) values('00000000-0000-4000-8000-000000000001','forged')$q$,'42501','cannot bootstrap another identity');
insert into public.profiles(id,display_name) values('00000000-0000-4000-8000-000000000007','Own synthetic profile');
select pg_temp.assert_true((select count(*) from public.profiles)=1 and (select count(*) from public.workspaces)=0,'own profile bootstrap does not grant workspace');
reset role;

-- A associação incluída por um gestor NÃO herda ACL anterior: revisão invalidada.
insert into public.group_members(workspace_id,group_id,member_id) values
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=2 and not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','write'),'admin group join cannot self-elevate to write');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=0,'old group grant suspended after membership change');
reset role;
-- Backend simula nova aprovação explícita do titular. Retira admin antes de reaprovar.
update public.group_members set active=false where member_id='20000000-0000-4000-8000-000000000002';
update public.account_group_grants gg set approved_membership_revision=g.membership_revision
from public.groups g where (gg.workspace_id,gg.group_id)=(g.workspace_id,g.id);
set local role authenticated;
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=1,'holder reapproval restores authorized group');
reset role;

-- Teste de revogação aditiva: leitor recebe segundo caminho de grupo e depois perde direto.
insert into public.group_members(workspace_id,group_id,member_id) values
('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003');
update public.account_group_grants gg set approved_membership_revision=g.membership_revision from public.groups g where (gg.workspace_id,gg.group_id)=(g.workspace_id,g.id);
update public.account_user_grants set revoked_at=now() where member_id='20000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=1,'revoke direct grant leaves active group path');
select pg_temp.assert_true(not gestamax_private.has_account_permission('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','comment'),'direct comment revoked immediately');
reset role;
update public.group_members set active=false where member_id='20000000-0000-4000-8000-000000000003';
set local role authenticated;
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=0,'all paths removed denies same token');
reset role;

-- Revogar identidade e desativar ambiente: não confiar em claims antigas.
update public.account_group_grants gg set approved_membership_revision=g.membership_revision from public.groups g where (gg.workspace_id,gg.group_id)=(g.workspace_id,g.id);
update public.members set status='revoked' where id='20000000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.workspaces)=0 and (select count(*) from public.account_access_scopes)=0,'revoked member denied using old token');
reset role;
select pg_temp.assert_denied($q$update public.members set status='active' where id='20000000-0000-4000-8000-000000000004'$q$,'23514','revoked identity not silently restored');
-- D01: demover o admin invalida o acesso automático mesmo com JWT antigo.
update public.members set role='member' where id='20000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.account_access_scopes)=0,'demoted admin loses automatic read using old token');
reset role;
update public.workspaces set active=false where id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","is_anonymous":false}',true);
select pg_temp.assert_true((select count(*) from public.workspaces)=0 and (select count(*) from public.account_access_scopes)=0,'inactive workspace denied even to holder');
reset role;
rollback;
