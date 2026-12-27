import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { pushPath, type PushState } from "./bridge";

/**
 * Notifications de course. Rien n'est demandé tant que le chauffeur n'appuie pas sur « Activer ».
 * L'appli ne garde pas le jeton : la page le remet au serveur, rattaché au chauffeur connecté.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function pushState(ask: boolean): Promise<PushState> {
  try {
    // Android : le canal doit exister avant la demande d'autorisation.
    if (Platform.OS === "android") await Notifications.setNotificationChannelAsync("courses", {
      name: "Courses proposées", importance: Notifications.AndroidImportance.MAX, vibrationPattern: [0, 80, 40, 80], lightColor: "#0E6B66",
    });
    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && ask && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
    if (!permission.granted) return { state: permission.status === "denied" ? "denied" : "off" };
    return { state: "on", token: (await Notifications.getExpoPushTokenAsync()).data };
  } catch { return { state: "error" }; }
}

/** Appli ouverte en touchant une notification : page à afficher en premier. Lue une seule fois. */
export function openedFrom(): string | null {
  const response = Notifications.getLastNotificationResponse();
  if (!response) return null;
  Notifications.clearLastNotificationResponse();
  return pushPath(response.notification.request.content.data);
}

export function onPushOpened(open: (path: string) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    Notifications.clearLastNotificationResponse();
    const path = pushPath(r.notification.request.content.data);
    if (path) open(path);
  });
  return () => sub.remove();
}
