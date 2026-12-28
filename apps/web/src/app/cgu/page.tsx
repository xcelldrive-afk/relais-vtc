import type { Metadata } from "next";
import Link from "next/link";
import { NO_SHOW_BP, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, formatEuros, noShowWaitMin, waitingFreeMin } from "@relais/shared";
import { PUBLISHER } from "@/lib/legal";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

const h2 = "font-display text-xl font-bold", list = "grid list-disc gap-1 pl-5", inline = "font-semibold text-brand underline";
const airport = "Aéroport", station = "Gare", address = "Adresse";

/**
 * Conditions côté client. Chaque règle décrit ce que l'appli fait ; les délais et montants viennent du code qui les applique.
 * Restent entre crochets : la déclaration de centrale de réservation et le médiateur (aucune donnée inventée).
 */
export default function TermsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Conditions d&apos;utilisation</h1>
      <p className="rounded-2xl bg-accent-soft p-4 text-sm">Version de travail, à faire valider par un juriste avant l&apos;ouverture au public.</p>

      <h2 className={h2}>Le rôle de Relais VTC</h2>
      <p>
        Relais VTC, édité par {PUBLISHER.name}, met en relation des clients et des chauffeurs VTC indépendants. Le contrat de transport est conclu
        avec le chauffeur que vous choisissez. C&apos;est lui qui fixe son prix, confirme la course et vous remet la facture. Les courses
        confirmées par {PUBLISHER.name} suivent les règles décrites plus bas.
      </p>
      <p>
        Ce rôle d&apos;intermédiaire ne retire rien aux obligations que la loi impose à {PUBLISHER.name}, notamment comme centrale de réservation
        (articles L3142-1 et suivants du Code des transports). Déclaration de centrale de réservation : [À COMPLÉTER APRÈS LA DÉCLARATION].
      </p>
      <p>{PUBLISHER.name} exerce aussi l&apos;activité de VTC. Sa fiche peut figurer dans l&apos;annuaire, selon les mêmes règles que les autres.</p>

      <h2 className={h2}>Les chauffeurs et l&apos;ordre d&apos;affichage</h2>
      <ul className={list}>
        <li>L&apos;annuaire présente des professionnels dont le compte a été validé par {PUBLISHER.name}. Un compte suspendu n&apos;y figure plus.</li>
        <li>Dans une ville, les chauffeurs qui y sont installés passent en premier, puis ceux qui y travaillent aussi. Ils sont ensuite classés par nom de société.</li>
        <li>Quand vous comparez les prix d&apos;un trajet, ils sont classés du moins cher au plus cher.</li>
        <li>Aucun chauffeur ne paie pour être mieux placé.</li>
      </ul>

      <h2 className={h2}>Réserver</h2>
      <ul className={list}>
        <li>Le prix est calculé avec les tarifs du chauffeur, options et majorations comprises. Vous le voyez avant d&apos;envoyer votre demande.</li>
        <li>Si le chauffeur est libre à cette heure, votre course est confirmée dès l&apos;envoi. Sinon, elle n&apos;est réservée qu&apos;après sa réponse. La page vous dit dans quel cas vous êtes avant l&apos;envoi.</li>
        <li>Si le chauffeur ne peut plus faire une course confirmée, il la propose à ses collègues au même prix. Sans reprise dans l&apos;heure, ou dans les 15 minutes si le départ est proche, vous pouvez choisir un autre chauffeur, avec son propre prix.</li>
        <li>Le prix accepté ne change plus, sauf si vous modifiez la course ou si l&apos;attente est facturée (voir plus bas).</li>
        <li>Aucun paiement en ligne pour le moment : vous réglez directement le chauffeur.</li>
        <li>Le chauffeur peut confier la course à un collègue. Il reste votre interlocuteur et vous remet la facture.</li>
      </ul>

      <h2 className={h2}>Course confirmée par {PUBLISHER.name}</h2>
      <p>Au départ de certaines zones, vous pouvez réserver sans choisir de chauffeur. La page vous le dit avant l&apos;envoi.</p>
      <ul className={list}>
        <li>Le prix est fixé par {PUBLISHER.name} pour la zone de départ. Il est affiché avant la réservation et ne change plus ensuite.</li>
        <li>La course est confirmée dès l&apos;envoi. {PUBLISHER.name} se charge de vous attribuer un chauffeur VTC inscrit au registre, et répond de cette attribution.</li>
        <li>Son nom, son téléphone et sa voiture s&apos;affichent sur votre page de suivi dès qu&apos;il est désigné. Il réalise la course, reçoit votre règlement et vous remet la facture.</li>
        <li>Si, malgré tout, aucun chauffeur ne pouvait venir, {PUBLISHER.name} vous prévient au plus vite et vous ne payez rien. Vos autres droits restent entiers.</li>
      </ul>

      <h2 className={h2}>Attente et absence</h2>
      <ul className={list}>
        <li>
          Attente gratuite : {waitingFreeMin(address)} minutes, ou {waitingFreeMin(airport)} minutes à l&apos;aéroport. Ensuite, le chauffeur peut facturer{" "}
          {formatEuros(WAITING_SLICE_CENTS)} par tranche de {WAITING_SLICE_MIN} minutes entamée.
        </li>
        <li>
          Si vous êtes absent, {NO_SHOW_BP / 100} % du prix reste dû. Le chauffeur attend d&apos;abord {noShowWaitMin(airport)} minutes à l&apos;aéroport,{" "}
          {noShowWaitMin(station)} minutes à la gare ou {noShowWaitMin(address)} minutes à une adresse. L&apos;attente ne s&apos;y ajoute pas.
        </li>
        <li>Vol ou train en retard : annoncez-le depuis votre page de suivi. L&apos;attente repart alors de votre nouvelle heure d&apos;arrivée.</li>
      </ul>

      <h2 className={h2}>Annuler</h2>
      <p>Vous pouvez annuler gratuitement en ligne jusqu&apos;à 2 heures avant la prise en charge, depuis votre page de suivi. Après, appelez le chauffeur.</p>
      <p>
        Le délai légal de rétractation de 14 jours ne s&apos;applique pas au transport de passagers (article L221-2 du Code de la consommation).
      </p>

      <h2 className={h2}>Avis des clients</h2>
      <p>
        Seul un client dont la course a eu lieu peut laisser un avis, une seule fois et sans contrepartie. Les avis sont affichés du plus récent au plus
        ancien. {PUBLISHER.name} peut masquer un avis illicite, et un chauffeur peut choisir de ne pas afficher ses avis.
      </p>

      <h2 className={h2}>En cas de problème</h2>
      <p>
        Signalez-le depuis votre page de suivi : le chauffeur vous répond, et vous pouvez demander l&apos;aide de {PUBLISHER.name}. Vous pouvez aussi écrire
        à <a href={`mailto:${PUBLISHER.email}`} className={`${inline} whitespace-nowrap`}>{PUBLISHER.email}</a>.
      </p>
      <p>
        Si aucune solution n&apos;est trouvée, vous pouvez saisir gratuitement le médiateur de la consommation : [NOM, ADRESSE ET SITE DU MÉDIATEUR].
        Ces conditions suivent le droit français et ne limitent aucun de vos droits de consommateur.
      </p>

      <p className="text-sm text-muted">
        Voir aussi les <Link href="/mentions-legales" className={inline}>mentions légales</Link> et la{" "}
        <Link href="/confidentialite" className={inline}>politique de confidentialité</Link>.
      </p>
    </main>
  );
}
