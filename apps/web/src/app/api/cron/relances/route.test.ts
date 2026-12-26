import { afterEach, beforeEach, expect, it, vi } from "vitest";

const follow = vi.fn(), open = vi.fn(), push = vi.fn(), mail = vi.fn();
vi.mock("@/lib/unanswered", () => ({ followUnanswered: () => follow() }));
vi.mock("@/lib/rides/left-open", () => ({ remindLeftOpen: () => open() }));
vi.mock("@/lib/push", () => ({ flushPush: () => push() }));
vi.mock("@/lib/email/booking-emails", () => ({ flushBookingEmails: () => mail() }));
const { GET } = await import("./route");
const call = (auth?: string) => GET(new Request("https://relais.example/api/cron/relances", { headers: auth ? { authorization: auth } : {} }));
beforeEach(() => { for (const m of [follow, open, push, mail]) m.mockReset(); vi.stubEnv("CRON_SECRET", "secret-de-test-123456"); });
afterEach(() => vi.unstubAllEnvs());

it("fermée sans la bonne clé", async () => {
  expect((await call()).status).toBe(401);
  expect((await call("Bearer mauvaise")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(503);
  expect(open).not.toHaveBeenCalled();
  expect(follow).not.toHaveBeenCalled();
});
it("relance puis envoie ; une panne d'envoi n'annule pas les relances", async () => {
  follow.mockResolvedValue({ reminded: 2, told: 1 }); open.mockResolvedValue(3); push.mockResolvedValue(2); mail.mockRejectedValue(new Error("panne"));
  const r = await call("Bearer secret-de-test-123456");
  expect([r.status, await r.json()]).toEqual([200, { ok: true, chauffeurs: 2, clients: 1, courses: 3, pushes: 2, emails: 0 }]);
});
