import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (u: string) => { throw new Error(`REDIRECT:${u}`); } }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const erase = vi.fn();
vi.mock("@/lib/client-privacy", () => ({ eraseClient: (...a: unknown[]) => erase(...a) }));

const { eraseClientAction } = await import("./privacy-actions");
const form = (confirm: string) => { const f = new FormData(); f.set("confirm", confirm); return f; };

beforeEach(() => vi.clearAllMocks());

describe("eraseClientAction", () => {
  it("case non cochée : rien n'est effacé", async () => {
    await expect(eraseClientAction("c1", null, form(""))).resolves.toEqual({ error: "Coche la case pour confirmer l'effacement." });
    expect(erase).not.toHaveBeenCalled();
  });

  it("efface puis revient à la liste avec un message", async () => {
    erase.mockResolvedValue("ok");
    await expect(eraseClientAction("c1", null, form("oui"))).rejects.toThrow("REDIRECT:/espace/clients?efface=1");
    expect(erase).toHaveBeenCalledWith("d1", "c1");
  });

  it("course à venir : message", async () => {
    erase.mockResolvedValue("upcoming");
    await expect(eraseClientAction("c1", null, form("oui"))).resolves.toEqual({
      error: "Ce client a une course en cours ou à venir. Termine-la ou annule-la avant d'effacer ses données.",
    });
  });

  it("client introuvable : message", async () => {
    erase.mockResolvedValue("not_found");
    await expect(eraseClientAction("c1", null, form("oui"))).resolves.toEqual({ error: "Ce client est introuvable." });
  });
});
