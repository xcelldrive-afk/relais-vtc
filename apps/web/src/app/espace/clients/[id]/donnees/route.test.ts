import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { driver: "d1" as string | null, client: null as unknown };
vi.mock("@/lib/auth", () => ({
  requireDriverId: async () => {
    if (!state.driver) throw new Error("non connecté");
    return state.driver;
  },
}));
vi.mock("@/lib/clients", () => ({ getClient: async () => state.client }));
vi.mock("@/lib/drivers/profile", () => ({ getProfile: async () => ({ companyName: "XCELL Cars" }) }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const { GET } = await import("./route");

const call = () => GET(new Request("https://relais.example/espace/clients/c1/donnees"), { params: Promise.resolve({ id: "c1" }) });

beforeEach(() => { state.driver = "d1"; state.client = null; });

describe("export des données d'un client", () => {
  it("non connecté : 401", async () => {
    state.driver = null;
    expect((await call()).status).toBe(401);
  });

  it("client introuvable : 404", async () => {
    expect((await call()).status).toBe(404);
  });

  it("JSON téléchargé, jamais mis en cache", async () => {
    state.client = { id: "c1", fullName: "Mme Fictive", phone: null, email: null, company: null, notes: null, rides: 0, lastRideAt: null, history: [] };
    const r = await call();
    expect(r.headers.get("content-type")).toBe("application/json; charset=utf-8");
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(r.headers.get("content-disposition")).toMatch(/^attachment; filename="donnees-client-mme-fictive-\d{4}-\d{2}-\d{2}\.json"$/);
    const body = JSON.parse(await r.text());
    expect(body).toMatchObject({ responsable_du_traitement: "XCELL Cars", client: { nom: "Mme Fictive" }, courses: [] });
  });
});
