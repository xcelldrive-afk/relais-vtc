/** Dialogue avec l'appli mobile (apps/driver). Sur le web, rien de tout cela n'existe. */
export type NativePosition = { bookingId: string | null; state: "off" | "on" | "denied" | "error" | "stop-error" };
export type NativeAvailability={state:"off"|"starting"|"on"|"denied"|"error"|"stop-error"};
type ToNative = { type: "position-start"; bookingId: string; token: string } | { type: "position-stop" } | { type: "position-status" } | { type: "push-start" } | { type: "push-status" } | { type: "space-choose" }
  | { type:"availability-start";token:string } | { type:"availability-stop" } | { type:"availability-status" }
  | { type: "voice-start"; hints?: readonly string[] } | { type: "voice-end" } | { type: "voice-abort" } | { type: "voice-say"; id: number; text: string } | { type: "voice-hush" };
export type NativeVoice = { state: "heard"; text: string; others?: string[] } | { state: "error"; error: string } | { state: "end" } | { state: "said"; id: number };
export type NativePush = { state: "on"; token: string } | { state: "off" | "denied" | "error" };

declare global {
  interface Window {
    RelaisNative?: { version: number };
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

export const toNative = (m: ToNative): void => window.ReactNativeWebView?.postMessage(JSON.stringify(m));

export function onNativePosition(listener: (s: NativePosition) => void): () => void {
  const handle = (e: Event) => listener((e as CustomEvent<NativePosition>).detail);
  window.addEventListener("relais-position", handle);
  return () => window.removeEventListener("relais-position", handle);
}

/** Espaces client et chauffeur dans la même appli : à partir de la version 3. */
export const nativeSpacesReady = (): boolean => (window.RelaisNative?.version ?? 0) >= 3;

/** Micro et voix de l'appli : à partir de la version 4. Avant, la page n'a pas de micro et propose d'écrire. */
export const nativeVoiceReady = (): boolean => (window.RelaisNative?.version ?? 0) >= 4 && !!window.ReactNativeWebView;
/** Noms de lieux à attendre : à partir de la version 5. Avant, ce message plus long serait refusé. */
export const nativeHintsReady = (): boolean => (window.RelaisNative?.version ?? 0) >= 5;
export function onNativeVoice(listener: (e: NativeVoice) => void): () => void {
  const handle = (e: Event) => listener((e as CustomEvent<NativeVoice>).detail);
  window.addEventListener("relais-voice", handle);
  return () => window.removeEventListener("relais-voice", handle);
}

/** Notifications natives : à partir de la version 2 de l'appli. */
export const nativePushReady = (): boolean => (window.RelaisNative?.version ?? 0) >= 2;
export function onNativePush(listener: (s: NativePush) => void): () => void {
  const handle = (e: Event) => listener((e as CustomEvent<NativePush>).detail);
  window.addEventListener("relais-push", handle);
  return () => window.removeEventListener("relais-push", handle);
}

export const nativeAvailabilityReady=()=> (window.RelaisNative?.version??0)>=6&&!!window.ReactNativeWebView;
export function onNativeAvailability(listener:(s:NativeAvailability)=>void):()=>void{
 const handle=(e:Event)=>listener((e as CustomEvent<NativeAvailability>).detail);
 window.addEventListener("relais-availability",handle);return()=>window.removeEventListener("relais-availability",handle);
}
