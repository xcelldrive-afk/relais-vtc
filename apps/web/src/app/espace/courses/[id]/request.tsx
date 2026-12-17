import { confirmRequestAction, refuseRequestAction } from "./request-actions";

/** Demande d'un client arrivée par la page de réservation : confirmer, chiffrer en devis (bloc Devis) ou refuser. */
export function ClientRequest({ bookingId, message }: { bookingId: string; message: string | null }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-accent bg-accent-soft p-4" aria-labelledby="demande-titre">
      <h2 id="demande-titre" className="font-display text-lg font-bold">
        Demande d&apos;un client
      </h2>
      <p className="text-sm">Ce client a réservé depuis ta page. Le prix affiché lui a été montré avant l&apos;envoi. Confirme si tu es disponible.</p>
      {message && (
        <blockquote className="rounded-xl bg-raised p-3 text-sm">
          <span className="font-semibold">Son message :</span> {message}
        </blockquote>
      )}
      <form action={confirmRequestAction}>
        <input type="hidden" name="bookingId" value={bookingId} />
        <button type="submit" className="min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-brand-ink">
          Confirmer la course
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
