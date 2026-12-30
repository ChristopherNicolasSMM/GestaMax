// Seed P07 exclusivamente GestaMax-dev. Sem dependências e sem alterar/remover registros existentes.
// Credenciais via ambiente; use a conta própria de demonstração, nunca usuário real.
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const BASE='https://qnfqtbapuzvdvjofoypw.supabase.co';
const EMAIL='demo@gestamax.io';
const CATALOG=[
 {name:'Demonstração · Pessoal',kind:'personal',accounts:[['Carteira','cash',12500],['Reserva','savings',250000]],categories:[['Salário','income','revenue'],['Alimentação','expense','variable_expense']]},
 {name:'Demonstração · Familiar',kind:'family',accounts:[['Conta da família','checking',350000],['Cartão da família','credit_card',0,25,5,400000]],categories:[['Renda familiar','income','revenue'],['Moradia','expense','fixed_expense'],['Mercado','expense','variable_expense']]},
 {name:'Demonstração · Empresarial',kind:'business',accounts:[['Conta empresarial','business',900000],['Investimentos','investment',200000]],categories:[['Vendas','income','revenue'],['Despesas operacionais','expense','fixed_expense']]}
];
const date='2026-12-30';
const EXAMPLES={
 personal:[['Salário previsto','income',320000,null,'Carteira','Salário'],['Mercado previsto','expense',18050,'Carteira',null,'Alimentação'],['Aporte à reserva','transfer',5000,'Carteira','Reserva',null]],
 family:[['Renda familiar prevista','income',650000,null,'Conta da família','Renda familiar'],['Aluguel previsto','expense',150000,'Conta da família',null,'Moradia'],['Compras previstas','expense',55000,'Conta da família',null,'Mercado']],
 business:[['Venda prevista','income',450000,null,'Conta empresarial','Vendas'],['Insumos previstos','expense',120000,'Conta empresarial',null,'Despesas operacionais'],['Aporte previsto','transfer',100000,'Conta empresarial','Investimentos',null]]
};
export function seedEntryId(workspace,label){
 const h=createHash('sha256').update('gestamax-p07:'+workspace+':'+label).digest('hex').slice(0,32);
 return h.slice(0,8)+'-'+h.slice(8,12)+'-5'+h.slice(13,16)+'-a'+h.slice(17,20)+'-'+h.slice(20);
}
export function makeClient(key,transport=fetch){
 if(!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(key||''))throw Error('Chave pública dev necessária');
 let token='';
 async function call(path,body,method=body===undefined?'GET':'POST'){
  const headers={apikey:key,Accept:'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(body===undefined?{}:{'Content-Type':'application/json'})};
  const r=await transport(BASE+path,{method,headers,redirect:'error',signal:AbortSignal.timeout(25000),...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok)throw Error('HTTP '+r.status+' '+path.split('?')[0]);
  if(r.status===204)return null;
  const raw=await r.text();return raw?JSON.parse(raw):null;
 }
 return {call,rpc:(n,b)=>call('/rest/v1/rpc/'+n,b),async login(email,password){
  const result=await call('/auth/v1/token?grant_type=password',{email,password});
  if(result.user?.email!==email||!result.access_token)throw Error('Identidade inesperada');
  token=result.access_token;return result.user.id;
 },async logout(){if(token)try{await call('/auth/v1/logout?scope=local',{});}finally{token='';}}};
}
const one=(rows,label)=>{if(rows.length>1)throw Error('Ambiguidade: '+label);return rows[0];};
export async function seed(client,email,password,{temporary=false}={}){
 if(email!==EMAIL&&!(temporary&&/^p06-[a-f0-9-]{36}@example\.invalid$/.test(email)))throw Error('Identidade fora do escopo do seed');
 const user=await client.login(email,password);
 let created=0;
 try{
  const profiles=await client.call('/rest/v1/profiles?select=id,display_name');
  if(profiles.some(p=>p.id!==user))throw Error('Perfil inesperado');
  if(!profiles.length){await client.call('/rest/v1/profiles',{id:user,display_name:'Demonstração GestaMax'});created++;}
  const workspaces=await client.call('/rest/v1/workspaces?select=id,name,kind&order=name');
  const memberships=await client.call('/rest/v1/members?select=workspace_id,role,profile_id&status=eq.active&profile_id=eq.'+user);
  if(workspaces.some(w=>!CATALOG.some(c=>c.name===w.name&&c.kind===w.kind)||!memberships.some(m=>m.workspace_id===w.id&&m.role==='owner')))throw Error('Conta possui ambientes não exclusivos de demonstração');
  for(const c of CATALOG){
   let w=one(workspaces.filter(w=>w.name===c.name),'ambiente '+c.name);
   if(!w){w={id:await client.rpc('create_workspace',{p_name:c.name,p_kind:c.kind})};created++;}
   const ws=w.id;
   const roster=await client.rpc('admin_roster',{p_workspace:ws});
   if(roster.length!==1||roster[0].member_role!=='owner'||roster[0].member_status!=='active')throw Error('Ambiente não exclusivo');
   const holder=roster[0].member_id;
   const accounts=await client.call('/rest/v1/accounts?select=id,name,kind&workspace_id=eq.'+ws);
   for(const [name,kind,cents,closing,due,limit] of c.accounts){
    const existing=one(accounts.filter(a=>a.name===name),'conta '+name);
    if(existing){if(existing.kind!==kind)throw Error('Tipo de conta divergente');continue;}
    await client.rpc('create_financial_account',{p_workspace:ws,p_holder:holder,p_name:name,p_kind:kind,p_opening_cents:cents,p_opening_date:date,...(kind==='credit_card'?{p_closing_day:closing,p_due_day:due,p_limit_cents:limit}:{})});created++;
   }
   const versions=await client.call('/rest/v1/category_versions?select=category_id,name,direction,valid_until&workspace_id=eq.'+ws);
   for(const [name,direction,bucket] of c.categories){
    const existing=one(versions.filter(v=>v.name===name&&v.valid_until===null),'categoria '+name);
    if(existing){if(existing.direction!==direction)throw Error('Direção divergente');continue;}
    await client.rpc('create_category',{p_workspace:ws,p_parent:null,p_direction:direction,p_name:name,p_description:'Exemplo de demonstração',p_bucket:bucket,p_from:date});created++;
   }
   const finalAccounts=await client.call('/rest/v1/accounts?select=id,name,kind&workspace_id=eq.'+ws);
   const finalVersions=await client.call('/rest/v1/category_versions?select=category_id,name,direction,valid_until&workspace_id=eq.'+ws);
   const existingEntries=await client.call('/rest/v1/entries?select=id&workspace_id=eq.'+ws);
   for(const [label,kind,amount,source,destination,category] of EXAMPLES[c.kind]){
    const id=seedEntryId(ws,label);
    if(existingEntries.some(e=>e.id===id))continue; // edição humana preservada
    const accountId=name=>name?one(finalAccounts.filter(x=>x.name===name),name)?.id:null;
    const categoryId=category?one(finalVersions.filter(x=>x.name===category&&x.direction===kind&&x.valid_until===null),category)?.category_id:null;
    if((source&&!accountId(source))||(destination&&!accountId(destination))||(category&&!categoryId))throw Error('Exemplo sem referência');
    await client.rpc('save_entry',{p_workspace:ws,p_id:id,p_revision:0,p_kind:kind,p_description:label,p_amount_cents:amount,
      p_source:accountId(source),p_destination:accountId(destination),p_category:categoryId,p_competence:date,p_due_date:date,p_note:'Exemplo previsto, sem liquidação'});created++;
   }
  }
  return {created,entries:9,workspaces:CATALOG.length,accounts:CATALOG.reduce((n,c)=>n+c.accounts.length,0),categories:CATALOG.reduce((n,c)=>n+c.categories.length,0)};
 }finally{await client.logout();}
}
// P09.1: settle only the untouched synthetic catalog, through the real authenticated RPC.
const SETTLEMENTS={
 personal:[['Salário previsto',320000],['Mercado previsto',9000],['Aporte à reserva',5000]],
 family:[['Renda familiar prevista',300000],['Aluguel previsto',150000]],
 business:[['Venda prevista',450000],['Insumos previstos',60000]]
};
export async function seedDemoSettlements(client,email,password){
 if(email!==EMAIL)throw Error('Identidade fora do escopo do seed');
 const user=await client.login(email,password);
 const result={applied:0,skipped:0};
 try{
  const workspaces=await client.call('/rest/v1/workspaces?select=id,name,kind');
  if(workspaces.length!==CATALOG.length||workspaces.some(w=>!CATALOG.some(c=>c.name===w.name&&c.kind===w.kind)))throw Error('Ambientes da demonstração divergentes');
  const memberships=await client.call('/rest/v1/members?select=workspace_id,role,profile_id&status=eq.active&profile_id=eq.'+user);
  const plans=[];
  for(const w of workspaces){
   const roster=await client.rpc('admin_roster',{p_workspace:w.id});
   if(!memberships.some(m=>m.workspace_id===w.id&&m.role==='owner')||roster.length!==1||roster[0].member_role!=='owner'||roster[0].member_status!=='active')throw Error('Ambiente não exclusivo');
   const entries=await client.call('/rest/v1/entries?select=id,revision,status,description,kind,amount_cents,competence,due_date,note&workspace_id=eq.'+w.id);
   for(const [label,principal] of SETTLEMENTS[w.kind]){
    const id=seedEntryId(w.id,label),e=entries.find(x=>x.id===id);
    const example=EXAMPLES[w.kind].find(x=>x[0]===label);
    if(!e||e.revision!==1||e.status!=='planned'||e.description!==label||e.kind!==example[1]||e.amount_cents!==example[2]||e.competence!==date||e.due_date!==date||e.note!=='Exemplo previsto, sem liquidação'){result.skipped++;continue;}
    plans.push({p_workspace:w.id,p_entry:id,p_id:seedEntryId(w.id,'settlement:'+label),p_revision:1,p_action:'settle',p_principal:principal,p_interest:0,p_discount:0,p_date:date,p_reversal:null,p_reason:'Demonstração — exemplo sintético'});
   }
  }
  for(const args of plans){await client.rpc('apply_entry_event',args);result.applied++;}
  return result;
 }finally{await client.logout();}
}
async function main(){
 const password=process.env.GESTAMAX_DEMO_PASSWORD;
 if(!password)throw Error('GESTAMAX_DEMO_PASSWORD ausente');
 const client=makeClient(process.env.GESTAMAX_SUPABASE_PUBLISHABLE_KEY);
 const result=process.argv.includes('--settlements')?await seedDemoSettlements(client,EMAIL,password):await seed(client,EMAIL,password);
 console.log('Seed P07:',JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error('Seed interrompido:',e.message);process.exitCode=1;});
