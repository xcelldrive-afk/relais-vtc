import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingJourney } from "./onboarding-journey";
vi.mock("next/link", () => ({ default: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children) }));
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

describe("parcours d'inscription premium", () => {
  it("explique les trois étapes réelles sans promettre une validation immédiate", () => {
    const html = renderToStaticMarkup(createElement(OnboardingJourney, null, createElement("form", null, "Inscription")));
    expect(html).toContain("Créer mon compte chauffeur");
    expect(html).toContain("Confirmer mon e-mail");
    expect(html).toContain("Compléter mon profil");
    expect(html).toContain('aria-current="step"');
    expect(html).toContain("<form>Inscription</form>");
    expect(html).toContain("validation du profil");
  });
  it("met en avant la relation client et le choix de commission", () => {
    const html = renderToStaticMarkup(createElement(OnboardingJourney, null));
    expect(html).toContain("Tes clients restent les tiens");
    expect(html).toContain("avec ou sans commission");
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain("revenu garanti");
  });
});
