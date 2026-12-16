import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession }) }));
const withUser = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...args: unknown[]) => withUser(...args) }));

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
  it("null sans session", async () => {
    getSession.mockResolvedValue({ data: null, error: null });
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it("renvoie l'utilisateur de la session", async () => {
    getSession.mockResolvedValue({ data: { user: { ...user, image: null } }, error: null });
    await expect(getCurrentUser()).resolves.toEqual(user);
  });
});
