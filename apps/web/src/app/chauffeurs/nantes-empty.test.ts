import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NantesEmpty } from "./nantes-empty";

vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children) }));
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

describe("Nantes sans chauffeur", () => {
  it("le dit clairement, sans prix ni bouton de réservation, et reste utile", () => {
    const html = renderToStaticMarkup(createElement(NantesEmpty));
    expect(html).toContain("Aucun chauffeur n’est affiché pour le moment");
    expect(html).not.toContain('href="/reserver');
    expect(html).toContain("Gare de Nantes");
    expect(html).toContain("Questions fréquentes");
  });
  it("reprend les repères du lieu demandé", () => {
    expect(renderToStaticMarkup(createElement(NantesEmpty, { place: "Gare de Nantes", slug: "gare-de-nantes" }))).toContain("27 boulevard de Stalingrad");
  });
});
