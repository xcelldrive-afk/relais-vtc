import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { clientExport, eraseClient, exportFileName } = await import("./client-privacy");

const D = "11111111-1111-1111-1111-111111111111";
const C = "55555555-5555-5555-5555-555555555555";
const detail = {
  id: C, fullName: "Mme Fictive", phone: "+33600000009", email: "fictive@example.com", company: null, notes: "Banquette arrière",
  rides: 1, lastRideAt: new Date("2026-12-05T09:00:00Z"),
  history: [{ id: "b1", reference: "RV-1", pickupAt: new Date("2026-12-05T09:00:00Z"), pickupAddress: "Gare", dropoffAddress: "Aéroport", status: "completed", totalCents: 7000 }],
};

describe("clientExport (droit d'accès)", () => {
  it("toutes les données du client, lisibles, avec le responsable du traitement", () => {
    expect(clientExport(detail, "XCELL CARS", new Date("2026-12-18T09:00:00Z"))).toEqual({
      exporte_le: "2026-12-18T09:00:00.000Z",
      responsable_du_traitement: "XCELL CARS",
      client: { nom: "Mme Fictive", telephone: "+33600000009", email: "fictive@example.com", societe: null, adresse_facturation: null, siren: null, notes: "Banquette arrière" },
      courses: [{ reference: "RV-1", date: "2026-12-05T09:00:00.000Z", depart: "Gare", arrivee: "Aéroport", etat: "Terminée", prix_ttc_euros: "70,00" }],
    });
  });
});

describe("exportFileName", () => {
  it("nom sans accents ni caractères spéciaux", () => {
    expect(exportFileName("Mme Fictive-Élodie / ACME", new Date("2026-12-18T09:00:00Z"))).toBe("donnees-client-mme-fictive-elodie-acme-2026-12-18.json");
  });
});

describe("eraseClient (droit à l'effacement)", () => {
  beforeEach(() => db.reset());
  it("identifiant invalide : not_found sans requête", async () => {
    await expect(eraseClient(D, "x")).resolves.toBe("not_found");
    expect(db.calls).toHaveLength(0);
  });

  it("efface par la fonction de la base", async () => {
    await expect(eraseClient(D, C)).resolves.toBe("ok");
    expect(db.calls[0]!.queries[0]!.text).toContain("app.client_erase");
    expect(db.calls[0]!.queries[0]!.values).toEqual([C]);
  });

  it("course à venir : upcoming ; client d'un autre : not_found", async () => {
    db.replies.push(Object.assign(new Error("x"), { code: "P0001" }));
    await expect(eraseClient(D, C)).resolves.toBe("upcoming");
    db.replies.push(Object.assign(new Error("x"), { code: "P0002" }));
    await expect(eraseClient(D, C)).resolves.toBe("not_found");
  });
});
