import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ContactActions } from "@/components/contact-actions";
import { CopyLink } from "@/components/copy-link";
import { PaperView } from "@/components/paper-view";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, btn, group, Notice, Row } from "@/components/ui";
import { getClient } from "@/lib/clients";
import { freeState, getCurrentSeller, getFreeDocument, missingForIssue } from "@/lib/documents/free";
import { FREE_KIND, FREE_STATE, FREE_TONE } from "@/lib/documents/free-labels";
import { freePaper } from "@/lib/documents/paper";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { siteOrigin } from "@/lib/site-origin";
import { DocumentButton, MarkPaid } from "./buttons";

export const metadata: Metadata = { title: "Devis ou facture" };
const parisDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

async function Content({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const [found, current] = await Promise.all([getFreeDocument(driverId, id), getCurrentSeller(driverId)]);
  if (!found || !current) notFound();
  const { doc: d, related, source } = found;
  const credit = related.find((r) => r.kind === "avoir"), invoice = related.find((r) => r.kind === "facture");
  const state = freeState(d, !!credit);
  const missing = d.number ? [] : missingForIssue(current.seller);
  const incomplete = !d.number && d.kind === "facture" && (!d.clientAddress || !d.serviceOn);
  const link = d.shareToken ? `${await siteOrigin()}/document/${d.shareToken}` : null;
  const client = d.number && d.clientId ? await getClient(driverId, d.clientId).catch(() => null) : null;
  const word = d.kind === "devis" ? "votre devis" : d.kind === "facture" ? "votre facture" : "votre avoir";
  const the = d.kind === "devis" ? "le devis" : "la facture";
  const linked = [source, ...related].filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <>
      <header className="grid gap-1.5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="min-w-0 break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{d.clientName}</h1>
          <span className={`rounded-lg px-3 py-1.5 text-sm font-medium ${FREE_TONE[state]}`}>{FREE_STATE[state]}</span>
        </div>
        <p className="text-muted">{FREE_KIND[d.kind]}{d.number && ` ${d.number}`}, <span className="tabular-nums">{formatEuros(d.ttcCents)}</span></p>
      </header>

      {!d.number && (missing.length > 0 ? (
        <Notice>Avant d’émettre, il manque {missing.join(", ")}. <Link href="/espace/facturation#en-tete" className="inline-flex min-h-11 items-center font-semibold underline">Compléter ma facturation</Link></Notice>
      ) : incomplete ? (
        <Notice>Une facture demande l’adresse du client et la date de la prestation : modifie-la pour les ajouter.</Notice>
      ) : (
        <div className="grid gap-2">
          <DocumentButton id={d.id} what="issue">Émettre {the}</DocumentButton>
          <p className="text-center text-sm text-muted">{d.kind === "devis" ? "Le devis reçoit son numéro et ne se modifie plus." : "La facture reçoit son numéro définitif. Ensuite, seul un avoir peut l’annuler."}</p>
        </div>
      ))}
      {!d.number && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link href={`/espace/documents/nouveau?id=${d.id}`} className={btn.secondary}>Modifier</Link>
          <DocumentButton id={d.id} what="delete" tone="quiet">Supprimer le brouillon</DocumentButton>
        </div>
      )}

      {d.testMode && d.number && <Notice>Document de test : il porte la mention « MODE TEST » et n’a pas de valeur comptable.</Notice>}
      {d.acceptedAt && <Notice tone="brand">Accepté par {d.acceptedName}.</Notice>}
      {(state === "impayee" || state === "retard") && <MarkPaid id={d.id} today={parisDay(new Date())} from={parisDay(d.issuedAt!)} />}
      {d.kind === "devis" && d.number && !invoice && (d.bookingId
        ? <p className="text-sm text-muted">Ce devis vient d’une course : sa facture est créée automatiquement à la fin du trajet.</p>
        : <DocumentButton id={d.id} what="invoice" tone={state === "accepte" ? "primary" : "secondary"}>Transformer en facture</DocumentButton>)}

      {link && (
        <section aria-labelledby="envoyer" className="grid gap-3">
          <h2 id="envoyer" className="text-xl">Envoyer au client</h2>
          <div className="flex flex-wrap gap-2">
            <CopyLink url={link} />
            <a href={`/espace/documents/libre/${d.id}/pdf`} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-raised px-3 text-sm font-semibold">Télécharger le PDF</a>
          </div>
          {client && <ContactActions title={`Envoyer à ${client.fullName}`} phone={client.phone} email={client.email} subject={`${FREE_KIND[d.kind]} ${d.number}, ${d.seller?.name ?? ""}`} message={`Bonjour, voici ${word} ${d.number} : ${link}`} />}
          <p className="text-sm text-muted">Le lien est privé : seules les personnes à qui tu l’envoies peuvent l’ouvrir.{d.kind === "devis" && " Ton client peut accepter le devis en ligne."}</p>
        </section>
      )}

      <PaperView p={freePaper(d, d.seller ?? current.seller, current.logo)} />

      {linked.length > 0 && <div className={group}>{linked.map((x) => <Row key={x.id} href={`/espace/documents/libre/${x.id}`} detail={x.number ?? "Brouillon"}>{FREE_KIND[x.kind]}</Row>)}</div>}
      {d.kind === "facture" && d.number && !credit && (
        <details className="rounded-2xl border border-line bg-raised p-4">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">Corriger ou annuler cette facture</summary>
          <div className="mt-2 grid gap-3">
            <p className="text-sm text-muted">Une facture émise ne se modifie pas. L’avoir l’annule en entier ; tu peux ensuite en faire une nouvelle.</p>
            {d.paidOn && <DocumentButton id={d.id} what="unpaid" tone="quiet">Elle n’est finalement pas payée</DocumentButton>}
            <DocumentButton id={d.id} what="credit" tone="secondary">Émettre l’avoir</DocumentButton>
          </div>
        </details>
      )}
    </>
  );
}

export default function FreeDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Back href="/espace/documents">Mes documents</Back>
      <Suspense fallback={<RelaisLoader />}><Content params={params} /></Suspense>
    </main>
  );
}
