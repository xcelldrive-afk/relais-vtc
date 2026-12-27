import { describe, expect, it } from "vitest";
import { type MessageContext, quoteMessage, renderMessage, smsLink, whatsappLink } from "./messages";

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
      "Bonjour Madame Durand, je suis en route. Arrivée prévue à 14:25 à la gare de Nantes, sortie Sud. Suivez votre course ici : https://relais.vtc/s/8F2K",
    ));

  it("sans lien de suivi, la phrase disparaît", () =>
    expect(renderMessage("en_route", "fr", { ...ctx, trackingUrl: undefined })).not.toContain("Suivez"));

  it("confirmation, avec le lien de suivi", () =>
    expect(renderMessage("confirm", "fr", ctx)).toBe(
      "Bonjour Madame Durand, votre course est confirmée pour 14:30 à la gare de Nantes, sortie Sud. Votre chauffeur : Peugeot 508 noire. Suivez votre course ici : https://relais.vtc/s/8F2K",
    ));

  it("confirmation sans lien : inchangée", () =>
    expect(renderMessage("confirm", "fr", { ...ctx, trackingUrl: undefined })).toBe(
      "Bonjour Madame Durand, votre course est confirmée pour 14:30 à la gare de Nantes, sortie Sud. Votre chauffeur : Peugeot 508 noire.",
    ));

  it("confirmation en anglais, avec le lien", () =>
    expect(renderMessage("confirm", "en", ctx)).toContain("Your car: Peugeot 508 noire. Track your ride here: https://relais.vtc/s/8F2K"));

  it("sur place, avec pancarte", () =>
    expect(renderMessage("arrived", "fr", { ...ctx, welcomeSign: true })).toBe(
      "Je suis sur place à la gare de Nantes, sortie Sud, Peugeot 508 noire. Je vous attends avec une pancarte à votre nom.",
    ));

  it("retard", () => expect(renderMessage("late", "fr", { ...ctx, delayMin: 10 })).toContain("environ 10 minutes de retard"));

  it("course terminée avec demande d'avis", () =>
    expect(renderMessage("done", "fr", { ...ctx, civility: "Mme", reviewUrl: "https://g.page/r/xcell/review" })).toBe(
      "Merci pour votre confiance, Madame Durand. Votre avis m'aide beaucoup : https://g.page/r/xcell/review À bientôt !",
    ));
  it("demande d'avis en anglais", () =>
    expect(renderMessage("done", "en", { ...ctx, civility: null, reviewUrl: "https://g.page/r/x" })).toBe(
      "Thank you for riding with me, Durand. Your review helps me a lot: https://g.page/r/x See you soon!",
    ));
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

describe("quoteMessage", () => {
  const q = { lastName: "Durand", company: "Goloire Cab", pickupAt: new Date("2026-12-18T05:00:00Z"), url: "https://relais.example/devis/abc" };
  it("français, heure de Paris", () => {
    expect(quoteMessage("fr", q)).toBe("Bonjour Durand, voici votre devis Goloire Cab pour la course du 18/12 à 06:00 : https://relais.example/devis/abc");
  });
  it("anglais", () => {
    expect(quoteMessage("en", q)).toBe("Hello Durand, here is your quote from Goloire Cab for your ride on 18/12 at 6:00 am: https://relais.example/devis/abc");
  });
});

describe("message « indisponible »", () => {
  it("refus poli, au vouvoiement, avec le jour et l'heure", async () => {
    const { renderMessage } = await import("./messages");
    const ctx = { civility: "Mme" as const, lastName: "Durand", pickupAddress: "Gare", pickupAt: new Date("2026-12-18T05:00:00Z"), vehicleLabel: "Peugeot 508" };
    expect(renderMessage("unavailable", "fr", ctx)).toBe(
      "Bonjour Madame Durand, je suis désolé : je ne suis pas disponible pour votre course du 18/12 à 06:00. Merci d'avoir pensé à moi.",
    );
    expect(renderMessage("unavailable", "en", ctx)).toBe(
      "Hello Mrs Durand, I'm sorry: I'm not available for your ride on 18/12 at 6:00 am. Thank you for thinking of me.",
    );
  });
});

describe("validateTemplate (messages personnalisés)", () => {
  it("accepte les repères connus et nettoie les espaces", async () => {
    const { validateTemplate } = await import("./messages");
    expect(validateTemplate("  Bonjour {salutation}, rendez-vous à {heure} devant {lieu}. Signé Mehdi  ")).toEqual({
      ok: true, body: "Bonjour {salutation}, rendez-vous à {heure} devant {lieu}. Signé Mehdi",
    });
  });

  it("refuse un repère inconnu, en le nommant", async () => {
    const { validateTemplate } = await import("./messages");
    expect(validateTemplate("Bonjour {prenom}")).toEqual({ ok: false, reason: "unknown", detail: "{prenom}" });
  });

  it("refuse un texte vide ou trop long (600 caractères au plus)", async () => {
    const { validateTemplate } = await import("./messages");
    expect(validateTemplate("   ")).toEqual({ ok: false, reason: "empty" });
    expect(validateTemplate("x".repeat(601))).toEqual({ ok: false, reason: "too_long" });
  });

  it("le message personnalisé est utilisé à la place du texte par défaut", () => {
    expect(renderMessage("confirm", "fr", { ...ctx, trackingUrl: undefined }, { confirm: "C'est noté {salutation}, {heure} à {lieu}." })).toBe(
      "C'est noté Madame Durand, 14:30 à la gare de Nantes, sortie Sud.",
    );
  });

  it("liste des repères disponibles", async () => {
    const { MESSAGE_PLACEHOLDERS } = await import("./messages");
    expect(Object.keys(MESSAGE_PLACEHOLDERS)).toEqual(["salutation", "heure", "jour", "eta", "lieu", "vehicule", "retard", "suivi", "pancarte", "facture", "avis"]);
  });
});
