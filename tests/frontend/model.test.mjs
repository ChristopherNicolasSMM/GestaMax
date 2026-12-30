import test from 'node:test';
import assert from 'node:assert/strict';
import {fixtures,DEMO_MONTH,DEMO_TODAY} from '../legacy-prototype/fixtures.mjs';
import {balance,summary,filterEntries,shiftMonth,status,workspaceAccounts,workspaceEntries,monthlyChart} from '../legacy-prototype/model.mjs';
import {createStore,resolvedTheme} from '../legacy-prototype/store.mjs';
import {guardRoute,routeInfo,activeRoot,roots} from '../legacy-prototype/router.mjs';
import {esc,amount} from '../legacy-prototype/ui.mjs';
import * as pages from '../legacy-prototype/pages.mjs';
const state=createStore();state.login();state.setWorkspace('family');
const demo=state.get();
test('fixtures are immutable, scoped and use positive integer cents',()=>{
  assert.ok(Object.isFrozen(fixtures.entries[0]));
  for(const e of fixtures.entries){assert.ok(Number.isSafeInteger(e.amount)&&e.amount>0);for(const id of [e.from,e.to].filter(Boolean))assert.ok(workspaceAccounts(e.workspace).some(a=>a.id===id));if(e.paid)assert.ok(e.paid<=DEMO_TODAY);}
});
test('cash summary excludes transfers, separates outstanding and overdue',()=>{
 const s=summary('family',DEMO_MONTH);
 assert.deepEqual(s,{current:3653410,income:850000,expense:131590,result:718410,dueIn:180000,dueOut:276990,overdue:230000,transfer:50000});
});
test('transfers conserve total balances and affect both accounts',()=>{
 const a=workspaceAccounts('family');const without={...fixtures,entries:fixtures.entries.filter(e=>e.type!=='transfer')};
 assert.equal(a.reduce((n,x)=>n+balance(x),0),a.reduce((n,x)=>n+balance(x,without),0));
 assert.equal(balance(a[0])-balance(a[0],without),-50000);
 assert.equal(balance(a[1])-balance(a[1],without),50000);
});
test('month rollover and chart sequence',()=>{assert.equal(shiftMonth('2027-01',-1),'2026-12');assert.equal(shiftMonth('2026-12',1),'2027-01');assert.deepEqual(monthlyChart('family',DEMO_MONTH).map(x=>x.month),['2026-11','2026-12','2027-01']);});
test('combined filters, overdue date, payment reference',()=>{
 const f={month:DEMO_MONTH,type:'expense',status:'open',account:'f-main',query:'Moradia'};
 assert.equal(filterEntries('family',f).length,3);
 assert.equal(filterEntries('family',{...f,status:'overdue'})[0].id,'f03');
 assert.equal(filterEntries('family',{...f,reference:'paid'}).length,0);
 assert.equal(status(fixtures.entries.find(e=>e.id==='f06')),'pending');
 assert.equal(filterEntries('family',{month:DEMO_MONTH,account:'f-reserve'})[0].type,'transfer');
});
test('empty and other environments isolated',()=>{assert.equal(workspaceEntries('personal').length,4);assert.equal(filterEntries('business',{account:'f-main'}).length,0);assert.equal(summary('demo-none',DEMO_MONTH).current,0);});
test('guards public/session/root/detail, unknown route',()=>{
 assert.equal(roots.length,5);assert.equal(guardRoute('#/accounts/f-main',{session:false}).path,'/start');
 assert.equal(guardRoute('#/entries',{session:true}).path,'/workspaces');
 assert.equal(guardRoute('#/auth/login',demo).path,'/home');assert.equal(routeInfo('#/entries/f01').id,'f01');assert.equal(activeRoot('/entries/f01'),'/entries');
 assert.equal(routeInfo('#/invalid').kind,'unknown');
});
test('session, workspace change/reset, theme and logout',()=>{
 const s=createStore('invalid');assert.equal(s.get().theme,'system');assert.equal(s.setWorkspace('family'),false);s.login();assert.equal(s.setWorkspace('family'),true);
 s.setFilters({query:'test'});s.toggleHidden();s.setMonth('2026-12');s.setTheme('dark');assert.equal(s.addWorkspace(' ','Outro'),null);
 const id=s.addWorkspace('Teste','Outro');assert.ok(s.setWorkspace(id));assert.equal(s.get().month,DEMO_MONTH);assert.equal(s.get().filters.query,'');assert.equal(s.get().hidden,false);
 s.logout();assert.equal(s.get().customWorkspaces.length,0);assert.equal(s.get().theme,'dark');
 assert.equal(resolvedTheme('system',true),'dark');assert.equal(resolvedTheme('light',true),'light');
});
test('escape interpolations and conceal amounts',()=>{assert.equal(esc('<script>"&'), '&lt;script&gt;&quot;&amp;');assert.equal(amount(100,true),'••••••');assert.match(amount(199),/1,99/);});
test('all root pages render with demo shell and navigation',()=>{
 const renderers=[pages.dashboard,pages.movements,pages.accountsPage,s=>pages.reportsPage({path:'/reports'},s),pages.morePage];
 for(let i=0;i<roots.length;i++){const html=pages.shell(routeInfo(roots[i].path),demo,renderers[i](demo));assert.match(html,/Todos os dados são fictícios/);assert.match(html,/aria-current="page"/);assert.match(html,/id="main-content"/);for(const r of roots)assert.ok(html.includes('#'+r.path));}
});
test('detail route cannot show another environment and unknown preview is safe',()=>{
 assert.match(pages.entryDetail({id:'p01'},demo),/Registro indisponível/);
 assert.match(pages.accountDetail({id:'b-main'},demo),/Conta indisponível/);
 assert.match(pages.previewPage('/preview?module=%3Cscript%3E'),/Funcionalidade futura/);
 assert.doesNotMatch(pages.previewPage('/preview?module=%3Cscript%3E'),/<script>/);
});
test('auth and workspace pages do not solicit secrets; empty state and DRE limitation',()=>{
 assert.match(pages.publicPage({path:'/auth/login'},demo),/Não informe senhas ou e-mails reais/);
 assert.match(pages.workspacePage({path:'/workspaces'},demo),/Financeiro familiar/);
 assert.match(pages.dashboard({...demo,workspace:'demo-1'}),/Sem contas/);
 assert.match(pages.reportsPage({path:'/reports/dre'},demo),/A DRE não está implementada/);
 assert.doesNotMatch(pages.inboxPage({...demo,workspace:'personal'}),/Compra em transporte/);
});
