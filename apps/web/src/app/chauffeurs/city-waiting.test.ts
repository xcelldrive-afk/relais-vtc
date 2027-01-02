import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CITY_GUIDES } from "@/lib/city-guides";
import { CityWaiting } from "./city-waiting";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children) }));
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());
const html = (props: Parameters<typeof CityWaiting>[0]) => renderToStaticMarkup(createElement(CityWaiting, props));

describe("ville sans chauffeur", () => {
  it("le dit clairement, sans prix ni bouton de réservation, et reste utile", () => {
    for (const slug of ["nantes", ...Object.keys(CITY_GUIDES)]) {
      const page = html({ slug });
      expect(page, slug).toContain("aucun chauffeur réservable pour le moment");
      expect(page, slug).not.toContain('href="/reserver');
      expect(page, slug).not.toMatch(/\d\s?€(?! par tranche)/);
      expect(page, slug).toContain("Questions fréquentes");
      expect(page.match(/<h1/g), slug).toHaveLength(1);
    }
  });
  it("quand Relais VTC attribue les courses : réservation ouverte, sans prétendre qu'un chauffeur est installé", () => {
    const page = html({ slug: "tours", orders: true });
    expect(page).toContain("Relais VTC vous attribue un chauffeur");
    expect(page).toContain("Voir les prix");
    expect(page).not.toContain("aucun chauffeur réservable");
    expect(page).not.toMatch(/\d+ chauffeurs? réservable/);
  });
  it("reprend les repères du lieu demandé", () => {
    expect(html({ slug: "nantes", place: { name: "Gare de Nantes", slug: "gare-de-nantes" } })).toContain("27 boulevard de Stalingrad");
  });
  it("cite ses sources avec leur date, et la limite des durées", () => {
    const page = html({ slug: "tours", roads: [{ from: "Gare de Saint-Pierre-des-Corps", to: "Gare de Tours", fromSlug: "a", toSlug: "b", distanceM: 3400, durationS: 540 }] });
    expect(page).toContain("28 décembre 2026");
    expect(page).toContain("10\u00a0min");
    expect(page).toContain("hors circulation");
  });
});
