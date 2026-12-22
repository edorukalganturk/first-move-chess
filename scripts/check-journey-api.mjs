import assert from 'node:assert/strict';
import {Chess} from 'chess.js';
import {createDatabase,createWorker,identify,createInitialProgress,learnedProgress,openings,initialJourney,canAccessVariation,puzzlePool} from './journey-test-support.mjs';
const db=createDatabase();
let now=new Date('2026-12-01T12:00:00+03:00').getTime();
const progress=new Map();
const worker=createWorker({identify:async token=>{if(!token.startsWith('test-'))throw Error('rejected');return{uid:token};},progress:async uid=>progress.get(uid)??createInitialProgress(),now:()=>now});
const checks=[];
function ok(name){checks.push(name);console.log('PASS '+name);}
async function call(uid,action,extra={},id=crypto.randomUUID()){
  const response=await worker.fetch(new Request('https://test.local/api/journey',{method:'POST',headers:{Authorization:'Bearer '+uid,'Content-Type':'application/json'},body:JSON.stringify({action,requestId:id,...extra})}),{DB:db});
  const data=await response.json();return{status:response.status,...data};
}
assert.equal((await worker.fetch(new Request('https://test.local/api/journey',{method:'POST'}),{DB:db})).status,401);
await assert.rejects(identify('forged.id.token'));
ok('Anonymous requests and forged Firebase tokens are rejected.');
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
const realFetch=globalThis.fetch;
globalThis.fetch=async()=>Response.json({keys:[{...jwk,kid:'qa-key'}]},{headers:{'cache-control':'max-age=300'}});
const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const seconds=Math.floor(Date.now()/1000);
const claims={aud:'chessmahal-ff8ba',iss:'https://securetoken.google.com/chessmahal-ff8ba',sub:'signed-qa-user',email:'verified@example.test',email_verified:true,exp:seconds+3600,iat:seconds,auth_time:seconds,firebase:{sign_in_provider:'google.com'}};
async function signed(claims,alg='RS256'){const head=b64({alg,kid:'qa-key'}),body=b64(claims),sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,Buffer.from(head+'.'+body))).toString('base64url');return head+'.'+body+'.'+sig;}
assert.equal((await identify(await signed(claims))).uid,'signed-qa-user');
await assert.rejects(identify(await signed({...claims,email_verified:false})),e=>e.status===403 && e.message==='EMAIL_NOT_VERIFIED');
await assert.rejects(identify(await signed({...claims,firebase:{sign_in_provider:'password'}})));

await assert.rejects(identify(await signed({...claims,aud:'another-project'})));
await assert.rejects(identify(await signed({...claims,exp:seconds-1})));
await assert.rejects(identify(await signed(claims,'HS256')));
const valid=await signed(claims),parts=valid.split('.');parts[1]=b64({...claims,sub:'tampered-user'});await assert.rejects(identify(parts.join('.')));
globalThis.fetch=realFetch;
ok('RS256 signatures are verified; wrong project, expired tokens, wrong algorithm and changed claims are rejected.');
let a=await call('test-new','sync',{state:{seals:99999},energy:999});
assert.equal(a.state.seals,0);assert.equal(a.state.energy,25);assert.equal(a.state.openingIds.length,20);
for(const opening of openings.filter(o=>o.available)){
 assert.ok(canAccessVariation(a.state,opening.variations[0].id));
 assert.ok(!canAccessVariation(a.state,opening.variations[1].id));
 const selection=await call('test-new','opening',{id:opening.id});assert.equal(selection.status,200);assert.equal(selection.state.seals,0);
}
assert.equal((await call('test-new','variation',{id:openings[0].variations[1].id,cost:0,seals:999})).status,409);
assert.equal((await call('test-new','variation',{id:'unknown'})).status,400);
assert.equal((await call('test-new','ad')).status,400);
assert.equal((await call('test-new','start')).status,409);
ok('Every opening and its first variation are free; locked variations require server-priced seals; no submitted wallet, fake-ad or unlearned-run endpoint.');
progress.set('test-old',learnedProgress());
a=await call('test-old','sync',{currentSet:'turquoise'});
assert.equal(a.state.openingIds.length,20);assert.ok(openings.every(o=>o.variations.every(v=>canAccessVariation(a.state,v.id))));assert.equal(a.state.sets.length,9);assert.equal(a.state.selectedSet,'turquoise');assert.equal(a.state.seals,0);
a=await call('test-old','start');assert.equal(a.state.run.questions.length,8);
for(const q of a.state.run.questions)for(const s of q.puzzle.sources)assert.ok(!openings[0].variations.slice(0,2).some(v=>v.id===s.variationId));
ok('Legacy content and selected pieces are retained; runs only contain learned variation 3+ positions.');
const first=a.state.run.questions[0],correct=new Chess(first.puzzle.fen).move(first.focus.move.san);
const id=crypto.randomUUID();
a=await call('test-old','move',{from:correct.from,to:correct.to},id);
const seals=a.state.seals,points=a.state.points;
const again=await call('test-old','move',{from:correct.from,to:correct.to},id);
assert.equal(again.state.seals,seals);assert.equal(again.state.points,points);
ok('Replayed request IDs cannot double-credit a correct solution.');
for(let i=0;i<8;i++){
  if(i>0){if(a.state.run.phase==='upgrade')a=await call('test-old','upgrade',{id:'bounty'});const q=a.state.run.questions[i],move=new Chess(q.puzzle.fen).move(q.focus.move.san);a=await call('test-old','move',{from:move.from,to:move.to});}
  a=await call('test-old','next');
}
assert.equal(a.state.run.phase,'won');assert.ok(a.state.seals>=26);assert.ok(a.state.points>=100);assert.equal(a.rows.filter(r=>r.self).length,1);
const other=await call('test-new','sync');assert.equal(other.state.seals,0);assert.equal(other.state.points,0);
ok('All eight server-validated moves, upgrades and completion rewards work; different accounts have separate wallets and real league rows.');
const p=progress.get('test-old'),v=openings[0].variations[2];p.variations[v.id].completedStages.push('puzzle','review');
a=await call('test-old','sync');const masterBalance=a.state.seals;assert.equal(masterBalance,seals+20+(a.state.run.earnedSeals-seals));
a=await call('test-old','sync');assert.equal(a.state.seals,masterBalance);
const day='2026-12-01';
p.study={lines:{[v.id]:{revision:1,variationId:v.id,positions:{2:{cleanReviews:1,dueOn:'2026-12-02',reviewedOn:day},4:{cleanReviews:1,dueOn:'2026-12-02',reviewedOn:day},6:{cleanReviews:1,dueOn:'2026-12-02',reviewedOn:day}}}},studyDays:{},reminder:{enabled:false,time:'19:00'}};
a=await call('test-old','sync');assert.equal(a.state.seals,masterBalance+5);a=await call('test-old','sync');assert.equal(a.state.seals,masterBalance+5);
ok('Master and daily-review rewards are derived from saved Firebase progress and each credit only once.');
const all=await call('test-old','sync');assert.equal(all.state.seals,a.state.seals);assert.equal(all.state.run.phase,'won');
ok('A second device gets the same wallet, inventory and completed run.');
// First Master in a free variation funds two permanent variation unlocks.
const firstFree=openings[0].variations[0], freeProgress=createInitialProgress();
freeProgress.variations[firstFree.id]={variationId:firstFree.id,learned:true,attempts:0,correct:0,successfulReviews:0,mastery:'Familiar',dueAt:null,lastPracticedAt:null,contentRevision:999,completedStages:['learn','understand','recall','puzzle','review']};
progress.set('test-new',freeProgress);
let fresh=await call('test-new','sync');assert.equal(fresh.state.seals,20);
const unlockId=crypto.randomUUID(), paid=openings[0].variations[2].id;
fresh=await call('test-new','variation',{id:paid},unlockId);assert.equal(fresh.state.seals,10);assert.ok(canAccessVariation(fresh.state,paid));
fresh=await call('test-new','variation',{id:paid},unlockId);assert.equal(fresh.state.seals,10);
fresh=await call('test-new','variation',{id:paid});assert.equal(fresh.state.seals,10);
const buys=await Promise.all([call('test-new','variation',{id:openings[0].variations[3].id}),call('test-new','variation',{id:openings[1].variations[2].id})]);
assert.deepEqual(buys.map(b=>b.status).sort(),[200,409]);
const after=await call('test-new','sync');assert.equal(after.state.seals,0);assert.equal(after.state.variationIds.length,2);
ok('Free Master earns 20 seals; unlock costs 10 once, survives another device, and concurrent purchases cannot overspend.');

// Wallet JSON migration keeps old purchased opening bundles, balances, run and sets.
const oldWallet=initialJourney(now);delete oldWallet.entitlementVersion;delete oldWallet.variationIds;
oldWallet.openingIds=['italian-game'];oldWallet.seals=17;oldWallet.energy=13;oldWallet.sets=['carved-wood','ager'];oldWallet.selectedSet='ager';
db.sqlite.prepare('INSERT INTO journey_wallets(uid,state_json,created_at,updated_at) VALUES(?,?,?,?)').run('test-migration',JSON.stringify(oldWallet),now,now);
const migrated=await call('test-migration','sync');
assert.equal(migrated.state.entitlementVersion,2);assert.equal(migrated.state.seals,17);assert.equal(migrated.state.energy,13);assert.equal(migrated.state.selectedSet,'ager');
assert.ok(openings[0].variations.every(v=>canAccessVariation(migrated.state,v.id)));
assert.ok(canAccessVariation(migrated.state,openings[1].variations[0].id));assert.ok(!canAccessVariation(migrated.state,openings[1].variations[1].id));
assert.deepEqual((await call('test-migration','sync')).state.variationIds,migrated.state.variationIds);
ok('Old opening bundles keep all ten variations; other first variations become free, balances and piece inventory stay unchanged, and migration is repeatable.');

// Identical complete lines use one entitlement across both catalog aliases.
await call('test-alias','sync');
let aliasWallet=initialJourney(now);aliasWallet.seals=20;
db.sqlite.prepare('UPDATE journey_wallets SET state_json=? WHERE uid=?').run(JSON.stringify(aliasWallet),'test-alias');
let alias=await call('test-alias','variation',{id:'four-knights-scotch'});assert.equal(alias.state.seals,10);
alias=await call('test-alias','variation',{id:'scotch-four-knights'});assert.equal(alias.state.seals,10);assert.ok(canAccessVariation(alias.state,'scotch-four-knights'));
ok('Identical variation aliases share a permanent unlock without a second charge.');

// Saved but locked lessons must not generate Master rewards or expedition questions.
const lockedProgress=learnedProgress();for(const v of Object.values(lockedProgress.variations))v.completedStages=['learn','understand','recall','puzzle','review'];
progress.set('test-alias',lockedProgress);alias=await call('test-alias','sync');
assert.equal(alias.state.seals,10);assert.equal(alias.state.learned.length,0);assert.equal(puzzlePool(alias.state).length,0);
ok('Locked progress cannot generate Master rewards or enter the expedition pool.');
for(let n=0;n<12;n++)await call('test-group-'+n,'sync');
const cohorts=db.sqlite.prepare('SELECT cohort,COUNT(*) AS n FROM journey_scores WHERE week=? AND league=0 GROUP BY cohort').all(a.state.week);for(const c of cohorts)assert.ok(c.n<=10);
const previousLeague=a.state.league;now+=7*86400000;a=await call('test-old','sync');assert.equal(a.state.points,0);assert.equal(a.state.league,previousLeague+1);assert.equal(a.state.weeks.length,1);
ok('League cohorts have at most ten real users; week rollover resets points and promotes the top players.');
console.log(JSON.stringify({checks,passed:checks.length}));
