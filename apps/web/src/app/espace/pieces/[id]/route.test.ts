import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { user: { id: "u1" } as { id: string } | null, url: null as string | null, doc:null as {bytes:Uint8Array;ext:string}|null, failure:false };
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => state.user }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/storage", () => ({ storageConfigured: () => true, putObject: vi.fn(), deleteObject: vi.fn(), signedUrl: vi.fn() }));
vi.mock("@/lib/drivers/documents", () => ({ documentUrl: async () => state.url,documentDownload:async()=>{if(state.failure)throw new Error("signed-secret");return state.doc;} }));
const { GET } = await import("./route");
const call = () => GET(new Request("https://relais.example/espace/pieces/d1"), { params: Promise.resolve({ id: "d1" }) });

beforeEach(() => { state.user = { id: "u1" }; state.url = null;state.doc=null;state.failure=false; });

describe("ouverture d'une pièce", () => {
  it("non connecté : 401", async () => {
    state.user = null;
    expect((await call()).status).toBe(401);
  });
  it("pièce invisible pour l'utilisateur : 404", async () => {
    expect((await call()).status).toBe(404);
  });
  it("redirige vers l'adresse signée, sans cache", async () => {
    state.url = "https://stockage.example/x.pdf?sig=1";state.doc={bytes:new Uint8Array([1,2,3]),ext:"pdf"};
    const r=await call();expect(r.status).toBe(200);expect(r.headers.get("location")).toBeNull();
    expect(r.headers.get("cache-control")).toContain("no-store");expect(r.headers.get("referrer-policy")).toBe("no-referrer");expect(r.headers.get("x-content-type-options")).toBe("nosniff");expect(r.headers.get("content-disposition")).toContain("attachment");expect(await r.arrayBuffer()).toEqual(new Uint8Array([1,2,3]).buffer);
  });
  it("une panne de stockage ne révèle aucune information fournisseur",async()=>{state.failure=true;const r=await call();expect(r.status).toBe(404);expect(await r.text()).not.toContain("signed-secret");});
});
