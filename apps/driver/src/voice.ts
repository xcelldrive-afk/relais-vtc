import * as Speech from "expo-speech";
import { ExpoSpeechRecognitionModule as Recognizer } from "expo-speech-recognition";
import type { VoiceEvent } from "./bridge";

/**
 * Micro et voix pour « Réservez en parlant » : la page du site ne peut pas utiliser le micro dans l'appli.
 * Le micro ne s'ouvre que sur un appui dans la page. Aucun son ni texte n'est gardé : le texte part à la page, et c'est tout.
 */
let turn = 0;
/** Une écoute abandonnée se termine parfois après le début de la suivante : sa fin ne doit pas couper la nouvelle. */
let live = false;

export function onVoice(send: (e: VoiceEvent) => void): () => void {
  let text = "", failed = false;
  const subs = [
    Recognizer.addListener("start", () => { text = ""; live = true; failed = false; }),
    Recognizer.addListener("result", (e) => { text = e.results[0]?.transcript ?? text; send({ state: "heard", text: text.slice(0, 1000), others: e.results.slice(1, 3).map((r) => r.transcript.slice(0, 1000)) }); }),
    Recognizer.addListener("error", (e) => { if (e.error === "aborted") return; failed = true; send({ state: "error", error: e.error }); }),
    Recognizer.addListener("end", () => { if (live || failed) send({ state: "end" }); live = failed = false; }),
  ];
  return () => { for (const s of subs) s.remove(); voiceStop(true); void Speech.stop(); };
}

export async function voiceStart(send: (e: VoiceEvent) => void, hints: string[] = []): Promise<void> {
  const mine = ++turn;
  try {
    await Speech.stop();
    const permission = await Recognizer.requestPermissionsAsync();
    // Fermé ou relancé pendant la question du système : le micro ne s'ouvre pas dans le vide.
    if (mine !== turn) return;
    if (!permission.granted) { send({ state: "error", error: "not-allowed" }); send({ state: "end" }); return; }
    Recognizer.start({ lang: "fr-FR", interimResults: true, continuous: false, maxAlternatives: 3, addsPunctuation: false, contextualStrings: hints,
      // Une hésitation ne termine pas la phrase. Certains téléphones ignorent ce réglage.
      androidIntentOptions: { EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 2000, EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 1500 } });
  } catch { send({ state: "error", error: "service-not-allowed" }); send({ state: "end" }); }
}
/** `drop` : ce qui est en cours est oublié. Sinon la phrase est terminée et rendue. */
export function voiceStop(drop: boolean): void {
  if (drop) { turn++; live = false; }
  try { if (drop) Recognizer.abort(); else Recognizer.stop(); } catch { /* déjà arrêté */ }
}

export function voiceSay(text: string, done: () => void): void {
  void Speech.stop().catch(() => {}).then(() => Speech.speak(text, { language: "fr-FR", onDone: done, onError: done }));
}
export const voiceHush = (): void => { void Speech.stop().catch(() => {}); };
