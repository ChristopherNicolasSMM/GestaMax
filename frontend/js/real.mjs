// Modo conectado separado do protótipo; não importa fixtures/model/store demo.
import {esc,brand,action,icon,link,empty} from './ui.mjs';
const types={personal:'Pessoal',family:'Familiar',business:'Empresarial',other:'Outro'};
const roles={owner:'Proprietário',admin:'Administrador',member:'Membro'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validName=x=>typeof x==='string'&&x.trim().length>=1&&x.length<=100;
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
  REJECTED:'A operação foi recusada. Revise os dados.',BRIDGE_TIMEOUT:'A operação demorou. Atualize antes de tentar novamente.',
  SECURE_STORAGE_ERROR:'Não foi possível acessar o armazenamento seguro. Tente novamente.',
  SESSION_EXISTS:'Já existe uma sessão. Atualize para continuar.',INVALID_EMAIL:'Informe um e-mail válido.',
  INVALID_PARAMS:'Verifique os dados informados.',BRIDGE_UNAVAILABLE:'O acesso conectado está disponível no Android.'
};
export function createRealController(native,update){
  let active=false, generation=0, snapshot=cleanState('idle'), selected=null, busy=false, message='';
  const notify=()=>update();
  const clear=state=>{snapshot=cleanState(state);selected=null;};
  const apply=(raw,preferred)=>{snapshot=sanitizeSnapshot(raw);selected=snapshot.workspaces.some(w=>w.id===preferred)?preferred:null;};
  function begin(){const epoch=++generation;busy=true;clear('loading');message='';notify();return epoch;}
  function fail(err){clear('error');message=errors[err?.message]||'Não foi possível concluir a operação.';}
  async function run(task,preferred=null){
    if(!active||busy)return;
    const epoch=begin();
    try{
      const result=await task();
      if(!active||epoch!==generation)return;
      apply(result.snapshot, result.preferred??preferred);
      message=result.message||'';
    }catch(err){if(active&&epoch===generation)fail(err);}
    finally{if(active&&epoch===generation){busy=false;notify();}}
  }
  const request=(method,params={})=>native.request(method,params);
  return {
    get:()=>({active,snapshot,selected,busy,message}),
    enter(configured){
      if(active)return;
      active=true;message='';selected=null;busy=false;clear(configured?'idle':'unavailable');notify();
      if(configured)this.refresh();
    },
    leave(){active=false;generation++;busy=false;message='';clear('idle');},
    invalidate(){if(active){generation++;busy=false;clear('loading');message='';notify();}},
    refresh(){return run(async()=>({snapshot:await request('auth.snapshot')}),selected);},
    open(){return run(async()=>{await request('auth.open');return {snapshot:{state:'signedOut'}};});},
    logout(){return run(async()=>{
      const result=await request('auth.logout');
      return {snapshot:{state:'signedOut'},message:result.remoteRevoked===true?'Sessão encerrada.':'Sessão local encerrada. Não foi possível confirmar a revogação remota.'};
    });},
    select(id){if(!busy&&snapshot.workspaces.some(w=>w.id===id)){selected=id;message='';notify();}},
    back(){selected=null;message='';notify();},
    profile(name){return run(async()=>{await request('profile.create',{name});return {snapshot:await request('auth.snapshot'),message:'Perfil criado.'};});},
    create(name,kind){return run(async()=>{const r=await request('workspace.create',{name,kind});return {snapshot:await request('auth.snapshot'),preferred:r.id,message:'Ambiente criado.'};});},
    accept(invite){return run(async()=>{const r=await request('invite.accept',{invite});return {snapshot:await request('auth.snapshot'),preferred:r.id,message:'Convite aceito.'};});},
    invite(email){const workspace=selected;return run(async()=>{await request('invite.create',{workspace,email});return {snapshot:await request('auth.snapshot'),preferred:workspace,message:'Convite disponibilizado na caixa de entrada do destinatário.'};},workspace);}
  };
}
const card=(title,body)=>'<section class="card"><h2>'+esc(title)+'</h2>'+body+'</section>';
function field(label,name,type='text',max=100){return '<label class="field"><span class="label">'+esc(label)+'</span><input required name="'+name+'" type="'+type+'" maxlength="'+max+'" autocomplete="off"></label>';}
const submit=label=>'<button class="btn primary" type="submit">'+esc(label)+'</button>';
function form(id,fields,label){return '<form class="fields" id="'+id+'">'+fields+submit(label)+'</form>';}
function expiry(x){const date=new Date(x);return Number.isNaN(date.getTime())?'Validade no servidor':date.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});}
export function realPage({snapshot,selected,busy,message}){
  const header='<header class="card-head">'+brand()+'<span class="badge demo">Desenvolvimento conectado</span></header>';
  let body='';
  if(snapshot.state==='loading'||busy)body=card('Conectando','<p role="status">Aguarde a resposta do ambiente de desenvolvimento.</p>');
  else if(snapshot.state==='unavailable')body=card('Acesso conectado indisponível','<p>Este build não possui configuração de acesso ao Supabase. A demonstração continua disponível.</p>');
  else if(snapshot.state==='error')body=card('Não foi possível carregar',action('real-refresh','Tentar novamente','btn primary')+action('real-logout','Encerrar sessão local','btn'));
  else if(snapshot.state==='signedOut'||snapshot.state==='idle')body=card('Entrar na GestaMax','<p>Cadastro, login e recuperação usam uma tela segura do Android.</p>'+action('real-open','Acessar conta','btn primary')+action('real-refresh','Atualizar sessão','btn ghost'));
  else if(snapshot.state==='profileRequired')body=card('Complete seu perfil',form('real-profile',field('Nome de exibição','name'),'Criar perfil')+action('real-logout','Sair','btn ghost'));
  else if(snapshot.state==='ready'){
    const w=snapshot.workspaces.find(x=>x.id===selected);
    if(w){
      body=card(w.name,'<p class="muted">'+esc(types[w.kind])+' · '+esc(roles[w.role])+'</p>'+action('real-back','Trocar ambiente','btn')+action('real-refresh','Atualizar','btn ghost'))+
        card('Visão financeira',empty('Módulos financeiros em desenvolvimento','Não há valores fictícios nem saldos presumidos neste ambiente. Contas e movimentos serão integrados nas próximas etapas.'))+
        (['owner','admin'].includes(w.role)?card('Convidar membro',form('real-invite',field('E-mail do convidado','email','email',254),'Criar convite')):'');
    }else{
      body=card('Seus ambientes','<p>Olá, '+esc(snapshot.displayName)+'. Selecione um ambiente autorizado.</p>'+
        (snapshot.workspaces.length?'<div class="fields">'+snapshot.workspaces.map(w=>action('real-select',w.name+' · '+roles[w.role],'btn','folder',w.id)).join('')+'</div>':empty('Nenhum ambiente','Crie um ambiente ou aceite um convite.')))+
        card('Criar ambiente',form('real-workspace',field('Nome','name')+'<label class="field"><span class="label">Tipo</span><select name="kind">'+Object.entries(types).map(([v,l])=>'<option value="'+v+'">'+l+'</option>').join('')+'</select></label>','Criar ambiente'))+
        card('Meus convites',snapshot.invites.length?'<div class="fields">'+snapshot.invites.map(i=>'<div class="card"><strong>'+esc(i.name)+'</strong><small>Expira em '+esc(expiry(i.expires))+'</small>'+action('real-accept','Aceitar convite','btn primary','check',i.id)+'</div>').join('')+'</div>':empty('Sem convites','Novos convites aparecerão aqui.'))+
        action('real-refresh','Atualizar','btn');
    }
    body+=action('real-logout','Sair da conta','btn ghost','logout');
  }
  return '<main id="main-content" class="auth-layout real-layout" tabindex="-1"><section class="auth-panel">'+header+
    (message?'<div class="notice info" role="status">'+icon('info')+esc(message)+'</div>':'')+body+
    (!busy?link('/start','Voltar à demonstração','btn ghost'):'')+'</section></main>';
}
