// Seed P06 exclusivamente GestaMax-dev. Sem dependências e sem alterar/remover registros existentes.
// Credenciais via ambiente; use a conta própria de demonstração, nunca usuário real.
import {pathToFileURL} from 'node:url';
const BASE='https://qnfqtbapuzvdvjofoypw.supabase.co';
const EMAIL='demo@gestamax.example.invalid';
const CATALOG=[
 {name:'Demonstração · Pessoal',kind:'personal',accounts:[['Carteira','cash',12500],['Reserva','savings',250000]],categories:[['Salário','income','revenue'],['Alimentação','expense','variable_expense']]},
 {name:'Demonstração · Familiar',kind:'family',accounts:[['Conta da família','checking',350000],['Cartão da família','credit_card',0,25,5,400000]],categories:[['Renda familiar','income','revenue'],['Moradia','expense','fixed_expense'],['Mercado','expense','variable_expense']]},
 {name:'Demonstração · Empresarial',kind:'business',accounts:[['Conta empresarial','business',900000],['Investimentos','investment',200000]],categories:[['Vendas','income','revenue'],['Despesas operacionais','expense','fixed_expense']]}
];
const date='2026-12-30';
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
  }
  return {created,workspaces:CATALOG.length,accounts:CATALOG.reduce((n,c)=>n+c.accounts.length,0),categories:CATALOG.reduce((n,c)=>n+c.categories.length,0)};
 }finally{await client.logout();}
}
async function main(){
 const password=process.env.GESTAMAX_DEMO_PASSWORD;
 if(!password||password.length<12)throw Error('GESTAMAX_DEMO_PASSWORD ausente ou curta');
 const result=await seed(makeClient(process.env.GESTAMAX_SUPABASE_PUBLISHABLE_KEY),EMAIL,password);
 console.log('Seed P06:',JSON.stringify(result));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error('Seed interrompido:',e.message);process.exitCode=1;});
