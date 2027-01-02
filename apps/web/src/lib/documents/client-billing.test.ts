import { expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sqlOwner: () => vi.fn() }));
const { readBilling, validSiren } = await import("./client-billing");

it("SIREN et SIRET : clé de contrôle, pas seulement la longueur", () => {
  // Numéros publics : La Poste, et un SIREN fictif à clé juste.
  expect([validSiren("356000000"), validSiren("35600000000048"), validSiren("732829320")]).toEqual([true, true, true]);
  expect([validSiren("123456789"), validSiren("73282932000075"), validSiren("12"), validSiren("")]).toEqual([false, false, false, false]);
});
it("société : vide pour une facture au nom du client, sinon nom et adresse", () => {
  expect(readBilling("", "x", "y")).toEqual({ company: "", address: "", siret: "" });
  expect(readBilling(" Société  Fictive ", "9 rue Exemple, 75001 Paris", "732 829 320")).toEqual({ company: "Société Fictive", address: "9 rue Exemple, 75001 Paris", siret: "732829320" });
  expect(readBilling("Société", "", "")).toMatch(/Adresse/);
  expect(readBilling("Société", "9 rue Exemple", "123")).toMatch(/SIREN/);
});
