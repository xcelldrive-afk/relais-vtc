import { timeLabel } from "@/lib/booking-labels";
import type { Deadline } from "@/lib/unanswered";
import { confirmRequestAction, refuseRequestAction } from "./request-actions";

/** Un brouillon n’est pas encore une réservation confirmée. */
export function ClientRequest({ bookingId, message, channel, networkRequested=false, deadline=null }: { bookingId: string; message: string | null; channel?: "page" | "qr"; networkRequested?:boolean; deadline?: Deadline | null }) {
  const title = channel === "qr" ? "Demande passager par QR code" : channel === "page" ? "Demande passager en ligne" : "Course à confirmer";
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-accent bg-accent-soft p-4" aria-labelledby="demande-titre">
      <h2 id="demande-titre" className="font-display text-lg font-bold">
        {title}
      </h2>
      <p className="text-sm">{networkRequested ? "Vérifie le trajet et le prix avant de lancer une recherche auprès du réseau. Aucun chauffeur n’est encore attribué." : channel
        ? "Le passager a envoyé une demande. La course n’est pas encore réservée. Vérifie le trajet et ta disponibilité avant de confirmer."
        : "Cette course est encore en brouillon. Vérifie le trajet et ta disponibilité avant de confirmer."}</p>
      {deadline && <p className="font-semibold">{deadline.answerBy > new Date()
        ? <>Réponds avant {timeLabel(deadline.answerBy)}{deadline.canSwitch && " : après, ton client pourra choisir un autre chauffeur"}.</>
        : deadline.canSwitch ? "Ton client attend toujours. Il peut maintenant choisir un autre chauffeur." : "Ton client attend toujours ta réponse."}</p>}
      {networkRequested && <p className="rounded-xl bg-brand-soft p-3 text-sm font-semibold">Le client demande un autre chauffeur du réseau. Tu gardes son dossier et choisis ta commission avant le partage ou le dispatch.</p>}
      {message && (
        <blockquote className="rounded-xl bg-raised p-3 text-sm">
          <span className="font-semibold">Son message :</span> {message}
        </blockquote>
      )}
      <form action={confirmRequestAction}>
        <input type="hidden" name="bookingId" value={bookingId} />
        <button type="submit" className="min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-brand-ink">
          {networkRequested?"Confirmer la demande pour le réseau":"Confirmer la course"}
        </button>
      </form>
      <details className="rounded-xl border border-line bg-raised p-3">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">Refuser la demande</summary>
        <form action={refuseRequestAction} className="mt-2 flex flex-col gap-2">
          <input type="hidden" name="bookingId" value={bookingId} />
          <p className="text-sm text-muted">Pense ensuite à prévenir le client par téléphone ou par message.</p>
          <button type="submit" className="min-h-12 rounded-xl bg-accent px-4 font-bold text-ink">
            Confirmer le refus
          </button>
        </form>
      </details>
      <p className="text-xs text-muted">Tu préfères proposer un autre prix ? Crée un devis dans le bloc « Devis ».</p>
    </section>
  );
}
