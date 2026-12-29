// DEV ONLY. Fixture JSON is generated privately by the operator; never commit passwords or tokens.
// Run "before", grant, revoke the direct grant via trusted SQL, then run "after" with the same tokens.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
const phase=process.argv[2], path=process.argv[3];
if(!['before','grant','after'].includes(phase)||!path)throw Error('usage: before|grant|after fixture.json');
const f=JSON.parse(fs.readFileSync(path,'utf8'));
const base='https://qnfqtbapuzvdvjofoypw.supabase.co';
const [a,b,c,d]=f.users,[w,z]=f.workspaces,[s,t,u]=f.scopes;
let passes=0;
function check(label,condition){assert.ok(condition,label);console.log('PASS:',label);passes++;}
function api(endpoint,{token,method='GET',body}={}){
  const args=['--silent','--show-error','--max-time','25','--write-out','\n%{http_code}','-X',method,
    '-H','apikey: '+f.key,'-H','Content-Type: application/json'];
  if(token)args.push('-H','Authorization: Bearer '+token);
  if(body)args.push('--data-binary',JSON.stringify(body));
  let raw;try{raw=execFileSync('curl',[...args,base+endpoint],{encoding:'utf8',maxBuffer:1024*1024});}catch{throw Error('HTTP transport failed');}
  const split=raw.lastIndexOf('\n');const status=Number(raw.slice(split+1));
  let data;try{data=JSON.parse(raw.slice(0,split));}catch{data=null;}
  return {status,data};
}
function login(id){
  const r=api('/auth/v1/token?grant_type=password',{method:'POST',body:{email:'p03-'+id+'@example.invalid',password:f.password}});
  check('login synthetic '+f.users.indexOf(id)+' HTTP '+r.status,r.status===200&&r.data?.user?.id===id&&r.data?.access_token&&r.data?.refresh_token);
  return {access:r.data.access_token,refresh:r.data.refresh_token};
}
function select(table,query,token){return api('/rest/v1/'+table+'?select=id&'+query,{token});}
function ids(r,expected,label){check(label+' HTTP '+r.status,r.status===200&&Array.isArray(r.data)&&JSON.stringify(r.data.map(x=>x.id).sort())===JSON.stringify([...expected].sort()));}
const wsFilter='id=in.('+w+','+z+')', scopeFilter='id=in.('+[s,t,u].join(',')+')';
if(phase==='before'){
  const invalid=api('/auth/v1/token?grant_type=password',{method:'POST',body:{email:'p03-'+a+'@example.invalid',password:'incorrect-synthetic-password'}});
  check('wrong password denied HTTP '+invalid.status,invalid.status===400||invalid.status===401);
  const anon=select('workspaces',wsFilter);check('anonymous denied HTTP '+anon.status,anon.status===401||anon.status===403);
  const sessions=[a,b,c,d].map(login);
  fs.writeFileSync(path+'.sessions',JSON.stringify(sessions),{mode:0o600});
  const [owner,admin,member,external]=sessions.map(x=>x.access);
  ids(select('workspaces',wsFilter,owner),[w],'owner workspace A only');
  ids(select('workspaces',wsFilter,admin),[w],'admin workspace A only');
  ids(select('workspaces',wsFilter,member),[w],'member workspace A only');
  ids(select('workspaces',wsFilter,external),[z],'external workspace B only');
  ids(select('account_access_scopes',scopeFilter,owner),[s,t],'holder reads own scopes');
  ids(select('account_access_scopes',scopeFilter,admin),[s,t],'D01 admin reads A');
  ids(select('account_access_scopes',scopeFilter,member),[],'member without grant sees none');
  ids(select('account_access_scopes',scopeFilter,external),[u],'external reads B only');
  const elevation=api('/rest/v1/members?id=eq.'+f.members[1],{method:'PATCH',token:admin,body:{role:'owner'}});
  check('admin cannot elevate HTTP '+elevation.status,elevation.status===403);
  const bad=select('workspaces',wsFilter,owner.slice(0,-5)+'AAAAA');check('tampered JWT rejected HTTP '+bad.status,bad.status===401);
}else if(phase==='grant'){
  const sessions=JSON.parse(fs.readFileSync(path+'.sessions','utf8'));
  ids(select('account_access_scopes',scopeFilter,sessions[2].access),[s],'direct grant grants only authorized scope on existing JWT');
}else{
  const sessions=JSON.parse(fs.readFileSync(path+'.sessions','utf8'));
  const member=sessions[2];
  ids(select('account_access_scopes',scopeFilter,member.access),[], 'revocation effective on original JWT');
  const refreshed=api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:member.refresh}});
  check('refresh successful HTTP '+refreshed.status,refreshed.status===200&&refreshed.data?.access_token&&refreshed.data?.refresh_token);
  ids(select('account_access_scopes',scopeFilter,refreshed.data.access_token),[],'revocation persists after refresh');
  const logout=api('/auth/v1/logout?scope=local',{method:'POST',token:refreshed.data.access_token});
  check('logout HTTP '+logout.status,logout.status===204||logout.status===200);
  const retry=api('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:refreshed.data.refresh_token}});
  check('logged-out refresh rejected HTTP '+retry.status,retry.status===400||retry.status===401);
  for(const i of [0,1,3]){const result=api('/auth/v1/logout?scope=local',{method:'POST',token:sessions[i].access});check('cleanup logout '+i+' HTTP '+result.status,result.status===204||result.status===200);}
}
console.log('PASS count:',passes);
