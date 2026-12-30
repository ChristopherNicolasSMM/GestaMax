// Pure provisioner tests: no network or real user.
import test from 'node:test';
import assert from 'node:assert/strict';
import {seedDemoSettlements,seedEntryId} from '../../tools/seed-demo.mjs';
const ws=[
 ['personal','Pessoal',[['Salário previsto','income',320000],['Mercado previsto','expense',18050],['Aporte à reserva','transfer',5000]]],
 ['family','Familiar',[['Renda familiar prevista','income',650000],['Aluguel previsto','expense',150000]]],
 ['business','Empresarial',[['Venda prevista','income',450000],['Insumos previstos','expense',120000]]]
].map(([kind,name,rows])=>({id:kind,kind,name:'Demonstração · '+name,entries:rows.map(([description,kind2,amount_cents])=>({id:seedEntryId(kind,description),description,kind:kind2,amount_cents,revision:1,status:'planned',competence:'2026-12-30',due_date:'2026-12-30',note:'Exemplo previsto, sem liquidação'}))}));
function fixture(shared=false){
 const workspaces=structuredClone(ws),events=[];
 return {events,workspaces,login:async()=> 'synthetic',logout:async()=>{},
  call:async path=>path.includes('/workspaces?')?workspaces:path.includes('/members?')?workspaces.map(w=>({workspace_id:w.id,role:'owner'})):workspaces.find(w=>path.endsWith('=eq.'+w.id)).entries,
  rpc:async (name,args)=>{
   if(name==='admin_roster')return Array.from({length:shared?2:1},()=>({member_role:'owner',member_status:'active'}));
   assert.equal(name,'apply_entry_event');events.push(args);
   const e=workspaces.find(w=>w.id===args.p_workspace).entries.find(e=>e.id===args.p_entry);e.revision++;e.status='paid';
  }};
}
test('seed P09.1 applies seven synthetic settlements and repeats without writes',async()=>{
 const c=fixture();
 assert.deepEqual(await seedDemoSettlements(c,'demo@gestamax.io','fixture-only'),{applied:7,skipped:0});
 assert.equal(new Set(c.events.map(e=>e.p_id)).size,7);
 assert.deepEqual(await seedDemoSettlements(c,'demo@gestamax.io','fixture-only'),{applied:0,skipped:7});
 assert.equal(c.events.length,7);
});
test('seed P09.1 skips human edits and rejects shared workspaces',async()=>{
 const c=fixture();c.workspaces[0].entries[0].revision=2;
 assert.deepEqual(await seedDemoSettlements(c,'demo@gestamax.io','fixture-only'),{applied:6,skipped:1});
 const shared=fixture(true);await assert.rejects(seedDemoSettlements(shared,'demo@gestamax.io','fixture-only'),/não exclusivo/);
 assert.equal(shared.events.length,0);
 await assert.rejects(seedDemoSettlements(c,'other@example.invalid','fixture-only'),/fora do escopo/);
});
