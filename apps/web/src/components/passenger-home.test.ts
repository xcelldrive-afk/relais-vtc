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

const render = (drivers: DirectoryEntry[]) => renderToStaticMarkup(createElement(PassengerHome, { drivers, today: "2026-12-28" }));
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
  it("met le prix et les transferts utiles avant la carte et les régions", () => {
    const html = renderToStaticMarkup(createElement(PassengerHome, { drivers: [driver("Nantes")], today: "2026-12-28", orders: false }));
    const hero = html.slice(0, html.indexOf('id="regions"'));
    expect(hero).toContain("Voir mon prix");
    expect(hero).toContain('href="/guides/taxi-aeroport"');
    expect(hero).toContain('href="/guides/taxi-gare"');
  });
  it("raconte la course en entier dans la page, même sans le dessin", () => {
    const html = render([driver("Nantes")]);
    for (const s of ["Vous indiquez votre trajet", "Votre course est confirmée", "Vous suivez son arrivée", "Vous êtes arrivé"]) expect(html).toContain(`<h3>${s}</h3>`);
    expect(html).toContain('<canvas aria-hidden="true"'); expect(html).toContain("<noscript>");
    expect(html).toContain("jusqu’à 2 heures avant la prise en charge"); expect(html).toContain("60 minutes à l’aéroport");
  });
  it("les événements portent leur date publiée", () => expect(render([])).toContain("Du 27 au 31 janvier 2027"));
});
