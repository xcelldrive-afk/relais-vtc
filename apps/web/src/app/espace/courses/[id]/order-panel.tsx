import { SubmitButton } from "@/components/form";
import { releaseOrderAction } from "./request-actions";

/** Course confirmée par XCELL : pas d'annulation, on passe la main. */
export function OrderPanel({ bookingId, canRelease }: { bookingId: string; canRelease: boolean }) {
  return (
    <section aria-labelledby="xcell-titre" className="grid gap-3 rounded-2xl border border-line bg-raised p-5">
      <h2 id="xcell-titre" className="text-lg">Course XCELL</h2>
      <p className="text-sm text-muted">Relais VTC l’a confirmée au client : il compte sur toi. Il te règle directement ; la commission XCELL est de 15 %.</p>
      {canRelease ? (
        <details className="rounded-xl border border-line px-4">
          <summary className="min-h-12 cursor-pointer content-center font-medium">Je ne peux pas la faire</summary>
          <form action={releaseOrderAction} className="grid gap-3 pb-4">
            <input type="hidden" name="bookingId" value={bookingId} />
            <p className="text-sm">La course repart chez les autres chauffeurs proches et chez XCELL. Elle quitte ton planning et les coordonnées du client sont effacées de ton espace.</p>
            <SubmitButton pending="Envoi…">Rendre la course</SubmitButton>
          </form>
        </details>
      ) : <p className="text-sm">Un empêchement si près du départ ? Appelle XCELL et ton client tout de suite.</p>}
    </section>
  );
}
