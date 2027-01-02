import { beforeEach, expect, it, vi } from "vitest";

const sql = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => (...a: unknown[]) => sql(...a), withUser: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
const { GET } = await import("./route");
const { invoicesReady } = await import("@/lib/documents/ride-invoice");

const token = "a".repeat(24);
const get = (t: string) => GET(new Request("https://x.test"), { params: Promise.resolve({ token: t }) });
const row = {
  kind: "facture", title: "Facture de transport", number: "FA-2026-00001", issued_at: "2026-12-26T10:00:00Z", amount_cents: "5000", vat_bp: 0, test_mode: true, recipient: "Client Fictif",
  seller: { name: "Fictif", address: "1 rue Exemple", siret: "12345678900011", vatRegime: "franchise", vatNumber: null, vtcRegistry: null, legalForm: "EI", ownerName: "A Fictif", capital: null, rcs: null, phone: null, email: null, website: null, iban: null, footer: null },
  logo: null, logo_type: null, booking_reference: "RV-1", booked_at: "2026-12-25T10:00:00Z", pickup_address: "Gare", dropoff_address: "Aéroport", pickup_at: "2026-12-26T08:00:00Z", passengers: 2,
};
beforeEach(() => { sql.mockReset(); });

it("remet la facture prête, jamais gardée par un cache partagé", async () => {
  sql.mockResolvedValue([row]);
  const r = await get(token);
  expect(r.status).toBe(200);
  expect(r.headers.get("content-disposition")).toContain("FA-2026-00001.pdf");
  expect(r.headers.get("cache-control")).toContain("no-store");
});
it("rien de prêt ou lien mal formé : introuvable, sans lire la base pour rien", async () => {
  sql.mockResolvedValue([]);
  expect((await get(token)).status).toBe(404);
  sql.mockClear();
  expect((await get("../x")).status).toBe(404);
  expect(sql).not.toHaveBeenCalled();
});
it("base en panne : aucune facture annoncée, sans casser la page", async () => {
  sql.mockRejectedValue(new Error("panne"));
  expect((await invoicesReady([token, null])).size).toBe(0);
});
