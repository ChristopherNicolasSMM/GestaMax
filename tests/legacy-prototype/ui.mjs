import {money, typeLabel, status, statusLabel, dateLabel, monthLabel} from './model.mjs';
import {roots, activeRoot} from './router.mjs';
const paths={
  home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  arrows:'<path d="M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4"/>',
  wallet:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 9 4 5l13-2 1 3m-2 7h5"/><circle cx="16" cy="13" r=".6"/>',
  chart:'<path d="M3 3v18h18M8 16v-5m5 5V6m5 10v-8"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 22v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2"/>',
  building:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1m-6 4h1m4 0h1m-4 6v-3"/>',
  folder:'<path d="M3 5h7l2 2h9v13H3z"/>',
  bell:'<path d="M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10m-8 13h4"/>',
  inbox:'<path d="M5 3h14l3 11v6H2v-6zm-3 11h6l2 3h4l2-3h6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>', down:'<path d="m6 9 6 6 6-6"/>', left:'<path d="m15 18-6-6 6-6"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="m3 3 18 18M10 5c6-1 10 3 12 7a18 18 0 0 1-4 4M6 6a21 21 0 0 0-4 6c3 5 8 8 13 6"/>',
  income:'<path d="M17 7 7 17M7 7v10h10"/>',expense:'<path d="M7 17 17 7M7 7h10v10"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  shield:'<path d="m12 3 8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6z"/><path d="m8 12 3 3 5-6"/>',
  trend:'<path d="m3 17 6-6 4 4 8-9m-6 0h6v6"/>',
  banknote:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.1M18 12h.1"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11z"/>',
  monitor:'<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  notebook:'<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M8 8h9m-9 4h9m-9 4h6M3 7h4m-4 5h4m-4 5h4"/>',
  tags:'<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>',
  rule:'<path d="M5 4v16m14-16v16M2 8h6m10 8h4m-14-4h8m-4-4v8"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.1"/>',
  logout:'<path d="M11 4H4v16h7m4-12 4 4-4 4m-7-4h11"/>',
  filter:'<path d="M3 5h18M6 12h12m-8 7h4"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  error:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.1"/>'
};
export function icon(name){return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.info)+'</svg>';}
export function esc(value){return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
export const href = path => '#'+path;
export const link=(path,label,cls='btn',ico='')=>'<a class="'+cls+'" href="'+esc(href(path))+'">'+(ico?icon(ico):'')+esc(label)+'</a>';
export const action=(name,label,cls='btn',ico='',value='')=>'<button type="button" class="'+cls+'" data-action="'+esc(name)+'" data-value="'+esc(value)+'">'+(ico?icon(ico):'')+esc(label)+'</button>';
export const iconButton=(name,label,ico,value='')=>'<button type="button" class="icon-btn" data-action="'+esc(name)+'" data-value="'+esc(value)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+icon(ico)+'</button>';
export const brand=()=>'<div class="brand"><img src="./assets/mark.svg" alt="" width="40" height="40"><span>GestaMax</span></div>';
export const demoNotice=()=>'<div class="notice" role="note">'+icon('info')+'<span><strong>Demonstração P01.</strong> Todos os dados são fictícios. Sem conexão bancária ou armazenamento de movimentações reais.</span></div>';
export const amount=(n,hidden=false)=>hidden?'••••••':money(n);
export const badge=(statusValue)=>'<span class="badge '+esc(statusValue)+'">'+esc(statusLabel(statusValue))+'</span>';
export const back=(to,label='Voltar')=>link(to,label,'back-link','left');
export function nav(path){return roots.map(r=>'<a href="'+href(r.path)+'" class="nav-link" '+(activeRoot(path)===r.path?'aria-current="page"':'')+'>'+icon(r.icon)+'<span>'+esc(r.label)+'</span></a>').join('');}
export function pageTitle(title,sub='',extra=''){return '<div class="page-title"><div><h1>'+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+extra+'</div>';}
export function period(month){return '<div class="period" aria-label="Selecionar período">'+iconButton('month','Mês anterior','left','-1')+'<span class="period-value" aria-live="polite">'+esc(monthLabel(month))+'</span>'+iconButton('month','Próximo mês','chevron','1')+'</div>';}
export function empty(title,text,actionHtml=''){return '<div class="empty">'+icon('folder')+'<h2>'+esc(title)+'</h2><p>'+esc(text)+'</p>'+actionHtml+'</div>';}
export function entryRow(e,accounts,hidden=false){
  const map=new Map(accounts.map(a=>[a.id,a.name]));
  const account=e.type==='transfer'?[map.get(e.from),map.get(e.to)].join(' → '):map.get(e.from||e.to)||'Conta de demonstração';
  const cls=e.type==='income'?'positive':e.type==='expense'?'negative':'info';
  return '<li class="list-item"><a class="row-link entry-link" href="#/entries/'+esc(e.id)+'"><span class="tile-icon '+cls+'">'+icon(e.type==='transfer'?'arrows':e.type)+'</span><span class="item-main"><span class="item-name">'+esc(e.title)+'</span><span class="item-meta">'+esc(e.category)+' · '+esc(dateLabel(e.due))+'</span><span class="item-meta">'+esc(account)+'</span></span><span class="item-value"><strong class="'+cls+' number">'+(hidden?'':e.type==='income'?'+ ':e.type==='expense'?'− ':'')+esc(amount(e.amount,hidden))+'</strong>'+badge(status(e))+'</span></a></li>';
}
export function metric(label,n,ico,cls,hidden,sub=''){return '<div class="card metric"><span class="metric-icon '+(cls?cls+'-icon':'')+'">'+icon(ico)+'</span><span class="label">'+esc(label)+'</span><span class="number '+esc(cls||'')+'">'+esc(amount(n,hidden))+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';}
export function flowChart(data,hidden){
  if(hidden)return empty('Valores ocultos','Exiba os valores no cartão de saldo para consultar o gráfico.');
  const max=Math.max(1,...data.flatMap(x=>[x.income,x.expense]));
  const y=n=>150-(n/max)*118;
  const bars=data.map((d,i)=>{
    const x=72+i*122;const h=n=>Math.max(0,150-y(n));
    return '<g><title>'+esc(monthLabel(d.month))+': receitas '+esc(money(d.income))+', despesas '+esc(money(d.expense))+'</title><rect x="'+x+'" y="'+y(d.income)+'" width="31" height="'+h(d.income)+'" rx="4" fill="var(--positive)"/><rect x="'+(x+36)+'" y="'+y(d.expense)+'" width="31" height="'+h(d.expense)+'" rx="4" fill="var(--negative)"/><text x="'+(x+33)+'" y="172" text-anchor="middle" fill="currentColor" font-size="11">'+esc(monthLabel(d.month).split(' ')[0].slice(0,3))+'</text></g>';
  }).join('');
  const accessible=data.map(d=>monthLabel(d.month)+': receita '+money(d.income)+', despesa '+money(d.expense)).join('; ');
  return '<div class="chart"><div class="legend"><span><i></i>Receitas</span><span><i class="out"></i>Despesas</span></div><svg viewBox="0 0 450 184" role="img" aria-label="'+esc(accessible)+'"><path d="M60 32h365M60 91h365M60 150h365" stroke="var(--line)" stroke-dasharray="3 4"/><text x="55" y="35" font-size="10" fill="currentColor" text-anchor="end">'+esc(Math.round(max/100).toLocaleString('pt-BR'))+'</text><text x="55" y="94" font-size="10" fill="currentColor" text-anchor="end">'+esc(Math.round(max/200).toLocaleString('pt-BR'))+'</text><text x="55" y="153" font-size="10" fill="currentColor" text-anchor="end">0</text>'+bars+'</svg><span class="chart-note">Em R$ · caixa realizado · valores simulados</span></div>';
}
