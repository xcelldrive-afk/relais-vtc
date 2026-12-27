import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const lib = { addAbsence: vi.fn(), removeAbsence: vi.fn() };
vi.mock("@/lib/drivers/absences", async (orig) => ({
  ...(await orig<typeof import("@/lib/drivers/absences")>()),
  addAbsence: (...a: unknown[]) => lib.addAbsence(...a),
  removeAbsence: (...a: unknown[]) => lib.removeAbsence(...a),
}));

const { addAbsenceAction, removeAbsenceAction } = await import("./absence-actions");
const { AbsenceInputError } = await import("@/lib/drivers/absences");
const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

beforeEach(() => vi.clearAllMocks());

describe("addAbsenceAction", () => {
  it("enregistre : message au tutoiement", async () => {
    await expect(addAbsenceAction(null, form({ start: "2026-12-24", end: "2026-12-26", label: "Noël" }))).resolves.toEqual({
      info: "Absence enregistrée. Ta page de réservation refuse les demandes sur ces dates.",
    });
    expect(lib.addAbsence).toHaveBeenCalledWith("d1", { start: "2026-12-24", end: "2026-12-26", label: "Noël" });
  });

  it.each([
    ["start", "Choisis le premier jour de ton absence."],
    ["end", "Le dernier jour doit être après le premier, pas dans le passé, et l'absence ne peut pas dépasser 3 mois."],
    ["label", "Le motif est trop long (80 caractères au plus)."],
  ] as const)("refus %s", async (field, error) => {
    lib.addAbsence.mockRejectedValueOnce(new AbsenceInputError(field));
    await expect(addAbsenceAction(null, form({ start: "x", end: "", label: "" }))).resolves.toEqual({ error });
  });
});

describe("removeAbsenceAction", () => {
  it("retire l'absence", async () => {
    lib.removeAbsence.mockResolvedValue(true);
    await removeAbsenceAction("a1");
    expect(lib.removeAbsence).toHaveBeenCalledWith("d1", "a1");
  });
});
