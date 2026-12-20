import { beforeEach, describe, expect, it, vi } from "vitest";
import { saveTariffsAction } from "./actions";
import { tariffsForRideHref } from "@/lib/bookings/tariff-continuation";
import { TariffsInputError } from "@/lib/drivers/tariffs";

const mocks = vi.hoisted(() => ({ save: vi.fn(), driver: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: mocks.driver }));
vi.mock("@/lib/drivers/tariffs", async (actual) => ({
  ...await actual<typeof import("@/lib/drivers/tariffs")>(),
  saveDriverPricing: mocks.save,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

const CLIENT = "11111111-1111-1111-1111-111111111111";
const RIDE = "22222222-2222-2222-2222-222222222222";

function tariffs(fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ base: "8", perKm: "2", ...fields })) form.set(k, v);
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.driver.mockResolvedValue("driver-id");
  mocks.save.mockResolvedValue(undefined);
  mocks.redirect.mockImplementation((url) => { throw new Error(`REDIRECT:${url}`); });
});

describe("enregistrer les tarifs du chauffeur", () => {
  it("transmet le client et le modèle dans le lien depuis la nouvelle course", () => {
    expect(tariffsForRideHref({ client: CLIENT, depuis: RIDE, type: "refaire" }))
      .toBe(`/espace/tarifs?suite=nouvelle-course&client=${CLIENT}&depuis=${RIDE}&type=refaire`);
    expect(tariffsForRideHref({ client: [CLIENT], depuis: "https://example.com", type: "refaire" }))
      .toBe("/espace/tarifs?suite=nouvelle-course");
  });

  it("reprend la nouvelle course choisie après l’enregistrement", async () => {
    await expect(saveTariffsAction(null, tariffs({ suite: "nouvelle-course", client: CLIENT, depuis: RIDE, type: "retour" })))
      .rejects.toThrow(`REDIRECT:/espace/courses/nouvelle?client=${CLIENT}&depuis=${RIDE}&type=retour`);
    expect(mocks.save.mock.invocationCallOrder[0]).toBeLessThan(mocks.redirect.mock.invocationCallOrder[0]!);
  });
  it("n’utilise jamais une adresse ou un identifiant externe transmis dans le formulaire", async () => {
    await expect(saveTariffsAction(null, tariffs({ suite: "https://example.com" }))).resolves.toEqual({ info: "Tarifs enregistrés." });
    expect(mocks.redirect).not.toHaveBeenCalled();
    await expect(saveTariffsAction(null, tariffs({ suite: "nouvelle-course", client: "https://example.com", depuis: RIDE, type: "arbitraire" })))
      .rejects.toThrow(/^REDIRECT:\/espace\/courses\/nouvelle$/);
  });
  it("garde le chauffeur dans le formulaire si un tarif est invalide", async () => {
    mocks.save.mockRejectedValueOnce(new TariffsInputError("perKm"));
    await expect(saveTariffsAction(null, tariffs({ suite: "nouvelle-course" }))).resolves.toEqual({ error: "Prix au kilomètre : indique un montant entre 0 et 20 €." });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
