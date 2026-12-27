import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { user: { id: "u1" } as { id: string } | null, url: null as string | null };
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => state.user }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/storage", () => ({ storageConfigured: () => true, putObject: vi.fn(), deleteObject: vi.fn(), signedUrl: vi.fn() }));
vi.mock("@/lib/drivers/documents", () => ({ documentUrl: async () => state.url }));
const { GET } = await import("./route");
const call = () => GET(new Request("https://relais.example/espace/pieces/d1"), { params: Promise.resolve({ id: "d1" }) });

beforeEach(() => { state.user = { id: "u1" }; state.url = null; });

describe("ouverture d'une pièce", () => {
  it("non connecté : 401", async () => {
    state.user = null;
    expect((await call()).status).toBe(401);
  });
  it("pièce invisible pour l'utilisateur : 404", async () => {
    expect((await call()).status).toBe(404);
  });
  it("redirige vers l'adresse signée, sans cache", async () => {
    state.url = "https://stockage.example/x.pdf?sig=1";
    const r = await call();
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toBe("https://stockage.example/x.pdf?sig=1");
    expect(r.headers.get("cache-control")).toContain("no-store");
  });
});
