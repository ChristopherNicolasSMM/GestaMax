// PostgreSQL WASM em memória: não conecta a host externo nem aceita URL de banco.
const {PGlite}=require('@electric-sql/pglite');
const {btree_gist}=require('@electric-sql/pglite/contrib/btree_gist');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
(async()=>{
 const pg=new PGlite({extensions:{btree_gist}}); let passed=0;
 try {
  console.log((await pg.query('select version()')).rows[0].version);
  await pg.exec(read('supabase/tests/auth_mock.sql'));
  for (const file of fs.readdirSync(path.join(root,'supabase/migrations')).filter(f=>/^\d{14}_.+\.sql$/.test(f)).sort()) {
   await pg.exec(read('supabase/migrations/'+file));
   console.log('Migration: '+file);
  }
  const p13=process.argv.includes('--p13-candidate');
  const p12=p13||process.argv.includes('--p12-candidate');
  const p11=p12||process.argv.includes('--p11-candidate');
  if(p11)await pg.exec(read('supabase/pending/p11_installments_candidate.sql'));
  if(p12)await pg.exec(read('supabase/pending/p12_calendar_candidate.sql'));
  if(p13)await pg.exec(read('supabase/pending/p13_reports_candidate.sql'));
  const suites=['p03_access_assertions.sql','p04_workspace_assertions.sql','p05_access_assertions.sql','p06_finance_assertions.sql','p07_entries_assertions.sql','p08_settlements_assertions.sql','p09_ledger_assertions.sql'];
  suites.push('p10_recurring_assertions.sql');
  if(p11)suites.push('p11_installment_assertions.sql');
  if(p12)suites.push('p12_calendar_assertions.sql');
  if(p13)suites.push('p13_reports_assertions.sql');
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
