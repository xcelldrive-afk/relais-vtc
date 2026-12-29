import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./actions", () => ({ estimateAction: vi.fn(), submitRequestAction: vi.fn() }));
beforeEach(() => vi.stubGlobal("React", React));
const { RequestForm } = await import("./request-form");
const html = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(RequestForm, { slug: "exemple", seats: 4, options: {}, pilot: true, ...props }));
const home = { id: "1", kind: "home" as const, name: "Domicile", label: "1 rue Exemple, Nantes", lon: -1.5, lat: 47.2 };

describe("page d'un chauffeur : voix et adresses enregistrées", () => {
  it("la voix est proposée sur la page du chauffeur, une seule fois dans le portail", () => {
    expect(html({})).toContain("Réservez en parlant");
    expect(html({ embedded: true })).not.toContain("Réservez en parlant");
    expect(html({ pilot: false })).not.toContain("Réservez en parlant");
  });
  it("les adresses du passager servent d'exemple ; sans adresse, un lien pour les enregistrer ; un visiteur ne voit rien", () => {
    expect(html({ saved: [home] })).toContain("de chez moi"); expect(html({ saved: [home] })).not.toContain("Enregistrer mon domicile");
    expect(html({ saved: [] })).toContain("Enregistrer mon domicile et mon travail");
    expect(html({})).not.toContain("Enregistrer mon domicile"); expect(html({})).not.toContain("/passager/adresses");
  });
});
