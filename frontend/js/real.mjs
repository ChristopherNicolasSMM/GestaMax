// Modo conectado separado do protótipo; não importa fixtures/model/store demo.
import {esc,brand,action,icon,empty} from './ui.mjs';
const types={personal:'Pessoal',family:'Familiar',business:'Empresarial',other:'Outro'};
const roles={owner:'Proprietário',admin:'Administrador',member:'Membro'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validName=x=>typeof x==='string'&&x.trim().length>=1&&x.length<=100;
export function centsFromDecimal(value){
  const m=/^(-?)([0-9]+)(?:[,.]([0-9]{1,2}))?$/.exec(String(value).trim());
  if(!m)throw Error('INVALID_PARAMS');
  const n=(BigInt(m[2])*100n+BigInt((m[3]||'').padEnd(2,'0')))*(m[1]? -1n:1n);
  if(n>9007199254740991n||n< -9007199254740991n)throw Error('INVALID_PARAMS');
  return n.toString();
}
const centsLabel=value=>{
  if(!(Number.isSafeInteger(value)||(typeof value==='string'&&/^-?[0-9]{1,100}$/.test(value))))return 'Valor indisponível';
  const n=BigInt(value), a=n<0n?-n:n;
  return (n<0n?'-':'')+'R$ '+(a/100n).toLocaleString('pt-BR')+','+(a%100n).toString().padStart(2,'0');
};
const sameAccountScope=(a,b)=>a.length===b.length&&a.every(x=>b.some(y=>x.id===y.id));
const cleanState=state=>({state,workspaces:[],invites:[]});
export function sanitizeSnapshot(raw){
  if(!raw||typeof raw!=='object')throw Error('INVALID_RESPONSE');
  if(['signedOut','profileRequired'].includes(raw.state))return cleanState(raw.state);
  if(raw.state!=='ready'||!validName(raw.displayName)||!Array.isArray(raw.workspaces)||!Array.isArray(raw.invites))throw Error('INVALID_RESPONSE');
  const workspaces=raw.workspaces.map(w=>{
    if(!w||!uuid.test(w.id)||!validName(w.name)||!Object.hasOwn(types,w.kind)||!Object.hasOwn(roles,w.role))throw Error('INVALID_RESPONSE');
    return {id:w.id,name:w.name,kind:w.kind,role:w.role};
  });
  const invites=raw.invites.map(i=>{
    if(!i||!uuid.test(i.id)||!validName(i.name)||typeof i.expires!=='string'||i.expires.length>64)throw Error('INVALID_RESPONSE');
    return {id:i.id,name:i.name,expires:i.expires};
  });
  return {state:'ready',displayName:raw.displayName,workspaces,invites};
}
const errors={
  DEV_NOT_CONFIGURED:'O acesso conectado requer a chave pública do ambiente de desenvolvimento na configuração Android.',
  NO_SESSION:'Sua sessão terminou. Entre novamente.',UNAUTHORIZED:'Sua sessão terminou. Entre novamente.',
  NETWORK_ERROR:'Sem conexão. Seus dados não foram carregados. Tente novamente.',
  SERVICE_UNAVAILABLE:'Serviço indisponível. Tente novamente.',ACCESS_DENIED:'Você não tem permissão para esta operação.',
  RATE_LIMIT:'Aguarde antes de tentar novamente.',CONFLICT:'O registro já existe ou não pode ser alterado.',
  REJECTED:'A operação foi recusada. Revise os dados.',LIST_LIMIT:'A lista excede o limite desta versão. Nenhum resultado parcial foi exibido.',BRIDGE_TIMEOUT:'A operação demorou. Atualize antes de tentar novamente.',
  SECURE_STORAGE_ERROR:'Não foi possível acessar o armazenamento seguro. Tente novamente.',
  SESSION_EXISTS:'Já existe uma sessão. Atualize para continuar.',INVALID_EMAIL:'Informe um e-mail válido.',
  INVALID_PARAMS:'Verifique os dados informados.',BRIDGE_UNAVAILABLE:'O acesso conectado está disponível no Android.'
};
export function createRealController(native,update){
  let active=false, generation=0, snapshot=cleanState('idle'), selected=null, busy=false, message='', view='home', data={}, account='', resumeSelection=null, entryFilters={}, calendarFilters={}, reportFilters={}, pendingMutation=null;
  const notify=()=>update();
  const clear=state=>{snapshot=cleanState(state);selected=null;data={};account='';view='home';};
  const apply=(raw,preferred)=>{snapshot=sanitizeSnapshot(raw);selected=snapshot.workspaces.some(w=>w.id===preferred)?preferred:null;};
  function begin(){const epoch=++generation;busy=true;clear('loading');message='';notify();return epoch;}
  function fail(err){clear('error');message=errors[err?.message]||'Não foi possível concluir a operação.';}
  const ambiguous=new Set(['NETWORK_ERROR','BRIDGE_TIMEOUT','SERVICE_UNAVAILABLE','INVALID_RESPONSE']);
  async function submitMutation(job){
    let snap;
    try{snap=sanitizeSnapshot(await request('auth.snapshot'));}
    catch(e){if(!ambiguous.has(e?.message))pendingMutation=null;throw e;}
    if(!snap.workspaces.some(w=>w.id===job.workspace)){pendingMutation=null;throw Error('ACCESS_DENIED');}
    try{await request(job.method,job.params);}
    catch(e){if(!ambiguous.has(e?.message))pendingMutation=null;throw e;}
    pendingMutation=null;
    return {...await load(job.view,job.workspace,job.scope),message:'Alteração registrada no servidor.'};
  }
  async function run(task,preferred=null){
    if(!active||busy)return;
    const epoch=begin();
    try{
      const result=await task();
      if(!active||epoch!==generation)return;
      apply(result.snapshot, result.preferred??preferred);
      message=result.message||'';
      if(selected&&result.view){view=result.view;data=result.data||{};account=result.account||'';}
    }catch(err){if(active&&epoch===generation)fail(err);}
    finally{if(active&&epoch===generation){busy=false;notify();}}
  }
  const request=(method,params={})=>native.request(method,params);
  async function rows(kind,workspace,account=''){
    let cursor='', out=[];
    // Limite operacional explícito: nunca apresentar uma página parcial como lista completa.
    for(let page=0;page<20;page++){
      const r=await request('access.list',{workspace,account,kind,cursor});
      if(!r||!Array.isArray(r.rows)||r.rows.length>50||typeof r.next!=='string'||(r.next&&r.next===cursor))throw Error('INVALID_RESPONSE');
      out=out.concat(r.rows);
      if(!r.next)return out;
      cursor=r.next;
    }
    throw Error('LIST_LIMIT');
  }
  async function load(view,workspace,account=''){
    const snap=sanitizeSnapshot(await request('auth.snapshot'));
    const w=snap.workspaces.find(x=>x.id===workspace);
    if(!w)return {snapshot:snap};
    const admin=['owner','admin'].includes(w.role), data={};
    if(view==='home'){
      account=new Date().toLocaleDateString('sv-SE').slice(0,7);
      // Bracket all financial reads with the authorized account scope. If it changed,
      // discard every derived value rather than rendering a stale aggregate or transfer.
      const initialAccounts=await rows('financial_accounts',workspace);
      const [balances,entries,summary]=await Promise.all([
        rows('account_balances',workspace),rows('entries',workspace),rows('month_summary',workspace,account)]);
      const finalAccounts=await rows('financial_accounts',workspace);
      data.financial=finalAccounts;
      if(sameAccountScope(initialAccounts,finalAccounts)){
        const allowed=new Set(finalAccounts.map(a=>a.id));
        data.balances=balances.filter(b=>allowed.has(b.account_id));
        data.entries=entries.filter(e=>{
          const legs=[e.source_id,e.destination_id].filter(Boolean);
          return legs.length>0&&legs.every(id=>allowed.has(id));
        });
        data.summary=summary[0];
      }else data.scopeChanged=true;
    }else if(view==='members'&&admin){data.members=await rows('members',workspace);data.invites=await rows('invites',workspace);}
    else if(view==='groups'&&admin){data.groups=await rows('groups',workspace);data.members=await rows('members',workspace);data.associations=await rows('associations',workspace);}
    else if(view==='access'){
      data.accounts=await rows('accounts',workspace);
      if(account&&data.accounts.some(x=>x.id===account)){
        data.effective=(await rows('effective',workspace,account))[0];
        if(data.effective?.can_read===true){
          data.direct=await rows('direct',workspace,account);data.inherited=await rows('inherited',workspace,account);
          if(data.effective.is_holder===true){data.targets_user=await rows('targets_user',workspace,account);data.targets_group=await rows('targets_group',workspace,account);}
        }else account='';
      }else account='';
    }else if(view==='finance'){
      if(admin)data.members=await rows('members',workspace);
      data.cards=await rows('credit_cards',workspace);
      data.financial=await rows('financial_accounts',workspace);
      if(account&&data.financial.some(x=>x.id===account)){
        data.effective=(await rows('effective',workspace,account))[0];
        if(data.effective?.can_read!==true)account='';
      }else account='';
      // Revalida somente os registros autorizados; não exibe metadados de cartões órfãos.
      data.financial=await rows('financial_accounts',workspace);
      data.cards=data.cards.filter(x=>data.financial.some(a=>a.id===x.account_id));
      data.balances=await rows('account_balances',workspace);
      data.financial=await rows('financial_accounts',workspace);
      data.balances=data.balances.filter(b=>data.financial.some(a=>a.id===b.account_id));
      data.cards=data.cards.filter(b=>data.financial.some(a=>a.id===b.account_id));
      if(account&&!data.financial.some(x=>x.id===account)){account='';delete data.effective;}
      if(account){
        const finalEffective=(await rows('effective',workspace,account))[0];
        if(!finalEffective?.can_read){data.financial=data.financial.filter(x=>x.id!==account);data.balances=data.balances.filter(x=>x.account_id!==account);data.cards=data.cards.filter(x=>x.account_id!==account);account='';delete data.effective;}
        else data.effective=finalEffective;
      }
    }else if(view==='calendar'){
      account=account||new Date().toLocaleDateString('sv-SE').slice(0,7);
      if(!/^(19[0-9]{2}|[2-9][0-9]{3})-(0[1-9]|1[0-2])$/.test(account)||account<'1901-01'||account>'9998-12')throw Error('INVALID_PARAMS');
      const initial=await rows('financial_accounts',workspace);
      const events=await rows('calendar_events',workspace,account);
      data.financial=await rows('financial_accounts',workspace);
      if(!sameAccountScope(initial,data.financial))data.scopeChanged=true;
      else{
        const allowed=new Set(data.financial.map(a=>a.id));
        data.calendar=events.filter(e=>[e.source_id,e.destination_id].filter(Boolean).length>0&&[e.source_id,e.destination_id].filter(Boolean).every(id=>allowed.has(id)));
      }
      const day=calendarFilters.day?.startsWith(account+'-')?calendarFilters.day:account+'-01';
      data.calendarFilters={...calendarFilters,day};
    }else if(view==='series'){
      const initial=await rows('financial_accounts',workspace);
      data.versions=await rows('category_versions',workspace);
      const rights=await Promise.all(initial.filter(a=>!a.archived_at&&a.kind!=='credit_card').map(async a=>[a.id,(await rows('effective',workspace,a.id))[0]?.can_write===true]));
      const series=await rows('series_v2',workspace);
      if(account&&series.some(x=>x.id===account))data.occurrences=await rows('series_occurrences',workspace,account);else account='';
      data.financial=await rows('financial_accounts',workspace);
      if(!sameAccountScope(initial,data.financial)){data.scopeChanged=true;delete data.occurrences;}
      else{
        const allowed=new Set(data.financial.map(a=>a.id));
        data.series=series.filter(s=>[s.source_id,s.destination_id].filter(Boolean).every(id=>allowed.has(id)));
        data.writable=data.financial.filter(a=>!a.archived_at&&a.kind!=='credit_card'&&rights.some(([id,ok])=>id===a.id&&ok));
      }
    }else if(view==='entries'){
      data.versions=await rows('category_versions',workspace);
      const initial=await rows('financial_accounts',workspace);
      const rights=await Promise.all(initial.filter(x=>!x.archived_at&&x.kind!=='credit_card').map(async x=>[x.id,(await rows('effective',workspace,x.id))[0]?.can_write===true]));
      data.financial=await rows('financial_accounts',workspace);
      data.writable=data.financial.filter(x=>!x.archived_at&&x.kind!=='credit_card'&&rights.some(([id,ok])=>id===x.id&&ok));
      data.entries=await rows('entries',workspace);
      const amounts=await rows('entry_amounts',workspace);
      data.entries=data.entries.map(e=>({...e,amounts:amounts.find(a=>a.entry_id===e.id&&a.revision===e.revision)||null}));
      if(account&&!data.entries.some(x=>x.id===account))account='';
      if(account&&data.entries.some(e=>e.id===account&&!e.partial&&e.amounts)){
        data.events=await rows('entry_events',workspace,account);
        data.comments=await rows('entry_comments',workspace,account);
        data.history=await rows('financial_audit',workspace,account);
        const e=data.entries.find(e=>e.id===account);
        const legs=[e.source_id,e.destination_id].filter(Boolean);
        data.canComment=legs.length>0&&(await Promise.all(legs.map(id=>rows('effective',workspace,id)))).every(r=>r[0]?.can_comment===true);
      }
      // Do not retain previously fetched full detail if a scope changed during loading.
      const fresh=await rows('entries',workspace);
      const previous=data.entries;
      data.entries=fresh.map(e=>{
        const old=previous.find(x=>x.id===e.id&&x.revision===e.revision&&x.partial===e.partial&&x.can_write===e.can_write);
        return {...e,amounts:old?.amounts||null};
      });
      if(account&&!data.entries.some(e=>e.id===account))account='';
      if(!account||!data.entries.some(e=>e.id===account&&!e.partial&&e.amounts)){delete data.events;delete data.comments;delete data.history;data.canComment=false;}
      data.financial=await rows('financial_accounts',workspace);
      data.writable=data.writable.filter(a=>data.financial.some(f=>f.id===a.id&&!f.archived_at));
      data.filters={...entryFilters};
    }else if(view==='categories'){
      data.categories=await rows('categories',workspace);
      data.versions=await rows('category_versions',workspace);
    }else if(view==='audit'){
      data.audit=await rows('audit',workspace);data.history=await rows('financial_audit',workspace);
      const fresh=await rows('entries',workspace);data.history=data.history.filter(h=>fresh.some(e=>e.id===h.entry_id&&!e.partial));
    }else if(view==='statement'){
      data.financial=(await rows('financial_accounts',workspace)).filter(a=>a.kind!=='credit_card');
      if(account&&data.financial.some(a=>a.id===account)){
        data.statement=await rows('account_statement',workspace,account);
        data.financial=(await rows('financial_accounts',workspace)).filter(a=>a.kind!=='credit_card');
        if(!data.financial.some(a=>a.id===account)){account='';delete data.statement;}
      }else account='';
    }else if(view==='reports'){
      const year=new Date().getFullYear();
      account=account||year+'-01-01|'+year+'-12-31';
      const dates=account.split('|');
      if(dates.length!==2||!dates.every(v=>/^\d{4}-\d{2}-\d{2}$/.test(v))||dates[0]>dates[1]||Date.parse(dates[1])-Date.parse(dates[0])>366*86400000)throw Error('INVALID_PARAMS');
      const initial=await rows('financial_accounts',workspace);
      const previousPeriod=previousReportPeriod(account);
      const [records,previous,categories,versions]=await Promise.all([
        rows('report_rows',workspace,account),
        previousPeriod?rows('report_rows',workspace,previousPeriod):Promise.resolve([]),
        rows('categories',workspace),rows('category_versions',workspace)]);
      if(admin)data.members=await rows('members',workspace);
      data.financial=await rows('financial_accounts',workspace);
      if(!sameAccountScope(initial,data.financial))data.scopeChanged=true;
      else{
        const allowed=new Set(data.financial.map(a=>a.id));
        const scoped=r=>allowed.has(r.account_id)&&[r.source_id,r.destination_id].filter(Boolean).every(id=>allowed.has(id));
        data.report=records.filter(scoped);
        data.previousReport=previous.filter(scoped);data.previousPeriod=previousPeriod;
        data.categories=categories;data.versions=versions;
      }
      data.reportFilters={...reportFilters};
    }else if(view==='summary'){
      account=account||new Date().toLocaleDateString('sv-SE').slice(0,7);
      if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(account))throw Error('INVALID_PARAMS');
      const initialAccounts=await rows('financial_accounts',workspace);
      const summary=(await rows('month_summary',workspace,account))[0];
      const finalAccounts=await rows('financial_accounts',workspace);
      if(sameAccountScope(initialAccounts,finalAccounts))data.summary=summary;
      else data.scopeChanged=true;
    }
    else if(!['home','settings','more'].includes(view))view='home';
    // A associação ao ambiente pode continuar ativa após a revogação de um escopo.
    // Revalida lista e direitos; descarta detalhes anteriores se qualquer direito mudou.
    if(view==='access'){
      const fresh=await rows('accounts',workspace);
      data.accounts=fresh;
      if(account){
        const effective=fresh.some(x=>x.id===account)?(await rows('effective',workspace,account))[0]:null;
        const keys=['can_read','can_write','can_comment','is_holder','is_admin'];
        if(effective?.can_read!==true||keys.some(k=>effective[k]!==data.effective?.[k])){
          account='';
          for(const key of ['effective','direct','inherited','targets_user','targets_group'])delete data[key];
        }else data.effective=effective;
      }
    }
    // Confere cargo/ambiente novamente após as leituras; não renderiza se houve revogação durante carregamento.
    const final=sanitizeSnapshot(await request('auth.snapshot'));
    const current=final.workspaces.find(x=>x.id===workspace);
    if(!current||current.role!==w.role)return {snapshot:final};
    return {snapshot:final,preferred:workspace,view,data,account};
  }
  function change(action,fields){
    const workspace=selected,target=view,scope=account;
    return run(async()=>{
      await request('access.change',{workspace,action,subject:'',account:'',member:'',name:'',role:'',active:'',write:'',comment:'',revision:'',...fields});
      return {...await load(target,workspace,scope),message:'Alteração registrada no servidor.'};
    },workspace);
  }
  return {
    get:()=>({active,snapshot,selected,busy,message,view,data,account,pendingMutation:!!pendingMutation}),
    enter(configured){
      if(active)return;
      active=true;message='';selected=null;resumeSelection=null;busy=false;clear(configured?'idle':'unavailable');notify();
      if(configured)this.refresh();
    },
    leave(){pendingMutation=null;active=false;generation++;busy=false;message='';resumeSelection=null;clear('idle');},
    invalidate(){pendingMutation=null;if(active){resumeSelection=selected;generation++;busy=false;clear('loading');message='';notify();}},
    refresh(){const workspace=selected||resumeSelection;resumeSelection=null;const target=view,scope=account;return run(async()=>workspace?load(target,workspace,scope):({snapshot:await request('auth.snapshot')}),workspace);},
    open(){return run(async()=>{await request('auth.open');return {snapshot:{state:'signedOut'}};});},
    logout(){pendingMutation=null;return run(async()=>{
      const result=await request('auth.logout');
      return {snapshot:{state:'signedOut'},message:result.remoteRevoked===true?'Sessão encerrada.':'Sessão local encerrada. Não foi possível confirmar a revogação remota.'};
    });},
    select(id){if(!busy&&snapshot.workspaces.some(w=>w.id===id)){selected=id;entryFilters={};calendarFilters={};reportFilters={};view='home';data={};account='';message='';notify();}},
    back(){selected=null;view='home';data={};account='';message='';notify();},
    page(target,scope=''){const workspace=selected;if(workspace)return run(()=>load(target,workspace,scope),workspace);},
    reportFilter(filters){
      if(view!=='reports'||busy)return;
      reportFilters={...data.reportFilters,...filters};data={...data,reportFilters};notify();
    },
    calendarFilter(filters){
      if(view!=='calendar'||busy)return;
      calendarFilters={...data.calendarFilters,...filters};
      if(!['month','week','list'].includes(calendarFilters.mode))calendarFilters.mode='month';
      if(!/^\d{4}-\d{2}-\d{2}$/.test(calendarFilters.day||'')||!calendarFilters.day.startsWith(account+'-'))calendarFilters.day=account+'-01';
      data={...data,calendarFilters};notify();
    },
    calendarNew(day){
      const workspace=selected;
      if(!workspace||view!=='calendar'||busy||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!day.startsWith(account+'-'))return;
      return run(async()=>{const r=await load('entries',workspace);if(r.data)r.data.newDate=day;return r;},workspace);
    },
    entryFilter(filters){
      try{
        const lo=filters.min?BigInt(centsFromDecimal(filters.min)):0n,hi=filters.max?BigInt(centsFromDecimal(filters.max)):9007199254740991n;
        if(lo<0n||hi<lo||(filters.from&&filters.to&&filters.from>filters.to))throw Error('INVALID_PARAMS');
        entryFilters={...filters};data={...data,filters:entryFilters};message='';
      }catch{message='Revise o intervalo de datas ou valores.';}
      notify();
    },
    change,
    retryMutation(){const job=pendingMutation;if(job)return run(()=>submitMutation(job),job.workspace);},
    discardMutation(){pendingMutation=null;notify();},
    finance(method,fields){
      const workspace=selected,target=view,scope=account;
      if(method==='finance.entry.save'||method==='finance.entry.event'||method==='finance.entry.comment'||method==='finance.series.create'||method==='finance.series.generate'||method==='finance.installment.create'||method==='finance.series.change'){
        if(pendingMutation)return;
        try{
          const params={workspace,...fields};
          if(method==='finance.entry.save'||method==='finance.series.create'||method==='finance.installment.create'){
            params.cents=centsFromDecimal(fields.cents);if(BigInt(params.cents)<=0n)throw Error('INVALID_PARAMS');
            if(method==='finance.series.create'||method==='finance.installment.create')recurrencePreview(fields);
            if(method==='finance.installment.create')installmentSplit(params.cents,fields.endCount);
          }else if(method==='finance.series.change'){
            params.cents=fields.cents?centsFromDecimal(fields.cents):'';
            if(params.cents&&BigInt(params.cents)<=0n)throw Error('INVALID_PARAMS');
          }else if(method==='finance.entry.event'){
            for(const k of ['principal','interest','discount']){params[k]=centsFromDecimal(fields[k]||'0');if(BigInt(params[k])<0n)throw Error('INVALID_PARAMS');}
            if(params.action==='settle'&&(BigInt(params.principal)<=0n||BigInt(params.principal)+BigInt(params.interest)-BigInt(params.discount)<0n))throw Error('INVALID_PARAMS');
          }else if(method==='finance.entry.comment'&&(!fields.body?.trim()||fields.body.length>254))throw Error('INVALID_PARAMS');
          pendingMutation={method,workspace,view:target,scope,params};
        }catch(e){message=errors[e.message]||errors.INVALID_PARAMS;notify();return;}
        const job=pendingMutation;return run(()=>submitMutation(job),workspace);
      }
      return run(async()=>{
        if(method==='finance.account.create'){
          fields.cents=centsFromDecimal(fields.cents);
          fields.limit=fields.limit.trim()?centsFromDecimal(fields.limit):'';
        }else if(method==='finance.entry.save'){
          fields.cents=centsFromDecimal(fields.cents);
          if(BigInt(fields.cents)<=0n)throw Error('INVALID_PARAMS');
        }else if(method==='finance.card.update'){
          fields.limit=fields.limit.trim()?centsFromDecimal(fields.limit):'';
        }
        await request(method,{workspace,...fields});
        return {...await load(target,workspace,scope),message:'Alteração registrada no servidor.'};
      },workspace);
    },
    cancel(invite){const workspace=selected;return run(async()=>{await request('invite.cancel',{workspace,invite});return {...await load('members',workspace),message:'Convite cancelado.'};},workspace);},
    updateProfile(name){const workspace=selected;return run(async()=>{await request('profile.update',{name});const result=workspace?await load('settings',workspace):{snapshot:await request('auth.snapshot')};if(result.snapshot.displayName!==name.trim())throw Error('REJECTED');return {...result,message:'Perfil atualizado.'};},workspace);},
    profile(name){return run(async()=>{await request('profile.create',{name});return {snapshot:await request('auth.snapshot'),message:'Perfil criado.'};});},
    create(name,kind){return run(async()=>{const r=await request('workspace.create',{name,kind});return {...await load('home',r.id),preferred:r.id,message:'Ambiente criado.'};});},
    accept(invite){return run(async()=>{const r=await request('invite.accept',{invite});return {...await load('home',r.id),preferred:r.id,message:'Convite aceito.'};});},
    invite(email){const workspace=selected;return run(async()=>{await request('invite.create',{workspace,email});return {...await load('members',workspace),preferred:workspace,message:'Convite disponibilizado na caixa de entrada do destinatário.'};},workspace);}
  };
}
const card=(title,body)=>'<section class="card"><h2>'+esc(title)+'</h2>'+body+'</section>';
function field(label,name,type='text',max=100){return '<label class="field"><span class="label">'+esc(label)+'</span><input required name="'+name+'" type="'+type+'" maxlength="'+max+'" autocomplete="off"></label>';}
const submit=label=>'<button class="btn primary" type="submit">'+esc(label)+'</button>';
function form(id,fields,label){return '<form class="fields" id="'+id+'">'+fields+submit(label)+'</form>';}
function expiry(x){const date=new Date(x);return Number.isNaN(date.getTime())?'Validade no servidor':date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});}
export function realPage({snapshot,selected,busy,message,view='home',data={},account='',theme='system',pendingMutation=false}){
  const header='<header class="card-head">'+brand()+'<span class="badge demo">Desenvolvimento conectado</span></header>';
  let body='';
  if(snapshot.state==='loading'||busy)body=card('Conectando','<p role="status">Aguarde a resposta do ambiente de desenvolvimento.</p>');
  else if(snapshot.state==='unavailable')body=card('Acesso conectado indisponível','<p>Abra o aplicativo Android configurado para acessar o Supabase. Nenhum dado local é simulado.</p>');
  else if(snapshot.state==='error')body=card('Não foi possível carregar',action('real-refresh','Tentar novamente','btn primary')+action('real-logout','Encerrar sessão local','btn'));
  else if(snapshot.state==='signedOut'||snapshot.state==='idle')body=card('Entrar na GestaMax','<p>Use sua conta ou a conta de demonstração fornecida pelo administrador. Cadastro, login e recuperação usam uma tela segura do Android.</p>'+action('real-open','Acessar conta','btn primary')+action('real-refresh','Atualizar sessão','btn ghost'));
  else if(snapshot.state==='profileRequired')body=card('Complete seu perfil',form('real-profile',field('Nome de exibição','name'),'Criar perfil')+action('real-logout','Sair','btn ghost'));
  else if(snapshot.state==='ready'){
    const w=snapshot.workspaces.find(x=>x.id===selected);
    if(w){
      if(!pendingMutation)return connectedShell(w,view,data,account,snapshot,theme,message);
    }else{
      body=card('Seus ambientes','<p>Olá, '+esc(snapshot.displayName)+'. Selecione um ambiente autorizado.</p>'+
        (snapshot.workspaces.length?'<div class="fields">'+snapshot.workspaces.map(w=>action('real-select',w.name+' · '+roles[w.role],'btn','folder',w.id)).join('')+'</div>':empty('Nenhum ambiente','Crie um ambiente ou aceite um convite.')))+
        card('Criar ambiente',form('real-workspace',field('Nome','name')+'<label class="field"><span class="label">Tipo</span><select name="kind">'+Object.entries(types).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>','Criar ambiente'))+
        card('Meus convites',snapshot.invites.length?'<div class="fields">'+snapshot.invites.map(i=>'<div class="card"><strong>'+esc(i.name)+'</strong><small>Expira em '+esc(expiry(i.expires))+'</small>'+action('real-accept','Aceitar convite','btn primary','check',i.id)+'</div>').join('')+'</div>':empty('Sem convites','Novos convites aparecerão aqui.'))+
        action('real-refresh','Atualizar','btn')+connectedView('settings',{},null,'',snapshot,theme);
    }
    body+=action('real-logout','Sair da conta','btn ghost','logout');
  }
  if(pendingMutation&&!busy)body=card('Confirmação pendente','<p>A resposta da operação anterior não chegou. Reenvie a mesma solicitação para evitar duplicação ou descarte e consulte os lançamentos antes de criar outra.</p>'+action('real-mutation-retry','Reenviar mesma operação','btn primary')+action('real-mutation-discard','Descartar e consultar','btn'));
  return '<main id="main-content" class="auth-layout real-layout" tabindex="-1"><h1 class="sr-only">GestaMax</h1><section class="auth-panel">'+header+
    (message?'<div class="notice info" role="status">'+icon('info')+esc(message)+'</div>':'')+body+
    '</section></main>';
}

const roots=[['home','Início','home'],['entries','Movimentos','arrows'],['finance','Contas','wallet'],['summary','Relatórios','chart'],['more','Mais','menu']];
function connectedShell(w,view,data,account,snapshot,theme,message){
  const root=view==='reports'?'summary':view==='statement'?'finance':['series','calendar'].includes(view)?'entries':roots.some(([k])=>k===view)?view:'more';
  const nav=roots.map(([k,l,i])=>'<button type="button" class="nav-link" data-action="real-page" data-value="'+k+'"'+(root===k?' aria-current="page"':'')+'>'+icon(i)+esc(l)+'</button>').join('');
  const title=roots.find(([k])=>k===root)[1];
  return '<div class="app-shell connected-shell"><aside class="sidebar">'+brand()+'<span class="side-caption">Ambiente financeiro</span><nav class="side-nav" aria-label="Navegação principal">'+nav+'</nav><div class="sidebar-foot">'+action('real-logout','Sair da conta','btn ghost','logout')+'</div></aside><div class="shell-body"><header class="topbar"><button class="workspace-link" data-action="real-back" aria-label="Trocar ambiente"><img class="brand-mobile" src="./assets/mark.svg" alt=""><span class="workspace-title"><small>'+esc(types[w.kind])+' · '+esc(roles[w.role])+'</small><strong>'+esc(w.name)+'</strong></span>'+icon('down')+'</button><div class="topbar-actions">'+action('real-refresh','Atualizar','btn ghost','')+'</div></header><main id="main-content" class="content" tabindex="-1"><div class="page-title"><div><h1>'+esc(view==='home'?w.name:title)+'</h1>'+(view==='home'?'<p>Visão financeira integrada · dados do servidor</p>':'')+'</div></div>'+(message?'<div class="notice info" role="status">'+icon('info')+esc(message)+'</div>':'')+connectedView(view,data,w,account,snapshot,theme)+'</main></div><nav class="bottom-nav" aria-label="Navegação principal">'+nav+'</nav></div>';
}
const metric=(label,value,ico,tone='')=>'<div class="card metric"><span class="metric-icon '+tone+'">'+icon(ico)+'</span><small>'+esc(label)+'</small><strong class="number '+tone+'">'+esc(centsLabel(value))+'</strong></div>';
const exactSum=values=>values.every(v=>Number.isSafeInteger(v)||typeof v==='string'&&/^-?\d+$/.test(v))?values.reduce((a,v)=>a+BigInt(v),0n).toString():null;
const visualRow=(e,subtitle)=>'<div class="list-item connected-entry"><span class="tile-icon '+(e.kind==='income'?'positive':e.kind==='expense'?'negative':'info')+'">'+icon(e.kind==='transfer'?'arrows':e.kind)+'</span><div class="item-main"><strong class="item-name">'+esc(e.description)+'</strong><small>'+esc(subtitle)+'</small></div><div class="item-value"><strong class="'+(e.kind==='income'?'positive':e.kind==='expense'?'negative':'')+'">'+esc(centsLabel(e.amount_cents))+'</strong><small>'+esc(statusLabel(e))+'</small></div>'+action('real-entry-detail','Detalhes','btn ghost','',e.id)+'</div>';
function cashChart(m){
  if(!m||Number(m.accounts_count)===0)return '';
  const vals=[m.income_cents,m.expense_cents];
  if(!vals.every(v=>typeof v==='string'&&/^-?\d+$/.test(v)))return '';
  const abs=v=>{const n=BigInt(v);return n<0n?-n:n;};
  const max=vals.map(abs).reduce((a,b)=>a>b?a:b,1n);
  return '<div class="cash-chart">'+vals.map((v,i)=>'<div><div class="chart-label"><span>'+['Receitas efetivas','Despesas efetivas'][i]+'</span><strong>'+esc(centsLabel(v))+'</strong></div><progress class="cash-bar '+(i?'expense':'income')+'" max="100" value="'+String(abs(v)*100n/max)+'" aria-label="'+['Receitas efetivas','Despesas efetivas'][i]+'"></progress></div>').join('')+'</div>';
}
const scopeChangedNotice=()=>'<div class="notice info" role="status">O acesso às contas mudou durante a consulta. Atualize para carregar os valores autorizados.</div>';
function dashboard(d,w){
  if(d.scopeChanged)return scopeChangedNotice();
  const accounts=(d.financial||[]).filter(a=>a.kind!=='credit_card'&&!a.archived_at);
  const balance=accounts.length?exactSum(accounts.map(a=>(d.balances||[]).find(b=>b.account_id===a.id)?.balance_cents)):null;
  const m=Number(d.summary?.accounts_count)>0?d.summary:null;
  const entries=(d.entries||[]).slice().sort((a,b)=>b.competence.localeCompare(a.competence)).slice(0,5);
  return '<div class="top-grid"><section class="card hero"><small>Saldo atual · contas ativas autorizadas</small><strong class="hero-number">'+esc(centsLabel(balance))+'</strong><div class="hero-actions">'+action('real-page','Ver contas','btn','wallet','finance')+action('real-page','Movimentos','btn','arrows','entries')+'</div></section><div class="metric-grid">'+metric('Receitas efetivas no mês',m?.income_cents,'income','positive')+metric('Despesas efetivas no mês',m?.expense_cents,'expense','negative')+metric('Receitas por competência',m?.expected_income_cents,'calendar')+metric('Despesas por competência',m?.expected_expense_cents,'clock')+'</div></div><div class="dashboard-grid">'+card('Movimentos recentes',entries.length?entries.map(e=>visualRow(e,e.competence)).join(''):empty('Sem movimentos','Os lançamentos autorizados aparecem aqui.'))+card('Minhas contas',accounts.length?accounts.map(a=>'<div class="list-item"><span class="tile-icon info">'+icon('wallet')+'</span><div class="item-main"><strong>'+esc(a.name)+'</strong><small>'+esc(accountKinds[a.kind]||a.kind)+'</small></div><strong>'+esc(centsLabel((d.balances||[]).find(b=>b.account_id===a.id)?.balance_cents))+'</strong></div>').join('')+action('real-page','Ver extrato','btn','wallet','statement'):empty('Sem contas','Cadastre ou solicite acesso a uma conta.'))+'</div>'+(m?card('Fluxo de caixa · mês atual',cashChart(m)):'')+action('real-page','Consultar resumo mensal','btn primary','chart','summary');
}
function moreView(w){
  const link=(k,l,i)=>action('real-page',l,'btn menu-action',i,k);
  return '<div class="menu-grid">'+card('Organização',link('series','Recorrências','calendar')+link('calendar','Calendário financeiro','calendar')+link('categories','Categorias','tags')+link('access','Permissões','shield')+(['owner','admin'].includes(w.role)?link('members','Membros e convites','users')+link('groups','Grupos','folder'):''))+card('Controle e preferências',link('audit','Auditoria','notebook')+link('settings','Perfil e configurações','settings')+action('real-logout','Sair da conta','btn menu-action','logout'))+card('Próximos módulos','<p class="muted">Faturas, orçamento e parcelamentos — em desenvolvimento.</p>')+'</div>';
}
// P05: o servidor resolve os direitos; o menu apenas reduz ações indisponíveis.
const listCards=(rows,render,label='Nenhum registro')=>rows?.length?'<div class="fields">'+rows.map(render).join('')+'</div>':empty(label,'Nenhum registro autorizado foi encontrado.');
const item=(title,body)=>'<div class="card real-item"><strong>'+esc(title)+'</strong>'+body+'</div>';
const selectField=(label,name,options)=>'<label class="field"><span class="label">'+esc(label)+'</span><select required name="'+esc(name)+'"><option value="">Selecione</option>'+options.map(([value,text])=>'<option value="'+esc(value)+'">'+esc(text)+'</option>').join('')+'</select></label>';
const hidden=(name,value)=>'<input type="hidden" name="'+esc(name)+'" value="'+esc(value)+'">';
const changeForm=(op,fields,label)=>form('real-change',hidden('operation',op)+fields,label).replace('id="real-change"','data-real-change="true"');
const flags=(r)=>['can_read','can_write','can_comment'].map((k,i)=>['Ler','Escrever','Comentar'][i]+': '+(r[k]===true?'sim':'não')).join(' · ');
const memberLabel=m=>m.display_name+' · '+(roles[m.member_role]||m.member_role);
const checkbox=(name,label)=>'<label><input type="checkbox" name="'+name+'" value="true"> '+esc(label)+'</label>';
const accountKinds={checking:'Corrente',digital:'Digital',savings:'Poupança',investment:'Investimento',cash:'Dinheiro',personal:'Pessoal',business:'Empresarial',other:'Outra',credit_card:'Cartão de crédito'};
const buckets={revenue:'Receita',fixed_expense:'Despesa fixa',variable_expense:'Despesa variável',financial_expense:'Despesa financeira',other_expense:'Outra despesa'};
const optField=(label,name,value='',max=254)=>'<label class="field"><span class="label">'+esc(label)+'</span><input name="'+esc(name)+'" value="'+esc(value??'')+'" maxlength="'+max+'"></label>';
const financeForm=(method,fields,label)=>form('finance-form',hidden('operation',method)+fields,label).replace('id="finance-form"','data-real-finance="true"');
const stateField=(label,name,value=null)=>'<label class="field"><span class="label">'+esc(label)+'</span><select required name="'+esc(name)+'">'+(value===null?'<option value="">Selecione</option>':'')+[['true','Sim'],['false','Não']].map(([v,l])=>'<option value="'+v+'"'+(String(value)===v?' selected':'')+'>'+l+'</option>').join('')+'</select></label>';
const decimalCents=n=>Number.isSafeInteger(n)?(BigInt(n)/100n).toString()+','+(BigInt(n)%100n).toString().padStart(2,'0'):'';
const numberField=(label,name,value,min,max)=>'<label class="field"><span class="label">'+esc(label)+'</span><input required name="'+esc(name)+'" type="number" min="'+min+'" max="'+max+'" step="1" value="'+esc(value)+'"></label>';
const bucketField=()=>selectField('Classificação gerencial','bucket',Object.entries(buckets));
const entryTypes={income:'Receita',expense:'Despesa',transfer:'Transferência'};
const dateField=(label,name,value='')=>'<label class="field"><span class="label">'+esc(label)+'</span><input required type="date" name="'+esc(name)+'" value="'+esc(value)+'"></label>';
const optionalSelect=(label,name,options,value='')=>'<label class="field"><span class="label">'+esc(label)+'</span><select name="'+esc(name)+'"><option value="">Todos / nenhum</option>'+options.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===value?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
export function filterEntries(entries,filters={},today=new Date().toLocaleDateString('sv-SE')){
  const bound=x=>{try{return x?BigInt(centsFromDecimal(x)):null;}catch{return null;}};
  const min=bound(filters.min),max=bound(filters.max);
  const result=entries.filter(e=>{
    const ref=filters.base==='payment'?e.amounts?.last_effective_date:filters.base==='due'?e.due_date:filters.base==='created'?e.created_at.slice(0,10):e.competence;
    if(filters.base==='payment'&&!ref)return false;
    return (min===null||BigInt(e.amount_cents)>=min)&&(max===null||BigInt(e.amount_cents)<=max)&&(!filters.kind||e.kind===filters.kind)&&(!filters.from||ref>=filters.from)&&(!filters.to||ref<=filters.to)
      &&(!filters.account||e.source_id===filters.account||e.destination_id===filters.account)
      &&(!filters.category||e.category_version_id===filters.category)
      &&(!filters.status||(filters.status==='overdue'?['planned','partial',undefined].includes(e.status)&&e.due_date<today:filters.status==='planned'?(e.status===undefined||e.status==='planned')&&e.due_date>=today:e.status===filters.status))
      &&(!filters.query||e.description.toLocaleLowerCase('pt-BR').includes(filters.query.trim().toLocaleLowerCase('pt-BR')));
  });
  return filters.sort==='amount'?result.sort((a,b)=>b.amount_cents-a.amount_cents):
    filters.sort==='due'?result.sort((a,b)=>a.due_date.localeCompare(b.due_date)):result;
}
function entryForm(kind,d,e=null){
  const options=(d.writable||[]).map(a=>[a.id,a.name]);
  const cats=(d.versions||[]).filter(v=>v.direction===kind&&v.enabled);
  const catOptions=[...new Map(cats.map(v=>[v.category_id,v.name]))];
  const cat=(d.versions||[]).find(v=>v.id===e?.category_version_id)?.category_id||'';
  const choose=(label,name,opts,value)=>optionalSelect(label,name,opts,value).replace('Todos / nenhum','Selecione').replace('<select ','<select required ');
  const fields=hidden('id',e?.id||crypto.randomUUID())+hidden('revision',String(e?.revision||0))+hidden('kind',kind)+
    optField('Descrição','name',e?.description||'',100)+optField('Valor previsto (R$)','cents',e?decimalCents(e.amount_cents):'',25)+
    (kind==='income'?hidden('source',''):choose('Conta de origem','source',options,e?.source_id))+
    (kind==='expense'?hidden('destination',''):choose('Conta de destino','destination',options,e?.destination_id))+
    (kind==='transfer'?hidden('category',''):choose('Categoria','category',catOptions,cat))+
    dateField('Competência','competence',e?.competence||d.newDate||'')+dateField('Vencimento','due',e?.due_date||d.newDate||'')+optField('Observação','note',e?.note||'');
  return financeForm('finance.entry.save',fields,e?'Salvar edição':'Registrar previsão');
}
const statusLabel=e=>e.status==='canceled'?'Cancelado':e.status==='paid'?'Liquidado':e.status==='partial'?'Parcial'+(e.due_date<new Date().toLocaleDateString('sv-SE')?' · Vencido':''):e.due_date<new Date().toLocaleDateString('sv-SE')?'Vencido':'Previsto';
function eventForm(e,op,original=null){
  const settle=op==='settle',today=new Date().toLocaleDateString('sv-SE');
  const fields=hidden('entry',e.id)+hidden('id',crypto.randomUUID())+hidden('revision',String(e.revision))+hidden('action',op)+hidden('reversal',original?.id||'')+
    (settle?optField('Principal a liquidar (R$)','principal',decimalCents(e.amounts.remaining_cents),25)+
      (e.kind==='transfer'?hidden('interest','0')+hidden('discount','0'):optField('Juros (R$)','interest','0',25)+optField('Desconto (R$)','discount','0',25)):
      hidden('principal','0')+hidden('interest','0')+hidden('discount','0'))+
    dateField('Data efetiva','date',today)+(settle?optField('Observação','reason'):field('Motivo','reason','text',254));
  return financeForm('finance.entry.event',fields,settle?'Registrar liquidação':op==='reverse'?'Confirmar estorno':'Cancelar lançamento');
}
const auditLabels={create:'Criação',update:'Edição',settle:'Liquidação',reverse:'Estorno',cancel:'Cancelamento'};
function auditCards(rows){
  return listCards(rows,h=>{
    const b=h.before_row,a=h.after_row;
    const value=(key,v)=>key==='amount_cents'?centsLabel(v):String(v??'—');
    const labels={description:'Descrição',kind:'Tipo',amount_cents:'Valor',status:'Situação',revision:'Revisão',competence:'Competência',due_date:'Vencimento',source_id:'Conta origem',destination_id:'Conta destino',category_version_id:'Categoria'};
    const changes=Object.entries(labels).filter(([k])=>a&&(!b||b[k]!==a[k])).map(([k,l])=>'<p>'+esc(l)+': '+(b?esc(value(k,b[k]))+' → ':'')+esc(value(k,a[k]))+'</p>').join('');
    return item(auditLabels[h.action]||h.action,'<small>'+esc(h.author)+' · '+esc(h.occurred_at)+'</small>'+changes);
  },'Nenhuma alteração financeira');
}
const recurrenceUnits={day:'dias',week:'semanas',month:'meses',year:'anos'};
export function recurrencePreview({anchor,unit,step,dueOffset,endDate,endCount}){
  const civil=(s)=>{const d=new Date(s+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==s||s<'1900-01-01'||s>'9998-12-31')throw Error('INVALID_PARAMS');return d;};
  const int=(s,min,max)=>{if(!/^\d+$/.test(String(s))||+s<min||+s>max)throw Error('INVALID_PARAMS');return +s;};
  const a=civil(anchor),n=int(step,1,365),offset=int(dueOffset,0,365);
  if(!Object.hasOwn(recurrenceUnits,unit)||(endDate&&endCount))throw Error('INVALID_PARAMS');
  if(endDate&&civil(endDate)<a)throw Error('INVALID_PARAMS');
  const count=endCount?int(endCount,1,10000):Infinity;
  const result=[];
  for(let i=0;i<Math.min(6,count);i++){
    let d=new Date(a);
    if(unit==='day'||unit==='week')d.setUTCDate(a.getUTCDate()+i*n*(unit==='week'?7:1));
    else{
      const month=a.getUTCMonth()+i*n*(unit==='year'?12:1);
      d.setUTCDate(1);d.setUTCMonth(month);
      const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
      d.setUTCDate(Math.min(a.getUTCDate(),last));
    }
    if(d.getUTCFullYear()>9998)break;
    const competence=d.toISOString().slice(0,10);
    if(endDate&&competence>endDate)break;
    d.setUTCDate(d.getUTCDate()+offset);
    result.push({competence,due:d.toISOString().slice(0,10)});
  }
  return result;
}
export function installmentSplit(cents,count){
  const n=Number(count);
  if(!Number.isInteger(n)||n<1||n>10000||!/^\d+$/.test(String(cents)))throw Error('INVALID_PARAMS');
  const total=BigInt(cents),q=BigInt(n);if(total<q||total>9007199254740991n)throw Error('INVALID_PARAMS');
  return {base:(total/q).toString(),extra:Number(total%q),count:n};
}
function seriesForm(kind,d,installment=false){
  const accounts=(d.writable||[]).map(a=>[a.id,a.name]);
  const categories=[...new Map((d.versions||[]).filter(v=>v.enabled&&v.direction===kind).map(v=>[v.category_id,v.name]))];
  const choose=(label,name,opts)=>optionalSelect(label,name,opts).replace('Todos / nenhum','Selecione').replace('<select ','<select required ');
  return financeForm(installment?'finance.installment.create':'finance.series.create',hidden('id',crypto.randomUUID())+hidden('kind',kind)+field('Descrição','name')+field(installment?'Valor total (R$)':'Valor por ocorrência (R$)','cents')+
    (kind==='income'?hidden('source',''):choose('Conta de origem','source',accounts))+
    (kind==='expense'?hidden('destination',''):choose('Conta de destino','destination',accounts))+
    (kind==='transfer'?hidden('category',''):choose('Categoria','category',categories))+
    dateField('Primeira competência','anchor',new Date().toLocaleDateString('sv-SE'))+
    numberField('Vencimento: dias após competência','dueOffset',0,0,365)+
    numberField('Repetir a cada','step',1,1,365)+optionalSelect('Unidade','unit',Object.entries(recurrenceUnits),'month').replace('Todos / nenhum','Selecione').replace('<select ','<select required ')+
    (installment?numberField('Quantidade de parcelas','endCount',3,1,10000):'<p class="muted">Deixe os dois campos de término vazios para uma série indeterminada; preencha apenas um para uma série finita.</p>'+
    '<label class="field">Última competência (inclusive)<input type="date" name="endDate"></label>'+
    '<label class="field">Quantidade total<input type="number" name="endCount" min="1" max="10000" step="1"></label>')+
    optField('Observação','note')+'<output class="muted" data-series-preview>Altere os campos de calendário para conferir as primeiras datas.</output>',installment?'Criar parcelamento':'Criar recorrência');
}
const seriesState={active:'Ativa',paused:'Pausada',ended:'Encerrada'};
function seriesCommand(s,op,label){
 return financeForm('finance.series.change',hidden('series',s.id)+hidden('id',crypto.randomUUID())+hidden('revision',String(s.revision))+hidden('action',op)+hidden('from','')+hidden('name','')+hidden('cents','')+hidden('dueOffset',''),label);
}
function recurringView(d,account){
  if(d.scopeChanged)return scopeChangedNotice();
  const s=(d.series||[]).find(x=>x.id===account);
  if(s){
    const authorized=d.occurrences||[];
    const paid=exactSum(authorized.map(x=>x.settled_cents));
    const edit=s.can_generate&&s.state!=='ended'?card('Gerenciar série',
      '<p class="muted">Pausar ou encerrar preserva os lançamentos já existentes. Retomar permite atualizar previsões.</p>'+
      (s.state==='paused'?seriesCommand(s,'resume','Retomar série'):seriesCommand(s,'pause','Pausar série'))+
      seriesCommand(s,'end','Encerrar série')+'<details><summary>Editar ocorrências futuras</summary>'+
      financeForm('finance.series.change',hidden('series',s.id)+hidden('id',crypto.randomUUID())+hidden('revision',String(s.revision))+hidden('action','edit_future')+
        dateField('A partir de','from',new Date().toLocaleDateString('sv-SE'))+optField('Descrição','name',s.description,100)+
        (s.total_cents?hidden('cents',''):optField('Valor por ocorrência (R$)','cents',decimalCents(s.amount_cents),25))+
        numberField('Vencimento (dias após competência)','dueOffset',s.due_offset,0,365),'Salvar versão futura')+'</details>'):'';
    return action('real-page','Voltar às séries','btn','left','series')+card(s.description,
      '<p>'+esc(seriesState[s.state]||'Ativa')+' · '+esc(s.total_cents?'Parcelamento':'Recorrência')+'</p>'+
      '<p>Ocorrências autorizadas: '+esc(authorized.length)+' · Principal liquidado: '+esc(centsLabel(paid))+'</p>'+
      (s.total_cents?'<p>Total contratado: '+esc(centsLabel(s.total_cents))+'</p>':'')+
      listCards(authorized,o=>item('Ocorrência '+(Number(o.ordinal)+1),'<p>'+esc(o.competence)+' · Vence '+esc(o.due_date)+' · '+esc(centsLabel(o.amount_cents))+'</p><p>'+esc(statusLabel(o))+' · Liquidado: '+esc(centsLabel(o.settled_cents))+'</p>'+action('real-entry-detail','Abrir lançamento','btn','notebook',o.entry_id))))+edit;
  }
  const list=listCards(d.series,s=>item(s.description,
    '<p>'+esc(entryTypes[s.kind])+' · '+esc(s.total_cents?'Total '+centsLabel(s.total_cents):centsLabel(s.amount_cents))+' · a cada '+esc(s.step)+' '+esc(recurrenceUnits[s.unit])+'</p>'+
    '<p>'+esc(seriesState[s.state]||'Ativa')+' · '+esc(s.end_count?'Quantidade: '+s.end_count:s.end_date?'Até '+s.end_date:'Indeterminada')+' · Geradas: '+esc(s.generated_count)+'</p>'+
    '<p>Próxima competência a gerar: '+esc(s.next_date||'Série integralmente gerada')+'</p>'+
    action('real-series-detail','Detalhes da série','btn','notebook',s.id)+
    (s.can_generate&&s.next_date&&s.state!=='paused'&&s.state!=='ended'?financeForm('finance.series.generate',hidden('id',s.id)+'<label class="field">Expandir até (opcional)<input type="date" name="through"></label>','Atualizar previsões'):'')),'Nenhuma série autorizada');
  const forms=(installment)=>Object.keys(entryTypes).filter(k=>k!=='transfer'||d.writable.length>1).map(k=>'<details><summary>'+entryTypes[k]+'</summary>'+seriesForm(k,d,installment)+'</details>').join('');
  return card('Recorrências e parcelamentos','<p class="muted">Gera lançamentos previstos, sem pagamento automático. Cadências mensais mantêm a âncora original.</p>'+list)+
    ((d.writable||[]).length?card('Nova recorrência',forms(false))+card('Novo parcelamento',forms(true)):'');
}

// P12: read-only calendar. All cents remain strings; no projection is an effective cash movement.
const calendarStatus={planned:'Previsto',partial:'Parcial',overdue:'Vencido',paid:'Liquidado',canceled:'Cancelado',settle:'Liquidação',reverse:'Estorno',virtual:'Projeção virtual'};
export function filterCalendar(events,f={}){
  return events.filter(e=>(!f.account||e.source_id===f.account||e.destination_id===f.account)
    &&(!f.kind||e.kind===f.kind)&&(!f.status||e.status===f.status)&&(!f.origin||e.origin===f.origin));
}
export function calendarDays(month){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return [];
  const [year,m]=month.split('-').map(Number),count=new Date(Date.UTC(year,m,0)).getUTCDate();
  return Array.from({length:count},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
}
function calendarView(d,month){
  if(d.scopeChanged)return scopeChangedNotice();
  const f=d.calendarFilters||{},mode=f.mode||'month',dates=calendarDays(month);
  const day=dates.includes(f.day)?f.day:dates[0];
  const visible=filterCalendar(d.calendar||[],f);
  const weekday=date=>new Date(date+'T00:00:00Z').getUTCDay();
  const dayIndex=dates.indexOf(day),weekStart=dayIndex-weekday(day),weekEnd=weekStart+6;
  const week=dates.filter((_,i)=>i>=weekStart&&i<=weekEnd);
  const selectedDates=mode==='list'?dates:mode==='week'?week:[day];
  const monthForm='<form class="fields" data-calendar-month="true"><label class="field">Mês<input required type="month" min="1901-01" max="9998-12" name="month" value="'+esc(month)+'"></label>'+submit('Consultar mês')+'</form>';
  const filter='<form class="fields" data-calendar-filter="true">'+optionalSelect('Conta','account',(d.financial||[]).map(a=>[a.id,a.name]),f.account)+
    optionalSelect('Tipo','kind',Object.entries(entryTypes),f.kind)+optionalSelect('Situação','status',Object.entries(calendarStatus),f.status)+
    optionalSelect('Evento','origin',[['due','Vencimento'],['actual','Caixa efetivo'],['virtual','Projeção virtual']],f.origin)+submit('Aplicar filtros')+'</form>';
  const controls='<div class="fields">'+[['month','Mês'],['week','Semana'],['list','Lista']].map(([v,l])=>action('real-calendar-mode',l,mode===v?'btn primary':'btn','',v)).join('')+'</div>';
  const cells=mode==='list'?'':'<div class="calendar-grid" role="group" aria-label="Dias do mês">'+['D','S','T','Q','Q','S','S'].map(x=>'<small aria-hidden="true">'+x+'</small>').join('')+
    Array.from({length:weekday(dates[0])},()=>'<span aria-hidden="true"></span>').join('')+dates.map(date=>{const n=visible.filter(e=>e.event_date===date).length;
      return '<button type="button" class="btn calendar-day'+(day===date?' primary':'')+'" data-action="real-calendar-day" data-value="'+date+'" aria-label="'+date+', '+n+' evento(s)">'+Number(date.slice(-2))+(n?'<small>'+n+'</small>':'')+'</button>';}).join('')+'</div>';
  const rows=visible.filter(e=>selectedDates.includes(e.event_date));
  const grouped=selectedDates.filter(date=>rows.some(e=>e.event_date===date)).map(date=>'<h3>'+esc(date)+'</h3>'+Object.keys(entryTypes).map(kind=>{
    const list=rows.filter(e=>e.event_date===date&&e.kind===kind);
    return list.length?'<h4>'+esc(entryTypes[kind])+'</h4>'+list.map(e=>item(e.description,'<p>'+esc(calendarStatus[e.status]||e.status)+' · '+esc(e.origin==='actual'?'Caixa efetivo':e.origin==='virtual'?'Projeção sem lançamento':'Principal em aberto')+'</p><p>'+esc(centsLabel(e.origin==='actual'?e.cash_cents:e.amount_cents))+' · competência '+esc(e.competence)+'</p>'+
      (e.entry_id?action('real-entry-detail','Ver lançamento','btn','notebook',e.entry_id):e.series_id?action('real-series-detail','Ver série','btn','calendar',e.series_id):''))).join(''):'';
  }).join('')).join('');
  const overdue=visible.filter(e=>e.origin==='due'&&e.status==='overdue').length;
  return card('Calendário financeiro',monthForm+controls+'<details><summary>Filtros</summary>'+filter+'</details>'+
    '<p class="muted">Vencimentos mostram apenas principal em aberto. Liquidação e estorno mostram caixa efetivo. Projeções virtuais ainda não são lançamentos e não alteram o saldo.</p>'+
    '<p>'+overdue+' vencimento(s) em atraso no mês filtrado.</p>'+cells+
    (day?action('real-calendar-new','Novo lançamento em '+day,'btn','',day):'')+
    (grouped||empty('Sem eventos','Nenhum evento autorizado para o período e filtros selecionados.')));
}


const reportModes=[['dre','DRE gerencial'],['expenses','Gastos por categoria'],['cash','Fluxo de caixa'],['due','Contas a pagar / receber']];
// Full civil months compare to the preceding equal number of months; other ranges use equal days.
export function previousReportPeriod(period){
 const [from,to,...rest]=String(period).split('|'),valid=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 if(rest.length||!valid(from)||!valid(to)||from>to||from<'1901-01-01'||to>'9998-12-31')throw Error('INVALID_PARAMS');
 const a=new Date(from+'T00:00:00Z'),b=new Date(to+'T00:00:00Z'),day=86400000,n=(b-a)/day+1;
 if(n>367)throw Error('INVALID_PARAMS');
 const end=new Date(a-day);let start=new Date(a-n*day);
 const after=new Date(b.getTime()+day);
 if(a.getUTCDate()===1&&after.getUTCDate()===1){
   const months=(after.getUTCFullYear()-a.getUTCFullYear())*12+after.getUTCMonth()-a.getUTCMonth();
   start=new Date(a);start.setUTCMonth(start.getUTCMonth()-months);
 }
 const lo=start.toISOString().slice(0,10),hi=end.toISOString().slice(0,10);
 return lo<'1901-01-01'?null:lo+'|'+hi;
}
export function categoryDescendants(categories,id){
 if(!id)return null;
 const ids=new Set([id]);let changed=true;
 while(changed){changed=false;for(const c of categories)if(ids.has(c.parent_id)&&!ids.has(c.id)){ids.add(c.id);changed=true;}}
 return ids;
}
// Each entry resides only in its own category; subtree totals are presentation, not additive rows.
export function reportCategoryTree(current,previous,categories,versions,asOf){
 const byId=new Map(categories.map(c=>[c.id,c])), active=new Set();
 for(const r of [...current,...previous]){
   let id=r.category_id||'',seen=new Set();
   while(!seen.has(id)){active.add(id);seen.add(id);const parent=byId.get(id)?.parent_id;if(!parent||!byId.has(parent))break;id=parent;}
 }
 const label=id=>{
   const v=versions.filter(v=>v.category_id===id&&v.valid_from<=asOf&&(!v.valid_until||asOf<v.valid_until)).sort((a,b)=>b.valid_from.localeCompare(a.valid_from))[0];
   return v?.name||current.find(r=>(r.category_id||'')===id)?.category_name||previous.find(r=>(r.category_id||'')===id)?.category_name||'Sem categoria identificada';
 };
 const parent=new Map([...active].map(id=>[id,byId.get(id)?.parent_id||null]));
 // Guard malformed graphs: break a cycle deterministically and never double-count.
 for(const id of active){const seen=new Set([id]);let x=parent.get(id);while(x&&active.has(x)){if(seen.has(x)){parent.set(id,null);break;}seen.add(x);x=parent.get(x);}}
 const walk=id=>{
   const direct=current.filter(r=>(r.category_id||'')===id),priorDirect=previous.filter(r=>(r.category_id||'')===id);
   const children=[...active].filter(x=>parent.get(x)===id).map(walk).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
   return {id,name:label(id),direct,priorDirect,children,rows:[...direct,...children.flatMap(c=>c.rows)],prior:[...priorDirect,...children.flatMap(c=>c.prior)]};
 };
 return [...active].filter(id=>!active.has(parent.get(id))).map(walk).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
}
export function reportTotals(records,filters={}){
 const selected=records.filter(r=>!filters.account||r.account_id===filters.account);
 const detail=selected.filter(r=>(!filters.category|| (filters.categoryIds?filters.categoryIds.has(r.category_id):r.category_id===filters.category))&&(!filters.responsible||r.responsible_id===filters.responsible)&&(!filters.status||r.status===filters.status));
 const sum=(rows,k)=>rows.reduce((a,r)=>a+BigInt(r[k]),0n);
 const comp=detail.filter(r=>r.origin==='competence'),due=detail.filter(r=>r.origin==='due');
 const cash=selected.filter(r=>r.origin==='cash'),opening=sum(selected.filter(r=>r.origin==='opening'),'cash_cents'),base=sum(selected.filter(r=>r.origin==='base'),'cash_cents');
 const inc=sum(cash.filter(r=>r.kind==='income'),'cash_cents'),exp=-sum(cash.filter(r=>r.kind==='expense'),'cash_cents'),transfer=sum(cash.filter(r=>r.kind==='transfer'),'cash_cents');
 return {comp,due,cash,opening,base,inc,exp,transfer,closing:opening+base+inc-exp+transfer,receivable:sum(due.filter(r=>r.kind==='income'),'remaining_cents'),payable:sum(due.filter(r=>r.kind==='expense'),'remaining_cents')};
}
function reportView(d,period){
 if(d.scopeChanged)return scopeChangedNotice();
 const f=d.reportFilters||{},mode=f.mode||'dre',records=d.report||[],[from,to]=(period||'|').split('|');
 const money=v=>esc(centsLabel(v.toString()));
 const scopedFilter={...f,categoryIds:categoryDescendants(d.categories||[],f.category)};
 const applied=mode==='cash'?{account:f.account}:scopedFilter;
 const totals=reportTotals(records,applied),prior=reportTotals(d.previousReport||[],applied);
 const comparisonAvailable=Boolean(d.previousPeriod);
 const financial=(d.financial||[]).filter(a=>a.kind!=='credit_card');
 if(!financial.length)return card('Relatórios financeiros',empty('Sem contas autorizadas','Nenhum saldo ou relatório disponível.'));
 const sum=(rows,k)=>rows.reduce((a,r)=>a+BigInt(r[k]),0n);
 const group=(rows,key)=>[...new Set(rows.map(key))].sort().map(v=>[v,rows.filter(r=>key(r)===v)]);
 const periodForm='<form class="fields" data-report-period="true">'+dateField('De','from',from)+dateField('Até','to',to)+submit('Consultar período')+'</form>';
 const categories=d.categories||[],versions=d.versions||[];
 const allComp=[...records,...(d.previousReport||[])].filter(r=>r.origin==='competence');
 const fullTree=reportCategoryTree(allComp,[],categories,versions,to);
 const flatten=(nodes,depth=0)=>nodes.flatMap(n=>[[n.id,'— '.repeat(depth)+n.name],...flatten(n.children,depth+1)]);
 const cats=flatten(fullTree).filter(([id])=>id);
 const members=(d.members||[]).map(m=>[m.id||m.member_id,m.display_name]).filter(x=>x[0]&&x[1]);
 const filters='<form class="fields" data-report-filter="true">'+optionalSelect('Conta','account',(d.financial||[]).map(a=>[a.id,a.name]),f.account)+
 (mode==='cash'?'':optionalSelect('Categoria','category',cats,f.category)+(members.length?optionalSelect('Responsável','responsible',members,f.responsible):'')+
 optionalSelect('Situação','status',Object.entries(calendarStatus).filter(([k])=>['planned','partial','overdue','paid'].includes(k)),f.status))+
 (mode==='cash'?optionalSelect('Granularidade','grain',[['day','Dia'],['week','Semana'],['month','Mês']],f.grain):'')+submit('Aplicar filtros')+'</form>';
 const buttons='<div class="fields">'+reportModes.map(([v,l])=>action('real-report-mode',l,mode===v?'btn primary':'btn','',v)).join('')+'</div>';
 const line=(label,val)=>'<div class="list-item"><div class="item-main">'+esc(label)+'</div><strong>'+money(val)+'</strong></div>';
 const delta=(label,current,previous)=>comparisonAvailable?line(label+' · anterior',previous)+line(label+' · variação',current-previous):'';
 const comp=totals.comp,detail=rows=>listCards(rows,r=>item(r.description,'<p>'+esc(r.report_date)+' · '+esc(r.category_name||entryTypes[r.kind]||'')+' · '+money(BigInt(r.origin==='cash'?r.cash_cents:r.origin==='due'?r.remaining_cents:r.planned_cents))+'</p>'+
 (r.entry_id?action('real-entry-detail','Ver lançamento','btn','notebook',r.entry_id):'')),'Sem lançamentos');
 const dreRows=rows=>{const income=rows.filter(r=>r.kind==='income'),expenses=rows.filter(r=>r.kind==='expense');const p=sum(income,'planned_cents')-sum(expenses,'planned_cents'),e=sum(income,'principal_cents')-sum(expenses,'principal_cents');
 return line('Receitas previstas',sum(income,'planned_cents'))+line('Receitas liquidadas (principal)',sum(income,'principal_cents'))+line('Despesas previstas',sum(expenses,'planned_cents'))+line('Despesas liquidadas (principal)',sum(expenses,'principal_cents'))+line('Resultado previsto',p)+line('Resultado liquidado',e);};
 const result=(rows,key)=>sum(rows.filter(r=>r.kind==='income'),key)-sum(rows.filter(r=>r.kind==='expense'),key);
 const renderCategory=(node,total)=>{
   const planned=sum(node.rows,'planned_cents'),paid=sum(node.rows,'principal_cents'),previous=sum(node.prior,'planned_cents'),previousPaid=sum(node.prior,'principal_cents');
   const percent=total>0n?planned*1000n/total:0n;
   return '<details><summary>'+esc(node.name)+' · '+money(planned)+'</summary><p>Participação: '+(Number(percent)/10).toLocaleString('pt-BR')+'%</p><progress max="1000" value="'+percent+'" aria-label="Participação na despesa"></progress>'+
     line('Principal liquidado',paid)+delta('Previsto',planned,previous)+delta('Liquidado',paid,previousPaid)+
     (node.direct.length?'<h4>Lançamentos diretos</h4>'+detail(node.direct):'')+node.children.map(c=>renderCategory(c,total)).join('')+'</details>';
 };
 let body='';
 if(mode==='dre'){
  body=card('DRE gerencial', '<p>Competência dos lançamentos; principal liquidado até o momento da consulta. Transferências e saldo inicial excluídos. Não é demonstração contábil certificada.</p>'+dreRows(comp)+delta('Resultado previsto',result(comp,'planned_cents'),result(prior.comp,'planned_cents'))+delta('Resultado liquidado',result(comp,'principal_cents'),result(prior.comp,'principal_cents'))+
  group(comp,r=>r.report_date.slice(0,7)).map(([month,rows])=>'<details><summary>'+esc(month)+'</summary>'+dreRows(rows)+group(rows,r=>r.bucket||'Sem classificação').map(([bucket,rs])=>'<details><summary>'+esc(buckets[bucket]||bucket)+'</summary>'+dreRows(rs)+detail(rs)+'</details>').join('')+'</details>').join(''));
 }else if(mode==='expenses'){
  const rows=comp.filter(r=>r.kind==='expense'),total=sum(rows,'planned_cents');
  body=card('Gastos por categoria',line('Total previsto',total)+line('Principal liquidado',sum(rows,'principal_cents'))+
  delta('Total previsto',total,sum(prior.comp.filter(r=>r.kind==='expense'),'planned_cents'))+
  delta('Principal liquidado',sum(rows,'principal_cents'),sum(prior.comp.filter(r=>r.kind==='expense'),'principal_cents'))+
  reportCategoryTree(rows,prior.comp.filter(r=>r.kind==='expense'),categories,versions,to).map(n=>renderCategory(n,total)).join(''));
 }else if(mode==='cash'){
  const grain=f.grain||'month',key=r=>{if(grain==='day')return r.report_date;if(grain==='week'){const dt=new Date(r.report_date+'T00:00:00Z');dt.setUTCDate(dt.getUTCDate()-((dt.getUTCDay()+6)%7));return dt.toISOString().slice(0,10);}return r.report_date.slice(0,7);};
  body=card('Fluxo de caixa', '<p>Saldo por contas autorizadas; estornos têm sinal inverso. Transferência interna compensa quando ambas as contas fazem parte do filtro. Categoria, responsável e situação não filtram o saldo.</p>'+
  line('Saldo inicial',totals.opening)+line('Aberturas no período',totals.base)+line('Entradas efetivas',totals.inc)+line('Saídas efetivas',totals.exp)+line('Transferências líquidas',totals.transfer)+line('Saldo final efetivo',totals.closing)+delta('Fluxo líquido',totals.inc-totals.exp+totals.transfer,prior.inc-prior.exp+prior.transfer)+
  line('Projeção simples (pendências materializadas)',totals.closing+totals.receivable-totals.payable)+'<p class="muted">Hipótese: liquidação integral das receitas/despesas em aberto no período; não inclui transferências previstas nem projeções virtuais.</p>'+
  group(totals.cash,key).map(([date,rows])=>'<details><summary>'+esc(date)+' · '+money(sum(rows,'cash_cents'))+'</summary>'+detail(rows)+'</details>').join(''));
 }else{
  body=card('Contas a pagar',line('Principal em aberto',totals.payable)+detail(totals.due.filter(r=>r.kind==='expense')))+card('Contas a receber',line('Principal em aberto',totals.receivable)+detail(totals.due.filter(r=>r.kind==='income')))+action('real-page','Abrir calendário','btn','calendar','calendar');
 }
 return card('Relatórios financeiros',periodForm+(comparisonAvailable?'<p class="muted">Comparação: '+esc(d.previousPeriod.replace('|',' a '))+' · mesmas contas e filtros. Valores por competência refletem liquidações até a consulta.</p>':'<p class="muted">Período anterior indisponível.</p>')+buttons+'<details><summary>Filtros</summary>'+filters+'</details>')+body;
}

function connectedView(view,d,w,account,snapshot,theme){
  if(view==='home')return dashboard(d,w);
  if(view==='more')return moreView(w);
  if(view==='series')return recurringView(d,account);
  if(view==='calendar')return calendarView(d,account);
  if(view==='statement'){
    const a=(d.financial||[]).find(x=>x.id===account);
    return card('Extrato por conta',listCards(d.financial,x=>item(x.name,action('real-statement',x.id===account?'Atualizar extrato':'Ver extrato','btn','wallet',x.id)),'Nenhuma conta autorizada'))+
      (a?card(a.name,'<p>Valores efetivos, saldo acumulado por data. Previsões não aparecem no extrato.</p>'+listCards(d.statement,r=>item(r.description,'<p>'+esc(r.effective_date)+' · '+esc(({opening:'Abertura',settle:'Liquidação',reverse:'Estorno'})[r.action]||r.action)+'</p><p>Movimento: '+esc(centsLabel(r.delta_cents))+' · Saldo: '+esc(centsLabel(r.balance_cents))+'</p>'+(r.entry_id?action('real-entry-detail','Ver lançamento','btn','notebook',r.entry_id):'')),'Nenhum movimento')):'');
  }
  if(view==='reports')return reportView(d,account);
  if(view==='summary'){
    if(d.scopeChanged)return scopeChangedNotice();
    const m=d.summary;
    const period='<form class="fields" data-month-filter="true"><label class="field">Mês<input type="month" required name="month" value="'+esc(account||'')+'"></label>'+submit('Consultar mês')+'</form>';
    return card('Central de relatórios',action('real-page','DRE, despesas, fluxo de caixa e contas a pagar/receber','btn primary','chart','reports'))+card('Resumo mensal',period+(m&&Number(m.accounts_count)>0?
      '<p>Contas autorizadas: '+esc(m.accounts_count)+'</p><p>Saldo inicial: '+esc(centsLabel(m.opening_cents))+'</p><p>Receitas efetivas: '+esc(centsLabel(m.income_cents))+'</p><p>Despesas efetivas: '+esc(centsLabel(m.expense_cents))+'</p><p>Transferências líquidas: '+esc(centsLabel(m.transfer_cents))+'</p><p>Aberturas de contas no mês: '+esc(centsLabel(m.opening_changes_cents))+'</p><p><strong>Saldo final: '+esc(centsLabel(m.closing_cents))+'</strong></p><p>Valores efetivos por data de liquidação/estorno; transferências só compensam quando as duas contas estão autorizadas.</p>'+
      cashChart(m)+'<h3>Totais por competência</h3><p>Receitas: '+esc(centsLabel(m.expected_income_cents))+' · Despesas: '+esc(centsLabel(m.expected_expense_cents))+'</p><p>Valores integrais dos lançamentos, inclusive liquidados; cancelados excluídos. Não somados ao caixa.</p>':empty('Sem dados autorizados','Consulte um mês com contas financeiras autorizadas.')));
  }
  if(view==='entries'){
    const entries=d.entries||[], f=d.filters||{}, accounts=d.financial||[], versions=d.versions||[];
    const name=id=>accounts.find(a=>a.id===id)?.name||'Conta restrita';
    const category=id=>versions.find(v=>v.id===id)?.name||'—';
    const filtered=filterEntries(entries,f);
    const chosen=entries.find(x=>x.id===account);
    const label=e=>entryTypes[e.kind]+' · '+centsLabel(e.amount_cents)+' · '+statusLabel(e);
    if(chosen){
      const e=chosen, a=e.amounts, events=d.events||[];
      const can=e.can_write&&!e.partial&&a&&e.status!=='canceled';
      const history=e.partial?'':card('Histórico de liquidações',listCards(events,v=>item(({settle:'Liquidação',reverse:'Estorno',cancel:'Cancelamento'})[v.action]||v.action,
        '<p>'+esc(v.effective_date)+' · Principal '+esc(centsLabel(v.principal_cents))+' · Caixa '+esc(centsLabel(v.cash_cents))+'</p><p>Juros '+esc(centsLabel(v.interest_cents))+' · Desconto '+esc(centsLabel(v.discount_cents))+'</p><p>'+esc(v.reason)+'</p>'+
        (v.reversed?'<p>Estornado</p>':'')+(can&&v.action==='settle'&&!v.reversed?'<details><summary>Estornar este registro</summary>'+eventForm(e,'reverse',v)+'</details>':'')),'Nenhuma liquidação'));
      const collaboration=e.partial?'':card('Comentários',listCards(d.comments,c=>item(c.author,'<small>'+esc(c.created_at)+'</small><p>'+esc(c.body)+'</p>'),'Nenhum comentário')+
        (d.canComment?financeForm('finance.entry.comment',hidden('entry',e.id)+hidden('id',crypto.randomUUID())+field('Comentário','body','text',254),'Adicionar comentário'):''))+
        card('Histórico de alterações',auditCards(d.history));
      return card(e.description,'<p>'+esc(label(e))+'</p><p>Competência: '+esc(e.competence)+' · Vencimento: '+esc(e.due_date)+'</p>'+
        (e.source_id?'<p>Origem: '+esc(name(e.source_id))+'</p>':'')+(e.destination_id?'<p>Destino: '+esc(name(e.destination_id))+'</p>':'')+
        '<p>Categoria: '+esc(category(e.category_version_id))+'</p><p>'+esc(e.note)+'</p>'+
        (a?'<p>Realizado: '+esc(centsLabel(a.settled_cents))+' · Pendente: '+esc(centsLabel(a.remaining_cents))+'</p><p>Caixa efetivo: '+esc(centsLabel(a.cash_cents))+'</p>':'<p>Dados financeiros não sincronizados. Atualize antes de operar.</p>')+
        (e.partial?'<p>Contraparte não autorizada.</p>':'<p>Revisão '+esc(String(e.revision))+'</p>')+
        (can&&!a.has_history&&e.status==='planned'?'<details><summary>Editar previsão</summary>'+entryForm(e.kind,d,e)+'</details>':'')+
        (can&&a.remaining_cents>0?'<details><summary>Liquidar total ou parcial</summary><p>Principal reduz o pendente; juros e descontos ajustam apenas o caixa. Não executa pagamento bancário.</p>'+eventForm(e,'settle')+'</details>':'')+
        (can&&a.settled_cents===0?'<details><summary>Cancelar previsão</summary>'+eventForm(e,'cancel')+'</details>':'')+action('real-entry-back','Voltar à lista','btn'))+history+collaboration;
    }
    const filter='<form class="fields" data-entry-filter="true">'+optionalSelect('Tipo','kind',Object.entries(entryTypes),f.kind)+
      optionalSelect('Data de referência','base',[['competence','Competência'],['due','Vencimento'],['created','Cadastro'],['payment','Última liquidação/estorno']],f.base)+
      '<label class="field">De<input type="date" name="from" value="'+esc(f.from||'')+'"></label><label class="field">Até<input type="date" name="to" value="'+esc(f.to||'')+'"></label>'+
      optionalSelect('Conta','account',accounts.map(a=>[a.id,a.name]),f.account)+optionalSelect('Categoria','category',versions.map(v=>[v.id,v.name+' · '+v.valid_from]),f.category)+
      optionalSelect('Situação','status',[['overdue','Vencido'],['planned','Previsto'],['partial','Parcial'],['paid','Liquidado'],['canceled','Cancelado']],f.status)+optField('Valor mínimo (R$)','min',f.min||'',25)+optField('Valor máximo (R$)','max',f.max||'',25)+optionalSelect('Ordenação','sort',[['competence','Competência (recente)'],['due','Vencimento'],['amount','Maior valor']],f.sort)+optField('Buscar descrição','query',f.query||'')+submit('Aplicar filtros')+action('real-entry-clear','Limpar filtros','btn')+'</form>';
    const totals=Object.keys(entryTypes).map(k=>{const n=filtered.filter(e=>e.kind===k).reduce((a,e)=>a+BigInt(e.amount_cents),0n);return esc(entryTypes[k])+': '+esc(n<=9007199254740991n?centsLabel(Number(n)):'Total acima do limite');}).join(' · ');
    return card('Lançamentos',action('real-page','Recorrências','btn','calendar','series')+action('real-page','Calendário','btn','calendar','calendar')+'<p class="muted">Previsões não alteram saldo. Somente liquidações e estornos registrados alteram o caixa; não executam operações bancárias.</p><p>'+totals+'</p><details'+(Object.values(f).some(Boolean)?' open':'')+'><summary>Filtros</summary>'+filter+'</details>'+
      (filtered.length?filtered.map(e=>visualRow(e,e.competence+' · '+(e.source_id?name(e.source_id):name(e.destination_id)))).join(''):empty('Nenhum lançamento','Nenhum registro autorizado foi encontrado.')))+
      ((d.writable||[]).length?card('Novo lançamento',Object.keys(entryTypes).filter(k=>k!=='transfer'||d.writable.length>1).map(k=>'<details><summary>'+entryTypes[k]+'</summary>'+entryForm(k,d)+'</details>').join('')):'');
  }
  if(view==='finance'){
    const admin=['owner','admin'].includes(w.role), members=(d.members||[]).filter(m=>m.member_status==='active');
    let body=card('Contas financeiras', action('real-page','Extrato','btn','wallet','statement')+'<p class="muted">Saldo atual registrado a partir da abertura e das liquidações/estornos efetivos. Cartões não são dinheiro disponível.</p>'+
      ((d.financial||[]).length?'<div class="account-grid">'+d.financial.map(a=>'<div class="card account-card"><div class="tile-icon info">'+icon('wallet')+'</div><strong>'+esc(a.name)+'</strong><small>'+esc(accountKinds[a.kind]||a.kind)+' · '+esc(a.archived_at?'Arquivada':'Ativa')+'</small><strong class="number">'+esc(a.kind==='credit_card'?'Obrigação do cartão — faturas indisponíveis':centsLabel((d.balances||[]).find(b=>b.account_id===a.id)?.balance_cents))+'</strong>'+action('real-finance-account','Detalhes','btn','wallet',a.id)+'</div>').join('')+'</div>':empty('Nenhuma conta','Nenhum registro autorizado foi encontrado.')));
    if(admin&&members.length)body+=card('Cadastrar conta ou cartão',financeForm('finance.account.create',
      field('Nome','name')+selectField('Titular','holder',members.map(m=>[m.member_id,memberLabel(m)]))+
      selectField('Tipo','kind',Object.entries(accountKinds))+field('Saldo de abertura em reais (cartão: 0)','cents')+
      field('Data-base','date','date')+optField('Instituição','institution','',100)+optField('Observação','note')+
      '<p class="muted">Somente para cartão: informe os dias de fechamento e vencimento (1 a 31) e, opcionalmente, o limite.</p>'+
      optField('Dia de fechamento','closing','',2)+optField('Dia de vencimento','due','',2)+optField('Limite em reais','limit','',24),'Criar conta'));
    const a=(d.financial||[]).find(x=>x.id===account);
    if(a&&d.effective?.can_read===true){
      const cc=(d.cards||[]).find(x=>x.account_id===a.id);
      body+=card(a.name,'<p>'+esc(a.institution||'Sem instituição')+' · '+esc(a.opening_date)+'</p>'+
       '<p>'+esc(a.note||'')+'</p>'+ (cc?'<p>Fechamento: dia '+esc(cc.closing_day)+' · Vencimento: dia '+esc(cc.due_day)+'</p><p>Limite: '+esc(cc.credit_limit_cents===null?'Não informado':centsLabel(cc.credit_limit_cents))+'</p>':'<p>Saldo de abertura: '+esc(centsLabel(a.opening_cents))+'</p><p>Saldo realizado: '+esc(centsLabel((d.balances||[]).find(b=>b.account_id===a.id)?.balance_cents))+'</p>')+
       action('real-account','Consultar permissões','btn','shield',a.id)+
       (d.effective.is_holder===true?financeForm('finance.account.update',hidden('account',a.id)+hidden('revision',a.revision)+
        '<label class="field"><span class="label">Nome</span><input name="name" required maxlength="100" value="'+esc(a.name)+'"></label>'+
        optField('Instituição','institution',a.institution,100)+optField('Observação','note',a.note)+stateField('Arquivar conta','archived',Boolean(a.archived_at)),'Salvar metadados'):'' )+
       (cc&&d.effective.is_holder===true&&!a.archived_at?financeForm('finance.card.update',hidden('account',a.id)+hidden('revision',a.revision)+
        '<p class="muted">Configuração para ciclos futuros. Não altera datas de faturas existentes.</p>'+
        numberField('Dia de fechamento','closing',cc.closing_day,1,31)+numberField('Dia de vencimento','due',cc.due_day,1,31)+optField('Limite em reais (opcional)','limit',decimalCents(cc.credit_limit_cents),24),'Salvar configuração do cartão'):''));
    }
    return body;
  }
  if(view==='categories'){
    const admin=['owner','admin'].includes(w.role), versions=d.versions||[], cats=d.categories||[];
    let body=card('Categorias e vigências',listCards(cats,c=>{
      const history=versions.filter(v=>v.category_id===c.id).sort((a,b)=>b.valid_from.localeCompare(a.valid_from)), latest=history.find(v=>v.valid_until===null);
      if(!latest)return '';
      return item(latest.name,'<small>'+esc(c.direction==='income'?'Receita':'Despesa')+' · '+esc(latest.enabled?'Última versão habilitada':'Última versão desabilitada')+'</small>'+
        history.map(v=>'<p>'+esc(v.name)+' · '+esc(v.valid_from)+' até '+esc(v.valid_until||'sem término')+' (fim exclusivo) · '+esc(buckets[v.dre_bucket]||v.dre_bucket)+' · '+esc(v.enabled?'Habilitada':'Desabilitada')+'</p>').join('')+
        (admin?financeForm('finance.category.version',hidden('category',c.id)+hidden('previous',latest.id)+field('Nome da nova versão','name')+optField('Descrição','description',latest.description)+bucketField()+field('Início da nova vigência','date','date')+stateField('Habilitar nova versão','enabled'),'Criar versão'):''));
    }));
    if(admin)body+=card('Nova categoria',financeForm('finance.category.create',field('Nome','name')+
      selectField('Tipo','direction',[['income','Receita'],['expense','Despesa']])+
      '<label class="field"><span class="label">Categoria pai (opcional)</span><select name="parent"><option value="">Nenhuma</option>'+cats.map(c=>{const v=versions.find(v=>v.category_id===c.id&&v.valid_until===null);return v?'<option value="'+esc(c.id)+'">'+esc(v.name)+'</option>':'';}).join('')+'</select></label>'+
      optField('Descrição','description')+bucketField()+field('Início da vigência','date','date'),'Criar categoria'));
    return body;
  }

  if(view==='members'){
    const admin=['owner','admin'].includes(w.role);
    if(!admin)return '';
    return card('Membros',listCards(d.members,m=>{
      const active=m.member_status==='active', manageable=active&&m.member_role!=='owner'&&(w.role==='owner'||m.member_role==='member');
      return item(memberLabel(m),'<small>'+esc(active?'Ativo':'Revogado')+'</small>'+
        (manageable&&w.role==='owner'?changeForm('member_role',hidden('subject',m.member_id)+hidden('role',m.member_role==='admin'?'member':'admin'),m.member_role==='admin'?'Rebaixar para membro':'Promover a administrador'):'')+
        (manageable?changeForm('member_revoke',hidden('subject',m.member_id),'Revogar membro'):''));
    }))+card('Convidar membro',form('real-invite',field('E-mail do convidado','email','email',254),'Criar convite')+'<p class="muted">O convite cria um acesso de membro comum; promoção e permissões são operações separadas.</p>')+
    card('Convites pendentes',listCards(d.invites,i=>item(i.invited_email,'<small>Expira em '+esc(expiry(i.expires_at))+'</small>'+action('real-cancel','Cancelar convite','btn','',i.invite_id))));
  }
  if(view==='groups'){
    if(!['owner','admin'].includes(w.role))return '';
    const members=(d.members||[]).filter(m=>m.member_status==='active');
    return card('Criar grupo',changeForm('group_create',field('Nome do grupo','name'),'Criar grupo'))+
      card('Grupos', '<p class="notice info">Alterar estado ou membros invalida concessões herdadas até o titular aprovar a nova revisão.</p>'+listCards(d.groups,g=>{
        const links=(d.associations||[]).filter(x=>x.group_id===g.id&&x.active===true);
        return item(g.name,'<small>'+esc(g.active?'Ativo':'Inativo')+' · Revisão '+esc(g.membership_revision)+'</small>'+
          changeForm('group_state',hidden('subject',g.id)+hidden('active',g.active?'false':'true'),g.active?'Inativar grupo':'Reativar grupo')+
          (g.active?links.map(x=>'<div>'+esc(members.find(m=>m.member_id===x.member_id)?.display_name||x.member_id)+changeForm('group_member',hidden('subject',g.id)+hidden('member',x.member_id)+hidden('active','false'),'Remover associação')+'</div>').join('')+
          (members.some(m=>!links.some(x=>x.member_id===m.member_id))?changeForm('group_member',hidden('subject',g.id)+hidden('active','true')+selectField('Adicionar membro','member',members.filter(m=>!links.some(x=>x.member_id===m.member_id)).map(m=>[m.member_id,memberLabel(m)])),'Associar membro'):''):''));
      }));
  }
  if(view==='access'){
    const e=d.effective;
    let body=card('Escopos autorizados', '<p class="muted">A identificação é técnica até a integração de contas na P06. Nenhum saldo está disponível.</p>'+
      listCards(d.accounts,a=>item(a.id,action('real-account',a.id===account?'Atualizar direitos':'Ver permissões','btn','shield',a.id))));
    if(!account||!e||e.can_read!==true)return body;
    const holder=e.is_holder===true;
    body+=card('Direitos efetivos', '<p>'+esc(flags(e))+'</p><p>'+esc(holder?'Titular':e.is_admin?'Leitura administrativa; escrita/comentário exigem concessão.':'Acesso concedido')+'</p>');
    for(const [kind,title,targetKey,idKey] of [['direct','Concessões individuais','targets_user','member_id'],['inherited','Concessões de grupo','targets_group','group_id']]){
      const group=kind==='inherited',targets=d[targetKey]||[],grants=d[kind]||[];
      body+=card(title,listCards(grants,r=>{
        const target=targets.find(t=>t.subject_id===r[idKey]);
        const stale=group&&holder&&(!target||String(target.group_revision)!==String(r.approved_membership_revision));
        return item(target?.display_name||r[idKey],'<small>'+esc(flags(r))+' · '+esc(r.revoked_at?'Revogada':stale?'Revisão desatualizada/inativa':'Concessão registrada')+'</small>'+
          (holder&&!r.revoked_at?changeForm(group?'revoke_group':'revoke_user',hidden('subject',r[idKey])+hidden('account',account),'Revogar concessão'):''));
      })+(holder&&targets.length?changeForm(group?'grant_group':'grant_user',hidden('account',account)+selectField(group?'Grupo e revisão atual':'Membro','target',targets.map(t=>[t.subject_id+(group?'|'+t.group_revision:''),t.display_name+(group?' · revisão '+t.group_revision:'')]))+'<p>Leitura obrigatória</p>'+checkbox('write','Permitir escrita')+checkbox('comment','Permitir comentários'),'Conceder / atualizar'):''));
    }
    return body+card('Revogação','<p>Outras concessões válidas, titularidade ou leitura administrativa podem manter acesso. Consulte novamente os direitos efetivos.</p>');
  }
  if(view==='audit')return card('Auditoria financeira',auditCards(d.history))+card('Auditoria de acesso',listCards(d.audit,r=>item(r.action,'<small>'+esc(r.occurred_at)+' · '+esc(r.subject_id)+'</small>')));
  if(view==='settings')return card('Perfil',form('real-profile-update','<label class="field"><span class="label">Nome de exibição</span><input required maxlength="100" name="name" value="'+esc(snapshot.displayName)+'"></label>','Salvar nome'))+
    card('Aparência','<div class="theme-row">'+[['system','Sistema','monitor'],['light','Claro','sun'],['dark','Escuro','moon']].map(([v,l,i])=>'<button type="button" class="btn" data-action="theme" data-value="'+v+'" aria-pressed="'+(theme===v)+'">'+icon(i)+l+'</button>').join('')+'</div><p class="muted">Tema salvo neste dispositivo; nenhuma credencial é armazenada no WebView.</p>')+
    card('Sobre e privacidade','<p>GestaMax · desenvolvimento conectado. Moeda BRL, sem dados financeiros simulados ou envio de notificações neste incremento.</p>');
  return empty('Tela indisponível','Selecione uma opção do menu.');
}
