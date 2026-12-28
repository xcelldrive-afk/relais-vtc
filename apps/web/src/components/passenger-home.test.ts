import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DirectoryEntry } from "@/lib/directory";
import { PassengerHome } from "./passenger-home";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => async () => [] }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children) }));
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const render = (drivers: DirectoryEntry[], orders = false) => renderToStaticMarkup(createElement(PassengerHome, { drivers, orders, today: "2026-12-28" }));
const driver = (city: string): DirectoryEntry => ({ slug: "x", company: "X", city, vehicle: null, category: null, seats: null, minimumCents: 3000, since: new Date(0), photoKey: null });

describe("accueil national", () => {
  it("mène à chaque région, sans annoncer de chauffeur là où il n'y en a pas", () => {
    const html = render([]);
    for (const slug of ["bretagne", "corse", "ile-de-france", "pays-de-la-loire"]) expect(html).toContain(`href="/chauffeurs/region/${slug}"`);
    expect(html).toContain("Les réservations ouvrent région par région");
    expect(html).not.toMatch(/\d+ chauffeurs?</);
    // Personne à réserver : pas de bouton qui le laisse croire.
    expect(html).not.toContain('href="/reserver"');
    expect(html).not.toContain("partout en France");
  });
  it("compte les vrais chauffeurs de la région", () => {
    const html = render([driver("Nantes"), driver("Angers")]);
    expect(html).toContain("2 chauffeurs<");
    expect(html).toContain('href="/reserver"');
    expect(html).toContain("Les régions en vert ont un chauffeur réservable");
  });
  it("présente la recherche, le film et des destinations accessibles sans script", () => {
    const html = render([]);
    expect(html).toContain('data-layout="cinematic"');
    expect(html).toContain('aria-label="Destinations populaires"');
    expect(html).toContain('aria-label="Rechercher un lieu"');
    expect(html).toContain('href="/chauffeurs/region/pays-de-la-loire#aeroport-nantes-atlantique"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('Course confirmée');
  });
  it("affiche l’action de réservation uniquement lorsque le service le permet", () => {
    expect(render([], true)).toContain('href="/reserver"');
    expect(render([])).not.toContain('href="/reserver"');
  });
  it("les événements portent leur date publiée", () => expect(render([])).toContain("Du 27 au 31 janvier 2027"));
});
