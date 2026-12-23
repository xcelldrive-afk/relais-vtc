// One-off operation after Mehdi's explicit approval of migrations 0064–0077 and protected Preview 0498d5b.
// No normal build hook. This maintenance build deliberately cannot publish an application.
import {fileURLToPath} from 'node:url';
const approval='PREVIEW_RELAIS_PILOTE_0064_0077';
export function validateInvocation(args,env){
 const sha=args[1]?.startsWith('--revision=')?args[1].slice(11):'';
 if(args.length!==2||args[0]!=='--apply='+approval||!/^[a-f0-9]{40}$/.test(sha)||sha!==env.VERCEL_GIT_COMMIT_SHA||env.VERCEL!=='1'||env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='release/pilote-chauffeurs-v1')throw Error('Invocation pilote non conforme');
 return sha;
}
function proof(result,accepted){
 if(!accepted.includes(result?.outcome)||result.migrations!==14||result.preserved!==true||result.paymentRequired!==false)throw Error('Preuve du lot incomplète');
}
export async function runAuthorised(args,env,{validate,connect,run,log=()=>{}}){
 validateInvocation(args,env);const url=validate(env);let client;
 try{
  client=await connect(url);
  const rehearsal=await run(client,{env,mode:'rehearsal'});proof(rehearsal,['rehearsed','already-present']);log('RELAIS_REHEARSAL_0064_0077',rehearsal);
  const applied=await run(client,{env,mode:'apply',approval});proof(applied,['applied','already-present']);log('RELAIS_APPLIED_0064_0077',applied);
  return applied;
 }finally{if(client)try{await client.end()}catch{}}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 try{
  validateInvocation(process.argv.slice(2),process.env);
  const {validatePreparedTarget,runPreparedBatch}=await import('./prepare-pilot-0064-0077.mjs');
  const {Client,neonConfig}=await import('@neondatabase/serverless');
  if(typeof WebSocket!=='undefined')neonConfig.webSocketConstructor=WebSocket;
  await runAuthorised(process.argv.slice(2),process.env,{
   validate:validatePreparedTarget,run:runPreparedBatch,
   connect:async connectionString=>{const c=new Client({connectionString});try{await c.connect();return c}catch(e){try{await c.end()}catch{};throw e;}},
   log:(marker,data)=>console.log(marker+' '+JSON.stringify(data)),
  });
  // Nonzero is intentional: no application or alias may be published by this runner.
  console.log('RELAIS_MAINTENANCE_SUCCESS_NO_PUBLISH');process.exitCode=78;
 }catch(e){
  const safe=typeof e.message==='string'&&/^(Migration pilote annulée à |Résultat du COMMIT incertain|Transaction interrompue|Preuve du lot incomplète|Invocation pilote non conforme)/.test(e.message)?e.message:'Connexion ou configuration pilote non conforme';
  console.error('RELAIS_PILOT_BLOCKED '+safe);process.exitCode=1;
 }
}
