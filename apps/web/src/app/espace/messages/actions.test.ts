import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { saveTemplate: vi.fn(), resetTemplate: vi.fn() };
vi.mock("@/lib/drivers/messages", async (orig) => ({
  ...(await orig<typeof import("@/lib/drivers/messages")>()),
  saveTemplate: (...a: unknown[]) => lib.saveTemplate(...a),
  resetTemplate: (...a: unknown[]) => lib.resetTemplate(...a),
}));

const { resetTemplateAction, saveTemplateAction } = await import("./actions");
const { TemplateInputError } = await import("@/lib/drivers/messages");
const form = (body: string) => { const f = new FormData(); f.set("body", body); return f; };

beforeEach(() => vi.clearAllMocks());

describe("saveTemplateAction", () => {
  it("enregistre", async () => {
    await expect(saveTemplateAction("fr", "confirm", null, form("C'est noté {salutation}."))).resolves.toEqual({ info: "Message enregistré." });
    expect(lib.saveTemplate).toHaveBeenCalledWith("d1", "fr", "confirm", "C'est noté {salutation}.");
  });

  it.each([
    [new TemplateInputError("unknown", "{prenom}"), "Repère inconnu : {prenom}. Utilise seulement ceux de la liste."],
    [new TemplateInputError("empty"), "Écris un message, ou garde le texte par défaut."],
    [new TemplateInputError("too_long"), "600 caractères au plus."],
  ])("refus %#", async (err, error) => {
    lib.saveTemplate.mockRejectedValueOnce(err);
    await expect(saveTemplateAction("fr", "confirm", null, form("x"))).resolves.toEqual({ error });
  });
});

describe("resetTemplateAction", () => {
  it("revient au texte par défaut", async () => {
    await resetTemplateAction("en", "done");
    expect(lib.resetTemplate).toHaveBeenCalledWith("d1", "en", "done");
  });
});
