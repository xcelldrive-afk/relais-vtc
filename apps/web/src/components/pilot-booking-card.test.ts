import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PilotBookingCard } from "./pilot-booking-card";
vi.mock("next/link", () => ({ default: ({ children, href }: { children: string; href: string }) => createElement("a", { href }, children) }));
const slug = "recette-nantes";
beforeEach(() => { vi.stubGlobal("React", React); vi.stubEnv("RELAIS_PILOT", "1"); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("carte du premier trajet pilote", () => {
  it("fiche en attente : pas de lien passager ni de demande de vraie pièce", () => {
    const html = renderToStaticMarkup(createElement(PilotBookingCard, { state: { kind: "pending", slug } }));
    expect(html).toContain("Validation pilote en attente");
    expect(html).toContain("Ne dépose aucun justificatif réel");
    expect(html).not.toContain(`href="/${slug}`);
  });
  it("prête : lien relatif Preview prérempli et avertissement visible", () => {
    const href = `/${slug}?vers=aeroport-nantes-atlantique`;
    const html = renderToStaticMarkup(createElement(PilotBookingCard, { state: { kind: "ready", slug, href } }));
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain("Aucun paiement réel");
    expect(html).toContain("coordonnées fictives");
  });
});

describe("même carte dans la vraie version", () => {
  it("aucune consigne d'essai, et la page prête peut être partagée", () => {
    vi.stubEnv("RELAIS_PILOT", "0");
    const all = (["missing", "pending", "tariff_missing", "suspended", "unavailable"] as const).map((kind) => renderToStaticMarkup(createElement(PilotBookingCard, { state: { kind } as never })));
    all.push(renderToStaticMarkup(createElement(PilotBookingCard, { state: { kind: "ready", slug, href: `/${slug}` } as never })));
    for (const html of all) expect(html).not.toMatch(/pilote|fictif|fictive|de test|teste/i);
    expect(all.at(-1)).toContain("Partage ce lien avec tes clients");
  });
});
