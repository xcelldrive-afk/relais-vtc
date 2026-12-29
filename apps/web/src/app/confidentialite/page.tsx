import type { Metadata } from "next";
import Link from "next/link";
import { PUBLISHER } from "@/lib/legal";

export const metadata: Metadata = { title: "Politique de confidentialité" };

/** Les valeurs entre crochets restent à compléter ou à valider par XCELL et son juriste (aucune donnée inventée). */
export default function PrivacyPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Politique de confidentialité</h1>
      <p className="rounded-2xl bg-accent-soft p-4 text-sm">Version de travail, à faire valider par un juriste avant l&apos;ouverture au public.</p>

      <h2 className="font-display text-xl font-bold">Qui traite vos données ?</h2>
      <p>
        Quand vous réservez sur la page d&apos;un chauffeur, ce chauffeur est responsable du traitement de vos données pour organiser et facturer
        votre course. {PUBLISHER.name} ({PUBLISHER.address}) édite l&apos;outil Relais VTC et le fait fonctionner pour lui. Contact pour
        toute question : {PUBLISHER.email}.
      </p>

      <h2 className="font-display text-xl font-bold">Quelles données ?</h2>
      <ul className="list-disc pl-5">
        <li>Votre nom, votre téléphone et, si vous le donnez, votre e-mail.</li>
        <li>Votre trajet : adresses de départ et d&apos;arrivée, date et heure, nombre de passagers et de bagages, options, message.</li>
        <li>Le prix et les documents de la course (bon de commande, facture). Si vous la demandez au nom d&apos;une société : son nom, son adresse et son SIREN.</li>
      </ul>
      <p>Avec un compte passager, vous pouvez enregistrer des adresses (domicile, travail et d&apos;autres que vous nommez). Vous seul les voyez, et vous pouvez les retirer à tout moment.</p>
      <p>Aucune donnée de santé n&apos;est demandée. Votre position n&apos;est jamais suivie en dehors de la course.</p>
      <p>Pendant la course, votre chauffeur peut choisir de vous montrer sa position. Seule la dernière est gardée ; elle est effacée à la fin de la course. Elle est envoyée à l&apos;IGN pour estimer l&apos;heure d&apos;arrivée, et votre appareil charge le fond de carte auprès de l&apos;IGN.</p>

      <h2 className="font-display text-xl font-bold">Pourquoi ?</h2>
      <ul className="list-disc pl-5">
        <li>Organiser votre course et vous joindre à son sujet (mesures précontractuelles et exécution du contrat).</li>
        <li>Établir et conserver les factures et bons de commande (obligation légale).</li>
        <li>Protéger le service contre les abus, par exemple limiter les envois répétés (intérêt légitime).</li>
      </ul>
      <p>Vous pouvez réserver à la voix. Votre voix est alors transcrite par le service de votre navigateur ou de votre téléphone (par exemple Google ou Apple), selon ses propres règles. Relais VTC ne reçoit pas l&apos;enregistrement et ne garde pas la transcription : le texte est lu sur votre appareil, et seules les adresses à chercher nous sont envoyées. Vous pouvez toujours écrire à la place.</p>
      <p>La recherche par proximité est facultative. Si vous choisissez de l&apos;utiliser, la position approximative de votre appareil est envoyée au fournisseur de recherche d&apos;adresses pour classer les suggestions. Relais VTC ne conserve pas cette position de recherche ; vous pouvez désactiver la proximité à tout moment. Les adresses sélectionnées pour organiser votre course restent nécessaires à la réservation.</p>
      <p>Vos données ne servent ni à la publicité ni à la prospection, et ne sont jamais vendues.</p>

      <h2 className="font-display text-xl font-bold">Mesure des visites</h2>
      <p>
        Le site compte chaque jour les arrivées par grande origine (moteur de recherche, assistant IA, accès direct) et par page publique. Aucun cookie, aucun identifiant et
        aucune adresse IP ne sont enregistrés pour cela. Une demande de réservation garde seulement cette origine et la page d&apos;arrivée. Si votre navigateur
        demande à ne pas être suivi, rien n&apos;est compté.
      </p>

      <h2 className="font-display text-xl font-bold">Qui les reçoit ?</h2>
      <ul className="list-disc pl-5">
        <li>Le chauffeur que vous avez choisi.</li>
        <li>
          Si {PUBLISHER.name} confirme lui-même votre course : les chauffeurs les plus proches voient le trajet, l&apos;heure, le prix et vos options, sans votre nom
          ni votre téléphone. Seul celui qui accepte reçoit vos coordonnées. {PUBLISHER.name} est alors responsable du traitement jusqu&apos;à l&apos;attribution.
        </li>
        <li>
          S&apos;il confie la course à un collègue : ce collègue reçoit seulement l&apos;horaire, les adresses, le nom et le téléphone du passager.
        </li>
        <li>
          Les prestataires techniques, qui agissent pour notre compte : Vercel (hébergement du site), Neon (base de données, Francfort),
          IGN (recherche d&apos;adresses) et Google (recherche d&apos;adresses si activée, calcul de l&apos;itinéraire à partir des coordonnées des adresses), Sentry (suivi des erreurs, textes masqués),
          Brevo (envoi d&apos;e-mails, si activé).
        </li>
      </ul>
      <p>
        Certains prestataires sont établis aux États-Unis ; les transferts sont encadrés par les garanties prévues par le RGPD (clauses
        contractuelles types ou cadre de protection des données UE–États-Unis) [À VÉRIFIER pour chaque prestataire].
      </p>

      <h2 className="font-display text-xl font-bold">Combien de temps ?</h2>
      <ul className="list-disc pl-5">
        <li>Factures et documents comptables : 10 ans (article L123-22 du Code de commerce).</li>
        <li>Demande de réservation non suivie d&apos;une course : vos données sont effacées 1 an après la date prévue.</li>
        <li>Adresses que vous avez enregistrées : jusqu&apos;à ce que vous les retiriez, ou 3 ans sans être utilisées.</li>
        <li>Client sans course depuis 3 ans : ses coordonnées et ses messages sont effacés.</li>
      </ul>

      <h2 className="font-display text-xl font-bold">Vos droits</h2>
      <p>
        Vous pouvez demander l&apos;accès à vos données, leur rectification, leur effacement, la limitation du traitement, vous y opposer ou
        demander leur portabilité, en écrivant à {PUBLISHER.email}. Vous pouvez aussi saisir la CNIL (www.cnil.fr).
      </p>

      <p className="text-sm text-muted">
        Voir aussi les <Link href="/mentions-legales" className="font-semibold text-brand underline">mentions légales</Link> et les{" "}
        <Link href="/cgu" className="font-semibold text-brand underline">conditions d&apos;utilisation</Link>.
      </p>
    </main>
  );
}
