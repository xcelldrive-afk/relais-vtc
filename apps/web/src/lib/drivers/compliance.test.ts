import { expect, it, vi } from "vitest";

const calls: { text: string; values: unknown[] }[] = [], replies: unknown[][] = [];
vi.mock("@/lib/db", () => ({
  sqlOwner: () => vi.fn(),
  withUser: async (_id: string, f: (sql: unknown) => unknown[]) => f((s: TemplateStringsArray, ...values: unknown[]) => { calls.push({ text: s.join("?"), values }); return replies.shift() ?? []; }),
}));
const { complianceOf, parseCompliance, saveCompliance } = await import("./compliance");
const none = { address: null, phone: null, siret: null, vtcRegistry: null };

it("ce qui manque sur le bon : registre, SIRET, et un moyen de joindre la société", () => {
  expect(complianceOf(none)).toEqual({ empty: ["vtcRegistry", "siret", "address", "phone"], missing: ["ton numéro de registre VTC", "ton SIRET", "l’adresse ou le téléphone de ta société"] });
  expect(complianceOf({ ...none, phone: "+33600000001", siret: "1", vtcRegistry: "x" })).toEqual({ empty: ["address"], missing: [] });
});
it("contrôle seulement les champs demandés, avec la clé du SIRET", () => {
  expect(parseCompliance(["siret"], { siret: "732 829 320 00074" }).siret).toBe("73282932000074");
  expect(parseCompliance(["vtcRegistry"], { vtcRegistry: " evtc000000001 " }).vtcRegistry).toBe("EVTC000000001");
  for (const [k, v] of [["siret", "73282932000075"], ["siret", "732829320"], ["vtcRegistry", "aucun"], ["address", "x"], ["phone", "12"]] as const) expect(() => parseCompliance([k], { [k]: v })).toThrow(k);
});
it("complète sans remplacer ce qui existe", async () => {
  replies.push([{ billing_address: "1 rue Exemple", siret: null, vtc_registry: "EVTC1", phone: "+33600000001" }], [], [], [{ billing_address: "1 rue Exemple", siret: "73282932000074", vtc_registry: "EVTC1", phone: "+33600000001" }]);
  expect(await saveCompliance("d", { siret: "73282932000074", address: "ignorée, déjà saisie" })).toEqual({ empty: [], missing: [] });
  expect(calls[1]!.text).toContain("COALESCE(siret");
  expect(calls[1]!.values).toEqual([null, "73282932000074", null, "d"]);
});
