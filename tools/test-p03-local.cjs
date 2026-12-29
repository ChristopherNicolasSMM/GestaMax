// PostgreSQL WASM em memória: não conecta a host externo nem aceita URL de banco.
const {PGlite}=require('@electric-sql/pglite');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
(async()=>{
 const pg=new PGlite(); let passed=0;
 try {
  console.log((await pg.query('select version()')).rows[0].version);
  await pg.exec(read('supabase/tests/auth_mock.sql'));
  for (const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>/^\d{14}_.+\.sql$/.test(f)).sort()) {
   await pg.exec(read('supabase/migrations/'+file));
   console.log('Migration: '+file);
  }
  const suites=['p03_access_assertions.sql','p04_workspace_assertions.sql'];
  if(process.env.GESTAMAX_P05_CANDIDATE==='1'){
   await pg.exec(read('supabase/pending/20261229172656_p05_admin_access.sql'));
   console.log('P05 candidate only (local, no remote deployment)');
   suites.push('p05_access_assertions.sql');
  }
  for(const file of suites) {
  passed=0;
  const sql=read('supabase/tests/'+file);
  const expected=(sql.match(/select pg_temp\.assert_(true|denied)\(/g)||[]).length;
  await pg.exec(sql,{onNotice:notice=>{
   if(notice.message?.startsWith('PASS:')){passed++;console.log(notice.message);}
  }});
  assert.equal(passed,expected,'Todos os casos devem emitir PASS');
  const result=await pg.query('select count(*)::int as n from public.profiles');
  assert.equal(result.rows[0].n,0,'Fixtures devem ser revertidos');
  console.log(file+': PASS '+passed+'/'+expected+' RLS/constraints; rollback confirmado; Auth simulado');
  }
 }finally{await pg.close();}
})().catch(e=>{console.error(e.message,e.code||'',e.detail||'');process.exitCode=1;});
