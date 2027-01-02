import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RideDraft } from "@relais/shared";
import { done, originalIntakeText, PastePanel, type IntakeReader } from "./paste-panel";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());
const html = (reader?: IntakeReader) => renderToStaticMarkup(createElement(PastePanel, { onDraft: () => {}, reader }));

it("annonce Anthropic et accepte les captures par défaut", () => {
  expect(html()).toContain("Anthropic");
  expect(html()).toContain("Une capture");
});
it("en secours Mistral : le bon service est annoncé et les captures, non lues, ne sont pas proposées", () => {
  const h = html("mistral");
  expect(h).toContain("Mistral");
  expect(h).not.toContain("Anthropic");
  expect(h).not.toContain("Une capture");
  expect(h).toContain("Un vocal");
});
it("lecteur intégré : texte seulement, aucun service extérieur annoncé", () => {
  const h = html("local");
  expect(h).toContain("sans IA extérieure");
  expect(h).not.toMatch(/Mistral|Anthropic|Un vocal|Une capture/);
});
it("dit ce qui manque dans la demande", () => {
  const d = { pickupAddress: "Gare", dropoffAddress: null, pickupAt: null } as RideDraft;
  expect(done(d)).toContain("il manque l’arrivée et l’heure");
  expect(done({ ...d, dropoffAddress: "Rezé", pickupAt: "2027-01-01T09:00" })).not.toContain("manque");
});

it("l'indice reçoit uniquement le texte de cette lecture, jamais le texte précédent pour une capture ou un vocal",()=>{
 expect(originalIntakeText("text","Platform: Trip.com")).toBe("Platform: Trip.com");
 expect(originalIntakeText("image","ancien texte")).toBeUndefined();
 expect(originalIntakeText("audio","ancien texte")).toBeUndefined();
 expect(originalIntakeText("text","x".repeat(4001))).toBeUndefined();
 expect(originalIntakeText("text",null)).toBeUndefined();
});
