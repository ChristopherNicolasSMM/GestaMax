// Manual: use um usuário temporário confirmado, distinto da demonstração e sem ambientes.
// A fixture JSON privada (chmod 600) contém {key,test:[{email,password,id},...]}.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makeClient,seed} from './seed-demo.mjs';
const f=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const user=f.test[0];
assert.match(user.email,/^p06-[a-f0-9-]{36}@example\.invalid$/);
const client=makeClient(f.key);
const first=await seed(client,user.email,user.password,{temporary:true});
assert.deepEqual(first,{created:26,entries:9,workspaces:3,accounts:6,categories:7});
const second=await seed(client,user.email,user.password,{temporary:true});
assert.deepEqual(second,{...first,created:0});
console.log('PASS: seed real temporário 26 registros (9 lançamentos); repetição 0.');
