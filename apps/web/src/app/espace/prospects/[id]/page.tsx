import { phoneScript, prospectMessage, PROSPECT_KINDS, type ProspectStep } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ContactActions } from "@/components/contact-actions";
import { isDriverPilot } from "@/lib/pilot-config";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getProfile } from "@/lib/drivers/profile";
import { listProspects } from "@/lib/prospects";
import { siteOrigin } from "@/lib/site-origin";
import { MessageCard } from "./message-card";
import { ContactedButton, DeleteProspect, EditProspect } from "./prospect-forms";

export const metadata: Metadata = { title: "Prospect", robots: { index: false } };

const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit" }).format(d);
const STEP_TITLES: Record<ProspectStep, string> = { first: "Premier message", followup1: "Relance à 5 jours", followup2: "Dernière relance (14 jours)" };

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const [list, profile, origin] = await Promise.all([listProspects(driverId), getProfile(driverId), siteOrigin()]);
  const p = list.find((x) => x.id === id);
  if (!p || !profile) notFound();
  const ctx = { company: profile.companyName, city: profile.city, pageUrl: `${origin.replace(/\/+$/, "")}/${profile.slug}`, contactName: p.contactName };
  const open = p.status !== "refus" && p.status !== "partenaire";
  const step: ProspectStep | null = !open ? null : p.firstContactAt === null ? "first" : p.followupsDone === 0 ? "followup1" : p.followupsDone === 1 ? "followup2" : null;
  const msg = step && prospectMessage(step, p.kind, ctx);
  const kind = PROSPECT_KINDS.find((k) => k.id === p.kind)?.label;

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold">{p.name}</h1>
        <p className="text-muted">
          {kind}
          {p.firstContactAt && ` · premier contact le ${day(p.firstContactAt)}`}
          {p.nextFollowupAt && ` · prochaine relance le ${day(p.nextFollowupAt)}`}
        </p>
      </div>
      {isDriverPilot(process.env) && open && <ContactActions title="Contacter le prospect" phone={p.phone} email={p.email} subject={msg ? msg.subject : "Relais VTC"} message={msg ? msg.body : "Bonjour, je me permets de vous contacter au sujet de Relais VTC."} />}
      {p.status === "refus" && <p className="rounded-2xl bg-sunken p-4">Ce prospect a dit non : plus aucune relance.</p>}
      {msg && step && (
        <>
          <MessageCard title={STEP_TITLES[step]} subject={msg.subject} body={msg.body} email={p.email} phone={p.phone} />
          <ContactedButton id={p.id} label={step === "first" ? "J'ai fait le premier contact" : "J'ai fait cette relance"} />
        </>
      )}
      {open && !step && <p className="rounded-2xl bg-sunken p-4">Les deux relances sont faites. Mets à jour le statut quand tu as une réponse.</p>}
      {open && (
        <details className="rounded-2xl border border-line bg-raised p-4">
          <summary className="min-h-11 content-center font-semibold">Script d&apos;appel</summary>
          <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-sm">
            {phoneScript(p.kind, ctx).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          {p.phone && (
            <a href={`tel:${p.phone}`} className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-line px-4 font-semibold">
              Appeler
            </a>
          )}
        </details>
      )}
      {p.status === "interesse" && (
        <p className="text-sm">
          Intéressé ? Crée-le comme <Link href="/espace/partenaires" className="font-semibold text-brand underline">partenaire</Link> : il aura son lien
          et sa commission, puis passe ce prospect en « Partenaire ».
        </p>
      )}
      <EditProspect
        id={p.id}
        d={{ name: p.name, kind: p.kind, contactName: p.contactName ?? "", phone: p.phone ?? "", email: p.email ?? "", notes: p.notes ?? "", status: p.status }}
      />
      <DeleteProspect id={p.id} />
    </>
  );
}

export default function ProspectPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/espace/prospects" className="min-h-11 content-center text-sm font-semibold text-brand">
        ← Mes prospects
      </Link>
      <Suspense fallback={<RelaisLoader />}>
        <Detail params={params} />
      </Suspense>
    </main>
  );
}
