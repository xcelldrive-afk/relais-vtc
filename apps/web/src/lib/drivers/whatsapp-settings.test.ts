import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";
const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { getWhatsAppPreference, saveWhatsAppPreference } = await import("./whatsapp-settings");
const D = "11111111-1111-4111-8111-111111111111";
beforeEach(() => db.reset());
it("aucun choix enregistré signifie désactivé", async () => {
  expect(await getWhatsAppPreference(D)).toBe(false);
  expect(db.calls[0]?.userId).toBe(D);
  expect(db.calls[0]?.queries[0]?.values).toEqual([D]);
});
it("lit exclusivement la préférence du chauffeur", async () => {
  db.replies.push([[{ opted_in: true }]]);
  expect(await getWhatsAppPreference(D)).toBe(true);
});
it.each([true, false])("enregistre explicitement %s sous la session du chauffeur", async opted => {
  await saveWhatsAppPreference(D, opted);
  expect(db.calls[0]?.userId).toBe(D);
  expect(db.calls[0]?.queries[0]?.values).toEqual([D, opted]);
  expect(db.calls[0]?.queries[0]?.text).toContain("ON CONFLICT (driver_id)");
});
