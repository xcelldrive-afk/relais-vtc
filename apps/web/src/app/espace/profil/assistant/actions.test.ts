import { beforeEach, afterEach, expect, it, vi } from "vitest";
const guard = vi.fn(), save = vi.fn(), revalidate = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => guard() }));
vi.mock("@/lib/drivers/whatsapp-settings", () => ({ saveWhatsAppPreference: (...a: unknown[]) => save(...a) }));
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidate(p) }));
import { saveWhatsAppChoiceAction } from "./actions";
const form = (choice?: string) => { const f = new FormData(); if (choice !== undefined) f.set("choice", choice); f.set("driverId", "not-the-session"); return f; };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("RELAIS_PILOT", "1"); vi.stubEnv("RELAIS_PILOT_WHATSAPP_PREFERENCES", "1"); guard.mockResolvedValue("driver-session"); save.mockResolvedValue(undefined); });
afterEach(() => vi.unstubAllEnvs());
it("n'offre aucune mutation hors preview", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  expect((await saveWhatsAppChoiceAction(null, form("connect")))?.error).toBeTruthy();
  expect(guard).not.toHaveBeenCalled(); expect(save).not.toHaveBeenCalled();
});
it("n'enregistre pas une absence de choix ou un paramètre dupliqué", async () => {
  const duplicate = form("connect"); duplicate.append("choice", "disconnect");
  for (const f of [form(), form("on"), duplicate]) expect((await saveWhatsAppChoiceAction(null, f))?.error).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
});
it.each([["connect", true], ["disconnect", false]] as const)("choix %s pour le seul chauffeur connecté", async (choice, value) => {
  expect((await saveWhatsAppChoiceAction(null, form(choice)))?.info).toBeTruthy();
  expect(save).toHaveBeenCalledWith("driver-session", value);
  expect(revalidate).toHaveBeenCalledWith("/espace/profil/assistant");
});
it("une erreur de base ne simule pas de connexion", async () => {
  save.mockRejectedValueOnce(new Error("db"));
  expect((await saveWhatsAppChoiceAction(null, form("connect")))?.error).toBeTruthy();
  expect(revalidate).not.toHaveBeenCalled();
});
