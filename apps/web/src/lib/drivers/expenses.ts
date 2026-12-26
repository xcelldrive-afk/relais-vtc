/** Dépenses du chauffeur (migration 0102) : carnet privé, jamais une comptabilité ni une écriture du registre. */
import { toParisLocal } from "@relais/shared";
import { withUser } from "@/lib/db";
import { shiftMonth } from "@/lib/documents/list";
import { eurosToCents } from "@/lib/money-input";
import { EXPENSE_LABELS, isExpenseCategory, type ExpenseCategory } from "./expense-kinds";

export type Expense = { id: string; spentOn: string; category: ExpenseCategory; cents: number; note: string | null; monthly: boolean; endsOn: string | null; hasReceipt: boolean };
export type ExpenseMonth = { month: string; items: Expense[]; byCategory: { category: ExpenseCategory; cents: number }[]; maintenanceCents: number; totalCents: number };
export type ExpenseField = "amount" | "date" | "category" | "note" | "form";
export class ExpenseInputError extends Error {
  constructor(public readonly field: ExpenseField) {
    super(`Dépense : ${field}`);
    this.name = "ExpenseInputError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, DAY = /^\d{4}-\d{2}-\d{2}$/;
const realDay = (d: string) => DAY.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().slice(0, 10) === d;
export const parisDay = (now: Date = new Date()) => toParisLocal(now).slice(0, 10);

/** Une dépense mensuelle compte une fois par mois, de son premier mois à son dernier, jamais dans un mois à venir. */
export const countsIn = (e: Pick<Expense, "spentOn" | "monthly" | "endsOn">, month: string) =>
  e.monthly ? e.spentOn.slice(0, 7) <= month && (e.endsOn === null || month <= e.endsOn.slice(0, 7)) : e.spentOn.slice(0, 7) === month;

export function buildExpenseMonth(month: string, all: Expense[], maintenanceCents: number): ExpenseMonth {
  const items = all.filter((e) => countsIn(e, month)), sums = new Map<ExpenseCategory, number>();
  for (const e of items) sums.set(e.category, (sums.get(e.category) ?? 0) + e.cents);
  const byCategory = [...sums].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents);
  return { month, items, byCategory, maintenanceCents, totalCents: byCategory.reduce((s, c) => s + c.cents, maintenanceCents) };
}

type Row = { id: string; spent_on: string; category: string; amount_cents: number; note: string | null; monthly: boolean; ends_on: string | null; has_receipt: boolean };

/** Mois demandés, du plus ancien au plus récent, en une seule lecture. */
export async function listExpenseMonths(driverId: string, months: string[]): Promise<ExpenseMonth[]> {
  const from = `${months[0]}-01`, until = `${shiftMonth(months.at(-1)!, 1)}-01`;
  const [rows, costs] = await withUser(driverId, (sql) => [
    sql`SELECT id, to_char(spent_on, 'YYYY-MM-DD') AS spent_on, category, amount_cents, note, monthly, to_char(ends_on, 'YYYY-MM-DD') AS ends_on,
               EXISTS (SELECT 1 FROM app.expense_receipts r WHERE r.expense_id = driver_expenses.id) AS has_receipt FROM app.driver_expenses
        WHERE driver_id = ${driverId} AND spent_on < ${until}::date AND (spent_on >= ${from}::date OR (monthly AND (ends_on IS NULL OR ends_on >= ${from}::date)))
        ORDER BY spent_on DESC, created_at DESC LIMIT 5000`,
    sql`SELECT * FROM app.my_maintenance_costs(${from}::date, ${until}::date)`,
  ]);
  const all = (rows as Row[]).map((r) => ({ id: r.id, spentOn: r.spent_on, category: isExpenseCategory(r.category) ? r.category : "autre" as const, cents: Number(r.amount_cents), note: r.note, monthly: r.monthly, endsOn: r.ends_on, hasReceipt: r.has_receipt === true }));
  const kept = new Map((costs as { month: string; cents: string | number }[]).map((c) => [c.month, Number(c.cents)]));
  return months.map((m) => buildExpenseMonth(m, all, kept.get(m) ?? 0));
}

export async function addExpense(driverId: string, input: { id: string; amount: string; date: string; category: string; note: string; monthly: boolean }, now: Date = new Date()): Promise<void> {
  const cents = eurosToCents(input.amount), note = input.note.trim();
  if (!UUID.test(input.id)) throw new ExpenseInputError("form");
  if (cents === null || !Number.isInteger(cents) || cents < 1 || cents > 10_000_000) throw new ExpenseInputError("amount");
  if (!realDay(input.date) || input.date > parisDay(now) || input.date < "2020-01-01") throw new ExpenseInputError("date");
  if (!isExpenseCategory(input.category)) throw new ExpenseInputError("category");
  if (note.length > 120) throw new ExpenseInputError("note");
  await withUser(driverId, (sql) => [
    sql`INSERT INTO app.driver_expenses (id, driver_id, spent_on, category, amount_cents, note, monthly)
        VALUES (${input.id}::uuid, ${driverId}, ${input.date}::date, ${input.category}, ${cents}, ${note || null}, ${input.monthly}) ON CONFLICT (id) DO NOTHING`,
  ]);
}

export async function removeExpense(driverId: string, id: string): Promise<void> {
  if (UUID.test(id)) await withUser(driverId, (sql) => [sql`DELETE FROM app.driver_expenses WHERE id = ${id}::uuid`]);
}
/** Le mois en cours compte encore ; les suivants, non. */
export async function stopExpense(driverId: string, id: string, now: Date = new Date()): Promise<void> {
  if (UUID.test(id)) await withUser(driverId, (sql) => [sql`UPDATE app.driver_expenses SET ends_on = greatest(spent_on, ${parisDay(now)}::date) WHERE id = ${id}::uuid AND monthly AND ends_on IS NULL`]);
}

/** Un texte saisi ne doit jamais devenir une formule dans un tableur. */
const cell = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[";\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s; };
const decimal = (c: number) => (c / 100).toFixed(2).replace(".", ",");
export function buildExpensesCsv(months: ExpenseMonth[]): string {
  const lines = [["Mois", "Date", "Catégorie", "Montant TTC (EUR)", "Chaque mois", "Note", "Ticket"]];
  for (const m of months) {
    for (const e of [...m.items].reverse()) lines.push([m.month, e.monthly ? "" : e.spentOn, EXPENSE_LABELS[e.category], decimal(e.cents), e.monthly ? "oui" : "non", e.note ?? "", e.hasReceipt ? "oui" : "non"]);
    if (m.maintenanceCents) lines.push([m.month, "", "Carnet d'entretien des véhicules", decimal(m.maintenanceCents), "non", "", ""]);
  }
  return `\uFEFF${lines.map((l) => l.map(cell).join(";")).join("\r\n")}\r\n`;
}
