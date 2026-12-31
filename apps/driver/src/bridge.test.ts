import { expect, it } from "vitest";
import { canOpenOutside, openInside, originOf, parseMessage, pushPath, voiceScript } from "./bridge";

const SITE = "https://relais.example.test", ID = "22222222-2222-2222-2222-222222222222";
const start = JSON.stringify({ type: "position-start", bookingId: ID, token: "abc.def" });

it("n'écoute que les pages de notre site", () => {
  expect(parseMessage(start, `${SITE}/espace/conduite`, SITE)).toMatchObject({ type: "position-start", bookingId: ID });
  for (const page of ["https://pirate.test/", `${SITE}.pirate.test/`, "http://relais.example.test/", "https://relais.example.test@pirate.test/", ""]) expect(parseMessage(start, page, SITE)).toBeNull();
});
it("refuse les messages mal formés", () => {
  for (const m of ["", "null", "{}", '{"type":"autre"}', JSON.stringify({ type: "position-start", bookingId: "x", token: "a.b" }), JSON.stringify({ type: "position-start", bookingId: ID, token: "a b" })]) expect(parseMessage(m, SITE, SITE)).toBeNull();
});
it("GPS et téléphone s'ouvrent dehors, les pages dedans", () => {
  expect(openInside(`${SITE}/espace`, SITE)).toBe(true);
  expect(openInside("https://www.google.com/maps/dir/?api=1", SITE)).toBe(false);
  expect(canOpenOutside("tel:+33600000000")).toBe(true);
  expect(canOpenOutside("javascript:alert(1)")).toBe(false);
  expect(canOpenOutside("file:///etc/passwd")).toBe(false);
});
it("lit l'origine sans se laisser tromper", () => { expect(originOf("https://a.test/x?y=https://b.test")).toBe("https://a.test"); });
it("notifications : seule une page de notre site peut les demander", () => {
  expect(parseMessage('{"type":"push-start"}', `${SITE}/espace/notifications`, SITE)).toEqual({ type: "push-start" });
  expect(parseMessage('{"type":"push-status"}', "https://pirate.test/", SITE)).toBeNull();
});
it("micro : seulement depuis notre site, et texte à lire borné", () => {
  expect(parseMessage('{"type":"voice-start"}', `${SITE}/reserver`, SITE)).toEqual({ type: "voice-start" });
  expect(parseMessage('{"type":"voice-start"}', "https://pirate.test/", SITE)).toBeNull();
  // Noms de lieux attendus : textes courts seulement, 120 au plus.
  expect(parseMessage(JSON.stringify({ type: "voice-start", hints: ["Rezé", 3, "", "a".repeat(41), { x: 1 }] }), SITE, SITE)).toEqual({ type: "voice-start", hints: ["Rezé"] });
  expect(parseMessage(JSON.stringify({ type: "voice-start", hints: Array(200).fill("Rezé") }), SITE, SITE)).toMatchObject({ hints: { length: 120 } });
  expect(parseMessage(JSON.stringify({ type: "voice-say", id: 1, text: "Où allez-vous ?" }), SITE, SITE)).toEqual({ type: "voice-say", id: 1, text: "Où allez-vous ?" });
  for (const m of [{ id: 1, text: "" }, { id: 1, text: "a".repeat(601) }, { id: "1", text: "a" }, { text: "a" }]) expect(parseMessage(JSON.stringify({ type: "voice-say", ...m }), SITE, SITE)).toBeNull();
});
it("ce qui est entendu arrive en donnée, jamais en code", () => {
  let got: unknown;
  const window = { dispatchEvent: (e: { detail: unknown }) => { got = e.detail; } }, text = `"});alert(1);//</script>\u2028\n'`;
  class CustomEvent { detail: unknown; constructor(_: string, o: { detail: unknown }) { this.detail = o.detail; } }
  new Function("window", "CustomEvent", voiceScript({ state: "heard", text }))(window, CustomEvent);
  expect(got).toEqual({ state: "heard", text: text.replace("\u2028", " ") });
});
it("une notification n'ouvre que l'espace chauffeur", () => {
  for (const url of ["/espace", `/espace/propositions/offre/${ID}`, "/espace/courses?vue=a-traiter"]) expect(pushPath({ url })).toBe(url);
  for (const url of ["https://pirate.test/", "//pirate.test", "/espaces", "/admin", "/espace/../admin", "/espace/'+alert(1)", 3, undefined]) expect(pushPath({ url })).toBeNull();
  expect(pushPath(null)).toBeNull();
});
it("GPS disponible : une session distincte réservée à l’espace chauffeur",()=>{
  const start='{"type":"availability-start","token":"abc.def"}';
  expect(parseMessage(start,SITE+"/espace/profil/courses-xcell",SITE)).toEqual({type:"availability-start",token:"abc.def"});
  expect(parseMessage(start,SITE+"/reserver",SITE)).toBeNull();
  expect(parseMessage(start,"https://other.example/espace",SITE)).toBeNull();
  expect(parseMessage('{"type":"availability-stop"}',SITE+"/espace",SITE)).toEqual({type:"availability-stop"});
  expect(parseMessage('{"type":"availability-start","token":"bad"}',SITE+"/espace",SITE)).toBeNull();
});
