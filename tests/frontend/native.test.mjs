import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeClient} from '../../frontend/js/native.mjs';

test('browser fallback has no transport', async()=>{
  const client=createNativeClient(undefined);
  assert.equal(client.available,false);
  await assert.rejects(client.request('app.info'),/BRIDGE_UNAVAILABLE/);
});
test('request envelope and correlated reply',async()=>{
  const messages=[];
  const transport={postMessage(raw){messages.push(JSON.parse(raw));}};
  const client=createNativeClient(transport);
  const pending=client.request('app.info');
  assert.deepEqual(messages[0],{v:1,id:'p02-1',method:'app.info',params:{}});
  transport.onmessage({data:JSON.stringify({v:1,id:'other',ok:true,result:{}})});
  transport.onmessage({data:JSON.stringify({v:1,id:'p02-1',ok:true,result:{platform:'android'}})});
  assert.deepEqual(await pending,{platform:'android'});
});
test('client rejects unknown methods and invalid params before sending',async()=>{
  const client=createNativeClient({postMessage(){assert.fail('unexpected transport');}});
  await assert.rejects(client.request('finance.write'),/METHOD_NOT_ALLOWED/);
  await assert.rejects(client.request('appearance.set',{theme:'system'}),/INVALID_PARAMS/);
  await assert.rejects(client.request('app.info',{token:'demo'}),/INVALID_PARAMS/);
});
test('native error and transport exceptions are handled',async()=>{
  const transport={postMessage(raw){this.onmessage({data:JSON.stringify({v:1,id:JSON.parse(raw).id,ok:false,error:{code:'INVALID_PARAMS'}})});}};
  await assert.rejects(createNativeClient(transport).request('appearance.set',{theme:'dark'}),/INVALID_PARAMS/);
  await assert.rejects(createNativeClient({postMessage(){throw new Error('secret');}}).request('app.info'),/BRIDGE_TRANSPORT_ERROR/);
});
test('invalid reply is ignored, bounded timeout and no hanging promise',async()=>{
  const transport={postMessage(raw){this.onmessage({data:'{bad'});this.onmessage({data:JSON.stringify({v:2,id:JSON.parse(raw).id,ok:true,result:{}})});}};
  await assert.rejects(createNativeClient(transport,10).request('app.info'),/BRIDGE_TIMEOUT/);
});
