// Run with Node 24. Only local fixtures. No credentials or remote requests.
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';
let serve;
const Deno={serve:fn=>serve=fn,env:{get:()=>JSON.stringify({default:'fixture'})}};
const id='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',session='s'.repeat(64);
const store_access={staff_id:'staff',owner_id:'owner',session_digest:Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(session))).toString('hex'),expires_at:'2099-12-01'};
const tables={store_access,tenants:{id},members:{status:'active'},marketing_content:[{id,status:'planned',caption:'hidden'}],products:[{id}],product_variants:[{id,product_id:id}],store_tasks:[{id,checklist:['photo']}],marketing_media:[]};
const createClient=()=>({auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(t){
 let row=tables[t]||[];
 const q=new Proxy({then(resolve){resolve({data:row})},single(){if(Array.isArray(row))row=row[0]||{id};return q}},{get(o,k){return o[k]||(()=>q)}});return q;
}});
const src=readFileSync(new URL('../supabase/functions/luff-store-access/index.ts',import.meta.url),'utf8').replace(/^import .*$/m,'');
new Function('Deno','createClient',stripTypeScriptTypes(src))(Deno,createClient);
async function test(action,params,status,owner=false){
 const r=await serve(new Request('https://example.invalid',{method:'POST',headers:{Origin:'https://luffstore.com.br',...(owner?{Authorization:'Bearer fixture'}:{})},body:JSON.stringify({action,id,...params})}));
 assert.equal(r.status,status,action);return r.json();
}
for(const action of ['assign','desk','review','inspect'])await test(action,{session},403);
for(const action of ['progress','submitPhoto','material','list'])await test(action,{},401);
const list=await test('list',{session},200);
assert.equal(list.items[0].caption,null);assert.equal(list.tasks.length,1);
await test('desk',{},200,true);
await test('progress',{session,submit:true,revision:0,checked:[]},400);
await test('progress',{session,submit:true,revision:0,checked:[0]},200);
await test('review',{kind:'task',feedback:'',status:'returned'},400,true);
await test('review',{kind:'task',feedback:'redo',status:'returned',revision:1},200,true);
console.log('Edge mock PASS');
