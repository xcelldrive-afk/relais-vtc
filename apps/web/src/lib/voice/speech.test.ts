import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { hush, NativeRecognition, say } from "./speech";

const sent: { type: string; id?: number; text?: string }[] = [];
const event = (detail: object) => window.dispatchEvent(Object.assign(new Event("relais-voice"), { detail }));
beforeEach(() => {
  sent.length = 0; vi.useFakeTimers();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { RelaisNative: { version: 4 }, ReactNativeWebView: { postMessage: (m: string) => sent.push(JSON.parse(m)) } }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it("appli : l'écoute rend le texte puis la fin, et plus rien après", () => {
  const rec = new NativeRecognition(), got: string[] = [];
  rec.onresult = (e) => got.push(e.results[0]![0]!.transcript); rec.onend = () => got.push("fin"); rec.onerror = (e) => got.push(e.error);
  rec.start(); event({ state: "heard", text: "demain" }); event({ state: "heard", text: "demain à 9h" }); rec.stop(); event({ state: "end" }); event({ state: "heard", text: "trop tard" });
  expect(got).toEqual(["demain", "demain à 9h", "fin"]);
  rec.abort(); // déjà finie : l'appli n'est pas dérangée
  expect(sent.map((m) => m.type)).toEqual(["voice-start", "voice-end"]);
});
it("appli : abandonner fait taire la page tout de suite", () => {
  const rec = new NativeRecognition(), end = vi.fn(); rec.onend = end;
  rec.start(); rec.abort(); event({ state: "end" });
  expect(end).not.toHaveBeenCalled(); expect(sent.at(-1)).toEqual({ type: "voice-abort" });
});
it("appli : la question est lue par le téléphone, une seule suite, même si la fin n'arrive jamais", () => {
  const next = vi.fn(); say("Où allez-vous ?", next);
  const id = sent[0]!.id!; expect(sent[0]).toEqual({ type: "voice-say", id, text: "Où allez-vous ?" });
  event({ state: "said", id: id + 1 }); expect(next).not.toHaveBeenCalled();
  event({ state: "said", id }); vi.runAllTimers(); expect(next).toHaveBeenCalledTimes(1);
  const late = vi.fn(); say("Encore ?", late); vi.runAllTimers(); expect(late).toHaveBeenCalledTimes(1);
  const cut = vi.fn(); say("Coupée", cut)(); vi.runAllTimers(); expect(cut).not.toHaveBeenCalled(); expect(sent.at(-1)!.type).toBe("voice-hush");
});
it("ancienne appli ou navigateur sans voix : la suite arrive, sans message à l'appli", () => {
  vi.stubGlobal("window", Object.assign(new EventTarget(), { RelaisNative: { version: 3 }, ReactNativeWebView: { postMessage: (m: string) => sent.push(JSON.parse(m)) } }));
  const next = vi.fn(); say("Où ?", next); hush(); vi.runAllTimers();
  expect(next).toHaveBeenCalledTimes(1); expect(sent).toEqual([]);
});
it("appli récente : noms de lieux envoyés, autres transcriptions reçues ; ancienne : message d'avant", () => {
  const rec = new NativeRecognition(); rec.start();
  expect(sent.at(-1)).toEqual({ type: "voice-start" });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { RelaisNative: { version: 5 }, ReactNativeWebView: { postMessage: (m: string) => sent.push(JSON.parse(m)) } }));
  const recent = new NativeRecognition(), got: string[][] = []; recent.onresult = (e) => got.push(Array.from(e.results[0]!, (a) => a.transcript));
  recent.start(); event({ state: "heard", text: "vert tout", others: ["Vertou"] });
  expect(sent.at(-1)).toMatchObject({ type: "voice-start", hints: expect.arrayContaining(["Rezé", "Vertou", "La Baule"]) });
  expect(JSON.stringify(sent.at(-1)).length).toBeLessThan(4000);
  expect(got).toEqual([["vert tout", "Vertou"]]);
});
