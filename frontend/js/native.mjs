// Contrato P02: transporte injetado pelo Android, opcional no navegador.
// Nenhum dado financeiro, token, URL ou comando arbitrário atravessa a bridge.
export function createNativeClient(transport, timeoutMs=1500) {
  const available=Boolean(transport && typeof transport.postMessage==='function');
  const pending=new Map();
  let sequence=0;
  if(available) transport.onmessage=event=>{
    let reply;
    try {reply=JSON.parse(event.data);} catch {return;}
    if(!reply || reply.v!==1 || typeof reply.id!=='string' || typeof reply.ok!=='boolean')return;
    const request=pending.get(reply.id);
    if(!request)return;
    if(reply.ok && (!reply.result || typeof reply.result!=='object' || Array.isArray(reply.result)))return;
    if(!reply.ok && (!reply.error || typeof reply.error.code!=='string'))return;
    pending.delete(reply.id);
    clearTimeout(request.timer);
    if(reply.ok)request.resolve(reply.result);
    else request.reject(new Error(reply.error.code));
  };
  function request(method,params={}) {
    if(!available)return Promise.reject(new Error('BRIDGE_UNAVAILABLE'));
    if(method!=='app.info' && method!=='appearance.set')return Promise.reject(new Error('METHOD_NOT_ALLOWED'));
    if(!params || typeof params!=='object' || Array.isArray(params) ||
      (method==='app.info' && Object.keys(params).length!==0) ||
      (method==='appearance.set' && (Object.keys(params).length!==1 || !['light','dark'].includes(params.theme))))
      return Promise.reject(new Error('INVALID_PARAMS'));
    if(pending.size>=8)return Promise.reject(new Error('BRIDGE_BUSY'));
    const id='p02-'+(++sequence);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error('BRIDGE_TIMEOUT'));},timeoutMs);
      pending.set(id,{resolve,reject,timer});
      try{transport.postMessage(JSON.stringify({v:1,id,method,params}));}
      catch{clearTimeout(timer);pending.delete(id);reject(new Error('BRIDGE_TRANSPORT_ERROR'));}
    });
  }
  return {available,request};
}
