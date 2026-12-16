import { describe, expect, it } from "vitest";
import { type MessageContext, renderMessage, smsLink, whatsappLink } from "./messages";

const ctx: MessageContext = {
  civility: "Mme",
  lastName: "Durand",
  pickupAddress: "la gare de Nantes, sortie Sud",
  pickupAt: new Date("2026-12-12T13:30:00Z"),
  etaAt: new Date("2026-12-12T13:25:00Z"),
  vehicleLabel: "Peugeot 508 noire",
  trackingUrl: "https://relais.vtc/s/8F2K",
};

describe("renderMessage", () => {
  it("en route, en français, avec suivi", () =>
    expect(renderMessage("en_route", "fr", ctx)).toBe(
      "Bonjour Madame Durand, je suis en route. Arrivée prévue à 14:25 à la gare de Nantes, sortie Sud. Suivez-moi ici : https://relais.vtc/s/8F2K",
    ));

  it("sans lien de suivi, la phrase disparaît", () =>
    expect(renderMessage("en_route", "fr", { ...ctx, trackingUrl: undefined })).not.toContain("Suivez-moi"));

  it("confirmation", () =>
    expect(renderMessage("confirm", "fr", ctx)).toBe(
      "Bonjour Madame Durand, votre course est confirmée pour 14:30 à la gare de Nantes, sortie Sud. Votre chauffeur : Peugeot 508 noire.",
    ));

  it("sur place, avec pancarte", () =>
    expect(renderMessage("arrived", "fr", { ...ctx, welcomeSign: true })).toBe(
      "Je suis sur place à la gare de Nantes, sortie Sud, Peugeot 508 noire. Je vous attends avec une pancarte à votre nom.",
    ));

  it("retard", () => expect(renderMessage("late", "fr", { ...ctx, delayMin: 10 })).toContain("environ 10 minutes de retard"));

  it("course terminée avec facture", () =>
    expect(renderMessage("done", "fr", { ...ctx, civility: "M.", invoiceUrl: "https://relais.vtc/f/1" })).toBe(
      "Merci pour votre confiance, Monsieur Durand. Votre facture est ici : https://relais.vtc/f/1. À bientôt !",
    ));

  it("sans civilité, le nom seul", () => expect(renderMessage("late", "fr", { ...ctx, civility: null, delayMin: 5 })).toMatch(/^Bonjour Durand,/));

  it("heure anglaise", () => {
    const m = renderMessage("confirm", "en", ctx);
    expect(m).toContain("2:30 pm");
    expect(m).toContain("Mrs Durand");
  });

  it("modèle personnalisé", () =>
    expect(renderMessage("arrived", "fr", ctx, { arrived: "Je suis là, {vehicule}." })).toBe("Je suis là, Peugeot 508 noire."));

  it("variable inconnue laissée telle quelle", () =>
    expect(renderMessage("arrived", "fr", ctx, { arrived: "Code {porte}" })).toBe("Code {porte}"));
});

describe("liens", () => {
  it("WhatsApp", () =>
    expect(whatsappLink("+33612345678", "Bonjour à vous")).toBe("https://wa.me/33612345678?text=Bonjour%20%C3%A0%20vous"));
  it("SMS", () => expect(smsLink("+33612345678", "Bonjour")).toBe("sms:+33612345678?body=Bonjour"));
});
