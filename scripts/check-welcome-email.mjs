import assert from 'node:assert/strict';
import {createDatabase,createWorker,createInitialProgress} from './journey-test-support.mjs';
const db=createDatabase();let now=1000000,calls=[];
const worker=createWorker({identify:async token=>{if(token!=='test-verified')throw Error();return{uid:'welcome-user',email:'verified@example.test'};},progress:async()=>createInitialProgress(),now:()=>now});
const realFetch=globalThis.fetch;
globalThis.fetch=async(url,init)=>{calls.push({url,headers:init.headers,body:JSON.parse(init.body)});return Response.json({id:'welcome-001'});};
async function request(env={},body={}){const r=await worker.fetch(new Request('https://test.local/api/account/welcome',{method:'POST',headers:{Authorization:'Bearer test-verified','Content-Type':'application/json'},body:JSON.stringify({language:'tr',email:'attacker@example.test',...body})}),{DB:db,...env});return{status:r.status,...await r.json()};}
try{
 assert.equal((await request()).status,'awaiting_setup');assert.equal(calls.length,0);
 const env={RESEND_API_KEY:'test-only',WELCOME_EMAIL_FROM:'ChessMahal <hello@example.test>'};
 const results=await Promise.all([request(env),request(env)]);
 assert.equal(calls.length,1);assert.ok(results.some(r=>r.status==='sent'));
 assert.deepEqual(calls[0].body.to,['verified@example.test']);assert.ok(calls[0].body.subject.includes('hoş geldin'));
 assert.equal(calls[0].headers['Idempotency-Key'],'chessmahal-welcome/welcome-user');
 assert.equal((await request(env)).status,'sent');assert.equal(calls.length,1);
 now+=2*86400000;assert.equal((await request(env)).status,'sent');assert.equal(calls.length,1);
 console.log('PASS Welcome email remains pending without sender setup, uses only the verified recipient, handles simultaneous calls, and sends once across later visits.');
}finally{globalThis.fetch=realFetch;}
