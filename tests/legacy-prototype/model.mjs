import { fixtures, DEMO_TODAY } from './fixtures.mjs';
const currency = new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'});
export const money = cents => currency.format(cents / 100);
export const typeLabel = type => ({income:'Receita',expense:'Despesa',transfer:'Transferência'})[type] ?? 'Desconhecido';
export const status = (entry, today=DEMO_TODAY) => entry.paid ? 'paid' : entry.due < today ? 'overdue' : 'pending';
export const statusLabel = value => ({paid:'Pago',overdue:'Vencido',pending:'Pendente'})[value] ?? 'Desconhecido';
export const dateLabel = value => value ? value.split('-').reverse().join('/') : 'Não informado';
export function monthLabel(month) {
  const [year,m] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,m-1,1)));
}
export function shiftMonth(month, amount) {
  const [year,m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(year,m-1+amount,1));
  return d.toISOString().slice(0,7);
}
export function workspaceAccounts(id, data=fixtures) {return data.accounts.filter(a=>a.workspace===id);}
export function workspaceEntries(id, data=fixtures) {return data.entries.filter(e=>e.workspace===id);}
export function balance(account, data=fixtures) {
  return workspaceEntries(account.workspace,data).filter(e=>e.paid).reduce((value,e)=>value+(e.to===account.id?e.amount:0)-(e.from===account.id?e.amount:0),account.opening);
}
export function filterEntries(id, filters={}, data=fixtures) {
  const q=(filters.query??'').trim().toLocaleLowerCase('pt-BR');
  const accountNames=new Map(workspaceAccounts(id,data).map(a=>[a.id,a.name]));
  return workspaceEntries(id,data).filter(e=>{
    const date=filters.reference==='paid'?e.paid:e.due;
    return (!filters.month || date?.startsWith(filters.month)) &&
      (!filters.type || filters.type==='all' || e.type===filters.type) &&
      (!filters.status || filters.status==='all' || status(e)===filters.status ||
        (filters.status==='open' && !e.paid)) &&
      (!filters.account || filters.account==='all' || e.from===filters.account || e.to===filters.account) &&
      (!q || [e.title,e.category,accountNames.get(e.from),accountNames.get(e.to)].join(' ').toLocaleLowerCase('pt-BR').includes(q));
  }).sort((a,b)=>b.due.localeCompare(a.due)||a.id.localeCompare(b.id));
}
export function summary(id,month,data=fixtures) {
  const scoped=workspaceEntries(id,data);
  const realized=scoped.filter(e=>e.paid?.startsWith(month));
  const planned=scoped.filter(e=>e.due.startsWith(month)&&!e.paid);
  const sum=(items,type)=>items.filter(e=>e.type===type).reduce((n,e)=>n+e.amount,0);
  const income=sum(realized,'income'), expense=sum(realized,'expense');
  const dueIn=sum(planned,'income'), dueOut=sum(planned,'expense');
  const current=workspaceAccounts(id,data).reduce((n,a)=>n+balance(a,data),0);
  return {current,income,expense,result:income-expense,dueIn,dueOut,overdue:sum(planned.filter(e=>status(e)==='overdue'),'expense'),transfer:sum(realized,'transfer')};
}
export function monthlyChart(id, month, data=fixtures) {
  return [-2,-1,0].map(n=>{const key=shiftMonth(month,n);const s=summary(id,key,data);return {month:key,income:s.income,expense:s.expense};});
}
