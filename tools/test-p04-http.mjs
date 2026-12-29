// GestaMax-dev only. Requires temporary verified Auth users matching fixture IDs.
// Fixture (0600): {users:[owner,guest,other],password,key}; no tokens written or printed.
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
  const args=['--silent','--show-error','--max-time','25','--write-out','\n%{http_code}','-X',method,
    '-H','apikey: '+f.key,'-H','Content-Type: application/json'];
  if(token)args.push('-H','Authorization: Bearer '+token);
  if(body!==undefined)args.push('--data-binary',JSON.stringify(body));
  const {stdout}=await exec('curl',[...args,base+path],{encoding:'utf8',maxBuffer:1024*1024}).catch(()=>{throw Error('HTTP transport failed');});
  const split=stdout.lastIndexOf('\n');let data;try{data=JSON.parse(stdout.slice(0,split));}catch{data=null;}
  return {status:Number(stdout.slice(split+1)),data};
}
const rpc=(name,token,body={})=>api('/rest/v1/rpc/'+name,token,body);
const [a,b,c]=f.users;
const sessions=await Promise.all(f.users.map(async (id,i)=>{
  const r=await api('/auth/v1/token?grant_type=password',null,{email:'p04-'+id+'@example.invalid',password:f.password});
  check('login '+i,r.status===200&&r.data?.user?.id===id,r);
  return r.data.access_token;
}));
const [owner,guest,other]=sessions;
const name='P04 HTTP synthetic '+a;
try{
  await Promise.all([
    ...f.users.map(async(id,i)=>{const r=await api('/rest/v1/profiles',sessions[i],{id,display_name:'P04 synthetic '+i});
      check('own profile insert '+i,r.status===201,r);}),
    (async()=>{const r=await rpc('create_workspace',null,{p_name:name,p_kind:'family'});check('anon RPC denied',[401,403,404].includes(r.status),r);})()
  ]);
  const create=await rpc('create_workspace',owner,{p_name:name,p_kind:'family'});
  check('workspace created',create.status===200&&typeof create.data==='string',create);
  const w=create.data;
  const visible=token=>api('/rest/v1/workspaces?id=eq.'+w+'&select=id',token);
  const inbox=token=>rpc('my_invites',token);
  const invite=(email,token=owner)=>rpc('invite_member',token,{p_workspace:w,p_email:email});
  const accept=(id,token)=>rpc('accept_invite',token,{p_invite:id});
  const [v1,v2,denied,created]=await Promise.all([visible(owner),visible(guest),invite('p04-'+c+'@example.invalid',guest),invite('p04-'+b+'@example.invalid')]);
  check('owner sees created workspace',v1.status===200&&v1.data?.length===1,v1);
  check('guest no workspace before accept',v2.status===200&&v2.data?.length===0,v2);
  check('outsider cannot invite',denied.status===403,denied);
  check('owner creates invite',created.status===200&&typeof created.data==='string',created);
  const id=created.data;
  const [ig,io,wrong]=await Promise.all([inbox(guest),inbox(other),accept(id,other)]);
  check('invited user sees only intended invite',ig.status===200&&ig.data?.length===1&&ig.data[0].id===id,ig);
  check('other email cannot see invite',io.status===200&&io.data?.length===0,io);
  check('other email cannot accept',wrong.status===403,wrong);
  const accepted=await accept(id,guest);check('guest accepts',accepted.status===200&&accepted.data===w,accepted);
  const [v3,role,replay,ordinary,inboxAfter]=await Promise.all([
    visible(guest),api('/rest/v1/members?workspace_id=eq.'+w+'&select=role',guest),
    accept(id,guest),invite('p04-'+c+'@example.invalid',guest),inbox(guest)]);
  check('workspace accessible after accept',v3.status===200&&v3.data?.length===1,v3);
  check('guest is ordinary member only',role.status===200&&role.data?.length===1&&role.data[0].role==='member',role);
  check('invite replay rejected',replay.status===403,replay);
  check('member cannot invite',ordinary.status===403,ordinary);
  check('accepted invite disappears',inboxAfter.status===200&&inboxAfter.data?.length===0,inboxAfter);
  const pending=await invite('p04-'+c+'@example.invalid');
  check('second invite created',pending.status===200&&typeof pending.data==='string',pending);
  const cancelled=await rpc('cancel_invite',owner,{p_workspace:w,p_invite:pending.data});
  check('owner cancels invite',cancelled.status===200&&cancelled.data===true,cancelled);
  const cancelledAccept=await accept(pending.data,other);
  check('cancelled invite cannot be accepted',cancelledAccept.status===403,cancelledAccept);
}finally{
  await Promise.all(sessions.map(async(token,i)=>{const r=await api('/auth/v1/logout?scope=local',token,{});check('logout '+i,r.status===204||r.status===200,r);}));
}
console.log('PASS count:',passes);
