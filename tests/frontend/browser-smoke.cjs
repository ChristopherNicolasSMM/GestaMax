/* Optional browser regression: use an installed Playwright + Chromium. */
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {createServer}=require('node:http');
const {readFile,mkdir,writeFile}=require('node:fs/promises');
const path=require('node:path');
const root=path.resolve(__dirname,'../../frontend');
const types={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const url=new URL(req.url,'http://localhost');const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep))throw Error('Invalid path');res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await readFile(file));}
 catch{res.statusCode=404;res.end('Not found');}
});
(async()=>{
 let browser;
 const captureDir=process.env.GESTAMAX_SCREENSHOTS;
 const captures=[];
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  browser=await chromium.launch({headless:true,...(process.env.GESTAMAX_CHROMIUM_EXECUTABLE?{executablePath:process.env.GESTAMAX_CHROMIUM_EXECUTABLE}:{})});
  if(captureDir)await mkdir(captureDir,{recursive:true});
  async function capture(page,viewport,screen){
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow: '+screen+' '+viewport.width);
   if(!captureDir)return;
   const name=screen+'-'+viewport.width+'x'+viewport.height+'.png';
   await page.screenshot({path:path.join(captureDir,name),fullPage:true,animations:'disabled'});
   captures.push({file:name,screen,viewport,mode:'bridge simulada'});
  }
  for(const viewport of [{width:1366,height:900},{width:390,height:844},{width:320,height:640}]){
   const page=await browser.newPage({viewport});
   const errors=[];const outside=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))outside.push(r.url());});
   const origin='http://127.0.0.1:'+server.address().port;
   await page.goto(origin);
   // Sem bridge, nenhum hash abre uma sessão ou dados fictícios.
   await page.getByRole('heading',{name:'Acesso conectado indisponível'}).waitFor();
   for(const hash of ['/home','/accounts','/start','/real','/auth/login']){
    await page.evaluate(h=>location.hash=h,hash);
    await page.getByRole('heading',{name:'Acesso conectado indisponível'}).waitFor();
    assert.equal(await page.getByText('Acessar demonstração',{exact:true}).count(),0);
    assert.equal(await page.getByText('Financeiro familiar',{exact:true}).count(),0);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   await page.close();console.log('PASS acesso sem bridge '+viewport.width+'x'+viewport.height);
   // Native bridge simulated; this only proves real-mode DOM/navigation, not physical Android.
   const connected=await browser.newPage({viewport});const realErrors=[];const realOutside=[];
   connected.on('pageerror',e=>realErrors.push(e.message));
   connected.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))realOutside.push(r.url());});
   await connected.addInitScript(()=>{
    let state='signedOut';const entries=[];const events=[];const comments=[];const id='10000000-0000-4000-8000-000000000001';
    const workspaces=[{id,name:'Ambiente sintético',kind:'family',role:'owner'}];
    window.GestaMaxNative={postMessage(raw){
     const {id:request,method,params}=JSON.parse(raw);let result={};
     if(method==='app.info')result={platform:'android',mode:'connected',bridgeVersion:1,version:'test',authConfigured:true};
     if(method==='auth.open'){state='profileRequired';result={opened:true};setTimeout(()=>window.dispatchEvent(new Event('gestamax-auth-return')),100);}
     if(method==='auth.snapshot')result=state==='ready'?{state,displayName:'Pessoa sintética',workspaces,invites:[]}:{state};
     if(method==='profile.create'){state='ready';result={created:true};}
     if(method==='workspace.create'){const id2='10000000-0000-4000-8000-000000000002';workspaces.push({id:id2,name:params.name,kind:params.kind,role:'owner'});result={id:id2};}
     if(method==='access.list'){
       const a='30000000-0000-4000-8000-000000000001';
       const member={member_id:'20000000-0000-4000-8000-000000000001',display_name:'Pessoa sintética',member_role:'owner',member_status:'active'};
       const amounts=entries.map(e=>{const settle=events.filter(x=>x.action==='settle'&&!x.reversed);const principal=settle.reduce((a,x)=>a+x.principal_cents,0);return {entry_id:e.id,revision:e.revision,settled_cents:principal,remaining_cents:e.status==='canceled'?0:e.amount_cents-principal,cash_cents:String(settle.reduce((a,x)=>a+x.cash_cents,0)),has_history:events.length>0};});
       const rootCat='40000000-0000-4000-8000-000000000003',childCat='40000000-0000-4000-8000-000000000004';
       const reportDate=(params.account||'2027-01-01').split('|')[0];
       const reportValue=reportDate==='2026-12-01'?'500':'1000';
       const categoryMeta=[{id:'40000000-0000-4000-8000-000000000002',parent_id:null,direction:'income'},{id:rootCat,parent_id:null,direction:'expense'},{id:childCat,parent_id:rootCat,direction:'expense'}];
       const reports=[{row_id:'expense',origin:'competence',report_date:reportDate,kind:'expense',entry_id:null,account_id:a,source_id:a,destination_id:null,category_id:childCat,category_name:'Mercado',bucket:'variable_expense',responsible_id:member.member_id,description:'Despesa sintética',status:'planned',planned_cents:reportValue,principal_cents:'0',cash_cents:'0',remaining_cents:reportValue}];
       const lists={entries,entry_amounts:amounts,entry_events:events,entry_comments:comments,report_rows:reports,categories:categoryMeta,calendar_events:[],
        financial_audit:entries.map(e=>({entry_id:e.id,action:'create',author:'Pessoa sintética',occurred_at:e.created_at,before_row:null,after_row:e})),
        account_statement:[{id:'opening',entry_id:null,effective_date:'2026-12-30',action:'opening',description:'Saldo de abertura',kind:'opening',delta_cents:'12345',balance_cents:'12345'}],
        month_summary:[{accounts_count:1,opening_cents:'0',closing_cents:'12345',income_cents:'0',expense_cents:'0',transfer_cents:'0',opening_changes_cents:'12345',expected_income_cents:'0',expected_expense_cents:'0'}],account_balances:[{account_id:a,balance_cents:String(12345+amounts.reduce((n,x)=>n+Number(x.cash_cents),0))}],category_versions:[{id:'40000000-0000-4000-8000-000000000001',category_id:'40000000-0000-4000-8000-000000000002',direction:'income',name:'Salário',valid_from:'2026-01-01',valid_until:null,enabled:true},{id:'40000000-0000-4000-8000-000000000005',category_id:rootCat,direction:'expense',name:'Casa',valid_from:'2026-01-01',valid_until:null,enabled:true},{id:'40000000-0000-4000-8000-000000000006',category_id:childCat,direction:'expense',name:'Mercado',valid_from:'2026-01-01',valid_until:null,enabled:true}],members:[member],financial_accounts:[{id:a,name:'Conta sintética',kind:'checking',currency_code:'BRL',opening_cents:12345,opening_date:'2026-12-30',institution:'',note:'',archived_at:null,revision:1}],effective:[{can_read:true,can_write:true,can_comment:true,is_holder:true}]};
       result={rows:lists[params.kind]||[],next:''};
     }
     if(method==='finance.entry.save'){
       entries.push({id:params.id,kind:params.kind,description:params.name,amount_cents:Number(params.cents),source_id:params.source||null,destination_id:params.destination||null,category_version_id:'40000000-0000-4000-8000-000000000001',competence:params.competence,due_date:params.due,note:params.note,status:'planned',revision:1,created_at:'2026-12-30T12:00:00Z',updated_at:'2026-12-30T12:00:00Z',partial:false,can_write:true});result={id:params.id};
     }
     if(method==='finance.entry.comment'){comments.push({id:params.id,body:params.body,author:'Pessoa sintética',created_at:'2026-12-30T12:00:00Z',can_comment:true});result={id:params.id};}
     if(method==='finance.entry.event'){
       const e=entries.find(x=>x.id===params.entry);const principal=Number(params.principal),interest=Number(params.interest),discount=Number(params.discount);
       if(params.action==='reverse')events.find(x=>x.id===params.reversal).reversed=true;
       events.push({id:params.id,action:params.action,principal_cents:principal,interest_cents:interest,discount_cents:discount,cash_cents:principal+interest-discount,effective_date:params.date,reason:params.reason,reversed:false});
       const paid=events.filter(x=>x.action==='settle'&&!x.reversed).reduce((a,x)=>a+x.principal_cents,0);
       e.status=params.action==='cancel'?'canceled':paid===e.amount_cents?'paid':paid?'partial':'planned';e.revision++;result={id:params.id};
     }
     if(method==='invite.create')result={id:'20000000-0000-4000-8000-000000000001'};
     if(method==='auth.logout'){state='signedOut';result={remoteRevoked:true};}
     setTimeout(()=>this.onmessage({data:JSON.stringify({v:1,id:request,ok:true,result})}),10);
    }};
   });
   await connected.goto(origin);
   await connected.getByRole('button',{name:'Acessar conta'}).click();
   await connected.getByRole('heading',{name:'Complete seu perfil'}).waitFor();
   await connected.locator('#real-profile input').fill('Pessoa sintética');
   await connected.getByRole('button',{name:'Criar perfil'}).click();
   await connected.getByRole('heading',{name:'Seus ambientes'}).waitFor();
   await connected.locator('#real-workspace input').fill('Novo ambiente sintético');
   await connected.getByRole('button',{name:'Criar ambiente',exact:true}).click();
   await connected.getByRole('heading',{name:'Novo ambiente sintético'}).waitFor();
   assert.equal(await connected.getByText('Saldo atual · contas ativas autorizadas',{exact:true}).count(),1);
   await capture(connected,viewport,'inicio');
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await connected.getByRole('button',{name:'Membros e convites',exact:true}).click();
   await connected.locator('#real-invite input').fill('test@example.invalid');
   await connected.getByRole('button',{name:'Criar convite'}).click();
   await connected.getByText('Convite disponibilizado na caixa de entrada do destinatário.').waitFor();
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await connected.getByRole('button',{name:'Grupos',exact:true}).click();
   await connected.getByRole('heading',{name:'Criar grupo'}).waitFor();
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await connected.getByRole('button',{name:'Permissões',exact:true}).click();
   await connected.getByRole('heading',{name:'Escopos autorizados'}).waitFor();
   await connected.getByRole('button',{name:'Contas',exact:true}).click();
   await connected.getByRole('heading',{name:'Contas financeiras'}).waitFor();
   await connected.getByRole('heading',{name:'Cadastrar conta ou cartão'}).waitFor();
   await capture(connected,viewport,'contas');
   await connected.getByRole('button',{name:'Detalhes',exact:true}).click();
   await connected.getByRole('button',{name:'Salvar metadados'}).waitFor();
   assert.ok(await connected.getByText('Saldo de abertura: R$ 123,45').count());
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await connected.getByRole('button',{name:'Categorias',exact:true}).click();
   await connected.getByRole('heading',{name:'Nova categoria'}).waitFor();
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Movimentos',exact:true}).click();
   await connected.getByRole('heading',{name:'Novo lançamento'}).waitFor();
   await connected.getByText('Receita',{exact:true}).last().click();
   const ef=connected.locator('form[data-real-finance]').first();
   await ef.locator('[name=name]').fill('Salário previsto');
   await ef.locator('[name=cents]').fill('123,45');
   await ef.locator('[name=destination]').selectOption('30000000-0000-4000-8000-000000000001');
   await ef.locator('[name=category]').selectOption('40000000-0000-4000-8000-000000000002');
   await ef.locator('[name=competence]').fill('2026-12-30');
   await ef.locator('[name=due]').fill('2026-12-30');
   await ef.getByRole('button',{name:'Registrar previsão'}).click();
   await connected.getByRole('button',{name:'Confirmar',exact:true}).click();
   await connected.getByText('Salário previsto',{exact:true}).waitFor();
   await capture(connected,viewport,'movimentos');
   await connected.getByText('Filtros',{exact:true}).click();
   await connected.locator('[data-entry-filter] [name=kind]').selectOption('expense');
   await connected.getByRole('button',{name:'Aplicar filtros'}).click();
   assert.equal(await connected.getByText('Salário previsto',{exact:true}).count(),0);
   await connected.getByRole('button',{name:'Limpar filtros'}).click();
   await connected.getByRole('button',{name:'Detalhes',exact:true}).click();
   await connected.getByText('Realizado: R$ 0,00 · Pendente: R$ 123,45').waitFor();
   await connected.getByText('Liquidar total ou parcial',{exact:true}).click();
   const payment=connected.locator('form[data-real-finance]').filter({has:connected.getByRole('button',{name:'Registrar liquidação'})});
   await payment.locator('[name=principal]').fill('50,00');
   await payment.getByRole('button',{name:'Registrar liquidação'}).click();
   await connected.getByRole('button',{name:'Confirmar',exact:true}).click();
   await connected.getByText('Realizado: R$ 50,00 · Pendente: R$ 73,45').waitFor();
   await connected.getByText('Estornar este registro',{exact:true}).click();
   const reversal=connected.locator('form[data-real-finance]').filter({has:connected.getByRole('button',{name:'Confirmar estorno'})});
   await reversal.locator('[name=reason]').fill('Teste de estorno');
   await reversal.getByRole('button',{name:'Confirmar estorno'}).click();
   await connected.getByRole('button',{name:'Confirmar',exact:true}).click();
   await connected.getByText('Realizado: R$ 0,00 · Pendente: R$ 123,45').waitFor();
   await connected.getByText('Cancelar previsão',{exact:true}).click();
   const cancel=connected.locator('form[data-real-finance]').filter({has:connected.getByRole('button',{name:'Cancelar lançamento'})});
   await cancel.locator('[name=reason]').fill('Teste de cancelamento');
   await cancel.getByRole('button',{name:'Cancelar lançamento'}).click();
   await connected.getByRole('button',{name:'Confirmar',exact:true}).click();
   await connected.getByText('Realizado: R$ 0,00 · Pendente: R$ 0,00').waitFor();
   const comment=connected.locator('form[data-real-finance]').filter({has:connected.getByRole('button',{name:'Adicionar comentário'})});
   await comment.locator('[name=body]').fill('Conferido no teste');
   await comment.getByRole('button',{name:'Adicionar comentário'}).click();
   await connected.getByRole('button',{name:'Confirmar',exact:true}).click();
   await connected.getByText('Conferido no teste',{exact:true}).waitFor();
   await connected.getByRole('heading',{name:'Histórico de alterações'}).waitFor();
   await connected.getByRole('button',{name:'Voltar à lista'}).click();
   await connected.getByRole('heading',{name:'Novo lançamento'}).waitFor();
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Contas',exact:true}).click();
   await connected.getByRole('button',{name:'Extrato',exact:true}).click();
   await connected.getByRole('button',{name:'Ver extrato'}).click();
   await connected.getByText('Movimento: R$ 123,45 · Saldo: R$ 123,45').waitFor();
   await connected.getByRole('button',{name:'Relatórios',exact:true}).click();
   await connected.getByText('Saldo final: R$ 123,45').waitFor();
   await capture(connected,viewport,'relatorios');
   await connected.getByRole('button',{name:'DRE, despesas, fluxo de caixa e contas a pagar/receber'}).click();
   await connected.getByRole('heading',{name:'Relatórios financeiros'}).waitFor();
   const rp=connected.locator('[data-report-period]');
   await rp.locator('[name=from]').fill('2027-01-01');
   await rp.locator('[name=to]').fill('2027-01-31');
   await rp.getByRole('button',{name:'Consultar período'}).click();
   await connected.getByText(/Comparação: 2026-12-01 a 2026-12-31/).waitFor();
   await connected.getByRole('button',{name:'Gastos por categoria'}).click();
   await connected.getByText('Casa · R$ 10,00',{exact:true}).click();
   await connected.getByText('Mercado · R$ 10,00',{exact:true}).click();
   await connected.getByText('Despesa sintética',{exact:true}).waitFor();
   await capture(connected,viewport,'relatorio-hierarquia');
   await connected.getByRole('button',{name:'Fluxo de caixa',exact:true}).click();
   await connected.getByText('Saldo final efetivo',{exact:true}).waitFor();
   await capture(connected,viewport,'relatorio-caixa');
   await connected.getByRole('button',{name:'Movimentos',exact:true}).click();
   await connected.getByRole('button',{name:'Calendário',exact:true}).click();
   await connected.getByRole('heading',{name:'Calendário financeiro'}).waitFor();
   await capture(connected,viewport,'calendario');
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await capture(connected,viewport,'mais');
   await connected.getByRole('button',{name:'Auditoria',exact:true}).click();
   await connected.getByRole('heading',{name:'Auditoria financeira'}).waitFor();
   await connected.getByRole('button',{name:'Mais',exact:true}).click();
   await connected.getByRole('button',{name:'Perfil e configurações'}).click();
   await connected.getByRole('heading',{name:'Aparência'}).waitFor();
   await connected.getByRole('button',{name:'Escuro',exact:true}).click();
   assert.equal(await connected.locator('html').getAttribute('data-theme'),'dark');
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Trocar ambiente'}).click();
   await connected.getByRole('heading',{name:'Seus ambientes'}).waitFor();
   await connected.getByRole('button',{name:'Sair da conta'}).click();
   await connected.getByRole('button',{name:'Acessar conta'}).waitFor();
   assert.equal(await connected.getByText('Pessoa sintética').count(),0);
   await connected.evaluate(()=>location.hash='/home');
   await connected.getByRole('button',{name:'Acessar conta'}).waitFor();
   assert.equal(await connected.getByText('Voltar à demonstração',{exact:true}).count(),0);
   assert.deepEqual(realErrors,[]);assert.deepEqual(realOutside,[]);
   await connected.close();console.log('PASS conectado (bridge simulada) '+viewport.width+'x'+viewport.height);

  }
 if(captureDir)await writeFile(path.join(captureDir,'capture-manifest.json'),JSON.stringify({source:'Chromium',browserVersion:browser.version(),commit:process.env.CM_COMMIT||process.env.GESTAMAX_COMMIT||'local-nao-identificado',captures},null,2));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
