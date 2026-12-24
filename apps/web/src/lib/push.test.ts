import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const owner = vi.fn(), send = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: vi.fn(async () => [[{ id: "s1" }]]) }));
vi.mock("web-push", () => ({ sendNotification: (...a: unknown[]) => send(...a) }));
const { allowedEndpoint, flushPush, pushPayload, subscribePush } = await import("./push");

const body = "24/12 à 15:30 · 1 rue Secrète → Aéroport · pour toi 54,95 €";
const offer = { kind: "new_offer", title: "Nouvelle course disponible", body, link: "/espace/propositions", share_id: "s", endpoint: "https://fcm.googleapis.com/fcm/send/x", p256dh: "k", auth: "a" };
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());
const withKeys = () => { vi.stubEnv("RELAIS_VAPID_PUBLIC_KEY", "p"); vi.stubEnv("RELAIS_VAPID_PRIVATE_KEY", "q"); vi.stubEnv("RELAIS_VAPID_SUBJECT", "mailto:test@example.test"); };

it("n'accepte que les services push des navigateurs", () => {
  for (const ok of ["https://fcm.googleapis.com/fcm/send/x", "https://web.push.apple.com/x", "https://updates.push.services.mozilla.com/wpush/x"]) expect(allowedEndpoint(ok)).toBe(true);
  for (const no of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com.pirate.test/x", "https://169.254.169.254/x", "https://fcm.googleapis.com:8080/x", "https://a@fcm.googleapis.com/x", "", null]) expect(allowedEndpoint(no)).toBe(false);
});
it("écran verrouillé : montant et date, jamais l'adresse", () => {
  const p = pushPayload(offer);
  expect(JSON.stringify(p)).not.toContain("Secrète");
  expect(p.body).toContain("54,95");
  expect(p.url).toBe("/espace/propositions/offre/s");
});
it("sans clés : rien n'est lu ni envoyé", async () => { expect(await flushPush()).toBe(0); expect(owner).not.toHaveBeenCalled(); });
it("oublie un appareil désinscrit et continue pour les autres", async () => {
  withKeys();
  owner.mockResolvedValueOnce([offer, { ...offer, endpoint: offer.endpoint + "2" }]).mockResolvedValue([]);
  send.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 })).mockResolvedValueOnce({});
  expect(await flushPush()).toBe(1);
  expect(owner.mock.calls[1]![1]).toBe(offer.endpoint);
});
it("abonnement mal formé refusé", async () => {
  expect(await subscribePush("d", { endpoint: offer.endpoint, keys: { p256dh: "court", auth: "a" } })).toBeNull();
  expect(await subscribePush("d", { endpoint: offer.endpoint, keys: { p256dh: "k".repeat(87), auth: "s".repeat(22) } })).toBe("s1");
});
it("pilote : la même paire de clés valable à chaque démarrage, différente si le secret change", async () => {
  vi.stubEnv("RELAIS_PILOT", "1"); vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "s".repeat(40));
  const { pushPublicKey } = await import("./push");
  const a = pushPublicKey()!;
  expect(pushPublicKey()).toBe(a);
  expect(Buffer.from(a, "base64url")).toHaveLength(65);
  const api = await vi.importActual<typeof import("web-push")>("web-push");
  owner.mockResolvedValueOnce([offer]).mockResolvedValue([]); send.mockResolvedValue({});
  await flushPush();
  const { vapidDetails: v } = send.mock.calls[0]![2] as { vapidDetails: { subject: string; publicKey: string; privateKey: string } };
  expect(() => api.getVapidHeaders("https://fcm.googleapis.com", v.subject, v.publicKey, v.privateKey, "aes128gcm")).not.toThrow();
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "z".repeat(40));
  expect(pushPublicKey()).not.toBe(a);
});
it("hors pilote : jamais de clé automatique", async () => {
  vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "s".repeat(40));
  const { pushPublicKey } = await import("./push");
  expect(pushPublicKey()).toBeNull();
});
it("la vraie bibliothèque fournit la fonction d'envoi utilisée", async () => {
  expect(typeof (await vi.importActual<typeof import("web-push")>("web-push")).sendNotification).toBe("function");
});
