import { PDFDocument } from "pdf-lib";
import { beforeEach, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const { attachReceipt, buildReceiptsPdf, isReceiptImage, listReceipts, readReceipt, ReceiptError, removeReceipt } = await import("./receipts");

const me = "11111111-1111-4111-8111-111111111111", id = "22222222-2222-4222-8222-222222222222";
// JPEG gris de 1 pixel, complété par un commentaire pour dépasser 100 octets.
const jpg = new Uint8Array(Buffer.from("/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==", "base64"));
beforeEach(() => db.reset());

it("accepte une photo JPEG complète, refuse le reste avant la base", async () => {
  expect(isReceiptImage(jpg)).toBe(true);
  const png = Uint8Array.from(jpg); png.set([0x89, 0x50, 0x4e]);
  for (const bad of [new Uint8Array(), png, jpg.slice(0, -5), Uint8Array.from([...jpg.slice(0, 20), ...new Uint8Array(300_000), 0xff, 0xd9])]) {
    await expect(attachReceipt(me, id, bad)).rejects.toMatchObject({ reason: "image" });
  }
  await expect(attachReceipt(me, "x", jpg)).rejects.toMatchObject({ reason: "not_found" });
  expect(db.calls).toHaveLength(0);
});
it("traduit les refus de la base", async () => {
  for (const [code, reason] of [["P0002", "not_found"], ["P0103", "limit"], ["23514", "image"]]) {
    db.replies.push(Object.assign(new Error("refus"), { code }));
    await expect(attachReceipt(me, id, jpg)).rejects.toMatchObject({ reason });
  }
  db.replies.push(Object.assign(new Error("panne"), { code: "57014" }));
  await expect(attachReceipt(me, id, jpg)).rejects.not.toBeInstanceOf(ReceiptError);
});
it("lit et retire sous la session du chauffeur ; identifiant mal formé : rien n'est demandé", async () => {
  db.replies.push([[{ image: Buffer.from(jpg).toString("base64") }]], [[]]);
  expect(await readReceipt(me, id)).toEqual(jpg);
  expect(await readReceipt(me, id)).toBeNull();
  expect(db.calls.map((c) => c.userId)).toEqual([me, me]);
  await removeReceipt(me, "../x");
  expect(await readReceipt(me, "../x")).toBeNull();
  expect(db.calls).toHaveLength(2);
});
it("tickets d'un mois : lus par lots de 10", async () => {
  const row = { spent_on: "2026-12-05", category: "peage", amount_cents: 780, note: null, image: Buffer.from(jpg).toString("base64") };
  db.replies.push([Array.from({ length: 12 }, () => ({ id }))], [Array.from({ length: 10 }, () => row)], [[row, row]]);
  expect(await listReceipts(me, "2026-12")).toHaveLength(12);
  expect(db.calls).toHaveLength(3);
  expect(db.calls[0]!.queries[0]!.values).toEqual([me, "2026-12-01", "2027-01-01"]);
});
it("PDF : une page par ticket, note avec emoji et photo abîmée sans échec", async () => {
  const p = { spentOn: "2026-12-05", category: "Péage", cents: 780, note: "Nantes → Rennes 🚗", image: jpg };
  const pdf = await PDFDocument.load(await buildReceiptsPdf("2026-12", [p, { ...p, note: null, image: new Uint8Array([1, 2, 3]) }]));
  expect(pdf.getPageCount()).toBe(2);
});
