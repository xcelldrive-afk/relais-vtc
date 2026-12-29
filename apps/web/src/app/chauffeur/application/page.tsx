import type { Metadata } from "next";
import Link from "next/link";
import { Chevron } from "@/components/icons";
import { FaqList } from "@/components/local-page";
import { btn, PageHead } from "@/components/ui";
import { DRIVER_APP, DRIVER_APP_PATH, INSTALL_STEPS } from "@/lib/driver-app";
import type { Faq } from "@/lib/local-content";
import { longDate } from "@/lib/road-format";
import { accountsOpen, OPEN_NOTICE } from "@/lib/private-access";
import { publicPage } from "@/lib/seo";
import { DRIVER_HOME } from "@/lib/site-space";

export const metadata: Metadata = publicPage({ title: "Appli Android pour chauffeurs", path: DRIVER_APP_PATH, driver: true, approved: false,
  description: "Télécharge l’appli Android de Relais VTC pour les chauffeurs : fichier APK, étapes d’installation et contrôle du fichier." });

const FAQ: Faq[] = [
  { question: "Et sur iPhone ?", answer: "L’appli n’existe pas encore sur iPhone. Ouvre relais-vtc.fr dans Safari, touche Partager, puis « Sur l’écran d’accueil »." },
  { question: "Pourquoi l’appli n’est-elle pas sur Google Play ?", answer: "Elle est en essai. Android affiche donc un avertissement à l’installation. N’installe que le fichier de cette page, jamais une copie reçue par message." },
  { question: "Comment se fait la mise à jour ?", answer: "Reviens sur cette page et installe la nouvelle version par-dessus l’ancienne. Tes données sont sur ton compte, pas dans le téléphone." },
  { question: "Pourquoi l’appli demande-t-elle le micro ?", answer: "Pour dicter une course. L’autorisation est demandée seulement quand tu touches « Dicter la course ». Ta voix est transcrite par le service vocal de ton téléphone ; Relais VTC ne reçoit pas l’enregistrement. Si tu refuses, tu peux toujours écrire." },
  { question: "Que fait l’appli de ma position ?", answer: "Elle ne l’envoie que si tu l’actives sur l’écran de conduite, pour une course précise. Une notification reste affichée pendant tout le partage." },
];

export default function DriverAppPage() {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-12 px-5 py-10 sm:py-14">
      <PageHead title="L’appli Android des chauffeurs" lead="Ton espace Relais VTC, et ta position partagée avec le client même quand ton GPS est à l’écran." />
      <section aria-label="Téléchargement" className="grid gap-4 rounded-2xl border border-line bg-raised p-5">
        <a href={DRIVER_APP.url} rel="noopener" className={btn.primary + " min-h-14 text-lg"}>Télécharger l’appli Android</a>
        <p className="text-sm text-muted">Version {DRIVER_APP.version}, <time dateTime={DRIVER_APP.date}>{longDate(DRIVER_APP.date)}</time>. Fichier APK de {DRIVER_APP.megabytes} Mo : télécharge-le de préférence en Wi-Fi.</p>
        <p className="text-sm text-muted">Version d’essai. {accountsOpen(process.env) ? OPEN_NOTICE : "Il te faut un compte chauffeur, créé sur invitation."}</p>
      </section>
      <section aria-labelledby="installer" className="grid gap-5">
        <h2 id="installer" className="text-2xl">Installer l’appli</h2>
        <ol className="divide-y divide-hairline border-y border-line">
          {INSTALL_STEPS.map(([title, text], i) => (
            <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] py-4"><span aria-hidden="true" className="font-display text-lg font-medium text-brand">{i + 1}</span><div><h3 className="font-sans text-base font-semibold">{title}</h3><p className="mt-1 text-muted">{text}</p></div></li>
          ))}
        </ol>
      </section>
      <FaqList faq={FAQ} />
      <details className="border-t border-line text-sm">
        <summary className="min-h-14 cursor-pointer content-center text-base font-medium">Contrôler le fichier</summary>
        <p className="pb-4 text-muted">Empreinte SHA-256 du fichier publié : <code className="break-all text-ink">{DRIVER_APP.sha256}</code></p>
      </details>
      <Link href={DRIVER_HOME} className={btn.quiet}>Retour au site des chauffeurs<Chevron /></Link>
    </main>
  );
}
