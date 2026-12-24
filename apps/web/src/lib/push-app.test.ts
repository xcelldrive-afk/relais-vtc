import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: vi.fn(async (_id: string, fn: (sql: unknown) => unknown) => { fn(asked); return [[{ id: "s1" }]]; }) }));
const asked = vi.fn();
const { checkAppReceipts, isAppToken, sendToApp } = await import("./push-app");
const { flushPush, subscribePush } = await import("./push");

const T = "ExponentPushToken[fictif_0123456789-ab]", m = { token: T, title: "Nouvelle course", body: "24/12 · 54,95 €", url: "/espace/propositions/offre/s" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify({ data }), { status });
const queries = () => owner.mock.calls.map((c) => (c[0] as string[]).join("?"));
beforeEach(() => { vi.clearAllMocks(); vi.unstubAllGlobals(); owner.mockResolvedValue([]); vi.spyOn(console, "error").mockImplementation(() => {}); });

it("reconnaît un jeton d'appli, rien d'autre", () => {
  expect(isAppToken(T)).toBe(true);
  for (const no of ["ExponentPushToken[]", "https://exp.host", `${T} `, null, 3]) expect(isAppToken(no)).toBe(false);
});
it("envoie, garde l'accusé, oublie une appli désinstallée", async () => {
  const f = vi.fn(async () => json([{ status: "ok", id: "r1" }, { status: "error", details: { error: "DeviceNotRegistered" } }]));
  expect(await sendToApp([m, { ...m, token: "ExponentPushToken[autre_0123456789]" }], f)).toBe(1);
  const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
  expect(url).toBe("https://exp.host/--/api/v2/push/send");
  expect(JSON.parse(init.body as string)[0]).toMatchObject({ to: T, data: { url: m.url }, channelId: "courses", ttl: 900 });
  expect(queries()).toEqual(["SELECT app.push_ticket(?, ?)", "SELECT app.push_forget(?)"]);
});
it("réessaie un refus temporaire, jamais une coupure", async () => {
  const busy = vi.fn().mockResolvedValueOnce(json(null, 503)).mockResolvedValueOnce(json([{ status: "ok" }]));
  expect(await sendToApp([m], busy)).toBe(1);
  const cut = vi.fn().mockRejectedValue(new Error("coupure"));
  expect(await sendToApp([m], cut)).toBe(0);
  expect(cut).toHaveBeenCalledTimes(1);
});
it("relit les accusés et oublie les appareils partis", async () => {
  owner.mockResolvedValueOnce([{ endpoint: T, ticket: "r1" }]);
  await checkAppReceipts(vi.fn(async () => json({ r1: { status: "error", details: { error: "DeviceNotRegistered" } } })));
  expect(owner.mock.calls[1]![1]).toBe(T);
});
it("l'inscription accepte un jeton d'appli valide seulement", async () => {
  expect(await subscribePush("d", { appToken: T })).toBe("s1");
  expect(asked.mock.calls[0]![1]).toBe(T);
  expect(await subscribePush("d", { appToken: "pirate" })).toBeNull();
});
it("depuis la file : l'appli reçoit date et montant, jamais l'adresse", async () => {
  vi.stubEnv("RELAIS_VAPID_PUBLIC_KEY", "p"); vi.stubEnv("RELAIS_VAPID_PRIVATE_KEY", "q");
  const f = vi.fn(async () => json([{ status: "ok", id: "r1" }]));
  vi.stubGlobal("fetch", f);
  owner.mockResolvedValueOnce([{ kind: "new_offer", title: "Nouvelle course disponible", body: "24/12 à 15:30 · 1 rue Secrète → Aéroport · pour toi 54,95 €", link: null, share_id: "s", endpoint: T, p256dh: null, auth: null }]);
  expect(await flushPush()).toBe(1);
  const sent = (f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string;
  expect(sent).toContain("54,95"); expect(sent).not.toContain("Secrète");
  vi.unstubAllEnvs();
});
