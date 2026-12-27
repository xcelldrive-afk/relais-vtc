import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperView } from "@/components/paper-view";
import { btn, Notice } from "@/components/ui";
import { freeState, getPublicFreeDocument } from "@/lib/documents/free";
import { FREE_KIND } from "@/lib/documents/free-labels";
import { freePaper } from "@/lib/documents/paper";
import { AcceptQuote } from "./accept";

// Le lien contient le jeton du document : rien d'indexé, aucune adresse transmise aux sites suivants.
export const metadata: Metadata = { title: "Votre document", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

export default async function PublicDocumentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const found = await getPublicFreeDocument(token);
  if (!found?.doc.seller) notFound();
  const { doc: d, logo } = found, seller = d.seller!, state = freeState(d, false);
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{d.kind === "facture" ? "Votre facture" : d.kind === "devis" ? "Votre devis" : "Votre avoir"}</h1>
          <p className="mt-1.5 text-muted">De {seller.name}, <span className="tabular-nums">{formatEuros(d.ttcCents)}</span></p>
        </div>
        <a href={`/document/${token}/pdf`} className={btn.secondary}>Télécharger le PDF</a>
      </header>
      {state === "accepte" && <Notice tone="brand">Merci. Ce devis est accepté par {d.acceptedName}. {seller.name} a été prévenu.</Notice>}
      {state === "expire" && <Notice>Ce devis n’est plus valable. Demandez-en un nouveau à {seller.name}.</Notice>}
      <PaperView p={freePaper(d, seller, logo)} />
      {state === "attente" && <AcceptQuote token={token} total={formatEuros(d.ttcCents)} />}
      {seller.phone && <a href={`tel:${seller.phone.replace(/[^\d+]/g, "")}`} className={btn.quiet + " mx-auto"}>Une question sur {d.kind === "facture" ? "cette facture" : `ce ${FREE_KIND[d.kind].toLowerCase()}`} ? Appeler {seller.name}</a>}
    </main>
  );
}
