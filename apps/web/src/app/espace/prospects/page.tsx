import { PROSPECT_KINDS, PROSPECT_STATUSES } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listProspects, type Prospect } from "@/lib/prospects";
import { AddProspect } from "./add-form";

export const metadata: Metadata = { title: "Prospects" };

const kindLabel = (k: string) => PROSPECT_KINDS.find((x) => x.id === k)?.label ?? k;
const statusLabel = (s: string) => PROSPECT_STATUSES.find((x) => x.id === s)?.label ?? s;
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);

function next(p: Prospect): string {
  if (p.status === "a_contacter") return "Premier contact à faire";
  if (p.status === "refus") return "A dit non : plus de relance";
  if (p.status === "partenaire") return "Partenaire";
  if (!p.nextFollowupAt) return "Relances terminées";
  const which = p.followupsDone === 0 ? "1re relance" : "2e relance";
  return p.due ? `${which} à faire (prévue le ${day(p.nextFollowupAt)})` : `${which} le ${day(p.nextFollowupAt)}`;
}

async function List({ searchParams }: { searchParams: Promise<{ supprime?: string }> }) {
  await connection();
  const id = await driverIdOrRedirect();
  const [list, sp] = await Promise.all([listProspects(id), searchParams]);
  const due = list.filter((p) => p.due).length;
  return (
    <>
      {sp.supprime && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Prospect supprimé.
        </p>
      )}
      {due > 0 && (
        <p className="rounded-2xl bg-accent-soft p-4 font-semibold">
          {due === 1 ? "1 relance à faire aujourd'hui." : `${due} relances à faire aujourd'hui.`}
        </p>
      )}
      <AddProspect />
      {list.length === 0 ? (
        <p className="text-muted">Aucun prospect pour l&apos;instant. Commence par les hôtels et conciergeries proches de chez toi.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/espace/prospects/${p.id}`} className="flex flex-col gap-0.5 rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-xs text-muted">{statusLabel(p.status)}</span>
                </span>
                <span className="text-sm text-muted">
                  {kindLabel(p.kind)}
                  {p.contactName && ` · ${p.contactName}`}
                </span>
                <span className={`text-sm ${p.due ? "font-semibold" : ""}`}>{next(p)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function ProspectsPage({ searchParams }: { searchParams: Promise<{ supprime?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Prospects</h1>
      <p className="text-muted">
        Les établissements que tu démarches. Après le premier contact, l&apos;appli te rappelle une relance à 5 jours puis à 14 jours, et
        s&apos;arrête dès qu&apos;un prospect dit non.
      </p>
      <Suspense fallback={<RelaisLoader />}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
