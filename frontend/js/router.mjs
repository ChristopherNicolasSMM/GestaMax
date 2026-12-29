// Hash routing funciona com servidor estático e não depende de rewrite no backend.
export const roots = [
  {path:'/home',label:'Início',icon:'home'},
  {path:'/entries',label:'Movimentos',icon:'arrows'},
  {path:'/accounts',label:'Contas',icon:'wallet'},
  {path:'/reports',label:'Relatórios',icon:'chart'},
  {path:'/more',label:'Mais',icon:'menu'}
];
const publicRoutes=new Set(['/start','/auth/login','/auth/register','/auth/recovery']);
const sessionRoutes=new Set(['/workspaces','/workspaces/edit']);
const appRoutes=new Set(['/home','/entries','/accounts','/reports','/more','/profile','/alerts','/inbox','/preview','/reports/cashflow','/reports/categories','/reports/dre']);
export const routeInfo = raw => {
  const path=(raw||'').replace(/^#/,'').split('?')[0]||'/start';
  if(publicRoutes.has(path)) return {path,kind:'public'};
  if(sessionRoutes.has(path)) return {path,kind:'session'};
  if(appRoutes.has(path)) return {path,kind:'app'};
  const match=path.match(/^\/(entries|accounts)\/([a-z0-9-]+)$/);
  if(match) return {path,kind:'app',detail:match[1],id:match[2]};
  return {path,kind:'unknown'};
};
export function guardRoute(raw, state){
  const route=routeInfo(raw);
  if(!state.session && route.kind!=='public') return routeInfo('/start');
  if(state.session && route.kind==='public') return routeInfo(state.workspace?'/home':'/workspaces');
  if(state.session && !state.workspace && ['app','unknown'].includes(route.kind)) return routeInfo('/workspaces');
  return route;
}
export function activeRoot(path){
  if(path.startsWith('/entries')) return '/entries';
  if(path.startsWith('/accounts')) return '/accounts';
  if(path.startsWith('/reports')) return '/reports';
  if(['/more','/profile','/alerts','/inbox','/preview'].includes(path)) return '/more';
  return path;
}
