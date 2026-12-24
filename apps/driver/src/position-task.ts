import * as Location from "expo-location";
import * as SecureStore from "expo-secure-store";
import * as TaskManager from "expo-task-manager";
import { PermissionsAndroid, Platform } from "react-native";
import type { PositionState } from "./bridge";
import { SITE, siteHeaders } from "./config";
import { parseSession, SEND_EVERY_MS, sendFix, type Session } from "./position";

/**
 * Position pendant la course, y compris quand Waze ou Google Maps est à l'écran.
 * Démarre seulement sur action du chauffeur, téléphone en main ; signalée par le système (barre bleue ou notification) ;
 * s'arrête seule dès que le serveur répond que la course est finie.
 */
const TASK = "relais-position-course";
const KEY = "relais-position";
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

export async function stopPosition(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY, store).catch(() => {});
  if (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(TASK).catch(() => {});
  lastSent = 0;
  tell({ bookingId: null, state: "off" });
}

export async function positionStatus(): Promise<PositionState> {
  const session = await readSession();
  const running = session !== null && (await Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false));
  return running ? { bookingId: session.bookingId, state: "on" } : { bookingId: null, state: "off" };
}

export async function startPosition(session: Session): Promise<void> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) { tell({ bookingId: session.bookingId, state: "denied" }); return; }
  // La notification prévient le chauffeur que sa position part ; un refus n'empêche pas le partage.
  if (Platform.OS === "android" && Number(Platform.Version) >= 33) await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS").catch(() => {});
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify(session), store);
    lastSent = 0;
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.High,
      timeInterval: SEND_EVERY_MS,
      distanceInterval: 0,
      activityType: Location.ActivityType.AutomotiveNavigation,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: "Position partagée avec le client",
        notificationBody: "S'arrête à la fin de la course, ou depuis l'écran de conduite.",
        notificationColor: "#0E6B66",
        killServiceOnDestroy: true,
      },
    });
    tell({ bookingId: session.bookingId, state: "on" });
  } catch {
    await stopPosition();
    tell({ bookingId: session.bookingId, state: "error" });
  }
}

TaskManager.defineTask<{ locations?: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  const last = data?.locations?.at(-1);
  if (error || !last || !SITE || sending || Date.now() - lastSent < SEND_EVERY_MS - 500) return;
  sending = true;
  try {
    const session = await readSession();
    if (!session) { await stopPosition(); return; }
    lastSent = Date.now();
    const result = await sendFix(SITE, session, { lat: last.coords.latitude, lon: last.coords.longitude, at: last.timestamp }, siteHeaders);
    // Une réponse tardive ne doit pas couper une course démarrée entre-temps.
    if ((await readSession())?.token !== session.token) return;
    if (result === "stop") await stopPosition();
    else tell({ bookingId: session.bookingId, state: result === "sent" ? "on" : "error" });
  } finally { sending = false; }
});
