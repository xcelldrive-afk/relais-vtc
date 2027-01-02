import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { ClientInputError, createClient, getClient, getClientRef, listClients, parseClient, updateClient } = await import("./clients");

const D = "11111111-1111-1111-1111-111111111111";
const C = "22222222-2222-2222-2222-222222222222";

beforeEach(() => db.reset());

describe("parseClient", () => {
  it("nettoie le téléphone et l'e-mail ; champs vides → null", () => {
    expect(parseClient({ fullName: "  Jeanne   Martin ", phone: "06 12.34.56.78", email: " Jeanne@Exemple.FR ", company: "", notes: "" })).toEqual({
      fullName: "Jeanne Martin", phone: "0612345678", email: "jeanne@exemple.fr", company: null, notes: null, billingAddress: null, billingSiret: null,
    });
  });

  it("adresse et SIREN de facturation : nettoyés, clé contrôlée", () => {
    expect(parseClient({ fullName: "Jeanne Martin", billingAddress: " 9 rue  Exemple ", billingSiret: "732 829 320" })).toMatchObject({ billingAddress: "9 rue Exemple", billingSiret: "732829320" });
    expect(() => parseClient({ fullName: "Jeanne Martin", billingSiret: "123456789" })).toThrow();
  });

  it("garde le + international", () => {
    expect(parseClient({ fullName: "Ann Lee", phone: "+44 20 7946 0958" }).phone).toBe("+442079460958");
  });

  it.each([
    ["fullName", { fullName: "J" }],
    ["fullName", { fullName: "x".repeat(121) }],
    ["phone", { phone: "12" }],
    ["phone", { phone: "06 12 AB 56 78" }],
    ["email", { email: "pas-un-email" }],
    ["notes", { notes: "x".repeat(1001) }],
  ])("refus clair : %s", (f, patch) => {
    expect(() => parseClient({ fullName: "Jeanne Martin", ...patch })).toThrow(expect.objectContaining({ field: f }));
  });
});

describe("listClients", () => {
  it("lit sous la session du chauffeur et convertit les lignes", async () => {
    db.replies.push([[{ id: C, full_name: "Jeanne", phone: "06", email: null, company: null, rides: "3", last_ride_at: "2026-12-01T10:00:00Z" }]]);
    const list = await listClients(D);
    expect(db.calls[0]!.userId).toBe(D);
    expect(list).toEqual([{ id: C, fullName: "Jeanne", phone: "06", email: null, company: null, rides: 3, lastRideAt: new Date("2026-12-01T10:00:00Z") }]);
  });

  it("la recherche échappe % et _ (texte, pas motif)", async () => {
    await listClients(D, " 50%_off ");
    expect(db.calls[0]!.queries[0]!.values).toContain("%50\\%\\_off%");
  });

  it("recherche vide : pas de filtre", async () => {
    await listClients(D, "   ");
    expect(db.calls[0]!.queries[0]!.values).toContain(null);
  });
});

describe("getClient", () => {
  it("affiche un choix de commission distinct pour les courses du même client", async () => {
    const row = { id: "b1", reference: "RV-1", pickup_at: "2026-12-01T10:00:00Z", pickup_address: "A", dropoff_address: "B", status: "completed", total_cents: "7000" };
    db.replies.push([[{ id: C, full_name: "Client fictif", rides: 2 }], [
      { ...row, share_commission_bp: 0, share_status: "accepted" },
      { ...row, id: "b2", share_commission_bp: 1500, share_status: "offered" },
    ]]);
    const client = await getClient(D, C);
    expect(client!.history.map(r => r.share)).toEqual([{ commissionBp: 0, status: "accepted" }, { commissionBp: 1500, status: "offered" }]);
    expect(db.calls[0]!.queries[1]!.text).toContain("s.from_driver_id");
  });
  it("identifiant mal formé : null sans requête", async () => {
    expect(await getClient(D, "abc")).toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("client d'un autre chauffeur (aucune ligne sous RLS) : null", async () => {
    db.replies.push([[], []]);
    expect(await getClient(D, C)).toBeNull();
  });

  it("fiche et historique des courses", async () => {
    db.replies.push([
      [{ id: C, full_name: "Jeanne", phone: "06", email: "j@x.fr", company: "ACME", notes: "Siège avant", rides: 1, last_ride_at: "2026-12-01T10:00:00Z" }],
      [{ id: "b1", reference: "RV-1", pickup_at: "2026-12-01T10:00:00Z", pickup_address: "A", dropoff_address: "B", status: "completed", total_cents: "7000" }],
    ]);
    const c = await getClient(D, C);
    expect(c).toMatchObject({ fullName: "Jeanne", company: "ACME", notes: "Siège avant", rides: 1 });
    expect(c!.history).toEqual([
      { id: "b1", reference: "RV-1", pickupAt: new Date("2026-12-01T10:00:00Z"), pickupAddress: "A", dropoffAddress: "B", status: "completed", totalCents: 7000 },
    ]);
  });
});

describe("updateClient", () => {
  it("met à jour sous RLS ; aucune ligne → false", async () => {
    db.replies.push([[]]);
    expect(await updateClient(D, C, { fullName: "Jeanne Martin", phone: "0612345678" })).toBe(false);
    expect(db.calls[0]!.queries[0]!.text).toContain("UPDATE app.clients");
    expect(db.calls[0]!.queries[0]!.values).toEqual(["Jeanne Martin", "0612345678", null, null, null, null, null, C]);
  });

  it("ligne mise à jour → true", async () => {
    db.replies.push([[{ id: C }]]);
    expect(await updateClient(D, C, { fullName: "Jeanne Martin" })).toBe(true);
  });

  it("saisie invalide ou id mal formé : aucune requête", async () => {
    await expect(updateClient(D, C, { fullName: "" })).rejects.toBeInstanceOf(ClientInputError);
    expect(await updateClient(D, "x", { fullName: "Jeanne" })).toBe(false);
    expect(db.calls).toHaveLength(0);
  });
});

describe("getClientRef", () => {
  it("identifiant mal formé : null sans requête", async () => {
    expect(await getClientRef(D, "<x>")).toBeNull();
    expect(db.calls).toHaveLength(0);
  });

  it("client absent ou d'un autre chauffeur : null", async () => {
    db.replies.push([[]]);
    expect(await getClientRef(D, C)).toBeNull();
    expect(db.calls[0]!.userId).toBe(D);
  });

  it("client trouvé : id, nom, nombre de courses", async () => {
    db.replies.push([[{ id: C, full_name: "Jeanne", rides: "4" }]]);
    expect(await getClientRef(D, C)).toEqual({ id: C, fullName: "Jeanne", rideCount: 4 });
  });
});

describe("création directe d'un client", () => {
  const values = { fullName: "Client fictif", email: "  test@example.test ", phone: "06 00 00 00 00", company: "", notes: "" };
  it("crée uniquement sous l'identité chauffeur authentifiée", async () => {
    db.replies.push([[], [{ id: C }], []]);
    expect(await createClient(D, C, values)).toEqual({ status: "saved", id: C });
    expect(db.calls[0]!.userId).toBe(D);
    expect(db.calls[0]!.queries[1]!.text).toContain("INSERT INTO app.clients");
    expect(db.calls[0]!.queries[1]!.values).toContain(D);
    expect(db.calls[0]!.queries[1]!.values).toContain("test@example.test");
    expect(db.calls[0]!.queries[1]!.text).toContain("ON CONFLICT (id) DO NOTHING");
  });
  it("un nouvel envoi identique ouvre la fiche sans nouvelle création", async () => {
    db.replies.push([[], [], [{ id: C, full_name: "Client fictif", email: "test@example.test", phone: "0600000000", company: null, notes: null }]]);
    expect(await createClient(D, C, values)).toEqual({ status: "saved", id: C });
  });
  it("un identifiant rejoué avec des données différentes ne modifie pas la fiche", async () => {
    db.replies.push([[], [], [{ id: C, full_name: "Autre client", email: "test@example.test", phone: "0600000000", company: null, notes: null }]]);
    expect(await createClient(D, C, values)).toEqual({ status: "conflict" });
  });
  it("une fiche ressemblante reste à vérifier et n'est pas fusionnée", async () => {
    db.replies.push([[], [], []]);
    expect(await createClient(D, C, values)).toEqual({ status: "duplicate" });
  });
  it("refuse identifiant ou formulaire erronés sans base", async () => {
    expect(await createClient(D, "bad", values)).toEqual({ status: "conflict" });
    await expect(createClient(D, C, { fullName: "x" })).rejects.toBeInstanceOf(ClientInputError);
    expect(db.calls).toHaveLength(0);
  });
});
