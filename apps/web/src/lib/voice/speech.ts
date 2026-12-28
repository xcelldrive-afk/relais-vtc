"use client";

/** Micro et voix du navigateur, gratuits et sans clé. Absents ou refusés : tout reste possible en écrivant. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { nativeHintsReady, nativeVoiceReady, onNativeVoice, toNative } from "@/lib/native-app";
import { SPOKEN_NAMES } from "./names";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
type Maker = new () => Recognition;
/** Dans l'appli, la page n'a pas accès au micro : l'appli écoute et envoie le texte. Même usage que celui du navigateur. */
export class NativeRecognition implements Recognition {
  lang = "fr-FR"; interimResults = true; continuous = false; maxAlternatives = 1;
  onresult: Recognition["onresult"] = null; onerror: Recognition["onerror"] = null; onend: Recognition["onend"] = null;
  private off: (() => void) | null = null;
  start() {
    this.off?.();
    this.off = onNativeVoice((e) => {
      if (e.state === "heard") this.onresult?.({ results: [Object.assign([e.text, ...(e.others ?? [])].map((transcript) => ({ transcript })), { isFinal: false })] });
      else if (e.state === "error") this.onerror?.({ error: e.error });
      else if (e.state === "end") { this.off?.(); this.off = null; this.onend?.(); }
    });
    toNative(nativeHintsReady() ? { type: "voice-start", hints: SPOKEN_NAMES } : { type: "voice-start" });
  }
  stop() { toNative({ type: "voice-end" }); }
  abort() { if (this.off) { this.off(); this.off = null; toNative({ type: "voice-abort" }); } }
}
const maker = (): Maker | null => (typeof window === "undefined" ? null : nativeVoiceReady() ? NativeRecognition : ((window as unknown as Record<string, Maker | undefined>).SpeechRecognition ?? (window as unknown as Record<string, Maker | undefined>).webkitSpeechRecognition ?? null));
const never = () => () => {};

export type SpeechError = "refused" | "silent" | "failed";
/** `texts` : ce qui a été entendu, puis les autres transcriptions possibles, de la plus à la moins probable. */
export function useSpeech(onHeard: (texts: string[]) => void) {
  const supported = useSyncExternalStore(never, () => maker() !== null, () => false);
  const [listening, setListening] = useState(false), [interim, setInterim] = useState(""), [error, setError] = useState<SpeechError | null>(null);
  const current = useRef<Recognition | null>(null), heard = useRef(onHeard);
  useEffect(() => { heard.current = onHeard; });
  const stop = useCallback(() => { current.current?.abort(); current.current = null; setListening(false); setInterim(""); }, []);
  const start = useCallback(() => {
    const Make = maker();
    if (!Make) return;
    current.current?.abort();
    hush();
    const rec = new Make();
    let text = "", others: string[] = [], failed = false;
    Object.assign(rec, { lang: "fr-FR", interimResults: true, continuous: false, maxAlternatives: 3 });
    rec.onresult = (e) => { text = Array.from(e.results, (r) => r[0]!.transcript).join(" ").trim(); others = e.results.length === 1 ? Array.from(e.results[0]!, (a) => a.transcript.trim()).slice(1).filter(Boolean) : []; if (current.current === rec) setInterim(text); };
    rec.onerror = (e) => {
      if (current.current !== rec || e.error === "aborted") return;
      failed = true; setError(["not-allowed", "service-not-allowed", "audio-capture"].includes(e.error) ? "refused" : e.error === "no-speech" ? "silent" : "failed");
    };
    rec.onend = () => {
      if (current.current !== rec) return;
      current.current = null; setListening(false); setInterim("");
      if (text) heard.current([text, ...others]); else if (!failed) setError("silent");
    };
    current.current = rec; setError(null); setInterim("");
    try { rec.start(); setListening(true); } catch { current.current = null; setError("failed"); }
  }, []);
  /** Fin de phrase : ce qui est entendu est gardé, contrairement à `stop`. */
  const finish = useCallback(() => current.current?.stop(), []);
  useEffect(() => () => { current.current?.abort(); current.current = null; hush(); }, []);
  return { supported, listening, interim, error, start, stop, finish };
}

/** Se taire tout de suite. */
export function hush(): void {
  if (typeof window === "undefined") return;
  if (nativeVoiceReady()) toNative({ type: "voice-hush" }); else window.speechSynthesis?.cancel();
}
let lines = 0;
/** Lit à voix haute, puis rappelle. Rend de quoi interrompre. Le délai de secours couvre les navigateurs qui n'annoncent pas la fin. */
export function say(text: string, then: () => void): () => void {
  const native = nativeVoiceReady(), synth = window.speechSynthesis, id = ++lines;
  let done = false, off = () => {};
  const end = () => { if (!done) { done = true; clearTimeout(timer); off(); then(); } };
  const timer = setTimeout(end, (synth || native) && text ? 2500 + text.length * 95 : 0);
  if (native && text) {
    off = onNativeVoice((e) => { if (e.state === "said" && e.id === id) end(); });
    toNative({ type: "voice-say", id, text: text.slice(0, 600) });
  } else if (synth && text) {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR"; u.onend = end; u.onerror = end;
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("fr"));
    if (voice) u.voice = voice;
    synth.speak(u);
  }
  return () => { done = true; clearTimeout(timer); off(); hush(); };
}
