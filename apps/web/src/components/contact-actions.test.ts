import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ContactActions } from "./contact-actions";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const render = (phone: string | null, email: string | null, message?: string) =>
  renderToStaticMarkup(createElement(ContactActions, { title: "Contacter le client", phone, email, message }));

describe("actions de communication", () => {
  it("ouvre les quatre canaux avec un numéro normalisé et un texte encodé", () => {
    const html = render("06 12 34 56 78", "client+test@example.test", "Bonjour, à propos du trajet ?");
    expect(html).toContain('href="tel:+33612345678"');
    expect(html).toContain('href="sms:+33612345678?body=Bonjour%2C%20%C3%A0%20propos%20du%20trajet%20%3F"');
    expect(html).toContain('https://wa.me/33612345678?text=Bonjour%2C%20%C3%A0%20propos%20du%20trajet%20%3F');
    expect(html).toContain('mailto:client%2Btest@example.test?');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("Aucun message n’est envoyé automatiquement");
  });
  it("n'invente aucun contact, et n'affiche aucun lien invalide", () => {
    const html = render("javascript:alert(1)", "test@example.test?bcc=other@example.test");
    expect(html).not.toContain("href=");
    expect(html).toContain("Aucune coordonnée valide");
  });
  it("propose l'e-mail seul si le numéro manque", () => {
    const html = render(null, "client@example.test");
    expect(html).toContain("mailto:client@example.test?");
    expect(html).not.toContain("tel:");
    expect(html).not.toContain("wa.me");
  });
  it("ne transmet pas de lien de suivi ou données de course implicites", () => {
    const html = render("+33612345678", null);
    expect(html).not.toContain("suivi/");
    expect(html).not.toContain("mailto:");
    expect(html).toContain("WhatsApp");
  });
});
