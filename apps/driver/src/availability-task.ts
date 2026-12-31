import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import {PermissionsAndroid,Platform} from "react-native";
import type {AvailabilityState} from "./bridge";
import {SITE} from "./config";
const TASK="relais-position-disponible",KEY="relais-gps-available",REVOKE="relais-gps-available-revoke",UNTIL="relais-gps-available-until";
const opts:SecureStore.SecureStoreOptions={keychainAccessible:SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY};
const read=(key:string)=>SecureStore.getItemAsync(key,opts).catch(()=>null);
const listeners=new Set<(s:AvailabilityState)=>void>();
const tell=(state:AvailabilityState["state"])=>listeners.forEach(l=>l({state}));
export const onAvailability=(listener:(s:AvailabilityState)=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
let generation=0,stopped=true,sending=false,lastSent=0,lastAck=0;
let changes:Promise<unknown>=Promise.resolve();
function serialized<T>(f:()=>Promise<T>):Promise<T>{const run=changes.then(f,f);changes=run.catch(()=>{});return run;}
async function call(token:string,method:"POST"|"DELETE",fix?:object):Promise<number>{
 if(!SITE)return 503;
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8000);
 try{const r=await fetch(SITE+"/api/dispatch/gps/native",{method,credentials:"omit",redirect:"error",signal:abort.signal,headers:{authorization:"Bearer "+token,...(fix?{"content-type":"application/json"}:{})},...(fix?{body:JSON.stringify(fix)}:{})});return r.status;}catch{return 503;}finally{clearTimeout(timer);}
}
async function revoke(token:string):Promise<boolean>{
 const status=await call(token,"DELETE");const ok=status===200||status===401||status===409;
 if(ok)await serialized(async()=>{if(await read(REVOKE)===token)await SecureStore.deleteItemAsync(REVOKE,opts).catch(()=>{});});
 return ok;
}
async function halt(){
 const token=(await read(KEY))??(await read(REVOKE));
 if(token)await SecureStore.setItemAsync(REVOKE,token,opts).catch(()=>{});
 await SecureStore.deleteItemAsync(KEY,opts).catch(()=>{});await SecureStore.deleteItemAsync(UNTIL,opts).catch(()=>{});
 if(await Location.hasStartedLocationUpdatesAsync(TASK).catch(()=>false))await Location.stopLocationUpdatesAsync(TASK).catch(()=>{});
 lastSent=0;lastAck=0;return token;
}
export async function stopAvailability():Promise<void>{
 const v=++generation;stopped=true;const token=await serialized(halt);const ok=!token||await revoke(token);
 if(v===generation)tell(ok?"off":"stop-error");
}
export async function availabilityStatus():Promise<AvailabilityState>{
 const token=await read(KEY);
 if(token&&await Location.hasStartedLocationUpdatesAsync(TASK).catch(()=>false)){if(!(Number(await read(UNTIL))>Date.now())){await stopAvailability();return {state:"off"};}stopped=false;return {state:Date.now()-lastAck<60_000?"on":"starting"};}
 const pending=await read(REVOKE);return {state:pending&&!(await revoke(pending))?"stop-error":"off"};
}
export async function startAvailability(token:string):Promise<void>{
 const v=++generation;stopped=true;
 const previous=await serialized(halt);if(previous&&previous!==token)void revoke(previous);
 if(v!==generation){void revoke(token);return;}
 tell("starting");
 try{
 const permission=await Location.requestForegroundPermissionsAsync();
 if(!permission.granted||v!==generation){void revoke(token);if(v===generation)tell("denied");return;}
 if(Platform.OS==="android"&&Number(Platform.Version)>=33)await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(()=>{});
 const started=await serialized(async()=>{
  if(v!==generation)return false;
  await SecureStore.setItemAsync(UNTIL,String(Date.now()+8*3600_000),opts);await SecureStore.setItemAsync(KEY,token,opts);lastSent=0;lastAck=0;stopped=false;
  await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.High,timeInterval:15000,distanceInterval:0,activityType:Location.ActivityType.AutomotiveNavigation,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,foregroundService:{notificationTitle:"Relais VTC · Disponible",notificationBody:"Position GPS partagée pour les propositions proches. Arrêt dans Relais VTC.",notificationColor:"#0E6B66",killServiceOnDestroy:true}});
  return true;
 });
 if(!started||v!==generation)void revoke(token);
 }catch{if(v===generation){await stopAvailability();tell("error");}else void revoke(token);}
}
TaskManager.defineTask<{locations?:Location.LocationObject[]}>(TASK,async({data,error})=>{
 const fix=data?.locations?.at(-1);if(error||!fix||!SITE||sending||Date.now()-lastSent<14500)return;
 // Un processus natif relancé peut reprendre uniquement une session toujours stockée et préalablement consentie.
 const token=await read(KEY);if(!token){if(await Location.hasStartedLocationUpdatesAsync(TASK).catch(()=>false))await Location.stopLocationUpdatesAsync(TASK).catch(()=>{});return;}
 if(await read(REVOKE)===token)return;
 if(!(Number(await read(UNTIL))>Date.now())){await stopAvailability();return;}
 if(fix.coords.accuracy===null||fix.coords.accuracy<0||fix.coords.accuracy>150||Date.now()-fix.timestamp>60_000){tell("error");return;}
 if(stopped&&generation!==0)return;
 sending=true;lastSent=Date.now();
 try{
  const result=await call(token,"POST",{lat:fix.coords.latitude,lon:fix.coords.longitude,accuracy:fix.coords.accuracy,recordedAt:fix.timestamp});
  if(await read(KEY)!==token)return;
  if(result===401||result===409){await stopAvailability();return;}
  if(result===200)lastAck=Date.now();tell(result===200?"on":"error");
 }finally{sending=false;}
});
