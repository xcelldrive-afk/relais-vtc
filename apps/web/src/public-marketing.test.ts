import { readFileSync } from "node:fs";
import { test, expect } from "vitest";
const source = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
test("la vitrine passager ne mélange pas les appels à l'inscription chauffeur", () => {
  const home = source("./app/page.tsx");
  expect(home).not.toContain('href="/inscription"');
  expect(home).not.toContain("Une course, deux chauffeurs");
  expect(home).toContain("/chauffeurs/nantes");
});
test("le portail professionnel dispose de sa propre route", () => {
  const chrome = source("./components/site-chrome.tsx");
  expect(chrome).toContain('href="/professionnels"');
});
test("Nantes est identifiable même sans chauffeur disponible", () => {
  const empty = source("./app/chauffeurs/nantes-empty.tsx");
  expect(empty).toContain("Réserver un VTC à Nantes");
  expect(empty).toContain("Aucun chauffeur affiché");
});
test("les animations de la vitrine respectent les préférences", () => {
  const css = source("./app/globals.css");
  expect(css).toMatch(/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\.relais-marketing-enter/);
});
