import type { Metadata } from "next";
import Link from "next/link";
import { PUBLISHER } from "@/lib/legal";

export const metadata: Metadata = { title: "Mentions légales" };

export default function LegalNoticePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-10">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mentions légales</h1>
      <p className="rounded-2xl bg-accent-soft p-4 text-sm">Version de travail, à faire valider par un juriste avant l&apos;ouverture au public.</p>

      <h2 className="font-display text-xl font-bold">Éditeur</h2>
      <p>
        {PUBLISHER.name}, {PUBLISHER.form} au capital de {PUBLISHER.capital}<br />
        Siège : {PUBLISHER.address}<br />
        SIREN : {PUBLISHER.siren}<br />
        SIRET : {PUBLISHER.siret}<br />
        {PUBLISHER.rcs}<br />
        TVA intracommunautaire : {PUBLISHER.vat}<br />
        Registre des exploitants VTC : {PUBLISHER.vtc}<br />
        Directeur de la publication : {PUBLISHER.director}
      </p>
      <p>
        E-mail : <a href={`mailto:${PUBLISHER.email}`} className="whitespace-nowrap font-semibold text-brand underline">{PUBLISHER.email}</a><br />
        Téléphone : {PUBLISHER.phones.map(([shown, tel], i) => <span key={tel}>{i > 0 && " ou "}<a href={`tel:${tel}`} className="whitespace-nowrap font-semibold text-brand underline">{shown}</a></span>)}
      </p>

      <h2 className="font-display text-xl font-bold">Hébergement</h2>
      <p>
        Site : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis, privacy@vercel.com (serveurs d&apos;exécution en Europe, à Francfort).<br />
        Base de données : Neon (Databricks, Inc.), serveurs Amazon Web Services à Francfort (Allemagne).
      </p>

      <h2 className="font-display text-xl font-bold">Rôle de Relais VTC</h2>
      <p>
        Relais VTC met en relation des clients et des chauffeurs VTC indépendants. Chaque course est conclue avec le chauffeur choisi, qui fixe son
        prix, la réalise ou la confie à un collègue, et émet la facture. Le détail est dans les{" "}
        <Link href="/cgu" className="font-semibold text-brand underline">conditions d&apos;utilisation</Link>.
      </p>

      <h2 className="font-display text-xl font-bold">Images</h2>
      <p>
        Cartes des régions et des départements : contours Admin Express, IGN, licence ouverte Etalab 2.0. Positions des gares et aéroports : Trainline Stations (licence ODbL) et OurAirports (domaine public). Communes et populations : INSEE. Position des préfectures : GeoNames (CC BY 4.0). Les événements cités sont organisés par des tiers, sans lien avec Relais VTC.</p>
        <p>Les films du site sont des images de synthèse. Ils ne montrent ni un lieu, ni un trajet, ni le véhicule d&apos;un chauffeur. Modèle de voiture : « Car Concept », par Unity Fan et Khronos Group, licence{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.fr" className="underline">CC BY 4.0</a>, modifié.
      </p>

      <h2 className="font-display text-xl font-bold">Données personnelles</h2>
      <p>
        Voir la <Link href="/confidentialite" className="font-semibold text-brand underline">politique de confidentialité</Link>.
      </p>
    </main>
  );
}
