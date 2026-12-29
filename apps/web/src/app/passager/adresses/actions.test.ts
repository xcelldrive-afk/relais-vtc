import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const user = vi.fn(), queries: { user: string; sql: string; values: unknown[] }[] = [];
let fail: { code?: string } | null = null;
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: user }));
vi.mock("@/lib/pilot-config", () => ({ hasFullApp: () => true }));
vi.mock("@/lib/db", () => ({ withUser: async (id: string, build: (sql: unknown) => unknown[]) => {
  build((s: TemplateStringsArray, ...values: unknown[]) => { queries.push({ user: id, sql: s.join("?"), values }); return []; });
  if (fail) throw Object.assign(new Error("base"), fail);
  return [[]];
} }));
const { savePlaceAction, removePlaceAction } = await import("./actions");
const ME = "11111111-1111-4111-8111-111111111111", PLACE = JSON.stringify({ label: "8 rue Exemple, Orvault", lon: -1.6, lat: 47.2, kind: "address" });
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => { queries.length = 0; fail = null; user.mockResolvedValue({ id: ME, email: "client@example.test", emailVerified: true }); });
afterEach(() => vi.restoreAllMocks());

describe("mes adresses", () => {
  it("enregistre pour le compte connecté, jamais pour un autre identifiant envoyé", async () => {
    expect(await savePlaceAction(null, form({ kind: "home", place: PLACE, userId: "autre" }))).toEqual({ info: "Adresse enregistrée." });
    expect(queries).toEqual([{ user: ME, sql: expect.stringContaining("app.save_my_place"), values: ["home", "", "8 rue Exemple, Orvault", -1.6, 47.2] }]);
  });
  it("sans compte vérifié : rien n'est écrit", async () => {
    user.mockResolvedValue({ id: ME, email: "client@example.test", emailVerified: false });
    expect(await savePlaceAction(null, form({ kind: "home", place: PLACE }))).toHaveProperty("error");
    expect(await removePlaceAction(null, form({ id: ME }))).toHaveProperty("error");
    expect(queries).toEqual([]);
  });
  it("refuse une adresse non choisie, un genre inconnu ou un nom ambigu avant la base", async () => {
    for (const bad of <Record<string, string>[]>[{ kind: "home", place: "" }, { kind: "home", place: "{\"label\":\"x\"}" }, { kind: "autre", place: PLACE }, { kind: "other", name: "Demain", place: PLACE }]) expect(await savePlaceAction(null, form(bad))).toHaveProperty("error");
    expect(queries).toEqual([]);
  });
  it("nom en double, limite et panne : un message clair", async () => {
    const send = () => savePlaceAction(null, form({ kind: "other", name: "Maman", place: PLACE }));
    fail = { code: "23505" }; expect(await send()).toEqual({ error: "Vous avez déjà une adresse à ce nom." });
    fail = { code: "54000" }; expect((await send())?.error).toContain("20 adresses au plus");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fail = { code: "42883" }; expect((await send())?.error).toContain("non enregistrée");
  });
  it("retire par identifiant valide seulement", async () => {
    expect(await removePlaceAction(null, form({ id: "x' OR 1=1" }))).toHaveProperty("error");
    expect(queries).toEqual([]);
    expect(await removePlaceAction(null, form({ id: ME }))).toEqual({ info: "Adresse retirée." });
  });
});
