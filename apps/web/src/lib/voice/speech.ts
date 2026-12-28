"use client";

/** Micro et voix du navigateur, gratuits et sans clé. Absents ou refusés : tout reste possible en écrivant. */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: Heard) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
type Maker = new () => Recognition;
const maker = (): Maker | null => (typeof window === "undefined" ? null : ((window as unknown as Record<string, Maker | undefined>).SpeechRecognition ?? (window as unknown as Record<string, Maker | undefined>).webkitSpeechRecognition ?? null));
const never = () => () => {};

export type SpeechError = "refused" | "silent" | "failed";
export function useSpeech(onHeard: (text: string) => void) {
  const supported = useSyncExternalStore(never, () => maker() !== null, () => false);
  const [listening, setListening] = useState(false), [interim, setInterim] = useState(""), [error, setError] = useState<SpeechError | null>(null);
  const current = useRef<Recognition | null>(null), heard = useRef(onHeard);
  useEffect(() => { heard.current = onHeard; });
  const stop = useCallback(() => { current.current?.abort(); current.current = null; setListening(false); setInterim(""); }, []);
  const start = useCallback(() => {
    const Make = maker();
    if (!Make) return;
    current.current?.abort();
    window.speechSynthesis?.cancel();
    const rec = new Make();
    let text = "", failed = false;
    Object.assign(rec, { lang: "fr-FR", interimResults: true, continuous: false, maxAlternatives: 1 });
    rec.onresult = (e) => { text = Array.from(e.results, (r) => r[0]!.transcript).join(" ").trim(); if (current.current === rec) setInterim(text); };
    rec.onerror = (e) => {
      if (current.current !== rec || e.error === "aborted") return;
      failed = true; setError(["not-allowed", "service-not-allowed", "audio-capture"].includes(e.error) ? "refused" : e.error === "no-speech" ? "silent" : "failed");
    };
    rec.onend = () => {
      if (current.current !== rec) return;
      current.current = null; setListening(false); setInterim("");
      if (text) heard.current(text); else if (!failed) setError("silent");
    };
    current.current = rec; setError(null); setInterim("");
    try { rec.start(); setListening(true); } catch { current.current = null; setError("failed"); }
  }, []);
  /** Fin de phrase : ce qui est entendu est gardé, contrairement à `stop`. */
  const finish = useCallback(() => current.current?.stop(), []);
  useEffect(() => () => { current.current?.abort(); current.current = null; if (typeof window !== "undefined") window.speechSynthesis?.cancel(); }, []);
  return { supported, listening, interim, error, start, stop, finish };
}

/** Lit à voix haute, puis rappelle. Rend de quoi interrompre. Le délai de secours couvre les navigateurs qui n'annoncent pas la fin. */
export function say(text: string, then: () => void): () => void {
  const synth = window.speechSynthesis;
  let done = false;
  const end = () => { if (!done) { done = true; clearTimeout(timer); then(); } };
  const timer = setTimeout(end, synth && text ? 2500 + text.length * 95 : 0);
  if (synth && text) {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR"; u.onend = end; u.onerror = end;
    const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("fr"));
    if (voice) u.voice = voice;
    synth.speak(u);
  }
  return () => { done = true; clearTimeout(timer); synth?.cancel(); };
}
