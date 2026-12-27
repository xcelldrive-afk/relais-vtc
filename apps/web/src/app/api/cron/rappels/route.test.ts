import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const owner = vi.fn();
const capture = vi.fn();
vi.mock("@sentry/nextjs", () => ({ captureException: capture }));
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { GET } = await import("./route");
const call = (auth?: string) => GET(new Request("https://relais.example/api/cron/rappels", { headers: auth ? { authorization: auth } : {} }));

beforeEach(() => { owner.mockReset(); capture.mockReset(); vi.stubEnv("CRON_SECRET", "secret-de-test-123456"); });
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

  const answers = (erase: () => Promise<unknown>) => owner.mockImplementation((q: TemplateStringsArray) =>
    q.join("").includes("app.erase_old_data()") ? erase() : Promise.resolve(q.join("").includes("app.send_daily_reminders()") ? [{ rides_reminders: 3, document_reminders: 1 }] : []));

  it("avec la clé : envoie les rappels, efface les données trop anciennes et renvoie les nombres", async () => {
    answers(async () => [{ requests: 2, clients: 1 }]);
    const r = await call("Bearer secret-de-test-123456");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, courses: 3, pieces: 1, emails: 0, effaces: { demandes: 2, clients: 1 } });
  });

  it("effacement en panne : rappels gardés, erreur signalée", async () => {
    answers(() => Promise.reject(new Error("panne")));
    const r = await call("Bearer secret-de-test-123456");
    expect(await r.json()).toMatchObject({ ok: true, courses: 3, effaces: null });
    expect(capture).toHaveBeenCalledTimes(1);
  });
});
