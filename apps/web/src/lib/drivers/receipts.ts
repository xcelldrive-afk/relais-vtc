/** Photos des tickets de dépenses (migration 0103), et leur PDF du mois pour le comptable. Privées : lues sous la session du chauffeur. */
import { formatEuros } from "@relais/shared";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { withUser } from "@/lib/db";
import { shiftMonth } from "@/lib/documents/list";
import { pdfSafe } from "@/lib/documents/layout";
import { RECEIPT_MAX_BYTES } from "@/lib/shrink-image";
import { EXPENSE_LABELS, isExpenseCategory } from "./expense-kinds";

export class ReceiptError extends Error {
  constructor(public readonly reason: "image" | "not_found" | "limit") {
    super(`Ticket : ${reason}`);
    this.name = "ReceiptError";
  }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Le contenu fait foi, pas le type annoncé : une photo JPEG complète. */
export const isReceiptImage = (b: Uint8Array) =>
  b.length >= 100 && b.length <= RECEIPT_MAX_BYTES && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff && b.at(-2) === 0xff && b.at(-1) === 0xd9;

export async function attachReceipt(driverId: string, expenseId: string, bytes: Uint8Array): Promise<void> {
  if (!UUID.test(expenseId)) throw new ReceiptError("not_found");
  if (!isReceiptImage(bytes)) throw new ReceiptError("image");
  try {
    await withUser(driverId, (sql) => [sql`SELECT app.attach_expense_receipt(${expenseId}::uuid, decode(${Buffer.from(bytes).toString("base64")}, 'base64'))`]);
  } catch (e) {
    const reason = ({ P0002: "not_found", P0103: "limit", "23514": "image" } as const)[(e as { code?: string }).code ?? ""];
    if (reason) throw new ReceiptError(reason);
    throw e;
  }
}
export async function removeReceipt(driverId: string, expenseId: string): Promise<void> {
  if (UUID.test(expenseId)) await withUser(driverId, (sql) => [sql`DELETE FROM app.expense_receipts WHERE expense_id = ${expenseId}::uuid`]);
}
export async function readReceipt(driverId: string, expenseId: string): Promise<Uint8Array | null> {
  if (!UUID.test(expenseId)) return null;
  const [rows] = await withUser(driverId, (sql) => [sql`SELECT encode(image, 'base64') AS image FROM app.expense_receipts WHERE expense_id = ${expenseId}::uuid AND driver_id = ${driverId}`]);
  const r = (rows as { image: string }[])[0];
  return r ? new Uint8Array(Buffer.from(r.image, "base64")) : null;
}

export type ReceiptPage = { spentOn: string; category: string; cents: number; note: string | null; image: Uint8Array };
const BATCH = 10;

/** Tickets des dépenses datées du mois, dans l'ordre des dates, lus par petits lots. */
export async function listReceipts(driverId: string, month: string): Promise<ReceiptPage[]> {
  const from = `${month}-01`, until = `${shiftMonth(month, 1)}-01`;
  const [ids] = await withUser(driverId, (sql) => [
    sql`SELECT r.expense_id AS id FROM app.expense_receipts r JOIN app.driver_expenses e ON e.id = r.expense_id
        WHERE e.driver_id = ${driverId} AND e.spent_on >= ${from}::date AND e.spent_on < ${until}::date ORDER BY e.spent_on, e.created_at`,
  ]);
  const all = (ids as { id: string }[]).map((r) => r.id), out: ReceiptPage[] = [];
  for (let i = 0; i < all.length; i += BATCH) {
    const part = all.slice(i, i + BATCH);
    const [rows] = await withUser(driverId, (sql) => [
      sql`SELECT to_char(e.spent_on, 'YYYY-MM-DD') AS spent_on, e.category, e.amount_cents, e.note, encode(r.image, 'base64') AS image
          FROM app.expense_receipts r JOIN app.driver_expenses e ON e.id = r.expense_id WHERE r.expense_id = ANY(${part}::uuid[]) ORDER BY array_position(${part}::uuid[], r.expense_id)`,
    ]);
    for (const r of rows as { spent_on: string; category: string; amount_cents: number; note: string | null; image: string }[]) {
      out.push({ spentOn: r.spent_on, category: isExpenseCategory(r.category) ? EXPENSE_LABELS[r.category] : "Autre", cents: Number(r.amount_cents), note: r.note, image: new Uint8Array(Buffer.from(r.image, "base64")) });
    }
  }
  return out;
}

const PAGE = { width: 595.28, height: 841.89, margin: 40 };

/** Une page A4 par ticket : date, catégorie, montant et note, puis la photo. */
export async function buildReceiptsPdf(month: string, receipts: ReceiptPage[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create(), bold = await pdf.embedFont(StandardFonts.HelveticaBold), font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.setTitle(`Tickets de dépenses ${month}`);
  const muted = rgb(0.36, 0.4, 0.44);
  for (const [i, r] of receipts.entries()) {
    const page = pdf.addPage([PAGE.width, PAGE.height]), top = PAGE.height - PAGE.margin;
    const text = (s: string, y: number, size: number, f = font, color = rgb(0.07, 0.09, 0.11)) => page.drawText(pdfSafe(s), { x: PAGE.margin, y, size, font: f, color });
    text(`${r.category} : ${formatEuros(r.cents)} TTC`, top - 14, 16, bold);
    text(`${r.spentOn.split("-").reverse().join("/")}, ticket ${i + 1} sur ${receipts.length}`, top - 34, 11, font, muted);
    if (r.note) text(r.note, top - 52, 11);
    const room = { w: PAGE.width - 2 * PAGE.margin, h: top - 68 - PAGE.margin };
    try {
      const image = await pdf.embedJpg(r.image), s = Math.min(room.w / image.width, room.h / image.height, 1);
      page.drawImage(image, { x: PAGE.margin, y: top - 68 - image.height * s, width: image.width * s, height: image.height * s });
    } catch {
      text("Photo illisible : ouvre-la depuis Mes dépenses.", top - 90, 11);
    }
  }
  return pdf.save();
}
