import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { GET } = await import("./route");
const call = (auth?: string) => GET(new Request("https://relais.example/api/cron/rappels", { headers: auth ? { authorization: auth } : {} }));

beforeEach(() => { owner.mockReset(); vi.stubEnv("CRON_SECRET", "secret-de-test-123456"); });
afterEach(() => vi.unstubAllEnvs());

describe("tâche planifiée des rappels", () => {
  it("sans la clé : 401, rien n'est envoyé", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer mauvaise")).status).toBe(401);
    expect(owner).not.toHaveBeenCalled();
  });

  it("clé non configurée sur le serveur : 503, jamais ouvert à tous", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer ")).status).toBe(503);
    expect(owner).not.toHaveBeenCalled();
  });

  it("avec la clé : envoie les rappels et renvoie les nombres", async () => {
    owner.mockResolvedValue([{ rides_reminders: 3, document_reminders: 1 }]);
    const r = await call("Bearer secret-de-test-123456");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, courses: 3, pieces: 1, emails: 0 });
    expect(owner.mock.calls[0]![0].join("")).toContain("app.send_daily_reminders()");
  });
});
