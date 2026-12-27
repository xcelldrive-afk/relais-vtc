import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ sqlOwner: vi.fn(), withUser: vi.fn() }));
const getPortal = vi.fn();
vi.mock("@/lib/partner-portal", () => ({ getPortal: (...a: unknown[]) => getPortal(...a) }));
const { GET } = await import("./route");

const TOKEN = "AbCdEfGhIjKlMnOpQrStUv_-";
const portal = {
  month: "2026-12",
  partner: { name: "Hôtel du Port", code: "ab12cd34", commissionBp: 1200 },
  driver: { company: "XCELL CARS", slug: "xcell-cars", verified: true, address: null, siret: null },
  rides: [
    { pickupAt: new Date("2026-12-05T09:00:00Z"), reference: "RV-1", status: "completed", totalCents: 7000, commissionBp: 1200, commissionCents: 840, completed: true },
    { pickupAt: new Date("2026-12-20T09:00:00Z"), reference: "RV-2", status: "confirmed", totalCents: 5000, commissionBp: 1200, commissionCents: 600, completed: false },
  ],
  totals: { rides: 1, revenueCents: 7000, commissionCents: 840, upcoming: 1 },
};
const call = (q: string) => GET(new Request(`https://relais.example/partenaire/${TOKEN}/releve${q}`), { params: Promise.resolve({ token: TOKEN }) });

beforeEach(() => vi.clearAllMocks());

describe("relevé de l'espace partenaire", () => {
  it("lien inconnu ou fermé : 404", async () => {
    getPortal.mockResolvedValue(null);
    const r = await call("");
    expect(r.status).toBe(404);
    expect(r.headers.get("cache-control")).toContain("no-store");
  });

  it("CSV du mois demandé, courses terminées seulement", async () => {
    getPortal.mockResolvedValue(portal);
    const r = await call("?mois=2026-12&format=csv");
    expect(getPortal).toHaveBeenCalledWith(TOKEN, "2026-12");
    expect(r.headers.get("content-disposition")).toBe('attachment; filename="releve-commissions-ab12cd34-2026-12.csv"');
    const text = new TextDecoder().decode(await r.arrayBuffer());
    expect(text).toContain("RV-1");
    expect(text).not.toContain("RV-2");
  });

  it("PDF par défaut", async () => {
    getPortal.mockResolvedValue(portal);
    const r = await call("");
    expect(r.headers.get("content-type")).toBe("application/pdf");
    expect(new TextDecoder().decode((await r.arrayBuffer()).slice(0, 5))).toBe("%PDF-");
  });
});
