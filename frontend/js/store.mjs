import { fixtures, DEMO_MONTH } from './fixtures.mjs';
const THEMES = ['light','dark','system'];
export function resolvedTheme(preference, darkSystem=false){
  return preference==='system'?(darkSystem?'dark':'light'):preference==='dark'?'dark':'light';
}
export function createStore(initialTheme='system'){
  let state={session:false,workspace:null,theme:THEMES.includes(initialTheme)?initialTheme:'system',hidden:false,month:DEMO_MONTH,filters:{type:'all',status:'all',query:'',account:'all',reference:'due'},customWorkspaces:[],notice:''};
  const listeners=new Set();
  function update(patch){state={...state,...patch};listeners.forEach(fn=>fn(state));}
  return {
    get:()=>state,
    subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},
    login(){update({session:true,workspace:null,notice:''});},
    logout(){update({session:false,workspace:null,hidden:false,month:DEMO_MONTH,filters:{type:'all',status:'all',query:'',account:'all',reference:'due'},customWorkspaces:[],notice:''});},
    setWorkspace(id){if(!state.session||![...fixtures.workspaces,...state.customWorkspaces].some(x=>x.id===id))return false;update({workspace:id,hidden:false,month:DEMO_MONTH,filters:{type:'all',status:'all',query:'',account:'all',reference:'due'},notice:''});return true;},
    addWorkspace(name,type){if(!state.session||!name.trim()||name.trim().length>60||!['Pessoal','Familiar','Empresarial','Outro'].includes(type))return null; const id='demo-'+(state.customWorkspaces.length+1);update({customWorkspaces:[...state.customWorkspaces,{id,name:name.trim(),type,icon:'folder'}]});return id;},
    setTheme(theme){if(THEMES.includes(theme))update({theme});},
    toggleHidden(){update({hidden:!state.hidden});},
    setMonth(month){if(/^\d{4}-(0[1-9]|1[0-2])$/.test(month))update({month});},
    setFilters(patch){update({filters:{...state.filters,...patch}});},
    resetFilters(){update({filters:{type:'all',status:'all',query:'',account:'all',reference:'due'}});},
    notice(text){update({notice:text});}
  };
}
