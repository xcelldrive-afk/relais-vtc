import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: vi.fn() }));
const { claimInvite, inviteMessage, inviteOpen, mayEnter } = await import("./driver-invites");

beforeEach(() => { owner.mockReset(); vi.unstubAllEnvs(); });

describe("liens d'invitation", () => {
  it("un lien mal formé n'interroge pas la base", async () => {
    for (const t of [undefined, "", "court", "A".repeat(23) + "!"]) expect(await inviteOpen(t)).toBe(false);
    expect(await claimInvite("' OR 1=1 --", "a@b.fr")).toBe(false);
    expect(owner).not.toHaveBeenCalled();
  });
  it("hors essai privé, tout le monde entre sans lecture de la base", async () => {
    expect(await mayEnter("a@b.fr")).toBe(true);
    expect(owner).not.toHaveBeenCalled();
  });
  it("essai privé sans adresse : refusé", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("RELAIS_APP_COMPLETE", "1");
    expect(await mayEnter(" ")).toBe(false);
    expect(owner).not.toHaveBeenCalled();
  });
  it("le message porte le lien et ne promet aucun gain", () => {
    const m = inviteMessage("https://relais.example/inscription?invitation=x");
    expect(m).toContain("https://relais.example/inscription?invitation=x");
    expect(m).toMatch(/je vérifie chaque fiche/);
    expect(m).not.toMatch(/gagne|garanti/i);
  });
});
