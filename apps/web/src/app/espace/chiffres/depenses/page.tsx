import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, btn, group, MonthNav, PageHead } from "@/components/ui";
import { parseMonth, shiftMonth } from "@/lib/documents/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { EXPENSE_LABELS } from "@/lib/drivers/expense-kinds";
import { listExpenseMonths, parisDay, type Expense } from "@/lib/drivers/expenses";
import { getPilotRevenueReport } from "@/lib/pilot-revenue";
import { lastMonths } from "@/lib/stats";
import { removeExpenseAction, stopExpenseAction } from "./actions";
import { ExpenseForm } from "./expense-form";
import { ReceiptPanel } from "./receipt-picker";

export const metadata: Metadata = { title: "Mes dépenses" };

const monthLabel = (m: string) => new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${m}-15T12:00:00Z`));
const dayLabel = (d: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T12:00:00Z`));

function Item({ e }: { e: Expense }) {
  return (
    <li className="px-4 py-2">
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
          <span className="min-w-0"><span className="block break-words font-medium">{EXPENSE_LABELS[e.category]}</span>
            <span className="block break-words text-sm text-muted">{e.monthly ? e.endsOn ? `Chaque mois, jusqu’en ${monthLabel(e.endsOn.slice(0, 7))}` : "Chaque mois" : dayLabel(e.spentOn)}{e.note && `, ${e.note}`}{e.hasReceipt && ", ticket joint"}</span></span>
          <span className="shrink-0 font-medium tabular-nums">{formatEuros(e.cents)}</span>
        </summary>
        <div className="flex flex-wrap items-center gap-2 pb-3 pt-2">
          <ReceiptPanel id={e.id} has={e.hasReceipt} />
          {e.monthly && !e.endsOn && <form action={stopExpenseAction.bind(null, e.id)}><button type="submit" className={btn.secondary}>Arrêter après ce mois</button></form>}
          <form action={removeExpenseAction.bind(null, e.id)}><button type="submit" className={btn.secondary}>{e.monthly ? "Supprimer pour tous les mois" : "Supprimer la dépense"}</button></form>
        </div>
      </details>
    </li>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect(), now = new Date(), months = lastMonths(now), today = parisDay(now);
  const asked = parseMonth((await searchParams).mois), month = months.includes(asked) ? asked : months.at(-1)!, at = months.indexOf(month);
  const [list, revenue] = await Promise.all([listExpenseMonths(id, [month]), getPilotRevenueReport(id, now).catch(() => null)]);
  const m = list[0]!, r = revenue?.find((x) => x.month === month), earned = r ? r.driverCents + r.sharerCents : null;
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).toISOString().slice(0, 10);
  return (
    <>
      <MonthNav label={monthLabel(month)} previous={`/espace/chiffres/depenses?mois=${at > 0 ? shiftMonth(month, -1) : month}`} next={at < months.length - 1 ? `/espace/chiffres/depenses?mois=${shiftMonth(month, 1)}` : undefined} />
      <section aria-label="Résultat du mois" className="grid gap-4 rounded-3xl bg-deep p-5 text-sand sm:p-7">
        {earned === null ? <p role="alert">Tes gains sont indisponibles pour l&apos;instant. Tes dépenses restent à jour.</p> : <div>
          <p className="text-mist">Il te reste</p>
          <p className="font-display text-5xl font-medium tabular-nums">{formatEuros(earned - m.totalCents)}</p>
        </div>}
        <dl className="grid grid-cols-2 gap-4 border-t border-white/20 pt-4">
          {earned !== null && <div><dt className="text-sm text-mist">Gains de tes courses</dt><dd className="font-display text-2xl font-medium tabular-nums">{formatEuros(earned)}</dd></div>}
          <div><dt className="text-sm text-mist">Dépenses</dt><dd className="font-display text-2xl font-medium tabular-nums">{formatEuros(m.totalCents)}</dd></div>
        </dl>
      </section>
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section aria-labelledby="ajouter" className="grid min-w-0 gap-3"><h2 id="ajouter" className="text-xl">Noter une dépense</h2><ExpenseForm key={month} today={today} day={month === today.slice(0, 7) ? today : last} /></section>
        <div className="grid min-w-0 grid-cols-1 gap-6">
          <section aria-labelledby="liste" className="grid gap-3">
            <h2 id="liste" className="text-xl">Ce mois-ci</h2>
            {m.items.length === 0 && !m.maintenanceCents ? <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucune dépense notée. Commence par ton dernier plein.</p>
              : <ul className={group}>{m.items.map((e) => <Item key={e.id} e={e} />)}
                {m.maintenanceCents > 0 && <li><Link href="/espace/profil/vehicules" className="flex min-h-14 items-center justify-between gap-3 px-4 py-2 hover:bg-sunken"><span><span className="block font-medium">Carnet d&apos;entretien</span><span className="block text-sm text-muted">Compté automatiquement</span></span><span className="tabular-nums">{formatEuros(m.maintenanceCents)}</span></Link></li>}</ul>}
          </section>
          {m.byCategory.length > 1 && <section aria-labelledby="categories" className="grid gap-3">
            <h2 id="categories" className="text-xl">Par catégorie</h2>
            <dl className="grid gap-3">{m.byCategory.map((c) => <div key={c.category} className="grid gap-1">
              <div className="flex justify-between gap-3 text-sm"><dt>{EXPENSE_LABELS[c.category]}</dt><dd className="tabular-nums">{formatEuros(c.cents)}</dd></div>
              <span aria-hidden="true" className="h-1.5 rounded-full bg-sunken"><span className="block h-full rounded-full bg-brand" style={{ width: `${Math.max(2, Math.round((c.cents / m.byCategory[0]!.cents) * 100))}%` }} /></span>
            </div>)}</dl>
          </section>}
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {m.items.some((e) => e.hasReceipt && e.spentOn.startsWith(month)) && <a href={`/espace/chiffres/depenses/tickets?mois=${month}`} download className={btn.secondary}>Télécharger les tickets du mois (PDF)</a>}
        <a href="/espace/chiffres/depenses/export" download className={btn.secondary}>Télécharger 12 mois (CSV)</a>
      </div>
      <p className="text-sm text-muted">Toi seul vois tes dépenses et tes tickets. Ce carnet ne remplace pas ta comptabilité : garde tes tickets papier. Les gains viennent de tes courses terminées, en mode test : aucun encaissement réel.</p>
    </>
  );
}

export default function ExpensesPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pb-10 pt-4 sm:px-6">
      <Back href="/espace/chiffres">Mes chiffres</Back>
      <PageHead title="Mes dépenses" />
      <Suspense fallback={<RelaisLoader />}><Content searchParams={searchParams} /></Suspense>
    </main>
  );
}
