import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { passengerIdentity } from "./passenger-identity";

const getSession = vi.fn();
const withUser = vi.fn();
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession }) }));
vi.mock("@/lib/db", () => ({ withUser: (...args: unknown[]) => withUser(...args) }));
const { getCurrentUser, requireDriverId, NotSignedInError, SessionUnavailableError } = await import("./auth");

const user = { id: "11111111-1111-1111-1111-111111111111", name: "Compte fictif", email: "pilot@example.test", emailVerified: true };
beforeEach(() => {
  getSession.mockReset();
  withUser.mockReset();
  vi.stubEnv("RELAIS_PILOT", "1");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("session pilote fiable", () => {
  it.each(["NETWORK_TIMEOUT", "INVALID_ORIGIN", "INTERNAL_ERROR", "UNKNOWN_PROVIDER_CODE"])("ne confond pas %s avec une déconnexion", async code => {
    getSession.mockResolvedValue({ data: null, error: { code, status: 503 } });
    await expect(requireDriverId()).rejects.toBeInstanceOf(SessionUnavailableError);
    expect(withUser).not.toHaveBeenCalled();
  });
  it("n'utilise jamais les données partielles d'une réponse en erreur", async () => {
    getSession.mockResolvedValue({ data: { user }, error: { code: "UNAUTHORIZED", status: 401 } });
    await expect(requireDriverId()).rejects.toBeInstanceOf(SessionUnavailableError);
    expect(withUser).not.toHaveBeenCalled();
  });
  it("distingue une session absente ou expirée confirmée", async () => {
    getSession.mockResolvedValue({ data: { user: null, session: null }, error: null });
    await expect(requireDriverId()).rejects.toBeInstanceOf(NotSignedInError);
    getSession.mockResolvedValue({ data: null, error: { code: "SESSION_EXPIRED", status: 401 } });
    await expect(requireDriverId()).rejects.toBeInstanceOf(NotSignedInError);
    expect(withUser).not.toHaveBeenCalled();
  });
  it("masque les données d'une exception fournisseur et conserve une catégorie", async () => {
    getSession.mockRejectedValue(new Error("contexte privé de test"));
    await expect(getCurrentUser()).rejects.toBeInstanceOf(SessionUnavailableError);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("contexte privé de test");
    expect(console.warn).toHaveBeenCalledWith("[auth-session]", expect.objectContaining({ code: "AUTH_UNAVAILABLE", stage: "exception" }));
  });
  it("ne donne pas accès à une identité e-mail sur un booléen mal formé", async () => {
    getSession.mockResolvedValue({ data: { user: { ...user, emailVerified: "false" } } });
    const read = await getCurrentUser();
    expect(read?.emailVerified).toBe(false);
    expect(passengerIdentity(read)).toBeNull();
  });
  it("refuse un identifiant incohérent avant tout accès aux données", async () => {
    getSession.mockResolvedValue({ data: { user: { ...user, id: "not-an-id" } } });
    await expect(requireDriverId()).rejects.toBeInstanceOf(SessionUnavailableError);
    expect(withUser).not.toHaveBeenCalled();
  });
  it("une session valide garde les règles d’accès existantes", async () => {
    getSession.mockResolvedValue({ data: { user } });
    withUser.mockResolvedValue([[{ ok: 1 }]]);
    await expect(requireDriverId()).resolves.toBe(user.id);
    expect(withUser.mock.calls[0]?.[0]).toBe(user.id);
  });
});
