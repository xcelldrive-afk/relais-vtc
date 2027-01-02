import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb(), rows = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a), sqlOwner: () => (...a: unknown[]) => rows(...a) }));
const { publicFacts, saveShowcase } = await import("./showcase");
const { languageCodes, SHOWCASE_GROUPS, showcaseSections, spokenLine } = await import("./showcase-kinds");
const me = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { db.reset(); rows.mockReset(); });

it("n'enregistre que des valeurs de la liste, sans doublon, pour le chauffeur connecté", async () => {
  await saveShowcase(me, ["lang-en", "lang-en", "constructor", "Appelez le 06", null, "pay-carte"]);
  expect(db.calls[0]).toMatchObject({ userId: me });
  expect(db.calls[0]!.queries[0]!.values).toEqual([me, ["lang-en", "pay-carte"]]);
});
it("les valeurs du site sont exactement celles de la base", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync("../../packages/db/migrations/0106_driver_showcase.sql", "utf8");
  const inDb = [...sql.slice(sql.indexOf("<@ ARRAY["), sql.indexOf("'])\n") + 1).matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort();
  expect(SHOWCASE_GROUPS.flatMap((g) => Object.keys(g.items)).sort()).toEqual(inDb);
});
it("phrases et rubriques : seulement ce qui est indiqué", () => {
  expect(spokenLine([])).toBe("");
  expect(spokenLine(["lang-fr"])).toBe("");
  expect(spokenLine(["lang-es", "lang-fr", "lang-en"])).toBe("Parle français, anglais et espagnol");
  expect(showcaseSections(["pay-especes", "pay-carte"])).toEqual([{ key: "pay", title: "Moyens de paiement", labels: ["Carte bancaire", "Espèces"] }]);
  expect(languageCodes(["lang-en", "lang-lsf", "pay-carte"])).toEqual(["en", "fsl"]);
});
it("base en panne : la page publique s'affiche sans ces informations", async () => {
  rows.mockRejectedValue(new Error("panne"));
  expect((await publicFacts("x")).size).toBe(0);
  rows.mockResolvedValue([{ slug: "a", facts: ["lang-en", "inconnu"] }]);
  expect((await publicFacts()).get("a")).toEqual(["lang-en"]);
});
