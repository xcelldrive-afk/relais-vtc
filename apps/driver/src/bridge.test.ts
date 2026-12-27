import { expect, it } from "vitest";
import { canOpenOutside, openInside, originOf, parseMessage, pushPath } from "./bridge";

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
it("une notification n'ouvre que l'espace chauffeur", () => {
  for (const url of ["/espace", `/espace/propositions/offre/${ID}`, "/espace/courses?vue=a-traiter"]) expect(pushPath({ url })).toBe(url);
  for (const url of ["https://pirate.test/", "//pirate.test", "/espaces", "/admin", "/espace/../admin", "/espace/'+alert(1)", 3, undefined]) expect(pushPath({ url })).toBeNull();
  expect(pushPath(null)).toBeNull();
});
