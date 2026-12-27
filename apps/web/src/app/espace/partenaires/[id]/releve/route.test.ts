import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { driver: "11111111-1111-1111-1111-111111111111" as string | null, partner: null as unknown, month: "" };
vi.mock("@/lib/auth", () => ({
  requireDriverId: async () => {
    if (!state.driver) throw new Error("non connecté");
    return state.driver;
  },
}));
vi.mock("@/lib/partners", () => ({
  getPartner: async (_d: string, _id: string, month: string) => {
    state.month = month;
    return state.partner;
  },
}));
vi.mock("@/lib/drivers/profile", () => ({ getProfile: async () => ({ companyName: "XCELL Cars" }) }));
vi.mock("@/lib/drivers/billing", () => ({ getBilling: async () => ({ address: "1 rue de Test", siret: "12345678900011" }) }));
const { GET } = await import("./route");

const partner = {
  id: "p1", name: "Hôtel du Port", code: "ab12cd34",
  rides: [
    { pickupAt: new Date("2026-12-05T09:00:00Z"), reference: "RV-1", totalCents: 7000, commissionBp: 1000, commissionCents: 700, completed: true },
    { pickupAt: new Date("2026-12-28T09:00:00Z"), reference: "RV-2", totalCents: 5000, commissionBp: 1000, commissionCents: 500, completed: false },
  ],
};
const call = (query: string) => GET(new Request(`https://x/espace/partenaires/p1/releve${query}`), { params: Promise.resolve({ id: "p1" }) });

beforeEach(() => {
  state.driver = "11111111-1111-1111-1111-111111111111";
  state.partner = partner;
});

describe("GET relevé de commissions", () => {
  it("non connecté : 401", async () => {
    state.driver = null;
    expect((await call("?mois=2026-12")).status).toBe(401);
  });

  it("partenaire introuvable : 404", async () => {
    state.partner = null;
    expect((await call("?mois=2026-12")).status).toBe(404);
  });

  it("PDF en pièce jointe, mois demandé", async () => {
    const res = await call("?mois=2026-11");
    expect(state.month).toBe("2026-11");
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="releve-commissions-ab12cd34-2026-11.pdf"');
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("CSV : seulement les courses terminées", async () => {
    const res = await call("?mois=2026-12&format=csv");
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    const body = new TextDecoder().decode(new Uint8Array(await res.arrayBuffer()));
    expect(body).toContain("RV-1");
    expect(body).not.toContain("RV-2");
  });
});
