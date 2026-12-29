import { fixtures, DEMO_TODAY } from './fixtures.mjs';
import { money, typeLabel, status, statusLabel, dateLabel, monthLabel, workspaceAccounts, workspaceEntries, filterEntries, balance, summary, monthlyChart } from './model.mjs';
import {icon,esc,link,action,iconButton,brand,demoNotice,amount,badge,back,nav,pageTitle,period,empty,entryRow,metric,flowChart} from './ui.mjs';
const card=(title,body,extra='')=>'<section class="card"><div class="card-head"><h2>'+esc(title)+'</h2>'+extra+'</div>'+body+'</section>';
const notice=msg=>'<div class="notice info">'+icon('info')+'<span>'+esc(msg)+'</span></div>';
const aNames=(accounts,e)=>[e.from,e.to].filter(Boolean).map(id=>accounts.find(a=>a.id===id)?.name||'—').join(' → ');
const options=(items,selected)=>items.map(([val,label])=>'<option value="'+esc(val)+'"'+(val===selected?' selected':'')+'>'+esc(label)+'</option>').join('');
const themeButtons=state=>'<div class="theme-row">'+[['light','Claro','sun'],['dark','Escuro','moon'],['system','Sistema','monitor']].map(([v,l,i])=>'<button class="btn" type="button" data-action="theme" data-value="'+v+'" aria-pressed="'+(state.theme===v)+'">'+icon(i)+esc(l)+'</button>').join('')+'</div>';
const workspaces=state=>[...fixtures.workspaces,...state.customWorkspaces];
function authFrame(body,state){
  return '<main id="main-content" class="auth-layout" tabindex="-1"><section class="auth-visual">'+brand()+'<h2>Finanças organizadas.<br>Decisões compartilhadas.</h2><p>Contas, planejamento e colaboração em um único lugar.</p><ul><li>'+icon('wallet')+' Contas e movimentos</li><li>'+icon('calendar')+' Planejamento financeiro</li><li>'+icon('shield')+' Ambientes independentes</li></ul><span class="badge demo">Protótipo P01 • Ambiente fictício</span></section><section class="auth-panel">'+brand()+body+'<section class="card"><h2>Aparência</h2>'+themeButtons(state)+'</section></section></main>';
}
export function publicPage(route,state){
  const start='/start', login='/auth/login';
  let content='';
  if(route.path===start)content='<section class="card"><span class="badge demo">P01 • Demonstração</span><h1>Seu próximo passo financeiro.</h1><p class="muted">Explore a navegação inicial da GestaMax, sem criar uma conta real.</p>'+demoNotice()+'<div class="auth-actions">'+link(login,'Acessar demonstração','btn primary','chevron')+link('/auth/register','Conhecer o cadastro','btn')+'</div></section>';
  else if(route.path===login)content='<section class="card">'+back(start)+'<h1>Entrar</h1><p class="muted">Use o perfil fictício para conhecer o aplicativo. Não informe senhas ou e-mails reais.</p><div class="field"><label class="label">Perfil de demonstração</label><strong>Usuário demo</strong></div>'+action('login','Entrar como usuário demo','btn primary','chevron')+'<div class="auth-links">'+link('/auth/recovery','Recuperar acesso (prévia)','btn ghost')+link('/auth/register','Cadastro (prévia)','btn ghost')+'</div>'+notice('A autenticação real será integrada na P04.')+'</section>';
  else if(route.path==='/auth/register')content='<section class="card">'+back(login)+'<h1>Criar conta</h1><p class="muted">Prévia do fluxo: nome, e-mail, senha, aceite de privacidade e confirmação de e-mail serão disponibilizados com o Supabase Auth.</p>'+notice('Não coletamos credenciais e não enviamos e-mails nesta etapa.')+action('login','Continuar com perfil fictício','btn primary','chevron')+'</section>';
  else content='<section class="card">'+back(login)+'<h1>Recuperar acesso</h1><p class="muted">O fluxo futuro enviará um link pelo serviço de autenticação. Nenhum e-mail é enviado pela demonstração.</p>'+link(login,'Voltar ao login','btn primary')+'</section>';
  if(route.path===start&&state.nativeInfo?.platform==='android')content+=card('Acesso conectado',action('real-start','GestaMax-dev','btn primary','shield')+'<p class="muted">Conta real de desenvolvimento, separada da demonstração.</p>');
  return authFrame(content,state);
}
export function workspacePage(route,state){
  const list=workspaces(state);
  let body;
  if(route.path==='/workspaces/edit'){
    body='<section class="card">'+back('/workspaces')+'<h1>Novo ambiente</h1><p class="muted">Crie um ambiente fictício temporário. Ele será descartado ao sair ou recarregar.</p><form id="workspace-form" class="fields"><label class="field"><span class="label">Nome do ambiente</span><input name="name" required maxlength="60" placeholder="Ex.: Planejamento de teste" autocomplete="off"></label><label class="field"><span class="label">Tipo</span><select name="type">'+options(['Pessoal','Familiar','Empresarial','Outro'].map(s=>[s,s]),'Familiar')+'</select></label><button class="btn primary" type="submit">Criar ambiente demo</button></form></section>';
  }else {
    body='<section class="card"><h1>Escolher ambiente</h1><p class="muted">Todos os tipos compartilham os mesmos módulos, com dados fictícios separados.</p>'+list.map(w=>'<button type="button" class="workspace-card" data-action="workspace" data-value="'+esc(w.id)+'" aria-pressed="'+(state.workspace===w.id)+'"><span class="tile-icon">'+icon(w.icon)+'</span><span class="item-main"><span class="item-name">'+esc(w.name)+'</span><span class="item-meta">'+esc(w.type)+' · Demonstração</span></span>'+icon('chevron')+'</button>').join('')+link('/workspaces/edit','Criar ambiente demo','btn','plus')+(state.workspace?link('/home','Voltar ao ambiente','btn ghost','left'):'')+action('logout','Sair da demonstração','btn ghost','logout')+'</section>';
  }
  return authFrame(body,state);
}
export function dashboard(state){
  const id=state.workspace, m=state.month,s=summary(id,m),acc=workspaceAccounts(id),hidden=state.hidden;
  const recent=filterEntries(id,{month:m}).slice(0,5),due=filterEntries(id,{month:m,status:'open'}).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3);
  return pageTitle('Visão geral','Acompanhe seus compromissos e o caixa de demonstração.',period(m))+
  '<div class="top-grid"><section class="card hero"><div class="card-head"><span class="hero-label">Saldo atual registrado · '+esc(dateLabel(DEMO_TODAY))+'</span>'+iconButton('hide',hidden?'Mostrar valores':'Ocultar valores',hidden?'eyeoff':'eye')+'</div><strong class="hero-value number">'+esc(amount(s.current,hidden))+'</strong><small>Valores simulados · todos os movimentos liquidados até a data fictícia</small><div class="hero-footer"><div><small>Receitas realizadas no mês</small><br><strong>'+esc(amount(s.income,hidden))+'</strong></div><div><small>Despesas realizadas no mês</small><br><strong>'+esc(amount(s.expense,hidden))+'</strong></div></div></section><div class="metric-grid">'+metric('Resultado de caixa',s.result,'chart',s.result>=0?'positive':'negative',hidden,'Receitas − despesas')+metric('A receber',s.dueIn,'income','positive',hidden,'Pendente neste mês')+metric('A pagar',s.dueOut,'clock','',hidden,'Pendente neste mês')+metric('Vencidos',s.overdue,'error','negative',hidden,'Na data fictícia')+'</div></div>'+
  '<div class="dashboard-grid">'+card('Evolução financeira',flowChart(monthlyChart(id,m),hidden),link('/reports/cashflow','Fluxo de caixa','btn ghost'))+card('Próximos compromissos',due.length?'<ul class="list">'+due.map(e=>entryRow(e,acc,hidden)).join('')+'</ul>':empty('Nenhum compromisso','Não há pendências no período.'),link('/entries','Ver movimentos','btn ghost'))+'</div>'+
  '<div class="dashboard-grid">'+card('Movimentos do mês',recent.length?'<ul class="list">'+recent.map(e=>entryRow(e,acc,hidden)).join('')+'</ul>':empty('Sem movimentações','Escolha outro mês ou ambiente.'),link('/entries','Ver todas','btn ghost'))+card('Contas',acc.length?'<ul class="list">'+acc.map(a=>'<li class="list-item"><a class="row-link" href="#/accounts/'+esc(a.id)+'"><span class="tile-icon">'+icon(a.icon)+'</span><span class="item-main"><span class="item-name">'+esc(a.name)+'</span><span class="item-meta">'+esc(a.kind)+'</span></span><strong class="number">'+esc(amount(balance(a),hidden))+'</strong></a></li>').join('')+'</ul>':empty('Sem contas','Este ambiente de demonstração está vazio.'),link('/accounts','Ver contas','btn ghost'))+'</div>';
}
export function movements(state){
  const list=filterEntries(state.workspace,{...state.filters,month:state.month}),acc=workspaceAccounts(state.workspace),f=state.filters;
  return pageTitle('Movimentos','Consulte lançamentos fictícios por conta, tipo e situação.',period(state.month))+
  '<section class="card"><form id="filter-form" class="fields"><div class="filter-bar"><label class="field"><span class="label">Buscar</span><input name="query" value="'+esc(f.query)+'" placeholder="Descrição, conta ou categoria" autocomplete="off"></label><label class="field"><span class="label">Tipo</span><select name="type">'+options([['all','Todos'],['income','Receita'],['expense','Despesa'],['transfer','Transferência']],f.type)+'</select></label><label class="field"><span class="label">Situação</span><select name="status">'+options([['all','Todas'],['paid','Pago'],['open','Não pago'],['overdue','Vencido'],['pending','Pendente']],f.status)+'</select></label></div><div class="filter-bar"><label class="field"><span class="label">Conta</span><select name="account">'+options([['all','Todas'],...acc.map(a=>[a.id,a.name])],f.account)+'</select></label><label class="field"><span class="label">Data de referência</span><select name="reference">'+options([['due','Vencimento'],['paid','Pagamento']],f.reference)+'</select></label><div class="form-actions"><button class="btn primary" type="submit">'+icon('filter')+' Aplicar</button>'+action('clear-filters','Limpar','btn ghost')+'</div></div></form></section>'+
  card(list.length+' lançamento(s)',list.length?'<ul class="list">'+list.map(e=>entryRow(e,acc,state.hidden)).join('')+'</ul>':empty('Nenhum lançamento encontrado','Modifique os filtros para consultar outros registros.',action('clear-filters','Limpar filtros')),link('/preview?module=lançamento','Novo lançamento (prévia)','btn','plus'));
}
export function entryDetail(route,state){
  const e=workspaceEntries(state.workspace).find(x=>x.id===route.id);
  if(!e)return back('/entries')+card('Registro indisponível',empty('Não encontrado neste ambiente','Selecione uma movimentação de demonstração válida.',link('/entries','Ver movimentos')));
  return back('/entries')+pageTitle(e.title,typeLabel(e.type)+' · Registro fictício',badge(status(e)))+
    '<section class="card page-stack"><span class="label">Valor previsto</span><strong class="number detail-amount">'+esc(amount(e.amount,state.hidden))+'</strong><dl class="detail-grid">'+[['Conta(s)',aNames(workspaceAccounts(state.workspace),e)],['Categoria',e.category],['Vencimento',dateLabel(e.due)],['Pagamento',dateLabel(e.paid)],['Valor realizado',amount(e.paid?e.amount:0,state.hidden)],['Valor pendente',amount(e.paid?0:e.amount,state.hidden)],['Origem','Fixture sintética P01']].map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+notice('Cadastro, liquidação, comentários e auditoria serão desenvolvidos na P07–P09. Este detalhe é somente leitura.')+'</section>';
}
export function accountsPage(state){
  const acc=workspaceAccounts(state.workspace),total=acc.reduce((n,a)=>n+balance(a),0);
  return pageTitle('Contas','Saldos fictícios registrados no ambiente selecionado.',link('/preview?module=conta','Nova conta (prévia)','btn primary','plus'))+
  '<section class="card hero"><div class="card-head"><span class="hero-label">Saldo consolidado em '+esc(dateLabel(DEMO_TODAY))+'</span>'+iconButton('hide',state.hidden?'Mostrar valores':'Ocultar valores',state.hidden?'eyeoff':'eye')+'</div><strong class="hero-value">'+esc(amount(total,state.hidden))+'</strong><small>'+acc.length+' conta(s) de demonstração · sem integração bancária</small></section>'+
  (acc.length?'<div class="account-grid">'+acc.map(a=>'<a class="card account-card" href="#/accounts/'+esc(a.id)+'"><span class="tile-icon">'+icon(a.icon)+'</span><span><h2>'+esc(a.name)+'</h2><small>'+esc(a.kind)+'</small></span><strong class="number">'+esc(amount(balance(a),state.hidden))+'</strong><span class="label">Ver extrato '+icon('chevron')+'</span></a>').join('')+'</div>':card('Nenhuma conta',empty('Ambiente vazio','O cadastro persistente de contas será implementado na P06.')));
}
export function accountDetail(route,state){
  const acc=workspaceAccounts(state.workspace),a=acc.find(x=>x.id===route.id);
  if(!a)return back('/accounts')+card('Conta indisponível',empty('Não encontrado neste ambiente','Selecione uma conta de demonstração válida.',link('/accounts','Ver contas')));
  const list=filterEntries(state.workspace,{month:state.month,account:a.id});
  return back('/accounts')+pageTitle(a.name,a.kind,period(state.month))+
    '<section class="card hero"><div class="card-head"><span class="hero-label">Saldo demonstrativo atual</span>'+iconButton('hide',state.hidden?'Mostrar valores':'Ocultar valores',state.hidden?'eyeoff':'eye')+'</div><strong class="hero-value">'+esc(amount(balance(a),state.hidden))+'</strong><small>Saldo de abertura fictício: '+esc(amount(a.opening,state.hidden))+'</small></section>'+
    card('Movimentos desta conta',list.length?'<ul class="list">'+list.map(e=>entryRow(e,acc,state.hidden)).join('')+'</ul>':empty('Nenhum movimento','Não há registros no mês selecionado.'));
}
const reportItems=[['/reports/cashflow','Fluxo de caixa','Receitas e despesas realizadas e pendentes','chart'],['/reports/categories','Gastos por categoria','Participação das despesas pagas','tags'],['/reports/dre','DRE gerencial','Escopo da futura visão por competência','notebook'],['/preview?module=contas-a-pagar','Contas a pagar e receber','Funcionalidade planejada P13','clock'],['/preview?module=patrimônio','Patrimônio e projeções','Funcionalidade planejada P14','trend']];
export function reportsPage(route,state){
  const s=summary(state.workspace,state.month),h=state.hidden;
  if(route.path==='/reports')return pageTitle('Relatórios','Explore os conceitos e os indicadores de demonstração.',period(state.month))+
    '<div class="menu-grid">'+reportItems.map(([p,t,desc,i])=>'<a class="card row-link" href="'+esc('#'+p)+'"><span class="tile-icon">'+icon(i)+'</span><span class="item-main"><span class="item-name">'+esc(t)+'</span><span class="item-meta">'+esc(desc)+'</span></span>'+icon('chevron')+'</a>').join('')+'</div>';
  if(route.path==='/reports/dre')return back('/reports')+pageTitle('DRE gerencial','Conceito em planejamento',period(state.month))+card('Competência',notice('A DRE não está implementada. Na P13 serão definidos competência, classificação gerencial e exclusão de transferências. Não usar fluxo de caixa como substituto.'));
  if(route.path==='/reports/categories'){
    const values=new Map();for(const e of filterEntries(state.workspace,{month:state.month,reference:'paid',type:'expense',status:'paid'})){values.set(e.category,(values.get(e.category)||0)+e.amount);}
    return back('/reports')+pageTitle('Gastos por categoria','Despesas pagas no período · demonstração de caixa',period(state.month))+card('Distribuição',values.size?'<ul class="list">'+[...values].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<li class="list-item"><span class="tile-icon negative">'+icon('tags')+'</span><span class="item-main"><strong>'+esc(k)+'</strong><small>'+(h?'Percentual oculto':(v/s.expense*100).toLocaleString('pt-BR',{maximumFractionDigits:1})+'% das despesas pagas')+'</small></span><strong>'+esc(amount(v,h))+'</strong></li>').join('')+'</ul>':empty('Sem despesas pagas','Altere o período.'));
  }
  return back('/reports')+pageTitle('Fluxo de caixa','Demonstração de receitas e despesas liquidadas',period(state.month))+'<div class="metric-grid">'+metric('Receitas',s.income,'income','positive',h)+metric('Despesas',s.expense,'expense','negative',h)+metric('Resultado',s.result,'chart','',h)+metric('Transferências internas',s.transfer,'arrows','',h)+'</div>'+card('Evolução',flowChart(monthlyChart(state.workspace,state.month),h))+card('Previsões em separado','<div class="detail-grid"><div><span class="label">A receber</span><strong>'+esc(amount(s.dueIn,h))+'</strong></div><div><span class="label">A pagar</span><strong>'+esc(amount(s.dueOut,h))+'</strong></div></div>');
}
const groups=[
 ['Planejamento',[['Recorrências','calendar','recorrências'],['Parcelamentos','clock','parcelamentos'],['Calendário','calendar','calendário']]],
 ['Organização',[['Categorias','tags','categorias'],['Atas e assuntos','notebook','atas']]],
 ['Automações',[['A categorizar','inbox','/inbox'],['Regras DE-PARA','rule','regras-de-para'],['Fontes de captura','bell','fontes-de-captura']]],
 ['Administração',[['Ambientes','folder','/workspaces'],['Usuários e convites','users','usuários'],['Grupos e permissões','shield','permissões'],['Auditoria','notebook','auditoria']]],
 ['Configurações',[['Meu perfil e aparência','user','/profile'],['Notificações','bell','/alerts']]]
];
export function morePage(state){
  return pageTitle('Mais','Planejamento, organização e configurações.')+'<div class="menu-grid">'+groups.map(([group,items])=>card(group,items.map(([label,i,p])=>'<a class="row-link" href="#'+esc(p.startsWith('/')?p:'/preview?module='+encodeURIComponent(p))+'"><span class="tile-icon">'+icon(i)+'</span><span class="item-main"><span class="item-name">'+esc(label)+'</span><span class="item-meta">'+(p.startsWith('/')?'Demonstração':'Planejado')+'</span></span>'+icon('chevron')+'</a>').join(''))).join('')+'</div>'+action('logout','Sair da demonstração','btn','logout');
}
export function profilePage(state){
  return back('/more')+pageTitle('Meu perfil','Perfil local de demonstração')+
  card('Identidade','<div class="row-link"><span class="tile-icon">'+icon('user')+'</span><span class="item-main"><strong>Usuário demo</strong><small>Nenhuma conta real vinculada</small></span></div>')+
  card('Execução','<p>'+esc(state.nativeInfo?'Android · '+state.nativeInfo.version+' · bridge v1 (demo)':'Demonstração local · bridge não confirmada')+'</p>')+
  card('Aparência',themeButtons(state))+
  card('Sessão',notice('A sessão é local e descartada ao recarregar. Apenas a preferência de tema pode ser mantida neste navegador.')+'<div class="form-actions">'+action('logout','Sair da demonstração','btn','logout')+'</div>');
}
export function alertsPage(){
  return back('/home')+pageTitle('Notificações','Prévia da central de avisos')+card('Nenhuma notificação real',empty('Alertas ainda não conectados','Os avisos configuráveis serão implementados na P21. Nenhuma permissão de notificação é solicitada.'));
}
export function inboxPage(state){
  const candidates=fixtures.inbox.filter(e=>e.workspace===state.workspace);
  return back('/more')+pageTitle('A categorizar','Exemplos fictícios, sem captura de notificações')+
    card('Fila de demonstração',(candidates.length?'<ul class="list">'+candidates.map(e=>'<li class="list-item"><span class="tile-icon warning">'+icon('inbox')+'</span><span class="item-main"><strong>'+esc(e.title)+'</strong><small>'+esc(e.reason)+'</small></span><strong>'+esc(amount(e.amount,state.hidden))+'</strong></li>').join('')+'</ul>':empty('Fila vazia','Não há candidatos fictícios neste ambiente.'))+notice('Captura, aprovação e conciliação serão implementadas na P17–P20. Nenhum candidato altera o saldo.'));
}
export function previewPage(raw){
  const query=raw.split('?')[1]||'',m=new URLSearchParams(query).get('module')||'funcionalidade';
  const names={'lançamento':'Cadastro de lançamento','conta':'Cadastro de conta','recorrências':'Recorrências','parcelamentos':'Parcelamentos','calendário':'Calendário','categorias':'Categorias','atas':'Atas de decisões','regras-de-para':'Regras DE-PARA','fontes-de-captura':'Fontes de captura','usuários':'Usuários e convites','permissões':'Grupos e permissões','auditoria':'Auditoria','contas-a-pagar':'Contas a pagar/receber','patrimônio':'Patrimônio e projeções'};
  const title=Object.hasOwn(names,m)?names[m]:'Funcionalidade futura';
  return back('/more')+pageTitle(title,'Módulo planejado')+card('Ainda não implementado',empty('Esta área está prevista no roadmap.','O protótipo apresenta a navegação sem simular gravação, autenticação ou pagamentos reais.',link('/home','Voltar ao início','btn primary')));
}
export function shell(route,state,body){
  const w=workspaces(state).find(x=>x.id===state.workspace);
  return '<div class="app-shell"><aside class="sidebar" aria-label="Menu principal">'+brand()+'<nav class="side-nav" aria-label="Navegação principal">'+nav(route.path)+'</nav><div class="sidebar-foot">'+link('/preview?module=lançamento','Novo lançamento','btn primary','plus')+link('/profile','Perfil e aparência','btn','user')+'<small>GestaMax · P01<br>Demonstração local</small></div></aside><div class="shell-body"><header class="topbar"><a href="#/workspaces" class="workspace-link" aria-label="Trocar ambiente financeiro"><img class="brand-mobile" src="./assets/mark.svg" alt=""><span class="tile-icon desktop-icon">'+icon(w?.icon||'folder')+'</span><span class="workspace-title"><small>Ambiente financeiro</small><strong>'+esc(w?.name||'Demonstração')+'</strong></span>'+icon('down')+'</a><div class="topbar-actions"><a href="#/inbox" class="icon-btn" aria-label="Lançamentos a categorizar" title="A categorizar">'+icon('inbox')+'</a><a href="#/alerts" class="icon-btn" aria-label="Notificações" title="Notificações">'+icon('bell')+'</a><a href="#/profile" class="icon-btn profile-action" aria-label="Meu perfil" title="Meu perfil">'+icon('user')+'</a></div></header><main id="main-content" class="content" tabindex="-1">'+demoNotice()+body+'</main></div><nav class="bottom-nav" aria-label="Menu inferior">'+nav(route.path)+'</nav></div>';
}
