import { expect, it, vi } from "vitest";
const run = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ withUser: (...a: unknown[]) => run(...a), sqlOwner: vi.fn() }));
const { getInstantSetting, readLead } = await import("./instant-setting");

it("seuls les réglages prévus sont acceptés", () => {
  expect(readLead("off")).toBeNull();
  expect(readLead("12")).toBe(12);
  for (const v of ["0", "5", "", "-1", "3h"]) expect(readLead(v)).toBeUndefined();
});
it("base sans la migration : réglage fermé, autre panne remontée", async () => {
  run.mockRejectedValueOnce(Object.assign(new Error(), { code: "42703" }));
  expect(await getInstantSetting("d")).toBeNull();
  run.mockRejectedValueOnce(new Error("panne"));
  await expect(getInstantSetting("d")).rejects.toThrow("panne");
});
