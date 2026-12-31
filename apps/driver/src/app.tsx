import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { canOpenOutside, goScript, HELLO, availabilityScript, openInside, originOf, parseMessage, pushScript, stateScript, voiceScript, type PositionState, type VoiceEvent, type AvailabilityState } from "./bridge";
import { SITE } from "./config";
import { onPosition, positionStatus, startPosition, stopPosition } from "./position-task";
import {onAvailability,availabilityStatus,startAvailability,stopAvailability} from "./availability-task";
import { onPushOpened, openedFrom, pushState } from "./push";
import { onVoice, voiceHush, voiceSay, voiceStart, voiceStop } from "./voice";
import { FIRST_PAGE, type SpaceName, startOf } from "./space";

const SPACE_KEY = "relais-espace";

function Notice({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {action && <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}><Text style={styles.buttonText}>{action}</Text></Pressable>}
    </View>
  );
}

/** Premier lancement, ou « Changer d'espace ». L'administration reste discrète : le site refuse tout compte non administrateur. */
function Choice({ onChoose }: { onChoose: (space: SpaceName) => void }) {
  return (
    <View style={styles.choice}>
      <Text accessibilityRole="header" style={styles.choiceTitle}>Bienvenue sur Relais VTC</Text>
      <Pressable accessibilityRole="button" onPress={() => onChoose("client")} style={[styles.big, styles.bigMain]}>
        <Text style={[styles.bigTitle, styles.onMain]}>Réserver une course</Text>
        <Text style={[styles.bigText, styles.onMain]}>Choisissez votre chauffeur et voyez le prix avant votre demande.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => onChoose("chauffeur")} style={styles.big}>
        <Text style={styles.bigTitle}>Je suis chauffeur</Text>
        <Text style={styles.bigText}>Tes courses, ton agenda, tes clients et le partage entre collègues.</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => onChoose("admin")} style={styles.small}><Text style={styles.smallText}>Administration</Text></Pressable>
    </View>
  );
}

function Space({ site, first, space, onLeave }: { site: string; first: string; space: SpaceName; onLeave: () => void }) {
  const web = useRef<WebView<object>>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const send = useCallback((s: PositionState) => web.current?.injectJavaScript(stateScript(s)), []);

  const tell = useCallback((e: VoiceEvent) => web.current?.injectJavaScript(voiceScript(e)), []);

  const gps = useCallback((s:AvailabilityState)=>web.current?.injectJavaScript(availabilityScript(s)),[]);
  useEffect(()=>onAvailability(gps),[gps]);
  useEffect(() => onPosition(send), [send]);
  useEffect(() => onVoice(tell), [tell]);
  useEffect(() => onPushOpened((path) => web.current?.injectJavaScript(goScript(path))), []);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (canGoBack) web.current?.goBack(); return canGoBack; });
    return () => sub.remove();
  }, [canGoBack]);

  const onMessage = async ({ nativeEvent }: WebViewMessageEvent) => {
    const m = parseMessage(nativeEvent.data, nativeEvent.url, site);
    if (m?.type === "position-start") { await stopAvailability(); await startPosition({ bookingId: m.bookingId, token: m.token }); }
    else if(m?.type==="availability-start"){const ride=await positionStatus();if(ride.state==="on"){gps({state:"error"});}else await startAvailability(m.token);}
    else if(m?.type==="availability-stop")await stopAvailability();
    else if(m?.type==="availability-status")gps(await availabilityStatus());
    else if (m?.type === "position-stop") await stopPosition();
    else if (m?.type === "space-choose") { await stopAvailability(); await stopPosition(); onLeave(); }
    else if (m?.type === "position-status") send(await positionStatus());
    else if (m?.type === "voice-start") await voiceStart(tell, m.hints);
    else if (m?.type === "voice-end" || m?.type === "voice-abort") voiceStop(m.type === "voice-abort");
    else if (m?.type === "voice-say") voiceSay(m.text, () => tell({ state: "said", id: m.id }));
    else if (m?.type === "voice-hush") voiceHush();
    else if (m) web.current?.injectJavaScript(pushScript(await pushState(m.type === "push-start")));
  };

  return (
    <WebView<object>
      ref={web}
      source={{ uri: `${site}${first}` }}
      style={styles.web}
      injectedJavaScriptBeforeContentLoaded={HELLO}
      onMessage={(e) => void onMessage(e)}
      onNavigationStateChange={(n) => {
        setCanGoBack(n.canGoBack);
        // Déconnexion : plus aucune position ne part de ce téléphone.
        if (originOf(n.url) === site.toLowerCase() && /^https:\/\/[^/]+\/connexion(?:[/?#]|$)/.test(n.url)) {void stopPosition();void stopAvailability();}
      }}
      originWhitelist={["https://*", "tel:*", "sms:*", "mailto:*"]}
      onShouldStartLoadWithRequest={(r) => {
        if (r.isTopFrame === false || openInside(r.url, site)) return true;
        if (canOpenOutside(r.url)) void Linking.openURL(r.url).catch(() => {});
        return false;
      }}
      // Les liens « nouvel onglet » (GPS) passent par le même tri.
      setSupportMultipleWindows={false}
      sharedCookiesEnabled
      allowsBackForwardNavigationGestures
      pullToRefreshEnabled
      allowsInlineMediaPlayback
      webviewDebuggingEnabled={__DEV__}
      startInLoadingState
      renderLoading={() => <View style={[StyleSheet.absoluteFill, styles.notice]}><Text style={styles.text}>{space === "client" ? "Ouverture de la réservation…" : "Ouverture de ton espace…"}</Text></View>}
      renderError={() => <Notice title="Pas de connexion" text={space === "client" ? "Relais VTC ne répond pas. Vérifiez votre réseau puis réessayez." : "Relais VTC ne répond pas. Vérifie ton réseau puis réessaie."} action="Réessayer" onPress={() => web.current?.reload()} />}
    />
  );
}

export function App() {
  const dark = useColorScheme() === "dark";
  // Lecture du choix enregistré : elle ne bloque jamais l'ouverture.
  const [start, setStart] = useState(() => { try { return startOf(SecureStore.getItem(SPACE_KEY), openedFrom()); } catch { return startOf(null, openedFrom()); } });
  const choose = (space: SpaceName) => { setStart({ space, path: FIRST_PAGE[space] }); void SecureStore.setItemAsync(SPACE_KEY, space).catch(() => {}); };
  const leave = () => { setStart(null); void SecureStore.deleteItemAsync(SPACE_KEY).catch(() => {}); };
  // Une notification touchée pendant l'usage côté client ramène à l'espace chauffeur.
  useEffect(() => onPushOpened((path) => setStart((s) => (s?.space === "chauffeur" ? s : { space: "chauffeur", path }))), []);
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <SafeAreaView edges={["top"]} style={[styles.web, { backgroundColor: dark ? "#0D1215" : "#F4F3EF" }]}>
        {SITE ? (start ? <Space key={start.space} site={SITE} first={start.path} space={start.space} onLeave={leave} /> : <Choice onChoose={choose} />) : <Notice title="Adresse manquante" text="Cette version a été compilée sans l'adresse de Relais VTC (EXPO_PUBLIC_RELAIS_URL)." />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: "transparent" },
  notice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 28, backgroundColor: "#0D1215" },
  title: { color: "#F1EFE9", fontSize: 24, fontWeight: "700", textAlign: "center" },
  text: { color: "#A9B4BA", fontSize: 16, lineHeight: 23, textAlign: "center" },
  choice: { flex: 1, justifyContent: "center", gap: 14, padding: 20, backgroundColor: "#0D1215" },
  choiceTitle: { color: "#F1EFE9", fontSize: 30, lineHeight: 36, fontWeight: "700", marginBottom: 14 },
  big: { minHeight: 128, justifyContent: "center", gap: 6, borderRadius: 20, borderWidth: 1, borderColor: "#2B363C", backgroundColor: "#151C20", padding: 22 },
  bigMain: { backgroundColor: "#7FD6C2", borderColor: "#7FD6C2" },
  bigTitle: { color: "#F1EFE9", fontSize: 22, fontWeight: "700" },
  bigText: { color: "#A9B4BA", fontSize: 16, lineHeight: 22 },
  small: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 6 },
  smallText: { color: "#A9B4BA", fontSize: 16, fontWeight: "600" },
  onMain: { color: "#0B2A28" },
  button: { minHeight: 52, justifyContent: "center", borderRadius: 14, paddingHorizontal: 28, backgroundColor: "#7FD6C2" },
  buttonText: { color: "#0B2A28", fontSize: 17, fontWeight: "700" },
});
