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
  }
 if(captureDir)await writeFile(path.join(captureDir,'capture-manifest.json'),JSON.stringify({source:'Chromium',browserVersion:browser.version(),commit:process.env.CM_COMMIT||process.env.GESTAMAX_COMMIT||'local-nao-identificado',captures},null,2));
 }finally{if(browser)await browser.close();server.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
