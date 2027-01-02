import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeSnapshot,createRealController,realPage} from '../../frontend/js/real.mjs';
import {createNativeClient} from '../../frontend/js/native.mjs';
const id='10000000-0000-4000-8000-000000000001';
const w={id,name:'<img src=x onerror=alert(1)>',kind:'family',role:'owner'};
const snapshot={state:'ready',displayName:'Synthetic',workspaces:[w],invites:[],token:'never-render'};
const settle=()=>new Promise(r=>setImmediate(r));
test('real mode only allows verified snapshot fields; HTML escaped',()=>{
  const clean=sanitizeSnapshot(snapshot);
  assert.equal(clean.token,undefined);
  const html=realPage({snapshot:clean,selected:id,busy:false,message:''});
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('never-render'));
  assert.ok(html.includes('Valor indisponível'));
  assert.ok(!html.includes('R$ 0,00'));
  for(const name of ['Início','Movimentos','Contas','Relatórios','Mais'])assert.ok(html.includes(name));
});
test('snapshot rejects bad ID and role',()=>{
  assert.throws(()=>sanitizeSnapshot({...snapshot,workspaces:[{...w,id:'demo-1'}]}));
  assert.throws(()=>sanitizeSnapshot({...snapshot,workspaces:[{...w,role:'other'}]}));
});
test('bridge rejects secret params in real operations',async()=>{
  const native=createNativeClient({postMessage(){assert.fail('should not send');}});
  await assert.rejects(native.request('auth.open',{password:'fake'}),/INVALID_PARAMS/);
  await assert.rejects(native.request('auth.snapshot',{token:'fake'}),/INVALID_PARAMS/);
  await assert.rejects(native.request('workspace.create',{name:'X',kind:'family',url:'https://evil.example'}),/INVALID_PARAMS/);
});
test('selection and refreshed visibility prevent stale workspace',async()=>{
  let response=snapshot;
  const c=createRealController({request:async()=>response},()=>{});
  c.enter(true);await settle();
  c.select(id);assert.equal(c.get().selected,id);
  response={...snapshot,workspaces:[]};await c.refresh();
  assert.equal(c.get().selected,null);assert.deepEqual(c.get().snapshot.workspaces,[]);
});
test('leave discards pending response; unavailable does not call native',async()=>{
  let release;let called=0;
  const c=createRealController({request:()=>{called++;return new Promise(r=>{release=r;});}},()=>{});
  c.enter(false);assert.equal(called,0);c.leave();
  c.enter(true);c.leave();release(snapshot);await settle();
  assert.equal(c.get().active,false);assert.deepEqual(c.get().snapshot.workspaces,[]);
});
test('error and logout remove cached authorized data',async()=>{
  let fail=false;
  const c=createRealController({request:async(m)=>{if(m==='auth.logout')return {remoteRevoked:false};if(fail)throw Error('NETWORK_ERROR');return snapshot;}},()=>{});
  c.enter(true);await settle();c.select(id);fail=true;await c.refresh();
  assert.equal(c.get().snapshot.state,'error');assert.equal(c.get().selected,null);
  await c.logout();assert.equal(c.get().snapshot.state,'signedOut');
  assert.ok(c.get().message.includes('Não foi possível confirmar'));
});
const memberId='20000000-0000-4000-8000-000000000001';
const accountId='30000000-0000-4000-8000-000000000001';
test('P05 ordinary member has no administration navigation; holder rights not inferred from role',()=>{
  const state=sanitizeSnapshot({...snapshot,workspaces:[{...w,role:'member'}]});
  const html=realPage({snapshot:state,selected:id,view:'access',account:accountId,data:{
    accounts:[{id:accountId}],effective:{can_read:true,can_write:false,can_comment:true,is_holder:false},direct:[],inherited:[]
  }});
  assert.ok(!html.includes('Membros e convites'));assert.ok(!html.includes('Conceder / atualizar'));
  assert.ok(html.includes('Escrever: não'));assert.ok(html.includes('Comentar: sim'));
});
test('P05 owner sees roster and role operations, never owner revoke',()=>{
  const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'members',data:{members:[
    {member_id:id,display_name:'Owner',member_role:'owner',member_status:'active'},
    {member_id:memberId,display_name:'<b>Member</b>',member_role:'member',member_status:'active'}
  ],invites:[]}});
  assert.ok(html.includes('&lt;b&gt;Member'));assert.equal((html.match(/Revogar membro/g)||[]).length,1);
  assert.ok(html.includes('Promover a administrador'));
});
test('P05 holder sees current group revision; stale grants marked and read-only admin cannot grant',()=>{
  const data={accounts:[{id:accountId}],effective:{can_read:true,is_holder:true},direct:[],
    inherited:[{group_id:memberId,approved_membership_revision:1,can_read:true,revoked_at:null}],
    targets_group:[{subject_id:memberId,display_name:'Group',group_revision:2}],targets_user:[]};
  let html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'access',account:accountId,data});
  assert.ok(html.includes('Revisão desatualizada'));assert.ok(html.includes(memberId+'|2'));
  html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'access',account:accountId,data:{...data,effective:{can_read:true,is_admin:true,is_holder:false}}});
  assert.ok(!html.includes('Conceder / atualizar'));assert.ok(!html.includes('Revogar concessão'));
});
test('P05 controller collects pages, revalidates role and clears data after revoked membership',async()=>{
  let current=snapshot;let pages=0;
  const c=createRealController({request:async(m,p)=>{
    if(m==='auth.snapshot')return current;
    assert.equal(m,'access.list');assert.equal(p.workspace,id);
    if(p.kind==='members'){pages++;return {rows:[{member_id:memberId}],next:p.cursor?'':memberId};}
    return {rows:[],next:''};
  }},()=>{});
  c.enter(true);await settle();c.select(id);await c.page('members');
  assert.equal(pages,2);assert.equal(c.get().data.members.length,2);
  current={...snapshot,workspaces:[]};await c.refresh();
  assert.equal(c.get().selected,null);assert.deepEqual(c.get().data,{});
});
test('P05 bridge rejects injected route and arbitrary method',async()=>{
  const n=createNativeClient({postMessage(){assert.fail('must not send');}});
  await assert.rejects(n.request('access.list',{workspace:id,account:'',kind:'groups',cursor:'',url:'https://evil.invalid'}),/INVALID_PARAMS/);
  await assert.rejects(n.request('access.sql',{query:'select 1'}),/METHOD_NOT_ALLOWED/);
});
test('P05 drops scope and previously loaded grants if permission revoked mid-load',async()=>{
  let revoked=false;
  const c=createRealController({request:async(m,p)=>{
    if(m==='auth.snapshot')return snapshot;
    const list=rows=>({rows,next:''});
    if(p.kind==='accounts')return list(revoked?[]:[{id:accountId}]);
    if(p.kind==='effective')return list([{can_read:true,is_holder:true,can_write:true}]);
    if(p.kind==='direct')return list([{member_id:memberId}]);
    if(p.kind==='targets_group')revoked=true;
    return list([]);
  }},()=>{});
  c.enter(true);await settle();c.select(id);await c.page('access',accountId);
  assert.equal(c.get().selected,id);assert.equal(c.get().account,'');
  assert.deepEqual(c.get().data,{accounts:[]});
});
test('P05 drops holder controls when permissions change during load',async()=>{
  let count=0;
  const c=createRealController({request:async(m,p)=>{
    if(m==='auth.snapshot')return snapshot;
    const list=rows=>({rows,next:''});
    if(p.kind==='accounts')return list([{id:accountId}]);
    if(p.kind==='effective')return list([{can_read:true,is_holder:++count===1}]);
    return list([{subject_id:memberId}]);
  }},()=>{});
  c.enter(true);await settle();c.select(id);await c.page('access',accountId);
  assert.deepEqual(c.get().data,{accounts:[{id:accountId}]});assert.equal(c.get().account,'');
});
test('P06 centavos exatos e formatos inválidos',async()=>{
  const {centsFromDecimal}=await import('../../frontend/js/real.mjs');
  assert.equal(centsFromDecimal('0,01'),'1');
  assert.equal(centsFromDecimal('-123.45'),'-12345');
  assert.equal(centsFromDecimal('90071992547409.91'),'9007199254740991');
  for(const v of ['1,001','1e3','1.000,01','NaN','90071992547409.92'])assert.throws(()=>centsFromDecimal(v),/INVALID_PARAMS/);
});
test('P06 account list hides card cash and nonholder edit controls',()=>{
  const state=sanitizeSnapshot({...snapshot,workspaces:[{...w,role:'member'}]});
  const html=realPage({snapshot:state,selected:id,view:'finance',account:accountId,data:{financial:[{id:accountId,name:'Cartão',kind:'credit_card',opening_cents:0,opening_date:'2026-12-30',revision:1}],cards:[{account_id:accountId,closing_day:25,due_day:5,credit_limit_cents:100000}],effective:{can_read:true,is_holder:false}}});
  assert.ok(html.includes('Obrigação do cartão'));assert.ok(html.includes('R$ 1.000,00'));assert.ok(!html.includes('Salvar metadados'));assert.ok(!html.includes('Criar conta'));
});
test('P06 finance revocation during load removes account and card config',async()=>{
  let reads=0;
  const c=createRealController({request:async(m,p)=>{
    if(m==='auth.snapshot')return snapshot;
    const list=rows=>({rows,next:''});
    if(p.kind==='financial_accounts')return list(++reads===1?[{id:accountId,name:'Private'}]:[]);
    if(p.kind==='credit_cards')return list([{account_id:accountId,credit_limit_cents:100000}]);
    if(p.kind==='effective')return list([{can_read:true,is_holder:true}]);
    return list([]);
  }},()=>{});
  c.enter(true);await settle();c.select(id);await c.page('finance',accountId);
  assert.equal(c.get().account,'');assert.deepEqual(c.get().data.financial,[]);assert.deepEqual(c.get().data.cards,[]);assert.equal(c.get().data.effective,undefined);
});

test('P06 holder edits active card, no edit of archived or others',()=>{
 const a={id:accountId,name:'Cartão',kind:'credit_card',opening_cents:0,opening_date:'2026-12-30',revision:1,archived_at:null};
 const data={financial:[a],cards:[{account_id:accountId,closing_day:25,due_day:5,credit_limit_cents:22222}],effective:{can_read:true,is_holder:true}};
 const state=sanitizeSnapshot(snapshot);
 const html=realPage({snapshot:state,selected:id,view:'finance',account:accountId,data});
 assert.ok(html.includes('Salvar configuração do cartão'));
 assert.ok(html.includes('value="222,22"'));
 assert.ok(!realPage({snapshot:state,selected:id,view:'finance',account:accountId,data:{...data,financial:[{...a,archived_at:'2026-12-30'}]}}).includes('Salvar configuração do cartão'));
 assert.ok(!realPage({snapshot:state,selected:id,view:'finance',account:accountId,data:{...data,effective:{can_read:true,is_holder:false}}}).includes('Salvar configuração do cartão'));
});
test('P06 no local demo link even when native transport unavailable',()=>{
 const html=realPage({snapshot:{state:'unavailable'},selected:null,busy:false});
 assert.match(html,/Nenhum dado local é simulado/);
 assert.doesNotMatch(html,/Acessar demonstração|Voltar à demonstração|Financeiro familiar/);
});

test('P07 combina filtros sem contar contraparte oculta',async()=>{
 const {filterEntries}=await import('../../frontend/js/real.mjs');
 const a={kind:'income',description:'Salário',competence:'2026-12-01',due_date:'2026-12-31',created_at:'2026-12-01T00:00Z',destination_id:'a',category_version_id:'c'};
 const b={kind:'transfer',description:'Transferência restrita',competence:'2026-12-02',due_date:'2026-12-02',created_at:'2026-12-02T00:00Z',source_id:'a',destination_id:null};
 assert.deepEqual(filterEntries([a,b],{kind:'income',account:'a',from:'2026-12-01',category:'c',query:'SALÁRIO'},'2026-12-30'),[a]);
 assert.deepEqual(filterEntries([a,b],{status:'overdue',base:'due'},'2026-12-30'),[b]);
 assert.deepEqual(filterEntries([a,b],{account:'hidden'},'2026-12-30'),[]);
});

test('P07 perda de resposta preserva UUID e centavos no retry explícito',async()=>{
 const sent=[];
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   if(m==='finance.entry.save'){sent.push({...p});if(sent.length===1)throw Error('BRIDGE_TIMEOUT');return {id:p.id};}
   return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('entries');
 const fields={id:memberId,revision:'0',kind:'income',name:'Teste',cents:'123,45',source:'',destination:accountId,category:memberId,competence:'2026-12-30',due:'2026-12-30',note:''};
 await c.finance('finance.entry.save',fields);
 assert.equal(c.get().pendingMutation,true);assert.equal(c.get().snapshot.state,'error');
 await c.retryMutation();assert.equal(c.get().pendingMutation,false);
 assert.deepEqual(sent[0],sent[1]);assert.equal(sent[1].cents,'12345');
});

test('P08 filtro de liquidação efetiva e parcial',async()=>{
 const {filterEntries}=await import('../../frontend/js/real.mjs');
 const a={kind:'expense',description:'Mercado',amount_cents:10000,competence:'2026-12-01',due_date:'2026-12-29',status:'partial',amounts:{last_effective_date:'2026-12-30'}};
 const b={...a,status:'planned',amounts:{last_effective_date:null}};
 assert.deepEqual(filterEntries([a,b],{base:'payment',from:'2026-12-30',status:'partial'},'2026-12-30'),[a]);
 assert.deepEqual(filterEntries([a,b],{status:'overdue'},'2026-12-30'),[a,b]);
});
test('P08 retry mantém evento, revisão e ajustes exatos',async()=>{
 const sent=[];
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   if(m==='finance.entry.event'){sent.push({...p});if(sent.length===1)throw Error('NETWORK_ERROR');return {id:p.id};}
   return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('entries');
 await c.finance('finance.entry.event',{entry:accountId,id:memberId,revision:'2',action:'settle',principal:'12,34',interest:'0,03',discount:'0,02',date:'2026-12-30',reversal:'',reason:''});
 assert.equal(c.get().pendingMutation,true);
 await c.retryMutation();
 assert.deepEqual(sent[0],sent[1]);assert.equal(sent[1].principal,'1234');assert.equal(sent[1].interest,'3');assert.equal(sent[1].discount,'2');
 assert.equal(c.get().pendingMutation,false);
});

test('P09 comentário usa UUID idempotente e não altera valores',async()=>{
 const calls=[];
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   if(m==='finance.entry.comment'){calls.push({...p});if(calls.length===1)throw Error('BRIDGE_TIMEOUT');return {id:p.id};}
   return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('entries');
 await c.finance('finance.entry.comment',{entry:accountId,id:memberId,body:'Comentário'});
 assert.equal(c.get().pendingMutation,true);await c.retryMutation();
 assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].body,'Comentário');assert.equal(c.get().pendingMutation,false);
});
test('P09 resumo diferencia abertura, transferências e previsto',()=>{
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'summary',account:'2026-12',data:{summary:{
   accounts_count:2,opening_cents:'30000',closing_cents:'29580',income_cents:'0',expense_cents:'420',transfer_cents:'0',opening_changes_cents:'0',expected_income_cents:'0',expected_expense_cents:'1000'}}});
 assert.match(html,/Saldo final: R\$ 295,80/);assert.match(html,/Despesas efetivas: R\$ 4,20/);assert.match(html,/Despesas: R\$ 10,00/);
});

test('P09.1 dashboard sums only active non-card accounts and preserves exact cents',()=>{
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'home',data:{
 financial:[{id:'a',name:'Conta',kind:'cash'},{id:'b',name:'Cartão',kind:'credit_card'},{id:'c',name:'Arquivada',kind:'cash',archived_at:'2026-12-30'}],
 balances:[{account_id:'a',balance_cents:'9007199254740991'},{account_id:'b',balance_cents:'100'},{account_id:'c',balance_cents:'100'}],
 summary:{accounts_count:1,income_cents:'100',expense_cents:'25',expected_income_cents:'150',expected_expense_cents:'50'},entries:[]}});
 assert.ok(html.includes('R$ 90.071.992.547.409,91'));
 assert.ok(!html.includes('Arquivada'));assert.ok(!html.includes('Cartão'));
 assert.ok(html.includes('R$ 1,00'));assert.match(html,/max="100" value="25"/);assert.ok(!html.includes('style='));
});

test('P09.1 dashboard discards all financial values when account access changes during load',async()=>{
 let reads=0;
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   const list=rows=>({rows,next:''});
   if(p.kind==='financial_accounts')return list(++reads===1?[{id:accountId,name:'Conta privada',kind:'cash'}]:[]);
   if(p.kind==='account_balances')return list([{account_id:accountId,balance_cents:'99999'}]);
   if(p.kind==='entries')return list([{id:memberId,description:'Descrição privada',source_id:accountId,amount_cents:99999}]);
   if(p.kind==='month_summary')return list([{accounts_count:1,income_cents:'99999'}]);
   assert.fail('unexpected '+p.kind);
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('home');
 assert.deepEqual(c.get().data,{financial:[],scopeChanged:true});
 const html=realPage(c.get());
 assert.match(html,/O acesso às contas mudou/);
 assert.doesNotMatch(html,/Descrição privada|Conta privada|999,99/);
});
test('P09.1 dashboard loads balances, recent movements and summary for a stable scope',async()=>{
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   const list=rows=>({rows,next:''});
   if(p.kind==='financial_accounts')return list([{id:accountId,name:'Carteira',kind:'cash'}]);
   if(p.kind==='account_balances')return list([{account_id:accountId,balance_cents:'12345'},{account_id:memberId,balance_cents:'99999'}]);
   if(p.kind==='entries')return list([
    {id:memberId,description:'Salário',kind:'income',destination_id:accountId,amount_cents:10000,competence:'2026-12-30',status:'paid'},
    {id:id,description:'Contraparte privada',kind:'transfer',source_id:accountId,destination_id:memberId,amount_cents:99999,competence:'2026-12-30'}]);
   if(p.kind==='month_summary')return list([{accounts_count:1,income_cents:'10000',expense_cents:'0',expected_income_cents:'10000',expected_expense_cents:'0'}]);
   assert.fail('unexpected '+p.kind);
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('home');
 const html=realPage(c.get());
 assert.match(html,/Salário/);assert.match(html,/R\$ 123,45/);assert.doesNotMatch(html,/Contraparte privada|999,99/);
 assert.equal(c.get().data.entries.length,1);assert.equal(c.get().data.balances.length,1);
});
test('P09.1 monthly report never shows a stale aggregate after account revocation',async()=>{
 let reads=0;
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   const list=rows=>({rows,next:''});
   if(p.kind==='financial_accounts')return list(++reads===1?[{id:accountId}]:[{id:memberId}]);
   if(p.kind==='month_summary')return list([{accounts_count:1,closing_cents:'99999'}]);
   assert.fail('unexpected '+p.kind);
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('summary','2026-12');
 assert.deepEqual(c.get().data,{scopeChanged:true});
 const html=realPage(c.get());assert.match(html,/O acesso às contas mudou/);assert.doesNotMatch(html,/999,99/);
});
test('P09.1 acceptance loads the authorized dashboard immediately',async()=>{
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   if(m==='invite.accept')return {id};
   if(p.kind==='financial_accounts')return {rows:[{id:accountId,kind:'cash'}],next:''};
   if(p.kind==='account_balances')return {rows:[{account_id:accountId,balance_cents:'100'}],next:''};
   return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();await c.accept(memberId);
 assert.equal(c.get().selected,id);assert.equal(c.get().view,'home');
 assert.equal(c.get().data.balances[0].balance_cents,'100');
});

test('P10 preview uses civil month anchors and leap year with due offset',async()=>{
 const {recurrencePreview}=await import('../../frontend/js/real.mjs');
 assert.deepEqual(recurrencePreview({anchor:'2024-01-31',unit:'month',step:'1',dueOffset:'2',endCount:'4'}),[
  {competence:'2024-01-31',due:'2024-02-02'},{competence:'2024-02-29',due:'2024-03-02'},{competence:'2024-03-31',due:'2024-04-02'},{competence:'2024-04-30',due:'2024-05-02'}]);
 assert.deepEqual(recurrencePreview({anchor:'2024-02-29',unit:'year',step:'1',dueOffset:'0',endDate:'2025-02-28'}).map(d=>d.competence),['2024-02-29','2025-02-28']);
 assert.throws(()=>recurrencePreview({anchor:'2024-02-30',unit:'month',step:'1',dueOffset:'0'}));
 assert.throws(()=>recurrencePreview({anchor:'2024-01-01',unit:'day',step:'0',dueOffset:'0'}));
 assert.throws(()=>recurrencePreview({anchor:'2024-01-01',unit:'day',step:'1',dueOffset:'0',endDate:'2024-01-01',endCount:'1'}));
});
test('P10 series screen shows finite or indefinite and hides generation from viewer',()=>{
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'series',data:{series:[
  {id,kind:'income',description:'Mensalidade',amount_cents:10001,unit:'month',step:1,anchor_date:'2026-01-31',due_offset:2,generated_count:5,can_generate:false,next_date:'2026-06-30'}]}});
 assert.match(html,/Indeterminada/);assert.match(html,/R\$ 100,01/);assert.doesNotMatch(html,/Atualizar previsões|Nova recorrência/);
});
test('P10 creation retry preserves id and exact cents',async()=>{
 const sent=[];
 const c=createRealController({request:async(m,p)=>{
   if(m==='auth.snapshot')return snapshot;
   if(m==='finance.series.create'){sent.push({...p});if(sent.length===1)throw Error('BRIDGE_TIMEOUT');return {id:p.id};}
   return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('series');
 await c.finance('finance.series.create',{id:memberId,kind:'income',name:'Série',cents:'12,34',source:'',destination:accountId,category:memberId,anchor:'2026-12-30',dueOffset:'0',unit:'week',step:'2',endDate:'',endCount:'3',note:''});
 assert.equal(c.get().pendingMutation,true);await c.retryMutation();
 assert.deepEqual(sent[0],sent[1]);assert.equal(sent[0].cents,'1234');assert.equal(c.get().pendingMutation,false);
});
test('P10 series bridge rejects extra keys, permits fixed create shape',async()=>{
 const n=createNativeClient({postMessage(){assert.fail('must not send');}});
 await assert.rejects(n.request('finance.series.generate',{workspace:id,id:memberId,through:'',sql:'select 1'}),/INVALID_PARAMS/);
 await assert.rejects(n.request('finance.series.create',{workspace:id}),/INVALID_PARAMS/);
});

test('P11 exact split handles remainder and large safe cents without floating point',async()=>{
 const {installmentSplit}=await import('../../frontend/js/real.mjs');
 assert.deepEqual(installmentSplit('1000','3'),{base:'333',extra:1,count:3});
 assert.deepEqual(installmentSplit('9007199254740991','10'),{base:'900719925474099',extra:1,count:10});
 assert.throws(()=>installmentSplit('2','3'));assert.throws(()=>installmentSplit('100','0'));
});
test('P11 paused and ended series preserve occurrence displays and block generation controls',()=>{
 const s={id,kind:'expense',description:'Compra',amount_cents:333,unit:'month',step:1,anchor_date:'2026-01-31',due_offset:0,end_count:3,total_cents:'1000',generated_count:3,can_generate:true,state:'paused',revision:2,next_date:'2026-04-30'};
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'series',account:id,data:{series:[s],occurrences:[{entry_id:memberId,ordinal:0,competence:'2026-01-31',due_date:'2026-01-31',amount_cents:334,status:'partial',settled_cents:'100'}]}});
 assert.match(html,/Retomar série/);assert.match(html,/Encerrar série/);assert.match(html,/R\$ 10,00/);assert.match(html,/R\$ 3,34/);
 const ended=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'series',account:id,data:{series:[{...s,state:'ended'}],occurrences:[]}});
 assert.doesNotMatch(ended,/Retomar série|Encerrar série|Salvar versão futura/);
});
test('P11 future change retry preserves identifier, revision and cents',async()=>{
 const sent=[];
 const c=createRealController({request:async(m,p)=>{
  if(m==='auth.snapshot')return snapshot;
  if(m==='finance.series.change'){sent.push({...p});if(sent.length===1)throw Error('BRIDGE_TIMEOUT');return {id:p.id};}
  return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('series');
 await c.finance('finance.series.change',{series:memberId,id:accountId,revision:'2',action:'edit_future',from:'2026-12-31',name:'Novo',cents:'15,01',dueOffset:'2'});
 assert.equal(c.get().pendingMutation,true);await c.retryMutation();assert.deepEqual(sent[0],sent[1]);assert.equal(sent[0].cents,'1501');
});

test('P12 month length and combined calendar filters',async()=>{
 const {calendarDays,filterCalendar}=await import('../../frontend/js/real.mjs');
 assert.equal(calendarDays('2024-02').length,29);
 assert.equal(calendarDays('2026-02').length,28);
 assert.deepEqual(calendarDays('2026-13'),[]);
 const a={source_id:accountId,kind:'expense',origin:'due',status:'partial'};
 const b={...a,origin:'virtual',status:'virtual'};
 assert.deepEqual(filterCalendar([a,b],{account:accountId,kind:'expense',origin:'virtual',status:'virtual'}),[b]);
 assert.deepEqual(filterCalendar([a,b],{account:memberId}),[]);
});
test('P12 calendar separates cash and virtual and escapes text',()=>{
 const base={event_date:'2026-12-01',source_id:accountId,destination_id:null,kind:'expense',description:'<script>bad</script>',competence:'2026-12-01'};
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'calendar',account:'2026-12',data:{calendarFilters:{mode:'month',day:'2026-12-01'},calendar:[
  {...base,entry_id:memberId,origin:'due',status:'partial',amount_cents:'234',cash_cents:'0'},
  {...base,entry_id:memberId,origin:'actual',status:'settle',amount_cents:'100',cash_cents:'100'},
  {...base,entry_id:null,series_id:memberId,origin:'virtual',status:'virtual',amount_cents:'333',cash_cents:'0'}
 ]}});
 assert.match(html,/Principal em aberto/);assert.match(html,/Caixa efetivo/);assert.match(html,/Projeção sem lançamento/);
 assert.ok(html.includes('R$ 2,34')&&html.includes('R$ 1,00')&&html.includes('R$ 3,33'));
 assert.match(html,/Ver série/);assert.match(html,/Ver lançamento/);assert.doesNotMatch(html,/<script>bad/);
 const closed=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'calendar',account:'2026-12',data:{scopeChanged:true,calendar:[{...base,description:'DO NOT RENDER'}]}});
 assert.doesNotMatch(closed,/DO NOT RENDER/);
});
test('P12 controller discards events on account revocation during paged load',async()=>{
 let reads=0;
 const c=createRealController({request:async(m,p)=>{
  if(m==='auth.snapshot')return snapshot;
  if(p.kind==='financial_accounts')return {rows:++reads===1?[{id:accountId}]:[],next:''};
  if(p.kind==='calendar_events')return {rows:[{source_id:accountId,description:'No stale value'}],next:''};
  return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('calendar','2026-12');
 assert.equal(c.get().data.scopeChanged,true);assert.equal(c.get().data.calendar,undefined);
});

test('P13 totals keep competence, due and cash separate, transfer nets only in both accounts',async()=>{
 const {reportTotals}=await import('../../frontend/js/real.mjs');
 const base={account_id:accountId,kind:'expense',origin:'competence',planned_cents:'1000',principal_cents:'400',remaining_cents:'600',cash_cents:'0'};
 const rows=[base,{...base,origin:'due'},{...base,origin:'opening',cash_cents:'10000',kind:'balance'},{...base,origin:'cash',cash_cents:'-415'},{...base,origin:'cash',kind:'transfer',cash_cents:'-300'},{...base,origin:'cash',kind:'transfer',account_id:memberId,cash_cents:'300'}];
 assert.equal(reportTotals(rows).closing,9585n);
 assert.equal(reportTotals(rows).payable,600n);
 assert.equal(reportTotals(rows,{account:accountId}).closing,9285n);
 assert.equal(reportTotals(rows,{category:'other'}).closing,9585n);
});

test('P13 period comparison uses civil months and equal days for custom ranges',async()=>{
 const {previousReportPeriod}=await import('../../frontend/js/real.mjs');
 assert.equal(previousReportPeriod('2024-02-01|2024-02-29'),'2024-01-01|2024-01-31');
 assert.equal(previousReportPeriod('2027-01-01|2027-12-31'),'2026-01-01|2026-12-31');
 assert.equal(previousReportPeriod('2026-12-29|2027-01-02'),'2026-12-24|2026-12-28');
 assert.equal(previousReportPeriod('1901-01-01|1901-01-31'),null);
 assert.throws(()=>previousReportPeriod('2026-02-30|2026-03-02'));
});
test('P13 tree rolls up ancestors without counting the same expense twice',async()=>{
 const {reportCategoryTree,categoryDescendants,reportTotals}=await import('../../frontend/js/real.mjs');
 const cats=[{id:'root',parent_id:null},{id:'child',parent_id:'root'},{id:'sub',parent_id:'child'}];
 const vs=[{category_id:'root',name:'Casa',valid_from:'2020-01-01',valid_until:null},{category_id:'child',name:'Mercado',valid_from:'2020-01-01',valid_until:null}];
 const base={origin:'competence',kind:'expense',planned_cents:'100',principal_cents:'0',remaining_cents:'100',cash_cents:'0'};
 const rows=[{...base,category_id:'root'},{...base,category_id:'child'},{...base,category_id:'sub'}];
 const old=[{...base,category_id:'sub'}];
 const tree=reportCategoryTree(rows,old,cats,vs,'2027-01-02');
 assert.equal(tree.length,1);assert.equal(tree[0].rows.length,3);assert.equal(tree[0].direct.length,1);
 assert.equal(tree[0].children[0].rows.length,2);assert.equal(tree[0].prior.length,1);
 assert.equal(tree[0].name,'Casa');
 assert.equal(reportTotals(rows,{category:'child',categoryIds:categoryDescendants(cats,'child')}).comp.length,2);
 const cycle=reportCategoryTree(rows,old,[{id:'root',parent_id:'child'},{id:'child',parent_id:'root'}],vs,'2027-01-02');
 assert.equal(cycle.flatMap(n=>n.rows).length,3);
});
test('P13 comparison and hierarchical totals render and escape labels',()=>{
 const base={origin:'competence',kind:'expense',planned_cents:'100',principal_cents:'0',remaining_cents:'100',cash_cents:'0',category_id:'child',category_name:'Mercado',description:'Teste',report_date:'2027-01-02'};
 const html=realPage({snapshot:sanitizeSnapshot(snapshot),selected:id,view:'reports',account:'2027-01-01|2027-01-31',data:{financial:[{id:accountId,kind:'cash',name:'Conta'}],report:[base],previousReport:[{...base,planned_cents:'50'}],previousPeriod:'2026-12-01|2026-12-31',reportFilters:{mode:'expenses'},categories:[{id:'root',parent_id:null},{id:'child',parent_id:'root'}],versions:[{category_id:'root',name:'<b>Casa</b>',valid_from:'2020-01-01',valid_until:null}]}});
 assert.match(html,/&lt;b&gt;Casa&lt;\/b&gt;/);assert.match(html,/Mercado/);assert.match(html,/2026-12-01 a 2026-12-31/);assert.match(html,/Total previsto · variação/);assert.match(html,/R\$ 0,50/);
});
test('P13 controller discards both periods after account revocation',async()=>{
 let reads=0, periods=[];
 const c=createRealController({request:async(m,p)=>{
  if(m==='auth.snapshot')return snapshot;
  if(p.kind==='financial_accounts')return {rows:++reads===1?[{id:accountId}]:[],next:''};
  if(p.kind==='report_rows'){periods.push(p.account);return {rows:[{account_id:accountId,description:'Stale'}],next:''};}
  return {rows:[],next:''};
 }},()=>{});
 c.enter(true);await settle();c.select(id);await c.page('reports','2027-01-01|2027-01-31');
 assert.deepEqual(periods.sort(),['2026-12-01|2026-12-31','2027-01-01|2027-01-31']);
 assert.equal(c.get().data.scopeChanged,true);assert.equal(c.get().data.report,undefined);assert.equal(c.get().data.previousReport,undefined);
});
