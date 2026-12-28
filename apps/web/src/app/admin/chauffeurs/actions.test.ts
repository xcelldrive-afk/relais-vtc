import { vi as faux } from "vitest";
faux.mock("next/cache", () => ({ revalidatePath: () => {} }));
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({ getSession: vi.fn() }) }));
const lib = { requireAdminId: vi.fn(), setDriverStatus: vi.fn(), setDriverSlug: vi.fn() };
vi.mock("@/lib/admin", async (orig) => ({
  ...(await orig<typeof import("@/lib/admin")>()),
  requireAdminId: () => lib.requireAdminId(),
  setDriverStatus: (...a: unknown[]) => lib.setDriverStatus(...a),
  setDriverSlug: (...a: unknown[]) => lib.setDriverSlug(...a),
}));

const { setDriverSlugAction, setDriverStatusAction } = await import("./actions");
const { NotAdminError, SlugChangeError } = await import("@/lib/admin");
const { NotSignedInError } = await import("@/lib/auth");

const DRIVER = "22222222-2222-2222-2222-222222222222";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("setDriverStatusAction", () => {
  it("compte non administrateur : introuvable, rien n'est changé", async () => {
    lib.requireAdminId.mockRejectedValue(new NotAdminError());
    await expect(setDriverStatusAction(form({ driverId: DRIVER, status: "verified" }))).rejects.toThrow("NOT_FOUND");
    expect(lib.setDriverStatus).not.toHaveBeenCalled();
  });

  it("pas connecté : vers la connexion", async () => {
    lib.requireAdminId.mockRejectedValue(new NotSignedInError());
    await expect(setDriverStatusAction(form({ driverId: DRIVER, status: "verified" }))).rejects.toThrow("REDIRECT:/connexion");
  });

  it("administrateur : change le statut avec la note et revient sur le même filtre", async () => {
    lib.requireAdminId.mockResolvedValue("a1");
    await expect(setDriverStatusAction(form({ driverId: DRIVER, status: "verified", note: "Carte vue", filtre: "pending" }))).rejects.toThrow(
      "REDIRECT:/admin/chauffeurs?statut=pending&fait=verified",
    );
    expect(lib.setDriverStatus).toHaveBeenCalledWith("a1", DRIVER, "verified", "Carte vue");
  });

  it("filtre inconnu : retour à la liste sans filtre", async () => {
    lib.requireAdminId.mockResolvedValue("a1");
    await expect(setDriverStatusAction(form({ driverId: DRIVER, status: "suspended", filtre: "//evil" }))).rejects.toThrow(
      "REDIRECT:/admin/chauffeurs?fait=suspended",
    );
  });
});

describe("setDriverSlugAction", () => {
  it("succès : retour à la liste avec le message, filtre gardé", async () => {
    lib.requireAdminId.mockResolvedValue("admin");
    lib.setDriverSlug.mockResolvedValue("xcell-nantes");
    await expect(setDriverSlugAction(form({ driverId: DRIVER, slug: "xcell-nantes", filtre: "verified" }))).rejects.toThrow("REDIRECT:/admin/chauffeurs?statut=verified&fait=lien");
    expect(lib.setDriverSlug).toHaveBeenCalledWith("admin", DRIVER, "xcell-nantes");
  });

  it("refus de la base : message d'erreur", async () => {
    lib.requireAdminId.mockResolvedValue("admin");
    lib.setDriverSlug.mockRejectedValue(new SlugChangeError("taken"));
    await expect(setDriverSlugAction(form({ driverId: DRIVER, slug: "test-b" }))).rejects.toThrow("REDIRECT:/admin/chauffeurs?erreur=taken");
  });

  it("non administrateur : introuvable", async () => {
    lib.requireAdminId.mockRejectedValue(new NotAdminError());
    await expect(setDriverSlugAction(form({ driverId: DRIVER, slug: "x" }))).rejects.toThrow("NOT_FOUND");
    expect(lib.setDriverSlug).not.toHaveBeenCalled();
  });
});
