import { SubmitButton } from "@/components/form";
import { relayRideAction } from "./request-actions";

/** « Je ne peux pas la faire » : la course reste confirmée pour le client et part chez les collègues. */
export function RelayPanel({ bookingId, instant, relayed }: { bookingId: string; instant: boolean; relayed: boolean }) {
  if (relayed) {
    return (
      <section role="status" aria-labelledby="relais-titre" className="grid gap-2 rounded-2xl bg-accent-soft p-5">
        <h2 id="relais-titre" className="text-lg">Tes collègues sont prévenus</h2>
        <p className="text-sm">Tu reçois une alerte dès que l&apos;un d&apos;eux la prend. En attendant, la course reste à ton nom. Appelle ton client si le départ approche. Pour la refaire toi-même, retire la proposition en haut de la page.</p>
      </section>
    );
  }
  return (
    <section aria-labelledby="relais-titre" className="grid gap-3 rounded-2xl border border-line bg-raised p-5">
      <h2 id="relais-titre" className="text-lg">{instant ? "Confirmée automatiquement" : "Un empêchement ?"}</h2>
      <p className="text-sm text-muted">{instant ? "Tu étais libre à cette heure : ton client a déjà sa confirmation et compte sur toi." : "Ton client compte sur toi."}</p>
      <details className="rounded-xl border border-line px-4">
        <summary className="min-h-12 cursor-pointer content-center font-medium">Je ne peux pas la faire</summary>
        <form action={relayRideAction} className="grid gap-3 pb-4">
          <input type="hidden" name="bookingId" value={bookingId} />
          <p className="text-sm">La course est proposée à tous tes collègues, au même prix, avec ta commission habituelle. Ton client voit que tu cherches un remplaçant. Si personne ne la prend, il pourra choisir un autre chauffeur.</p>
          <SubmitButton pending="Envoi…">Proposer à mes collègues</SubmitButton>
        </form>
      </details>
    </section>
  );
}
