import { expect, it } from "vitest";
import { parseWhatsAppChoice, whatsAppPreferenceEnabled, mayReplyOnWhatsApp } from "./whatsapp-preference";

it("seule une décision explicite peut enregistrer le choix", () => {
  expect(parseWhatsAppChoice("connect")).toBe(true);
  expect(parseWhatsAppChoice("disconnect")).toBe(false);
  for (const bad of [null, "", "on", "1", "true", "driver"]) expect(parseWhatsAppChoice(bad)).toBeNull();
});
it("n'expose les préférences qu'en preview isolée après migration", () => {
  const pilot = { VERCEL_ENV: "preview", RELAIS_PILOT: "1", RELAIS_PILOT_WHATSAPP_PREFERENCES: "1" };
  expect(whatsAppPreferenceEnabled(pilot)).toBe(true);
  expect(whatsAppPreferenceEnabled({ ...pilot, VERCEL_ENV: "production" })).toBe(false);
  expect(whatsAppPreferenceEnabled({ ...pilot, RELAIS_PILOT: "0" })).toBe(false);
  expect(whatsAppPreferenceEnabled({ ...pilot, RELAIS_PILOT_WHATSAPP_PREFERENCES: "0" })).toBe(false);
});
it("une préférence ne constitue pas une connexion ni l'autorisation de répondre", () => {
  const verified = { optedIn: true, connectionVerified: true, inboundVerified: true, sameDriver: true, automationEnabled: true };
  expect(mayReplyOnWhatsApp(verified)).toBe(true);
  for (const key of Object.keys(verified) as (keyof typeof verified)[]) expect(mayReplyOnWhatsApp({ ...verified, [key]: false })).toBe(false);
});
