import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Pressable, StyleSheet, Text, useColorScheme, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { canOpenOutside, goScript, HELLO, openInside, originOf, parseMessage, pushScript, stateScript, type PositionState } from "./bridge";
import { pageHeaders, SITE } from "./config";
import { onPosition, positionStatus, startPosition, stopPosition } from "./position-task";
import { onPushOpened, openedFrom, pushState } from "./push";

function Notice({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {action && <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}><Text style={styles.buttonText}>{action}</Text></Pressable>}
    </View>
  );
}

function Space({ site }: { site: string }) {
  const web = useRef<WebView<object>>(null);
  const [first] = useState(() => openedFrom() ?? "/espace");
  const [canGoBack, setCanGoBack] = useState(false);
  const send = useCallback((s: PositionState) => web.current?.injectJavaScript(stateScript(s)), []);

  useEffect(() => onPosition(send), [send]);
  useEffect(() => onPushOpened((path) => web.current?.injectJavaScript(goScript(path))), []);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (canGoBack) web.current?.goBack(); return canGoBack; });
    return () => sub.remove();
  }, [canGoBack]);

  const onMessage = async ({ nativeEvent }: WebViewMessageEvent) => {
    const m = parseMessage(nativeEvent.data, nativeEvent.url, site);
    if (m?.type === "position-start") await startPosition({ bookingId: m.bookingId, token: m.token });
    else if (m?.type === "position-stop") await stopPosition();
    else if (m?.type === "position-status") send(await positionStatus());
    else if (m) web.current?.injectJavaScript(pushScript(await pushState(m.type === "push-start")));
  };

  return (
    <WebView<object>
      ref={web}
      source={{ uri: `${site}${first}`, headers: pageHeaders }}
      style={styles.web}
      injectedJavaScriptBeforeContentLoaded={HELLO}
      onMessage={(e) => void onMessage(e)}
      onNavigationStateChange={(n) => {
        setCanGoBack(n.canGoBack);
        // Déconnexion : plus aucune position ne part de ce téléphone.
        if (originOf(n.url) === site.toLowerCase() && /^https:\/\/[^/]+\/connexion(?:[/?#]|$)/.test(n.url)) void stopPosition();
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
      renderLoading={() => <View style={[StyleSheet.absoluteFill, styles.notice]}><Text style={styles.text}>Ouverture de ton espace…</Text></View>}
      renderError={() => <Notice title="Pas de connexion" text="Relais VTC ne répond pas. Vérifie ton réseau puis réessaie." action="Réessayer" onPress={() => web.current?.reload()} />}
    />
  );
}

export function App() {
  const dark = useColorScheme() === "dark";
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <SafeAreaView edges={["top"]} style={[styles.web, { backgroundColor: dark ? "#0D1215" : "#F4F3EF" }]}>
        {SITE ? <Space site={SITE} /> : <Notice title="Adresse manquante" text="Cette version a été compilée sans l'adresse de Relais VTC (EXPO_PUBLIC_RELAIS_URL)." />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: "transparent" },
  notice: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 28, backgroundColor: "#0D1215" },
  title: { color: "#F1EFE9", fontSize: 24, fontWeight: "700", textAlign: "center" },
  text: { color: "#A9B4BA", fontSize: 16, lineHeight: 23, textAlign: "center" },
  button: { minHeight: 52, justifyContent: "center", borderRadius: 14, paddingHorizontal: 28, backgroundColor: "#7FD6C2" },
  buttonText: { color: "#0B2A28", fontSize: 17, fontWeight: "700" },
});
