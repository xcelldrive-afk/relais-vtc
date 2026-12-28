import { formatEuros, toParisLocal, waitLabel } from "@relais/shared";
import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { btn } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { paymentBlocksDeparture,paymentLabel,type PaymentStatus } from "@/lib/payments/required-payment";
import type { NoShowFrom, NoShowTerms } from "@/lib/rides/no-show";
import type { RideWaiting } from "@/lib/rides/waiting";
import { nextSteps, type RideClosing, type RideStep } from "@/lib/rides/progress";
import { ClientDelay } from "./delay";
import { advanceRideAction, cancelRideAction, takeRideAction } from "./progress-actions";
import { Waiting } from "./waiting";

const STEP_LABELS: Record<RideStep, string> = {
  en_route: "Je pars",
  arrived: "Je suis arrivé",
  on_board: "Client à bord",
  completed: "Course terminée",
  no_show: "Client absent",
};

// Une demande de client (brouillon) se refuse dans son propre bloc.
const CANCELLABLE = ["quoted", "confirmed", "accepted", "en_route"];

export const FEEDBACK: Record<string, string> = {
  payment_required:"Le règlement de test doit être validé avant le départ.",
  not_allowed: "Cette étape n'est plus possible. La page est à jour : regarde le statut de la course.",
  not_found: "Course introuvable.",
  too_early: "Trop tôt : l'heure à partir de laquelle tu peux déclarer le client absent est indiquée sous « Client absent ».",
  share_open: "Une offre de partage est en cours : retire-la d'abord pour faire la course toi-même.",
  annulee: "Course annulée. Le collègue qui l'avait prise est prévenu.",
  confirmee: "Course confirmée. Préviens le client avec « Prévenir le client ».",
  order_ride: "Ton client a une confirmation de Relais VTC : utilise « Je ne peux pas la faire » au lieu d’annuler.",
  passee: "C’est noté. La course n’est plus à toi : les autres chauffeurs et XCELL sont prévenus, et ton client garde sa confirmation.",
  too_close: "Le départ est trop proche pour la proposer en ligne. Appelle ton client et un collègue.",
  refusee: "Demande refusée. Pense à prévenir le client par téléphone ou par message.",
};

const time = (d: Date) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);

type Props = {
  bookingId: string;
  status: string;
  isOwner: boolean;
  /** Course confirmée par XCELL : elle se rend, elle ne s'annule pas. */
  fromXcell?: boolean;
  assignedToMe: boolean;
  /** Une offre de partage attend un collègue. */
  shareOffered: boolean;
  /** La course est prise par quelqu'un (le détenteur ou un collègue). */
  taken: boolean;
  closing: RideClosing; invoiceVisible?: boolean | null;
  networkRequested?:boolean;
  payment?:PaymentStatus;
  /** Ce qui est compté si le client est absent ; null si rien n'est dû. */
  noShow?: NoShowTerms | null;
  /** Fin de l'attente : « client absent » n'est possible qu'à partir de là. */
  noShowFrom?: NoShowFrom | null;
  /** Attente du client ; null si elle n'est pas facturable sur cette course. */
  waiting?: RideWaiting | null;
  pickupAt: Date;
};

/** Suivi d'une course : étapes, historique, et clôture (documents, gain). */
export function RideProgress({ bookingId, status, isOwner, assignedToMe, shareOffered, taken, closing, invoiceVisible,networkRequested=false,payment="not_required",noShow=null,noShowFrom=null,waiting=null,pickupAt,fromXcell=false }: Props) {
  const awaitingPayment=status==="accepted"&&paymentBlocksDeparture(payment);
  const possible = assignedToMe&&!awaitingPayment ? nextSteps(status) : [];
  const steps = possible.filter((s) => s !== "no_show");
  const canTake = !networkRequested && isOwner && status === "confirmed" && !shareOffered && !taken;
  const canCancel = isOwner && !fromXcell && CANCELLABLE.includes(status);
  const shown = closing.events.filter((e) => e.status !== "draft");
  // Demande pas encore confirmée : rien à suivre, donc pas de carte vide.
  const empty = status === "draft" && payment === "not_required" && !waiting && !noShowFrom && !canCancel && steps.length === 0 && shown.length === 0
    && closing.documents.length === 0 && closing.myEarningsCents === null;
  if (empty) return null;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4" aria-labelledby="suivi-titre">
      <h2 id="suivi-titre" className="font-display text-lg font-bold">
        Suivi
      </h2>

      {payment!=="not_required"&&<p role="status" className={`rounded-xl p-3 text-sm font-semibold ${awaitingPayment?"bg-accent-soft":"bg-brand-soft"}`}>{paymentLabel(payment)}{awaitingPayment?" · Ne démarre pas la course tant que le règlement de test n’est pas validé.":""}</p>}
      {waiting && <Waiting bookingId={bookingId} status={status} waiting={waiting} assignedToMe={assignedToMe} prepaid={payment==="paid"} from="fiche" />}
      {steps.length > 0 && (
        <div className="flex flex-col gap-2">
          {steps.map((s, i) => (
            <form key={s} action={advanceRideAction}>
              <input type="hidden" name="bookingId" value={bookingId} />
              <input type="hidden" name="step" value={s} />
              <button
                type="submit"
                className={
                  i === 0
                    ? "min-h-14 w-full rounded-2xl bg-brand px-4 text-lg font-bold text-brand-ink"
                    : "min-h-12 w-full rounded-xl border border-line px-4 font-semibold"
                }
              >
                {STEP_LABELS[s]}
              </button>
            </form>
          ))}
          {possible.includes("no_show") && (
            <details className="rounded-xl border border-line p-3">
              <summary className="min-h-11 cursor-pointer content-center font-medium text-muted">{STEP_LABELS.no_show}</summary>
              <form action={advanceRideAction} className="mt-2 flex flex-col gap-2">
                <input type="hidden" name="bookingId" value={bookingId} />
                <input type="hidden" name="step" value="no_show" />
                <p className="text-sm">
                  {noShowFrom && <>Possible à partir du <strong>{time(noShowFrom.at)}</strong>{noShowFrom.waitMin > 0 && `, après ${waitLabel(noShowFrom.waitMin)} d'attente${noShowFrom.delayUntil ? " depuis l'arrivée annoncée" : ""}`}. </>}Appelle d&apos;abord le client et vérifie son vol ou son train. C&apos;est définitif.
                </p>
                <p className="text-sm text-muted">
                  {noShow ? <>Le client doit {noShow.bp / 100} % du prix prévu{noShow.dueCents !== null && <>, soit <strong className="text-ink">{formatEuros(noShow.dueCents)}</strong></>}.{noShow.mineCents !== null && <> Pour toi : <strong className="text-ink">{formatEuros(noShow.mineCents)}</strong>.</>} Mode test : aucun paiement réel.</> : "Aucun montant n'est compté pour cette course."}
                </p>
                <button type="submit" className="min-h-12 rounded-xl bg-accent px-4 font-bold text-ink">Confirmer : client absent</button>
              </form>
            </details>
          )}
          <Link href="/espace/conduite" className={btn.quiet + " mx-auto"}>Ouvrir le mode conduite</Link>
          {status === "on_board" && <p className="text-xs text-muted">« Course terminée » crée les factures et la répartition (mode test).</p>}
        </div>
      )}

      {noShowFrom?.delayUntil !== undefined && noShowFrom !== null && (
        <ClientDelay bookingId={bookingId} suggested={toParisLocal(new Date((noShowFrom.delayUntil ?? pickupAt).getTime() + 3600_000))} />
      )}

      {canTake && (
        <form action={takeRideAction}>
          <input type="hidden" name="bookingId" value={bookingId} />
          <button type="submit" className="min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-brand-ink">
            Je fais la course
          </button>
        </form>
      )}

      {shown.length > 0 && (
        <ol className="flex flex-col gap-1 text-sm">
          {shown.map((e, i) => (
            <li key={`${e.status}-${i}`} className="flex justify-between gap-3">
              <span>{STATUS_LABELS[e.status] ?? e.status}</span>
              <span className="tabular-nums text-muted">{time(e.at)}</span>
            </li>
          ))}
        </ol>
      )}

      {(closing.documents.length > 0 || closing.myEarningsCents !== null) && (
        <div className="flex flex-col gap-2 border-t border-hairline pt-3">
          {closing.myEarningsCents !== null && (
            <p className="flex items-baseline justify-between">
              <span className="font-semibold">Ton gain sur cette course</span>
              <span className="font-display text-xl font-bold tabular-nums"><CountUp cents={closing.myEarningsCents} /></span>
            </p>
          )}
          {closing.documents.length > 0 && (
            <ul className="flex flex-col gap-1 text-sm">
              {closing.documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3">
                  <span>
                    {d.title} <span className="text-muted">{d.number}</span>
                    {d.amountCents !== null && <span className="tabular-nums"> · {formatEuros(d.amountCents)}</span>}
                  </span>
                  <a href={`/espace/documents/${d.id}/pdf`} className="flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-semibold text-brand" aria-label={`Télécharger ${d.title} ${d.number} en PDF`}>
                    PDF
                  </a>
                </li>
              ))}
            </ul>
          )}
          {invoiceVisible === true && <p className="text-sm text-muted">Ton client peut télécharger sa facture depuis son lien de suivi.</p>}
          {invoiceVisible === false && (
            <p className="rounded-xl bg-accent-soft p-3 text-sm">Ton client ne peut pas encore télécharger sa facture : il manque des informations sur ta société. <Link href="/espace/facturation" className="inline-flex min-h-11 items-center font-semibold underline">Compléter ma facturation</Link></p>
          )}
          {closing.documents.some((d) => d.testMode) && (
            <p className="text-xs text-muted">
              Mode test : aucun paiement réel, documents sans valeur comptable. Tes informations de facturation se règlent dans <Link href="/espace/facturation" className="font-semibold text-brand underline">Ma facturation</Link>.
            </p>
          )}
        </div>
      )}

      {canCancel && (
        <details className="rounded-xl border border-line p-3">
          <summary className="min-h-11 cursor-pointer content-center font-medium text-muted">Annuler la course</summary>
          <form action={cancelRideAction} className="mt-2 flex flex-col gap-2">
            <input type="hidden" name="bookingId" value={bookingId} />
            <p className="text-sm text-muted">L&apos;annulation est définitive. Si un collègue a pris la course, il est prévenu.</p>
            <button type="submit" className="min-h-12 rounded-xl bg-accent px-4 font-bold text-ink">
              Confirmer l&apos;annulation
            </button>
          </form>
        </details>
      )}
    </section>
  );
}
