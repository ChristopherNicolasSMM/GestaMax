// Contrato P04: métodos fechados, transporte Android opcional no navegador.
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
    const fields={
      'app.info':[], 'appearance.set':['theme'], 'auth.open':[], 'auth.snapshot':[], 'auth.logout':[],
      'profile.create':['name'], 'workspace.create':['name','kind'], 'invite.create':['workspace','email'], 'invite.accept':['invite'],
      'profile.update':['name'], 'invite.cancel':['workspace','invite'],
      'access.list':['workspace','account','kind','cursor'],
      'finance.entry.comment':['workspace','entry','id','body'],
      'finance.entry.event':['workspace','entry','id','revision','action','principal','interest','discount','date','reversal','reason'],
      'finance.installment.create':['workspace','id','kind','name','cents','source','destination','category','anchor','dueOffset','unit','step','endCount','note'],
      'finance.series.change':['workspace','series','id','revision','action','from','name','cents','dueOffset'],
      'finance.series.create':['workspace','id','kind','name','cents','source','destination','category','anchor','dueOffset','unit','step','endDate','endCount','note'],
      'finance.series.generate':['workspace','id','through'],
      'finance.entry.save':['workspace','id','revision','kind','name','cents','source','destination','category','competence','due','note'],
      'finance.account.create':['workspace','holder','name','kind','cents','date','institution','note','closing','due','limit'],
      'finance.card.update':['workspace','account','revision','closing','due','limit'],
      'finance.account.update':['workspace','account','revision','name','institution','note','archived'],
      'finance.category.create':['workspace','parent','direction','name','description','bucket','date'],
      'finance.category.version':['workspace','category','previous','name','description','bucket','date','enabled'],
      'access.change':['workspace','action','subject','account','member','name','role','active','write','comment','revision']
    };
    if(!Object.hasOwn(fields,method))return Promise.reject(new Error('METHOD_NOT_ALLOWED'));
    const keys=fields[method];
    if(!params || typeof params!=='object' || Array.isArray(params) || Object.keys(params).length!==keys.length ||
       keys.some(k=>!Object.hasOwn(params,k)||typeof params[k]!=='string'||params[k].length>254) ||
       (method==='appearance.set'&&!['light','dark'].includes(params.theme)))
      return Promise.reject(new Error('INVALID_PARAMS'));
    if(pending.size>=8)return Promise.reject(new Error('BRIDGE_BUSY'));
    const id='p02-'+(++sequence);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error('BRIDGE_TIMEOUT'));},method.startsWith("auth.")||method.startsWith("profile.")||method.startsWith("workspace.")||method.startsWith("invite.")||method.startsWith("access.")||method.startsWith("finance.")?120000:timeoutMs);
      pending.set(id,{resolve,reject,timer});
      try{transport.postMessage(JSON.stringify({v:1,id,method,params}));}
      catch{clearTimeout(timer);pending.delete(id);reject(new Error('BRIDGE_TRANSPORT_ERROR'));}
    });
  }
  return {available,request};
}
