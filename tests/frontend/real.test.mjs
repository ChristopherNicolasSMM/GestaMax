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
  assert.ok(html.includes('Não há valores fictícios'));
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
