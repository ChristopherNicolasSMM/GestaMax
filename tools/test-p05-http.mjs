// GestaMax-dev only. Fixture JSON is private (0600), containing synthetic IDs and credentials.
// Populate fixture via trusted SQL, clean fixture rows after the run; never commit secrets.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const exec=promisify(execFile);
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const base='https://qnfqtbapuzvdvjofoypw.supabase.co';
let passes=0;
function check(label,ok,r){assert.ok(ok,label+' HTTP '+(r?.status??'unknown'));console.log('PASS:',label,'HTTP',r?.status);passes++;}
async function api(path,token,body,method=body===undefined?'GET':'POST'){
 const args=['--silent','--show-error','--max-time','20','--write-out','\n%{http_code}','-X',method,'-H','apikey: '+f.key,'-H','Content-Type: application/json'];
 if(token)args.push('-H','Authorization: Bearer '+token);
 if(body!==undefined)args.push('--data-binary',JSON.stringify(body));
 const {stdout}=await exec('curl',[...args,base+path],{encoding:'utf8',maxBuffer:1024*1024}).catch(()=>{throw Error('HTTP transport failed');});
 const split=stdout.lastIndexOf('\n');let data;try{data=JSON.parse(stdout.slice(0,split));}catch{data=null;}
 return {status:Number(stdout.slice(split+1)),data};
}
const rpc=(name,token,body)=>api('/rest/v1/rpc/'+name,token,body);
const sessions=[];
const [ownerId,adminId,holderId,memberId,otherId]=f.members;
const [w,z]=f.workspaces;const acct=f.scope;
const manage=(token,action,fields={})=>rpc('manage_access',token,{p_workspace:w,p_action:action,...fields});
const perms=(token)=>rpc('my_account_permissions',token,{p_workspace:w,p_account:acct});
const denied=(r)=>r.status===403||r.status===401;
try {
 for(const [i,id] of f.users.entries()){
  const r=await api('/auth/v1/token?grant_type=password',null,{email:'p05-'+id+'@example.invalid',password:f.password});
  check('synthetic login '+i,r.status===200&&r.data?.user?.id===id&&r.data?.access_token,r);sessions.push(r.data.access_token);
 }
 const [owner,admin,holder,member,other]=sessions;
 let r=await manage(null,'group_create',{p_name:'Anônimo'});check('anon mutation denied',denied(r),r);
 r=await rpc('admin_roster',admin,{p_workspace:w});check('admin roster own workspace, no emails',r.status===200&&r.data?.length===4&&r.data.every(x=>!('email' in x)&&!('invited_email' in x)),r);
 r=await rpc('admin_roster',other,{p_workspace:w});check('outsider roster empty',r.status===200&&r.data?.length===0,r);
 r=await rpc('admin_roster',member,{p_workspace:w});check('member roster empty',r.status===200&&r.data?.length===0,r);
 r=await rpc('admin_pending_invites',admin,{p_workspace:w});check('admin pending invite RPC',r.status===200&&Array.isArray(r.data),r);
 r=await manage(admin,'member_role',{p_subject:memberId,p_role:'admin'});check('admin cannot promote',denied(r),r);
 r=await manage(owner,'member_role',{p_subject:memberId,p_role:'admin'});check('owner promotes',r.status===200&&r.data===memberId,r);
 r=await manage(owner,'member_role',{p_subject:memberId,p_role:'member'});check('owner demotes',r.status===200&&r.data===memberId,r);
 r=await manage(admin,'member_revoke',{p_subject:holderId});check('active holder protected',r.status===400&&r.data?.code==='23514',r);
 r=await perms(admin);check('D01 admin read only',r.status===200&&r.data?.[0]?.can_read===true&&r.data[0].can_write===false&&r.data[0].can_comment===false,r);
 r=await perms(member);check('ungranted member cannot infer account',r.status===200&&r.data?.length===0,r);
 r=await manage(admin,'grant_user',{p_subject:adminId,p_account:acct,p_read:true,p_write:true,p_comment:true});check('admin cannot self grant',denied(r),r);
 r=await manage(admin,'group_create',{p_name:'P05 synthetic group'});check('admin creates group',r.status===200&&typeof r.data==='string',r);const g=r.data;
 r=await manage(admin,'group_member',{p_subject:g,p_member:otherId,p_active:true});check('cross-workspace group membership denied',denied(r),r);
 r=await manage(admin,'group_member',{p_subject:g,p_member:memberId,p_active:true});check('admin adds member',r.status===200&&r.data===g,r);
 r=await rpc('grant_targets',holder,{p_workspace:w,p_account:acct,p_kind:'group'});check('holder sees group current revision',r.status===200&&r.data?.some(x=>x.subject_id===g&&Number.isInteger(x.group_revision)),r);const revision=r.data.find(x=>x.subject_id===g).group_revision;
 r=await manage(holder,'grant_group',{p_subject:g,p_account:acct,p_read:true,p_write:false,p_comment:true,p_revision:revision});check('holder grants group',r.status===200&&r.data===g,r);
 r=await perms(member);check('inherited read and comment',r.status===200&&r.data?.[0]?.can_read===true&&r.data[0].can_comment===true&&r.data[0].can_write===false,r);
 r=await manage(admin,'group_member',{p_subject:g,p_member:adminId,p_active:true});check('group change accepted',r.status===200&&r.data===g,r);
 r=await perms(member);check('group change immediately invalidates grant',r.status===200&&r.data?.length===0,r);
 r=await manage(holder,'grant_group',{p_subject:g,p_account:acct,p_read:true,p_write:false,p_comment:true,p_revision:revision});check('stale revision denied',r.status===400&&r.data?.code==='23514',r);
 r=await rpc('read_access_audit',admin,{p_workspace:w});check('admin audit via public RPC excludes ACL',r.status===200&&r.data?.length>=4&&r.data.every(x=>x.account_id===null),r);
 r=await rpc('read_access_audit',holder,{p_workspace:w});check('holder audit via public RPC',r.status===200&&r.data?.length===1&&r.data[0].action==='grant_group',r);
 r=await rpc('read_access_audit',other,{p_workspace:w});check('outsider audit empty',r.status===200&&r.data?.length===0,r);
 r=await api('/rest/v1/members?id=eq.'+memberId,admin,{role:'owner'},'PATCH');check('direct role mutation denied',denied(r),r);
 r=await manage(admin,'member_revoke',{p_subject:memberId});check('admin revokes ordinary member',r.status===200&&r.data===memberId,r);
 r=await perms(member);check('revoked member original JWT denied account',r.status===200&&r.data?.length===0,r);
}finally{
 await Promise.all(sessions.map(async(token,i)=>{const r=await api('/auth/v1/logout?scope=local',token,{});check('logout '+i,r.status===204||r.status===200,r);}));
}
console.log('PASS count:',passes);
