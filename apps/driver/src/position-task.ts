import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { PermissionsAndroid, Platform } from "react-native";
import type { PositionState } from "./bridge";
import { SITE } from "./config";
import { parseSession, SEND_EVERY_MS, revokeFix, sendFix, type Session } from "./position";

/**
 * Position pendant la course, y compris quand Waze ou Google Maps est à l'écran.
 * Démarre seulement sur action du chauffeur, téléphone en main ; signalée par le système (barre bleue ou notification) ;
 * s'arrête seule dès que le serveur répond que la course est finie.
 */
const TASK = "relais-position-course";
const KEY = "relais-position";
const REVOKE_KEY = "relais-position-revoke";
let operation=0;
let localStopped=false;
// Mutations du stockage et du service GPS sérialisées ; le réseau reste hors du verrou.
let changes: Promise<unknown>=Promise.resolve();
function serialized<T>(action:()=>Promise<T>):Promise<T>{const run=changes.then(action,action);changes=run.catch(()=>{});return run;}
// Lisible téléphone verrouillé : la course continue écran éteint.
const store: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

let lastSent = 0;
let sending = false;
const listeners = new Set<(s: PositionState) => void>();
const tell = (s: PositionState) => listeners.forEach((l) => l(s));
export function onPosition(listener: (s: PositionState) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

const readSession = async (): Promise<Session | null> => parseSession(await SecureStore.getItemAsync(KEY, store).catch(() => null));

async function pendingRevoke(): Promise<Session | null> { return parseSession(await SecureStore.getItemAsync(REVOKE_KEY,store).catch(()=>null)); }
async function finishRevoke(session: Session): Promise<boolean> {
  if (!SITE) return false;
  const ok=await revokeFix(SITE,session);
  if (ok) await serialized(async()=>{if((await pendingRevoke())?.token===session.token)await SecureStore.deleteItemAsync(REVOKE_KEY,store).catch(()=>{});});
  return ok;
}
export async function stopPosition(): Promise<void> {
  const version=++operation; localStopped=true;
  const session=await serialized(async()=>{
    const active=await readSession();const pending=await pendingRevoke();const target=active??pending;
    if(target)await SecureStore.setItemAsync(REVOKE_KEY,JSON.stringify(target),store).catch(()=>{});
    // Le jeton de révocation ne sert jamais aux envois GPS.
    await SecureStore.deleteItemAsync(KEY,store).catch(()=>{});
    if(await Location.hasStartedLocationUpdatesAsync(TASK).catch(()=>false))await Location.stopLocationUpdatesAsync(TASK).catch(()=>{});
    lastSent=0;return target;
  });
  const ok=!session||await finishRevoke(session);
  if(version===operation)tell(ok?{bookingId:null,state:"off"}:{bookingId:session!.bookingId,state:"stop-error"});
}

export async function positionStatus(): Promise<PositionState> {
  const session = await readSession();
  const running = session !== null && (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false));
  if (running) return { bookingId: session.bookingId, state: "on" };
  const pending=await pendingRevoke();
  if (pending && !(await finishRevoke(pending))) return {bookingId:pending.bookingId,state:"stop-error"};
  return { bookingId: null, state: "off" };
}

export async function startPosition(session: Session): Promise<void> {
  const version=++operation; localStopped=true;
  const previous=await serialized(async()=>{
    if(version!==operation)return null;
    const old=await readSession();
    if(old&&old.token!==session.token){await SecureStore.setItemAsync(REVOKE_KEY,JSON.stringify(old),store).catch(()=>{});await SecureStore.deleteItemAsync(KEY,store).catch(()=>{});}
    if(await Location.hasStartedLocationUpdatesAsync(TASK).catch(()=>false))await Location.stopLocationUpdatesAsync(TASK).catch(()=>{});
    return old?.token!==session.token?old:null;
  });
  if(previous)void finishRevoke(previous);
  if(version!==operation){if(SITE)await revokeFix(SITE,session);return;}
  const {granted}=await Location.requestForegroundPermissionsAsync();
  if(version!==operation||!granted){
    if(SITE)await revokeFix(SITE,session);
    if(version===operation)tell({bookingId:session.bookingId,state:"denied"});return;
  }
  if(Platform.OS==="android"&&Number(Platform.Version)>=33)await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(()=>{});
  if(version!==operation){if(SITE)await revokeFix(SITE,session);return;}
  try {
    const accepted=await serialized(async()=>{
      if(version!==operation)return false;
      await SecureStore.setItemAsync(KEY,JSON.stringify(session),store);
      lastSent=0;localStopped=false;
      await Location.startLocationUpdatesAsync(TASK,{
        accuracy:Location.Accuracy.High,timeInterval:SEND_EVERY_MS,distanceInterval:0,
        activityType:Location.ActivityType.AutomotiveNavigation,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,
        foregroundService:{notificationTitle:"Position partagée avec le client",notificationBody:"S'arrête à la fin de la course, ou depuis l'écran de conduite.",notificationColor:"#0E6B66",killServiceOnDestroy:true},
      });
      return true;
    });
    if(!accepted||version!==operation){if(SITE)await revokeFix(SITE,session);return;}
    tell({bookingId:session.bookingId,state:"on"});
  }catch{if(version===operation)await stopPosition();else if(SITE)await revokeFix(SITE,session);}
}

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  const last = data?.locations?.at(-1);
  if (error || !last || !SITE || localStopped || sending || Date.now() - lastSent < SEND_EVERY_MS - 500) return;
  sending = true;
  try {
    const session = await readSession();
    if (!session) { await stopPosition(); return; }
    if(localStopped)return;
    if((await pendingRevoke())?.token===session.token){await stopPosition();return;}
    lastSent = Date.now();
    const result = await sendFix(SITE, session, { lat: last.coords.latitude, lon: last.coords.longitude, at: last.timestamp });
    // Une réponse tardive ne doit pas couper une course démarrée entre-temps.
    if ((await readSession())?.token !== session.token) return;
    if (result === "stop") await stopPosition();
    else tell({ bookingId: session.bookingId, state: result === "sent" ? "on" : "error" });
  } finally { sending = false; }
});
