/** Un état natif « on » représente le dernier accusé du téléphone, jamais une présence perpétuelle. */
export type GpsAvailabilityState="off"|"starting"|"on"|"denied"|"error"|"stop-error"|"stopping";
export type GpsDisplayState=GpsAvailabilityState|"unconfirmed";
export const NATIVE_STATUS_POLL_MS=10_000;
export const NATIVE_STATUS_SILENCE_MS=30_000;
export function gpsDisplayState(state:GpsAvailabilityState,native:boolean,lastSignal:number|null,now:number,rechecking=false):GpsDisplayState{
  if(native&&rechecking&&state!=="stop-error"&&state!=="stopping")return "unconfirmed";
  if(native&&(state==="on"||state==="starting")&&(lastSignal===null||!Number.isFinite(lastSignal)||!Number.isFinite(now)||lastSignal>now||now-lastSignal>=NATIVE_STATUS_SILENCE_MS))return "unconfirmed";
  return state;
}
