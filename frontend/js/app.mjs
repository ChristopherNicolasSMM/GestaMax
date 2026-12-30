import {createStore,resolvedTheme} from './store.mjs';
import {guardRoute} from './router.mjs';
import {shiftMonth} from './model.mjs';
import {pageTitle,empty,link,esc} from './ui.mjs';
import * as pages from './pages.mjs';
import {createNativeClient} from './native.mjs';
import {createRealController,realPage} from './real.mjs';

const app=document.querySelector('#app'),live=document.querySelector('#live-region');
const media=matchMedia('(prefers-color-scheme: dark)');
let preference='system';
try { preference=localStorage.getItem('gestamax.theme')||'system'; } catch { /* A preferência também funciona sem armazenamento. */ }
const store=createStore(preference);
let activePath=null;
const native=createNativeClient(globalThis.GestaMaxNative);
let nativeTheme=null;
let nativeInfo=null;
const real=createRealController(native,render);
// Se o WebView não suportar o listener, a interface continua funcionando como demonstração local.
async function discoverNative(){
  if(!native.available)return;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const info=await native.request('app.info');
      if(info.platform==='android'&&info.mode==='demo'&&info.bridgeVersion===1&&typeof info.version==='string'){
        nativeInfo=info;nativeTheme=null;
        if(location.hash==='#/real'){real.leave();real.enter(info.authConfigured===true);}
        render();
      }
      return;
    }catch{ /* Tenta novamente se o documento local ainda não havia sido confirmado. */ }
  }
}
window.addEventListener('load',discoverNative,{once:true});
function applyTheme(){
  const theme=resolvedTheme(store.get().theme,media.matches);
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]').content=theme==='dark'?'#101c25':'#115e59';
  if(native.available&&nativeTheme!==theme){nativeTheme=theme;native.request('appearance.set',{theme}).catch(()=>{});}
}
function navigate(path,{replace=false}={}){
  if(location.hash==='#'+path){render();return;}
  if(replace){history.replaceState(null,'','#'+path);render();}
  else location.hash=path;
}
function render(){
  applyTheme();
  const state=store.get(),raw=location.hash||'#/start';
  if(raw==='#/real'){
    if(!real.get().active){real.enter(nativeInfo?.authConfigured===true);return;}
    app.innerHTML=realPage({...real.get(),theme:state.theme});
    if(activePath!=='/real'){activePath='/real';document.querySelector('#main-content')?.focus({preventScroll:true});window.scrollTo(0,0);}
    document.title='GestaMax · desenvolvimento conectado';
    return;
  }
  if(real.get().active)real.leave();
  const route=guardRoute(raw,state);
  if(route.path!==raw.replace(/^#/,'').split('?')[0] && route.kind!=='unknown'){history.replaceState(null,'','#'+route.path);}
  let body;
  try {
    if(route.kind==='public') body=pages.publicPage(route,{...state,nativeInfo});
    else if(route.kind==='session') body=pages.workspacePage(route,state);
    else {
      let page;
      if(route.detail==='entries')page=pages.entryDetail(route,state);
      else if(route.detail==='accounts')page=pages.accountDetail(route,state);
      else switch(route.path){
        case '/home':page=pages.dashboard(state);break;
        case '/entries':page=pages.movements(state);break;
        case '/accounts':page=pages.accountsPage(state);break;
        case '/reports':case '/reports/dre':case '/reports/categories':case '/reports/cashflow':page=pages.reportsPage(route,state);break;
        case '/more':page=pages.morePage(state);break;
        case '/profile':page=pages.profilePage({...state,nativeInfo});break;
        case '/alerts':page=pages.alertsPage();break;
        case '/inbox':page=pages.inboxPage(state);break;
        case '/preview':page=pages.previewPage(raw);break;
        default:page=pageTitle('Página não encontrada')+empty('Rota inválida','Retorne ao início da demonstração.',link('/home','Ir ao início','btn primary'));
      }
      body=pages.shell(route,state,page);
    }
  } catch(error){
    console.error('Falha na renderização do protótipo',error);
    body='<main id="main-content" class="auth-layout" tabindex="-1"><section class="card"><h1>Não foi possível abrir esta tela</h1><p>O protótipo não gravou nenhuma informação.</p><button type="button" class="btn primary" data-action="retry">Tentar novamente</button><a href="#/start">Retornar</a></section></main>';
  }
  const oldFocus=document.activeElement;
  const focusAction=oldFocus?.dataset?.action;
  const focusValue=oldFocus?.dataset?.value;
  app.innerHTML=body;
  if(activePath!==route.path){activePath=route.path;document.querySelector('#main-content')?.focus({preventScroll:true});window.scrollTo(0,0);}
  else if(focusAction){[...app.querySelectorAll('[data-action]')].find(el=>el.dataset.action===focusAction&&el.dataset.value===focusValue)?.focus({preventScroll:true});}
  const title=app.querySelector('h1')?.textContent||'Demonstração';
  document.title=title+' · GestaMax demo';
}
// Diálogo local: não depende de onJsConfirm do WebView e nunca dispara ação ao abrir.
function confirmAccess(message,callback){
  const dialog=document.createElement('dialog');
  dialog.className='card real-confirm';
  dialog.setAttribute('aria-labelledby','confirm-access-title');
  dialog.innerHTML='<h2 id="confirm-access-title">Confirmar alteração</h2><p>'+esc(message)+'</p><div class="fields"><button type="button" class="btn primary" data-confirm>Confirmar</button><button type="button" class="btn" data-cancel autofocus>Cancelar</button></div>';
  app.append(dialog);
  const close=()=>{dialog.close();dialog.remove();};
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  dialog.querySelector('[data-cancel]').addEventListener('click',close);
  dialog.querySelector('[data-confirm]').addEventListener('click',()=>{close();callback();});
  dialog.showModal();
}
function announce(message){live.textContent=''; requestAnimationFrame(()=>{live.textContent=message;});}
app.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el)return;
  const value=el.dataset.value;
  switch(el.dataset.action){
    case 'real-start':store.logout();navigate('/real',{replace:true});break;
    case 'real-open':real.open();break;
    case 'real-refresh':real.refresh();break;
    case 'real-logout':real.logout();break;
    case 'real-select':real.select(value);break;
    case 'real-back':real.back();break;
    case 'real-page':real.page(value);break;
    case 'real-account':real.page('access',value);break;
    case 'real-finance-account':real.page('finance',value);break;
    case 'real-cancel':confirmAccess('Cancelar este convite?',()=>real.cancel(value));break;
    case 'real-accept':real.accept(value);break;
    case 'login':store.login();navigate('/workspaces',{replace:true});announce('Sessão fictícia iniciada.');break;
    case 'logout':store.logout();navigate('/start',{replace:true});announce('Demonstração encerrada.');break;
    case 'workspace':if(store.setWorkspace(value)){navigate('/home',{replace:true});announce('Ambiente de demonstração selecionado.');}break;
    case 'theme':store.setTheme(value);try{localStorage.setItem('gestamax.theme',store.get().theme);}catch{}announce('Tema atualizado.');break;
    case 'hide':store.toggleHidden();announce(store.get().hidden?'Valores ocultados.':'Valores exibidos.');break;
    case 'month':store.setMonth(shiftMonth(store.get().month,Number(value)));announce('Período alterado.');break;
    case 'clear-filters':store.resetFilters();announce('Filtros removidos.');break;
    case 'retry':render();break;
  }
});
app.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  if(!form.checkValidity())return;
  const values=Object.fromEntries(new FormData(form));
  if(form.dataset.realFinance){
    const operation=values.operation;delete values.operation;
    confirmAccess('Salvar esta alteração financeira no ambiente de desenvolvimento?',()=>real.finance(operation,values));
    return;
  }
  if(form.dataset.realChange){
    const op=values.operation;delete values.operation;
    if(values.target){const [subject,revision]=values.target.split('|');values.subject=subject;if(revision)values.revision=revision;delete values.target;}
    if(op.startsWith('grant_')){values.write=values.write||'false';values.comment=values.comment||'false';}
    confirmAccess('O servidor verificará as permissões. Alterar grupos pode suspender concessões herdadas.',()=>real.change(op,values));
    return;
  }
  if(form.id==='real-profile-update'){real.updateProfile(values.name);return;}
  if(form.id==='real-profile'){real.profile(values.name);return;}
  if(form.id==='real-workspace'){real.create(values.name,values.kind);return;}
  if(form.id==='real-invite'){real.invite(values.email);return;}
  if(form.id==='workspace-form'){
    const id=store.addWorkspace(values.name,values.type); if(id){store.setWorkspace(id);navigate('/home',{replace:true});announce('Ambiente fictício criado nesta sessão.');}else announce('Verifique os dados informados.');
  } else if(form.id==='filter-form'){store.setFilters({query:values.query,type:values.type,status:values.status,account:values.account,reference:values.reference});announce('Filtros aplicados.');}
});
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.querySelector('#main-content')?.focus();});
window.addEventListener('hashchange',render);
window.addEventListener('gestamax-auth-return',()=>{if(location.hash==='#/real'&&nativeInfo?.authConfigured){real.invalidate();real.refresh();}});
document.addEventListener('visibilitychange',()=>{
  if(location.hash==='#/real'&&nativeInfo?.authConfigured){
    if(document.hidden)real.invalidate();else real.refresh();
  }
});
media.addEventListener?.('change',()=>{if(store.get().theme==='system')applyTheme();});
store.subscribe(render);
render();
