import type { Metadata } from "next";
import Link from "next/link";
import { dayLabel, timeLabel } from "@/lib/booking-labels";
import { bookingEmailsReady } from "@/lib/email/booking-emails";
import { OtherLegLink } from "@/components/other-leg";
import { getOtherLeg } from "@/lib/round-trip";
import { clientStatusText, getTracking, type Tracking } from "@/lib/tracking";

export const metadata: Metadata = { title: "Suivi de votre demande", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

type ReceiptParams = { ref?: string | string[]; suivi?: string | string[] };

function UnverifiedReceipt() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-10">
      <section className="rounded-3xl border border-hairline bg-raised p-6 sm:p-8">
        <p className="text-xs font-bold text-muted">Vérification nécessaire</p>
        <h1 className="mt-3 font-display text-3xl font-bold">Impossible de vérifier cette demande</h1>
        <p className="mt-3 text-muted">Ce lien ne permet pas de confirmer si votre demande a été enregistrée.</p>
        <p className="mt-4 rounded-xl bg-accent-soft p-4 font-semibold">Ne renvoyez pas la même demande. Actualisez cette page ou contactez votre chauffeur pour vérifier son enregistrement.</p>
      </section>
      <Link href="/passager/courses" className="flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold text-brand">
        Consulter mes réservations si j’ai un compte
      </Link>
    </main>
  );
}

export default async function ThanksPage({ searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<ReceiptParams> }) {
  const { ref, suivi } = await searchParams;
  if (typeof ref !== "string" || !/^RV-\d{4}-\d{6}$/.test(ref) ||
      typeof suivi !== "string" || !/^[A-Za-z0-9_-]{24}$/.test(suivi)) return <UnverifiedReceipt />;
  // Le lien secret, et non le slug de l'URL, autorise la lecture du dossier.
  // Une référence seule, ou une indisponibilité, ne prouve jamais l'enregistrement.
  let t: Tracking | null;
  try { t = await getTracking(suivi); } catch { return <UnverifiedReceipt />; }
  if (!t || t.reference !== ref) return <UnverifiedReceipt />;

  const other = await getOtherLeg(suivi);
  const pending = t.networkState === "pending";
  const status = clientStatusText(t.status, pending);
  const closed = ["cancelled", "no_show"].includes(t.status);
  const needsConfirmation = pending || ["draft", "quoted"].includes(t.status);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-10">
      <section className="overflow-hidden rounded-3xl border border-hairline bg-raised">
        <div className={`p-6 sm:p-8 ${closed ? "bg-accent-soft" : "bg-brand-soft"}`}>
          <p className="text-xs font-bold text-muted">Référence vérifiée</p>
          <h1 className="mt-3 font-display text-3xl font-bold">{status.title}</h1>
          {status.detail && <p className="mt-2">{status.detail}</p>}
          <span className="mt-4 inline-block rounded-full border border-line bg-raised px-3 py-1.5 font-mono text-sm font-bold">{t.reference}</span>
        </div>
        <div className="space-y-4 p-6 sm:p-8">
          <div>
            <p className="text-xs font-bold text-muted">{other?.isReturn ? "Votre aller" : "Votre trajet"}</p>
            <p className="mt-1 font-semibold first-letter:uppercase">{dayLabel(t.pickupAt)} à {timeLabel(t.pickupAt)}</p>
          </div>
          <ol className="space-y-3 border-l-2 border-hairline pl-4">
            <li><span className="block text-xs text-muted">Départ</span><strong>{t.pickupAddress}</strong></li>
            <li><span className="block text-xs text-muted">Arrivée</span><strong>{t.dropoffAddress}</strong></li>
          </ol>
          <p className="text-sm text-muted">Dossier suivi par {t.ownerCompany}.</p>
          {needsConfirmation && <p className="rounded-xl bg-sunken p-3 text-sm">La prise en charge n’est pas encore confirmée. Suivez le dossier pour connaître son évolution.{bookingEmailsReady() && " Si vous avez indiqué votre e-mail, la réponse du chauffeur vous y sera envoyée."}</p>}
        </div>
      </section>
      {other && <OtherLegLink leg={other} />}
      <Link href={`/suivi/${suivi}`} prefetch={false} className="flex min-h-12 items-center justify-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
        {needsConfirmation ? "Suivre ma demande" : "Suivre ma course"}
      </Link>
      <p className="text-center text-xs text-muted">Conservez le lien de suivi privé et ne le transmettez qu’aux personnes concernées par le trajet.</p>
    </main>
  );
}
