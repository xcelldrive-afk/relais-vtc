import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "./globals.css";
import { isDriverPilot } from "@/lib/pilot-config";

export const metadata: Metadata = {
  title: { default: "Relais VTC — transferts à Nantes et espace chauffeur", template: "%s · Relais VTC" },
  description:
    "Demandez un transfert VTC à Nantes, vers l’aéroport, la gare ou une autre adresse. Espace chauffeur et partage de courses entre collègues.",
  // Version de test : rien n'est indexé tant que le service n'est pas ouvert.
  robots: { index: false, follow: false },
  // Installée sur l'écran d'accueil d'un iPhone : plein écran, nom court.
  appleWebApp: { capable: true, title: "Relais VTC", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F4F3EF" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pilot = isDriverPilot(process.env);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const revision = /^[a-f0-9]{7,40}$/.test(sha) ? sha.slice(0, 7) : null;
  return (
    <html lang="fr">
      <body className="min-h-dvh bg-surface text-ink">
        <div className="bg-accent-soft text-center text-sm text-ink py-2 px-4">
          {pilot ? "Pilote chauffeurs · Trajets fictifs uniquement. Aucun paiement réel." : "Version de test : aucun paiement réel, aucune course réelle."}
          {pilot && revision && <> · Version {revision}</>}
        </div>
        <header className={`mx-auto flex max-w-6xl items-center justify-between px-5 py-5 print:hidden ${pilot ? "flex-wrap gap-x-3 gap-y-1" : ""}`}>
          <Link href="/" className={`flex items-center gap-2 font-display text-lg font-bold ${pilot ? "min-h-11 shrink-0" : ""}`}>
            <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-brand-ink text-sm">R</span>
            Relais VTC
          </Link>
          <nav aria-label="Navigation principale" className={`flex items-center gap-2 text-sm font-medium ${pilot ? "flex-wrap" : ""}`}>
            <Link href="/chauffeurs" className={`rounded-lg px-2.5 py-2.5 hover:bg-sunken sm:px-3 ${pilot ? "inline-flex min-h-11 items-center" : ""}`}>
              Réserver
            </Link>
            <Link href="/connexion" className={`rounded-lg px-2.5 py-2.5 hover:bg-sunken sm:px-3 ${pilot ? "inline-flex min-h-11 items-center" : ""}`}>
              Espace pro
            </Link>
          </nav>
        </header>
        {children}
        <footer className="mx-auto mt-24 max-w-6xl border-t border-hairline px-5 py-8 text-sm text-muted print:hidden">
          <p>Relais VTC est édité par XCELL Cars and Services, Nantes.</p>
          <nav aria-label="Informations légales" className="mt-2 flex flex-wrap gap-x-4">
            <Link href="/chauffeurs" className="inline-flex min-h-11 items-center hover:text-ink">
              Trouver un chauffeur VTC
            </Link>
            <Link href="/mentions-legales" className="inline-flex min-h-11 items-center hover:text-ink">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="inline-flex min-h-11 items-center hover:text-ink">
              Confidentialité
            </Link>
          </nav>
        </footer>
      </body>
    </html>
  );
}
