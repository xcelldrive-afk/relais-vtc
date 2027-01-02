import { beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession }) }));
const withUser = vi.fn();
const owner = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ withUser: (...args: unknown[]) => withUser(...args), sqlOwner: () => owner }));

const { getCurrentUser, NoDriverProfileError, NotSignedInError, requireDriverId } = await import("./auth");

const user = { id: "11111111-1111-1111-1111-111111111111", name: "Mehdi Test", email: "a@b.fr", emailVerified: true };

describe("requireDriverId", () => {
  beforeEach(() => {
    getSession.mockReset();
    withUser.mockReset();
  });

  it("sans session : NotSignedInError", async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    await expect(requireDriverId()).rejects.toBeInstanceOf(NotSignedInError);
    expect(withUser).not.toHaveBeenCalled();
  });

  it("session sans fiche chauffeur : NoDriverProfileError", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    withUser.mockResolvedValue([[]]);
    await expect(requireDriverId()).rejects.toBeInstanceOf(NoDriverProfileError);
  });

  it("session et fiche : renvoie l'identifiant, via withUser avec cet identifiant", async () => {
    getSession.mockResolvedValue({ data: { user }, error: null });
    withUser.mockResolvedValue([[{ ok: 1 }]]);
    await expect(requireDriverId()).resolves.toBe(user.id);
    expect(withUser.mock.calls[0]![0]).toBe(user.id);
  });

  it("erreur de session : traitée comme non connecté", async () => {
    getSession.mockResolvedValue({ data: null, error: { code: "NETWORK_TIMEOUT" } });
    await expect(requireDriverId()).rejects.toBeInstanceOf(NotSignedInError);
  });
});

describe("getCurrentUser", () => {
  it("essai privé : un compte non invité n'est pas connecté", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("RELAIS_APP_COMPLETE", "1"); vi.stubEnv("RELAIS_INVITES", "a@b.fr");
    getSession.mockResolvedValue({ data: { user } }); expect(await getCurrentUser()).toMatchObject({ email: "a@b.fr" });
    const other = { data: { user: { ...user, email: "autre@b.fr" } } };
    getSession.mockResolvedValue(other); owner.mockResolvedValue([{ ok: false }]); expect(await getCurrentUser()).toBeNull();
    owner.mockResolvedValue([{ ok: true }]); expect(await getCurrentUser()).toMatchObject({ email: "autre@b.fr" });
    owner.mockRejectedValue(new Error("panne")); await expect(getCurrentUser()).rejects.toThrow(/momentanément indisponible/);
    vi.unstubAllEnvs();
  });
  it("comptes ouverts à tous : adresse non confirmée, pas connecté", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("RELAIS_APP_COMPLETE", "1"); vi.stubEnv("RELAIS_COMPTES_OUVERTS", "1");
    getSession.mockResolvedValue({ data: { user: { ...user, emailVerified: false } } }); expect(await getCurrentUser()).toBeNull();
    getSession.mockResolvedValue({ data: { user: { ...user, emailVerified: true } } }); expect(await getCurrentUser()).toMatchObject({ emailVerified: true });
    vi.unstubAllEnvs();
  });
  it("seul un numéro explicitement vérifié par la session est accepté", async()=>{
    getSession.mockResolvedValue({data:{user:{...user,emailVerified:false,phoneNumber:"+33600000001",phoneNumberVerified:true}}});
    expect(await getCurrentUser()).toMatchObject({verifiedPhone:"+33600000001"});
    getSession.mockResolvedValue({data:{user:{...user,phoneNumber:"+33600000001",phoneNumberVerified:false}}});
    expect(await getCurrentUser()).not.toHaveProperty("verifiedPhone");
  });
  it("null sans session", async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("renvoie l'utilisateur de la session", async () => {
    getSession.mockResolvedValue({ data: { user: { ...user, image: null } }, error: null });
    await expect(getCurrentUser()).resolves.toEqual(user);
  });
});
