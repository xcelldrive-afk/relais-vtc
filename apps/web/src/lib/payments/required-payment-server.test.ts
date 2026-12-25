import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const read = vi.fn();
vi.mock("@/lib/db", () => ({ withUser: (...a: unknown[]) => read(...a) }));
const { pilotPaymentStates } = await import("./required-payment-server");
const { paymentBlocksDeparture } = await import("./required-payment");

beforeEach(() => { read.mockReset(); });
afterEach(() => vi.unstubAllEnvs());

it("vraie version : aucun règlement en ligne, donc aucun départ bloqué et aucune lecture", async () => {
  vi.stubEnv("RELAIS_PILOT", "0"); vi.stubEnv("RELAIS_APP_COMPLETE", "1");
  const states = await pilotPaymentStates("d", ["RV-2612-000001"]);
  expect(states).toEqual({ "RV-2612-000001": "not_required" });
  expect(paymentBlocksDeparture(states["RV-2612-000001"]!)).toBe(false);
  expect(read).not.toHaveBeenCalled();
});
it("pilote : un état illisible bloque toujours le départ", async () => {
  vi.stubEnv("RELAIS_PILOT", "1");
  read.mockImplementation(async () => { throw new Error("panne"); });
  expect(paymentBlocksDeparture((await pilotPaymentStates("d", ["r"]))["r"]!)).toBe(true);
});
