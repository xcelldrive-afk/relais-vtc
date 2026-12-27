import { beforeEach, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as unknown[][]);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ withUser: async (_: string, build: (sql: (s: TemplateStringsArray, ...v: unknown[]) => unknown) => unknown[]) => { build((_s, ...v) => calls.push(v)); return [[]]; } }));
import { cleanSiret, requestAccess } from "./business-access";

beforeEach(() => { calls.length = 0; });
const ok = { company: " Société Exemple ", siret: "732 829 320 00074", contactName: "Contact Exemple", phone: "02 40 00 00 00" };

it("contrôle la clé du SIRET, espaces acceptés", () => {
  expect(cleanSiret("732 829 320 00074")).toBe("73282932000074");
  expect(cleanSiret("35600000000048")).toBe("35600000000048");
  for (const bad of ["73282932000075", "123", "00000000000000", "7328293200007a", ""]) expect(cleanSiret(bad), bad).toBeNull();
});
it("enregistre l'e-mail de la session et un téléphone international", async () => {
  await requestAccess({ id: "u", email: "session@example.test" }, ok);
  expect(calls[0]).toEqual(["Société Exemple", "73282932000074", "Contact Exemple", "session@example.test", "+33240000000"]);
});
it("nomme le champ à corriger, sans rien envoyer", async () => {
  for (const [patch, reason] of [[{ company: "" }, "company"], [{ siret: "1" }, "siret"], [{ contactName: "" }, "contact"], [{ phone: "12" }, "phone"]] as const)
    await expect(requestAccess({ id: "u", email: "a@example.test" }, { ...ok, ...patch })).rejects.toMatchObject({ reason });
  expect(calls).toHaveLength(0);
});
