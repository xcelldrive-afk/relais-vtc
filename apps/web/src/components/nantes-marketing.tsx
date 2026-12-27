import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
const transfers: { title: string; detail: string; icon: IconName; href: string }[] = [
  { title: "Transfert aéroport Nantes Atlantique (NTE)", detail: "Indiquez votre heure d’arrivée ou de départ et convenez du point de rendez-vous avec le chauffeur.", icon: "plane", href: "/chauffeurs/nantes/aeroport-nantes-atlantique" },
  { title: "VTC gare SNCF de Nantes", detail: "Accès Nord boulevard de Stalingrad ou accès Sud rue de Lourmel : précisez votre sortie.", icon: "train", href: "/chauffeurs/nantes/gare-de-nantes" },
  { title: "Chauffeur privé en Loire-Atlantique", detail: "Centre-ville, Île de Nantes, hôtels, entreprises et communes voisines : indiquez vos adresses.", icon: "pin", href: "/reserver?ville=nantes" },
];
export function NantesMarketing({ availability = true }: { availability?: boolean }) {
  return (
    <section aria-labelledby="nantes-transferts" className="grid gap-5">
      <div><p className="text-xs font-semibold uppercase tracking-wider text-brand">Nantes · Loire-Atlantique (44)</p><h2 id="nantes-transferts" className="mt-2 text-3xl">Vos trajets VTC à Nantes et dans la métropole</h2><p className="mt-3 max-w-2xl text-muted">Relais VTC vous permet de préparer une demande de transport avec chauffeur, sur réservation. Choisissez vos adresses, l’horaire, les passagers et les options ; le chauffeur confirme ensuite votre demande.</p></div>
      <div className="grid gap-3 md:grid-cols-3">
        {transfers.map(t=><article key={t.href} className="relais-marketing-card grid content-start gap-3 rounded-3xl border border-line bg-raised p-5"><span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Icon name={t.icon} className="size-5"/></span><h3 className="text-lg leading-snug">{t.title}</h3><p className="text-sm leading-relaxed text-muted">{t.detail}</p>{availability && <Link href={t.href} className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline">Préparer ce trajet</Link>}</article>)}
      </div>
      <div className="rounded-3xl bg-brand-soft p-5 sm:p-7"><h3 className="text-xl">Quel est le prix d’un VTC à Nantes ?</h3><p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">Le tarif dépend du trajet, de l’heure et des options proposées par chaque chauffeur. Le prix calculé est affiché avant l’envoi de votre demande. Aucun prix fixe n’est annoncé sans trajet renseigné.</p>{availability && <Link href="/reserver?ville=nantes" className="relais-action mt-4 inline-flex min-h-12 items-center rounded-xl bg-brand px-5 font-semibold text-brand-ink">Comparer le prix de mon trajet</Link>}</div>
    </section>
  );
}
