import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const esbuild=createRequire(require.resolve('vite/package.json'))('esbuild');
const bundled=esbuild.buildSync({stdin:{contents:"export {createWorker,identify} from './server/worker'; export {initialJourney,canAccessVariation,puzzlePool,migrateVariationAccess} from './src/domain/journey'; export {createInitialProgress} from './src/domain/progress'; export {openings} from './src/domain/openings';",resolveDir:process.cwd()},bundle:true,format:'esm',write:false});
export const {createWorker,identify,createInitialProgress,initialJourney,canAccessVariation,puzzlePool,migrateVariationAccess,openings}=await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'));
export function createDatabase(){
  const sqlite=new DatabaseSync(':memory:');
  for(const file of fs.readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync('drizzle/'+file,'utf8').replace(/--> statement-breakpoint/g,''));
  function statement(sql,params=[]){const execute=()=>({meta:{changes:Number(sqlite.prepare(sql).run(...params).changes)}});return{bind:(...args)=>statement(sql,args),first:async()=>sqlite.prepare(sql).get(...params)??null,all:async()=>({results:sqlite.prepare(sql).all(...params)}),run:async()=>execute(),execute};}
  return {sqlite,prepare:statement,batch:async statements=>{sqlite.exec('BEGIN');try{const results=statements.map(s=>s.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
}
export function learnedProgress(){
  const p=createInitialProgress();
  for(const v of openings[0].variations.slice(2,7))p.variations[v.id]={variationId:v.id,learned:true,attempts:0,correct:0,successfulReviews:0,mastery:'Familiar',dueAt:null,lastPracticedAt:null,contentRevision:999,completedStages:['learn','understand','recall']};
  return p;
}
