import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { IssueThread } from "@/components/issue-thread";
import { RelaisLoader } from "@/components/relais-mark";
import { btn, PageHead } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { ISSUE_LABELS } from "@/lib/rides/issue-kinds";
import { listAdminIssues, type AdminIssue } from "@/lib/rides/issues";
import { AnswerForm } from "./answer-form";

export const metadata: Metadata = { title: "Problèmes de course", robots: { index: false } };

const STATE = { open: "À répondre", answered: "Répondu", resolved: "Réglé" } as const;

function Card({ i }: { i: AdminIssue }) {
  return (
    <li className={`grid min-w-0 gap-4 rounded-2xl border bg-raised p-5 ${i.status === "open" ? "border-accent" : "border-line"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0"><h2 className="text-xl">{ISSUE_LABELS[i.kind]}</h2><p className="break-words text-sm text-muted">{i.reference}, course du {formatParis(i.pickupAt)}</p></div>
        <span className={`rounded-lg px-2.5 py-1 text-sm font-medium ${i.status === "open" ? "bg-accent-soft" : "bg-brand-soft text-brand"}`}>{STATE[i.status]}</span>
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted">Client</dt><dd className="break-words">{i.clientName ?? "Non renseigné"}</dd>
        <dt className="text-muted">Chauffeur</dt><dd className="break-words">{i.ownerCompany}{i.driverCompany && `, course faite par ${i.driverCompany}`}</dd>
        <dt className="text-muted">Course</dt><dd>{STATUS_LABELS[i.rideStatus] ?? i.rideStatus}</dd>
      </dl>
      <IssueThread messages={i.messages} me="xcell" />
      {i.ownerPhone && i.status !== "resolved" && <a href={`tel:${i.ownerPhone}`} className={btn.secondary}>Appeler le chauffeur</a>}
      {i.status !== "resolved" && <AnswerForm bookingId={i.id} version={i.messages.length} />}
    </li>
  );
}

async function List() {
  await connection();
  const issues = await listAdminIssues(await adminIdOrNotFound());
  if (issues.length === 0) return <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucun client n&apos;a demandé d&apos;aide. Les échanges entre un client et son chauffeur restent privés tant qu&apos;il ne le fait pas.</p>;
  return <ul className="grid min-w-0 grid-cols-1 gap-4">{issues.map((i) => <Card key={i.id} i={i} />)}</ul>;
}

export default function AdminIssuesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-6">
      <PageHead title="Problèmes de course" lead="Les clients qui ont demandé l’aide de Relais VTC. Un remboursement se décide à part : rien n’est versé depuis cet écran." />
      <Suspense fallback={<RelaisLoader />}><List /></Suspense>
    </main>
  );
}
