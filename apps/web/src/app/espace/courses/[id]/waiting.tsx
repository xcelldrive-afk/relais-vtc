import { formatEuros } from "@relais/shared";
import { StepButton } from "@/app/espace/conduite/step-button";
import { timeLabel } from "@/lib/booking-labels";
import type { RideWaiting } from "@/lib/rides/waiting";
import { billWaitingAction } from "./progress-actions";

type Props = { bookingId: string; status: string; waiting: RideWaiting; assignedToMe: boolean; /** Course déjà réglée en ligne : l'attente reste à encaisser. */ prepaid?: boolean; /** Écran de retour après le choix. */ from: "fiche" | "conduite" };

/** Attente du client : jusqu'à quand elle est gratuite, puis le choix de la facturer ou de l'offrir. */
export function Waiting({ bookingId, status, waiting: w, assignedToMe, prepaid = false, from }: Props) {
  if (status === "arrived") {
    return <p role="status" className="rounded-xl bg-sunken p-3 text-sm">Attente gratuite jusqu&apos;à <strong>{timeLabel(w.freeUntil)}</strong>, puis {formatEuros(w.sliceCents)} par tranche de 15 min. Tu choisiras de la facturer ou non quand le client sera à bord.</p>;
  }
  if (!w.amountCents || w.minutes === null) return null;
  const amount = formatEuros(w.amountCents);
  if (status === "completed") {
    return <p className="rounded-xl bg-sunken p-3 text-sm">{w.billedCents ? <>Attente de {w.minutes} min facturée : <strong>{formatEuros(w.billedCents)}</strong>.{prepaid && " Elle n'est pas comprise dans le règlement en ligne : à encaisser en plus."}</> : <>Attente de {w.minutes} min non facturée.</>}</p>;
  }
  if (status !== "on_board") return null;
  if (!assignedToMe) return w.billedCents === null ? null : <p className="rounded-xl bg-sunken p-3 text-sm">Attente de {w.minutes} min : {w.billedCents ? <strong>{amount} facturés</strong> : "offerte au client"}.</p>;
  const choice = (bill: boolean, label: string) => (
    <form action={billWaitingAction}>
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="bill" value={bill ? "oui" : "non"} />
      <input type="hidden" name="from" value={from} />
      <StepButton label={label} quiet />
    </form>
  );
  return (
    <section aria-label="Attente du client" className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <p className="flex items-baseline justify-between gap-3"><span className="font-semibold">Attente de {w.minutes} min</span><span className="font-display text-xl font-bold tabular-nums">{amount}</span></p>
      <p role="status" className="text-sm text-muted">
        {w.billedCents === null ? <>À toi de choisir. Sans choix, rien n&apos;est facturé.{w.mineCents !== null && <> Pour toi : <strong className="text-ink">{formatEuros(w.mineCents)}</strong>.</>}</>
          : w.billedCents > 0 ? <><strong className="text-ink">Attente facturée</strong>, {prepaid ? "à encaisser en plus : la course est déjà réglée en ligne." : "elle s'ajoute au prix de la course."}</>
          : <><strong className="text-ink">Attente offerte</strong> au client.</>}
        {w.billedCents !== null && " Tu peux changer d'avis jusqu'à la fin de la course."}
      </p>
      {w.billedCents === null ? <div className="grid grid-cols-2 gap-2">{choice(true, "Facturer")}{choice(false, "Offrir")}</div>
        : choice(w.billedCents === 0, w.billedCents === 0 ? `Facturer ${amount}` : "Offrir finalement")}
    </section>
  );
}
