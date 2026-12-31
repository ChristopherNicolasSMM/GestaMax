import {esc} from './ui.mjs';
import {createNativeClient} from './native.mjs';
import {createRealController,realPage,recurrencePreview,installmentSplit,centsFromDecimal} from './real.mjs';

const app=document.querySelector('#app'),live=document.querySelector('#live-region');
const media=matchMedia('(prefers-color-scheme: dark)');
let preference='system';
try { preference=localStorage.getItem('gestamax.theme')||'system'; } catch { /* A preferência também funciona sem armazenamento. */ }

let lastView='';
const native=createNativeClient(globalThis.GestaMaxNative);
let nativeTheme=null;
let nativeInfo=null;
const real=createRealController(native,render);
// Sem bridge, nenhuma sessão ou dado financeiro local é simulado.
async function discoverNative(){
  if(!native.available)return;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const info=await native.request('app.info');
      if(info.platform==='android'&&info.mode==='connected'&&info.bridgeVersion===1&&typeof info.version==='string'){
        nativeInfo=info;nativeTheme=null;
        real.leave();real.enter(info.authConfigured===true);
        render();
      }
      return;
    }catch{ /* Tenta novamente se o documento local ainda não havia sido confirmado. */ }
  }
}
window.addEventListener('load',discoverNative,{once:true});
function applyTheme(){
  const theme=preference==='system'?(media.matches?'dark':'light'):preference==='dark'?'dark':'light';
  document.documentElement.dataset.theme=theme;
  document.querySelector('meta[name="theme-color"]').content=theme==='dark'?'#101c25':'#115e59';
  if(native.available&&nativeTheme!==theme){nativeTheme=theme;native.request('appearance.set',{theme}).catch(()=>{});}
}
function render(){
  applyTheme();
  if(!real.get().active){real.enter(nativeInfo?.authConfigured===true);return;}
  const state=real.get(),view=state.snapshot.state+'|'+state.selected+'|'+state.view+'|'+state.account;
  const focused=document.activeElement?.closest('[data-action]');
  const prev=focused?[focused.dataset.action,focused.dataset.value]:null;
  app.innerHTML=realPage({...state,theme:preference});
  if(lastView!==view){lastView=view;document.querySelector('#main-content')?.focus({preventScroll:true});window.scrollTo(0,0);}
  else if(prev){[...app.querySelectorAll('[data-action]')].find(el=>el.dataset.action===prev[0]&&el.dataset.value===prev[1])?.focus({preventScroll:true});}
  document.title='GestaMax · desenvolvimento conectado';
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
app.addEventListener('input',event=>{
  const form=event.target.closest('form[data-real-finance]');
  const preview=form?.querySelector('[data-series-preview]');
  if(!preview)return;
  try{
    const values=Object.fromEntries(new FormData(form));
    const dates=recurrencePreview(values);
    preview.textContent='Prévia de até seis competências e vencimentos: '+dates.map(x=>x.competence+' → '+x.due).join(' · ');
    if(values.operation==='finance.installment.create'&&values.cents){
      const split=installmentSplit(centsFromDecimal(values.cents),values.endCount);
      const money=n=>'R$ '+(n/100n).toString()+','+(n%100n).toString().padStart(2,'0');
      preview.textContent+=' · '+(split.extra?split.extra+' parcela(s) de '+money(BigInt(split.base)+1n)+' e ':'')+(split.count-split.extra)+' parcela(s) de '+money(BigInt(split.base));
    }
  }catch{preview.textContent='Revise a frequência e as datas de início e término.';}
});
app.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');
  if(!el)return;
  const value=el.dataset.value;
  switch(el.dataset.action){
    case 'real-open':real.open();break;
    case 'real-refresh':real.refresh();break;
    case 'real-logout':real.logout();break;
    case 'real-select':real.select(value);real.page('home');break;
    case 'real-back':real.back();break;
    case 'real-page':real.page(value);break;
    case 'real-account':real.page('access',value);break;
    case 'real-mutation-retry':real.retryMutation();break;
    case 'real-mutation-discard':real.discardMutation();real.refresh();break;
    case 'real-report-mode':real.reportFilter({mode:value});break;
    case 'real-calendar-day':real.calendarFilter({day:value});break;
    case 'real-calendar-mode':real.calendarFilter({mode:value});break;
    case 'real-calendar-new':real.calendarNew(value);break;
    case 'real-series-detail':real.page('series',value);break;
    case 'real-entry-detail':real.page('entries',value);break;
    case 'real-entry-back':real.page('entries');break;
    case 'real-entry-clear':real.entryFilter({});break;
    case 'real-statement':real.page('statement',value);break;
    case 'real-finance-account':real.page('finance',value);break;
    case 'real-cancel':confirmAccess('Cancelar este convite?',()=>real.cancel(value));break;
    case 'real-accept':real.accept(value);break;
    case 'theme':if(['light','dark','system'].includes(value)){preference=value;try{localStorage.setItem('gestamax.theme',preference);}catch{}render();announce('Tema atualizado.');}break;
    case 'retry':render();break;
  }
});
app.addEventListener('submit',event=>{
  event.preventDefault();
  const form=event.target;
  if(!form.checkValidity())return;
  const values=Object.fromEntries(new FormData(form));
  if(form.dataset.reportPeriod){real.page('reports',values.from+'|'+values.to);return;}
  if(form.dataset.reportFilter){real.reportFilter(values);return;}
  if(form.dataset.calendarMonth){real.page('calendar',values.month);return;}
  if(form.dataset.calendarFilter){real.calendarFilter(values);return;}
  if(form.dataset.monthFilter){real.page('summary',values.month);return;}
  if(form.dataset.entryFilter){real.entryFilter(values);return;}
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

});
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();document.querySelector('#main-content')?.focus();});
window.addEventListener('hashchange',render);
window.addEventListener('gestamax-auth-return',()=>{if(nativeInfo?.authConfigured){real.invalidate();real.refresh();}});
document.addEventListener('visibilitychange',()=>{
  if(nativeInfo?.authConfigured){
    if(document.hidden)real.invalidate();else real.refresh();
  }
});
media.addEventListener?.('change',()=>{if(preference==='system')applyTheme();});
render();
