import Link from "next/link";
import { btn } from "@/components/ui";

export function SeriesVerificationNotice({id}:{id?:string}){
 const href=id?"/passager/courses?serie="+encodeURIComponent(id):"/passager/courses";
 return <section aria-label="Envoi à vérifier" className="grid gap-3 rounded-2xl bg-accent-soft p-4">
  <p className="font-semibold">L’envoi n’est pas encore vérifié.</p>
  <p className="text-sm">Les dates et le montant sont conservés sans changement. Réessayez le même envoi ou vérifiez Mes réservations avant de modifier la liste.</p>
  <Link href={href} prefetch={false} className={btn.secondary}>Vérifier Mes réservations</Link>
  <p className="text-xs text-muted">Une demande de vérification ne crée aucune course.</p>
 </section>;
}
