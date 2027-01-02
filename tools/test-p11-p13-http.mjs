// Development-only HTTP gate. Never supply demo/real users or a service-role key.
// Fixture file (0600): {runId,workspace,ownerMember,readerMember,users:{owner:{id,email,password},reader:{...},outsider:{...}},date:"YYYY-MM-DD"}.
// The three users must be preconfirmed synthetic p11-p13-<runId>-<role>@example.invalid identities.
// Workspace exact name: P11-P13 QA <runId>; empty, owner + reader only, outsider not a member.
// GESTAMAX_PUBLISHABLE_KEY: public dev anon/publishable key. Provision/clean up fixture separately.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const base = 'https://qnfqtbapuzvdvjofoypw.supabase.co';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateFixture(f,key){
  assert.ok(/^[a-z0-9-]{8,40}$/.test(f?.runId),'invalid run ID');
  for(const id of [f.workspace,f.ownerMember,f.readerMember])assert.ok(uuid.test(id),'invalid fixture ID');
  assert.notEqual(f.ownerMember,f.readerMember);
  assert.ok(/^\d{4}-\d\d-\d\d$/.test(f.date)&&!Number.isNaN(Date.parse(f.date))&&new Date(f.date).toISOString().slice(0,10)===f.date,'invalid civil date');
  const ids=new Set();
  for(const role of ['owner','reader','outsider']){
    const u=f.users?.[role];
    assert.ok(uuid.test(u?.id)&&!ids.has(u.id)&&u.email===`p11-p13-${f.runId}-${role}@example.invalid`&&typeof u.password==='string'&&u.password.length>=12,'not an isolated synthetic identity');
    ids.add(u.id);
  }
  let publicKey=typeof key==='string'&&key.startsWith('sb_publishable_');
  if(!publicKey){try{publicKey=JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon';}catch{}}
  assert.ok(publicKey,'only public anon/publishable key accepted');
}
function http(key){
  return async(path,token,body)=>{
    const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{apikey:key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000)});
    let data=null;try{data=await response.json();}catch{}
    return {status:response.status,data};
  };
}
export async function runGate(f,key,request=http(key),log=console.log){
  validateFixture(f,key);
  let passes=0;const sessions={};const w=f.workspace,d=f.date,month=d.slice(0,7)+'-01';
  const rpc=(name,token,params={})=>request('/rest/v1/rpc/'+name,token,{p_workspace:w,...params});
  function check(label,ok,r){assert.ok(ok,label+' HTTP '+r?.status);passes++;log('PASS: '+label+' HTTP '+r.status);}
  const rows=(r)=>r.status===200&&Array.isArray(r.data)?r.data:null;
  const empty=(r)=>rows(r)?.length===0;
  const deny=(r)=>[401,403].includes(r.status);
  let failure;
  try{
    for(const role of ['owner','reader','outsider']){
      const u=f.users[role],r=await request('/auth/v1/token?grant_type=password',null,{email:u.email,password:u.password});
      // Track issued tokens even if identity validation fails so finally revokes them.
      if(r.data?.access_token)sessions[role]=r.data.access_token;
      check('login '+role,r.status===200&&r.data?.user?.id===u.id&&typeof sessions[role]==='string',r);
    }
    const {owner,reader,outsider}=sessions;
    let r=await request('/rest/v1/workspaces?id=eq.'+w+'&select=id,name',owner);
    check('isolated workspace identity',rows(r)?.length===1&&r.data[0].id===w&&r.data[0].name==='P11-P13 QA '+f.runId,r);
    r=await request('/rest/v1/members?workspace_id=eq.'+w+'&select=id,profile_id,role,status',owner);
    check('exact synthetic membership',rows(r)?.length===2&&r.data.some(x=>x.id===f.ownerMember&&x.profile_id===f.users.owner.id&&x.role==='owner'&&x.status==='active')&&r.data.some(x=>x.id===f.readerMember&&x.profile_id===f.users.reader.id&&x.role==='member'&&x.status==='active'),r);
    for(const table of ['accounts','categories','entries']){
      r=await request('/rest/v1/'+table+'?workspace_id=eq.'+w+'&select=id',owner);
      check('empty fixture '+table,empty(r),r);
    }
    r=await rpc('list_series_v2',owner);check('empty fixture series / P11 installed',empty(r),r);
    r=await rpc('calendar_events',outsider,{p_month:month});check('P12 outsider sees nothing',empty(r),r);
    r=await rpc('report_rows',outsider,{p_from:d,p_to:d});check('P13 outsider sees nothing',empty(r),r);
    r=await rpc('list_series_v2',null);check('P11 anonymous denied',deny(r),r);
    r=await rpc('calendar_events',null,{p_month:month});check('P12 anonymous denied',deny(r),r);
    r=await rpc('report_rows',null,{p_from:d,p_to:d});check('P13 anonymous denied',deny(r),r);
    const createAccount=async(name,opening)=>{const r=await rpc('create_financial_account',owner,{p_holder:f.ownerMember,p_name:name,p_kind:'cash',p_opening_cents:opening,p_opening_date:d});check('create QA '+name,r.status===200&&uuid.test(r.data),r);return r.data;};
    const a=await createAccount('QA source',10000),b=await createAccount('QA destination',20000);
    r=await rpc('create_category',owner,{p_parent:null,p_direction:'expense',p_name:'QA category',p_description:'',p_bucket:'variable_expense',p_from:d});
    check('create QA category',r.status===200&&uuid.test(r.data),r);const c=r.data;
    const s=randomUUID(),params={p_series:s,p_kind:'expense',p_description:'QA installment',p_total:1000,p_source:a,p_destination:null,p_category:c,p_anchor:d,p_due_offset:0,p_unit:'month',p_step:1,p_count:3,p_note:''};
    r=await rpc('create_installment',owner,params);check('P11 create installment',r.status===200&&r.data===s,r);
    r=await rpc('create_installment',owner,params);check('P11 retry idempotent',r.status===200&&r.data===s,r);
    r=await rpc('series_occurrences',owner,{p_series:s});check('P11 exact 334+333+333',rows(r)?.length===3&&r.data.sort((x,y)=>x.ordinal-y.ordinal).map(x=>Number(x.amount_cents)).join(',')==='334,333,333',r);
    const e=r.data[0].entry_id;
    r=await rpc('apply_entry_event',owner,{p_entry:e,p_id:randomUUID(),p_revision:1,p_action:'settle',p_principal:100,p_interest:25,p_discount:10,p_date:d,p_reversal:null,p_reason:''});
    check('partial settlement with adjustment',r.status===200&&uuid.test(r.data),r);
    r=await rpc('calendar_events',owner,{p_month:month});const ce=rows(r)?.filter(x=>x.entry_id===e);
    check('P12 due 234 separate from actual cash 115',ce?.length===2&&ce.some(x=>x.origin==='due'&&Number(x.amount_cents)===234&&Number(x.cash_cents)===0)&&ce.some(x=>x.origin==='actual'&&Number(x.cash_cents)===115)&&!r.data.some(x=>x.origin==='virtual'),r);
    r=await rpc('report_rows',owner,{p_from:d,p_to:d});const rr=rows(r)?.filter(x=>x.entry_id===e);
    check('P13 competence vs cash vs pending',rr?.some(x=>x.origin==='competence'&&Number(x.planned_cents)===334&&Number(x.principal_cents)===100)&&rr.some(x=>x.origin==='cash'&&Number(x.cash_cents)===-115)&&rr.some(x=>x.origin==='due'&&Number(x.remaining_cents)===234),r);
    const t=randomUUID();
    r=await rpc('create_recurring',owner,{p_series:t,p_kind:'transfer',p_description:'QA private transfer',p_amount_cents:300,p_source:a,p_destination:b,p_category:null,p_anchor:d,p_due_offset:0,p_unit:'month',p_step:1,p_end_date:null,p_end_count:1,p_note:''});check('QA transfer created',r.status===200&&r.data===t,r);
    r=await rpc('series_occurrences',owner,{p_series:t});check('QA transfer occurrence',rows(r)?.length===1,r);
    r=await rpc('apply_entry_event',owner,{p_entry:r.data[0].entry_id,p_id:randomUUID(),p_revision:1,p_action:'settle',p_principal:300,p_interest:0,p_discount:0,p_date:d,p_reversal:null,p_reason:''});check('QA transfer settled',r.status===200&&uuid.test(r.data),r);
    r=await rpc('report_rows',owner,{p_from:d,p_to:d});const transfers=rows(r)?.filter(x=>x.kind==='transfer');
    check('P13 transfer net zero and excluded from DRE',transfers?.length===2&&transfers.every(x=>x.origin==='cash')&&transfers.reduce((n,x)=>n+Number(x.cash_cents),0)===0,r);
    r=await rpc('manage_access',owner,{p_action:'grant_user',p_subject:f.readerMember,p_account:a,p_read:true,p_write:false,p_comment:false});check('read-only grant source',r.status===200&&r.data===f.readerMember,r);
    r=await rpc('calendar_events',reader,{p_month:month});check('P12 reader cannot infer restricted transfer',rows(r)?.some(x=>x.entry_id===e)&&!r.data.some(x=>x.kind==='transfer'),r);
    r=await rpc('report_rows',reader,{p_from:d,p_to:d});let tr=rows(r)?.filter(x=>x.kind==='transfer');
    check('P13 one-leg redaction',tr?.length===1&&tr[0].entry_id===null&&tr[0].destination_id===null&&Number(tr[0].cash_cents)===-300&&tr[0].description==='Transferência restrita',r);
    const change={p_series:s,p_command:randomUUID(),p_revision:1,p_action:'pause',p_from:null,p_description:null,p_amount:null,p_due_offset:null};
    r=await rpc('change_series',reader,change);check('P11 read-only cannot pause',deny(r),r);
    r=await rpc('change_series',owner,change);check('P11 owner pause',r.status===200&&r.data===change.p_command,r);
    r=await rpc('series_occurrences',owner,{p_series:s});check('P11 pause preserves all three occurrences',rows(r)?.length===3&&Number(r.data.find(x=>x.ordinal===0)?.settled_cents)===100,r);
    r=await rpc('report_rows',outsider,{p_from:d,p_to:d});check('P13 cross-workspace after data exists',empty(r),r);
    r=await rpc('calendar_events',outsider,{p_month:month});check('P12 cross-workspace after data exists',empty(r),r);
    r=await rpc('series_occurrences',outsider,{p_series:s});check('P11 cross-workspace after data exists',empty(r),r);
  }catch(e){failure=e;}finally{
    for(const token of Object.values(sessions)){
      try{const r=await request('/auth/v1/logout?scope=local',token,{});check('logout',r.status===204||r.status===200,r);}
      catch(e){failure??=e;}
    }
  }
  if(failure)throw failure;
  return passes;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const path=process.argv[2];assert.ok(path,'fixture path required');assert.equal(fs.statSync(path).mode&0o077,0,'fixture must be private (0600)');
    const f=JSON.parse(fs.readFileSync(path,'utf8'));const n=await runGate(f,process.env.GESTAMAX_PUBLISHABLE_KEY);console.log('PASS count:',n);
  }catch(e){console.error('Gate failed:',e instanceof assert.AssertionError?e.message:'transport or fixture error');process.exitCode=1;}
}
