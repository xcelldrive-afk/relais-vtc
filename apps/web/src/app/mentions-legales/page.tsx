import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Mentions légales" };

/** Les valeurs entre crochets restent à compléter par XCELL avant l'ouverture au public (aucune donnée inventée). */
export default function LegalNoticePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mentions légales</h1>
      <p className="rounded-2xl bg-accent-soft p-4 text-sm">Version de travail, à faire valider par un juriste avant l&apos;ouverture au public.</p>

      <h2 className="font-display text-xl font-bold">Éditeur</h2>
      <p>
        XCELL Cars and Services, [FORME JURIDIQUE] au capital de [CAPITAL] €<br />
        Siège : [ADRESSE DU SIÈGE]<br />
        SIREN : [SIREN] · RCS [VILLE DU RCS]<br />
        N° de TVA intracommunautaire : [NUMÉRO DE TVA]<br />
        Inscription au registre des exploitants VTC : [NUMÉRO]<br />
        Directeur de la publication : Mehdi Ouchene<br />
        Contact : [E-MAIL] · [TÉLÉPHONE]
      </p>

      <h2 className="font-display text-xl font-bold">Hébergement</h2>
      <p>
        Site : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (serveurs d&apos;exécution en Europe, à Francfort).<br />
        Base de données : Neon (Databricks, Inc.), serveurs Amazon Web Services à Francfort (Allemagne).
      </p>

      <h2 className="font-display text-xl font-bold">Rôle de Relais VTC</h2>
      <p>
        Relais VTC est un outil mis à la disposition de chauffeurs VTC indépendants. Chaque course réservée sur la page d&apos;un chauffeur est
        conclue avec ce chauffeur, qui la réalise ou la confie à un collègue, et qui émet la facture. Les prix affichés sont ceux fixés par
        chaque chauffeur.
      </p>

      <h2 className="font-display text-xl font-bold">Données personnelles</h2>
      <p>
        Voir la <Link href="/confidentialite" className="font-semibold text-brand underline">politique de confidentialité</Link>.
      </p>
    </main>
  );
}
