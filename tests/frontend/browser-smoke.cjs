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
  for(const viewport of [{width:1366,height:900},{width:390,height:844},{width:320,height:640}]){
   const page=await browser.newPage({viewport});
   const errors=[];const outside=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))outside.push(r.url());});
   const origin='http://127.0.0.1:'+server.address().port;
   await page.goto(origin);
   await page.getByRole('link',{name:'Acessar demonstração'}).click();
   await page.getByRole('button',{name:'Entrar como usuário demo'}).click();
   await page.getByRole('button',{name:/Financeiro familiar/}).click();
   await page.getByRole('heading',{name:'Visão geral'}).waitFor();
   const capture=async(label)=>{
    if(!captureDir)return;
    const name=viewport.width+'x'+viewport.height+'-'+label+'.png';
    await page.screenshot({path:path.join(captureDir,name),fullPage:true});
    captures.push({file:name,viewport,label});
   };
   if(viewport.width<=340){
    const row=page.locator('.entry-link').first();
    assert.equal(await row.evaluate(el=>getComputedStyle(el).display),'grid');
    assert.ok(await row.locator('.item-main').evaluate(el=>el.getBoundingClientRect().width>=120));
   }
   await capture('dashboard-inicial');
   const nav=page.locator(viewport.width<=760?'nav.bottom-nav':'nav.side-nav');
   for(const [name,heading] of [['Movimentos','Movimentos'],['Contas','Contas'],['Relatórios','Relatórios'],['Mais','Mais'],['Início','Visão geral']]){
    await nav.getByRole('link',{name,exact:true}).click();
    await page.getByRole('heading',{name:heading,exact:true}).first().waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Horizontal overflow: '+name+' '+viewport.width);
   }
   await nav.getByRole('link',{name:'Movimentos',exact:true}).click();
   await page.locator('select[name=status]').selectOption('overdue');
   await page.getByRole('button',{name:'Aplicar'}).click();
   await page.getByRole('link',{name:/Aluguel/}).click();
   await page.getByRole('heading',{name:'Aluguel',exact:true}).waitFor();
   await page.goBack();
   await page.getByRole('heading',{name:'Movimentos',exact:true}).waitFor();
   assert.equal(await page.locator('select[name=status]').inputValue(),'overdue');
   await nav.getByRole('link',{name:'Mais',exact:true}).click();
   await page.getByRole('link',{name:/Meu perfil e aparência/}).click();
   await page.getByRole('button',{name:'Escuro',exact:true}).click();
   assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
   await nav.getByRole('link',{name:'Início',exact:true}).click();
   await page.getByRole('heading',{name:'Visão geral'}).waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await capture('dashboard-escuro');
   await nav.getByRole('link',{name:'Mais',exact:true}).click();
   await page.getByRole('link',{name:/Meu perfil e aparência/}).click();
   await page.getByRole('button',{name:'Claro',exact:true}).click();
   assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
   await nav.getByRole('link',{name:'Início',exact:true}).click();
   await page.getByRole('heading',{name:'Visão geral'}).waitFor();
   await capture('dashboard-claro');
   await page.getByRole('link',{name:'Trocar ambiente financeiro'}).click();
   await page.getByRole('link',{name:'Criar ambiente demo'}).click();
   await page.locator('input[name=name]').fill('Teste vazio');
   await page.getByRole('button',{name:'Criar ambiente demo'}).click();
   await page.getByRole('heading',{name:'Sem contas'}).waitFor();
   await page.evaluate(()=>location.hash='/rota-invalida');
   await page.getByRole('heading',{name:'Página não encontrada'}).waitFor();
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
   await page.close();console.log('PASS '+viewport.width+'x'+viewport.height);
   // Native bridge simulated; this only proves real-mode DOM/navigation, not physical Android.
   const connected=await browser.newPage({viewport});const realErrors=[];const realOutside=[];
   connected.on('pageerror',e=>realErrors.push(e.message));
   connected.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:'))realOutside.push(r.url());});
   await connected.addInitScript(()=>{
    let state='signedOut';const id='10000000-0000-4000-8000-000000000001';
    const workspaces=[{id,name:'Ambiente sintético',kind:'family',role:'owner'}];
    window.GestaMaxNative={postMessage(raw){
     const {id:request,method,params}=JSON.parse(raw);let result={};
     if(method==='app.info')result={platform:'android',mode:'demo',bridgeVersion:1,version:'test',authConfigured:true};
     if(method==='auth.open'){state='profileRequired';result={opened:true};setTimeout(()=>window.dispatchEvent(new Event('gestamax-auth-return')),100);}
     if(method==='auth.snapshot')result=state==='ready'?{state,displayName:'Pessoa sintética',workspaces,invites:[]}:{state};
     if(method==='profile.create'){state='ready';result={created:true};}
     if(method==='workspace.create'){const id2='10000000-0000-4000-8000-000000000002';workspaces.push({id:id2,name:params.name,kind:params.kind,role:'owner'});result={id:id2};}
     if(method==='access.list'){
       const a='30000000-0000-4000-8000-000000000001';
       const member={member_id:'20000000-0000-4000-8000-000000000001',display_name:'Pessoa sintética',member_role:'owner',member_status:'active'};
       const lists={members:[member],financial_accounts:[{id:a,name:'Conta sintética',kind:'checking',currency_code:'BRL',opening_cents:12345,opening_date:'2026-12-30',institution:'',note:'',archived_at:null,revision:1}],effective:[{can_read:true,is_holder:true}]};
       result={rows:lists[params.kind]||[],next:''};
     }
     if(method==='invite.create')result={id:'20000000-0000-4000-8000-000000000001'};
     if(method==='auth.logout'){state='signedOut';result={remoteRevoked:true};}
     setTimeout(()=>this.onmessage({data:JSON.stringify({v:1,id:request,ok:true,result})}),10);
    }};
   });
   await connected.goto(origin);
   await connected.getByRole('button',{name:'GestaMax-dev'}).click();
   await connected.getByRole('button',{name:'Acessar conta'}).click();
   await connected.getByRole('heading',{name:'Complete seu perfil'}).waitFor();
   await connected.locator('#real-profile input').fill('Pessoa sintética');
   await connected.getByRole('button',{name:'Criar perfil'}).click();
   await connected.getByRole('heading',{name:'Seus ambientes'}).waitFor();
   await connected.locator('#real-workspace input').fill('Novo ambiente sintético');
   await connected.getByRole('button',{name:'Criar ambiente',exact:true}).click();
   await connected.getByRole('heading',{name:'Novo ambiente sintético'}).waitFor();
   assert.equal(await connected.getByText('Não há valores fictícios', {exact:false}).count(),1);
   await connected.locator('#real-invite input').fill('test@example.invalid');
   await connected.getByRole('button',{name:'Criar convite'}).click();
   await connected.getByText('Convite disponibilizado na caixa de entrada do destinatário.').waitFor();
   await connected.getByRole('button',{name:'Grupos',exact:true}).click();
   await connected.getByRole('heading',{name:'Criar grupo'}).waitFor();
   await connected.getByRole('button',{name:'Permissões',exact:true}).click();
   await connected.getByRole('heading',{name:'Escopos autorizados'}).waitFor();
   await connected.getByRole('button',{name:'Contas',exact:true}).click();
   await connected.getByRole('heading',{name:'Contas financeiras'}).waitFor();
   await connected.getByRole('heading',{name:'Cadastrar conta ou cartão'}).waitFor();
   await connected.getByRole('button',{name:'Detalhes',exact:true}).click();
   await connected.getByRole('button',{name:'Salvar metadados'}).waitFor();
   assert.ok(await connected.getByText('Saldo de abertura: R$ 123,45').count());
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Categorias',exact:true}).click();
   await connected.getByRole('heading',{name:'Nova categoria'}).waitFor();
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Perfil e configurações'}).click();
   await connected.getByRole('heading',{name:'Aparência'}).waitFor();
   await connected.getByRole('button',{name:'Escuro',exact:true}).click();
   assert.equal(await connected.locator('html').getAttribute('data-theme'),'dark');
   assert.equal(await connected.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
   await connected.getByRole('button',{name:'Trocar ambiente'}).click();
   await connected.getByRole('heading',{name:'Seus ambientes'}).waitFor();
   await connected.getByRole('button',{name:'Sair da conta'}).click();
   await connected.getByRole('button',{name:'Acessar conta'}).waitFor();
   await connected.getByRole('link',{name:'Voltar à demonstração'}).click();
   assert.equal(await connected.getByText('Pessoa sintética').count(),0);
   assert.deepEqual(realErrors,[]);assert.deepEqual(realOutside,[]);
   await connected.close();console.log('PASS conectado (bridge simulada) '+viewport.width+'x'+viewport.height);

  }
 if(captureDir)await writeFile(path.join(captureDir,'capture-manifest.json'),JSON.stringify({source:'Chromium',browserVersion:browser.version(),commit:process.env.CM_COMMIT||process.env.GESTAMAX_COMMIT||'local-nao-identificado',captures},null,2));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
