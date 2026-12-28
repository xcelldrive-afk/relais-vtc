import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "@/fonts/francais.css";
import localFont from "next/font/local";
import "./globals.css";
import { VisitCounter } from "@/components/visit-counter";
import { FormGuard } from "@/components/form-guard";
import { RenderNudge } from "@/components/render-nudge";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { THEME_SCRIPT } from "@/lib/theme";
import { hasFullApp, isDriverPilot, isSiteOpen } from "@/lib/pilot-config";
import { accountsOpen, isPrivateStage } from "@/lib/private-access";
import { publicOrigin } from "@/lib/seo";

/** Trois graisses du texte, annoncées dès l'en-tête de la page : le navigateur n'attend plus la feuille de style pour les demander. */
const text = localFont({
  src: [{ path: "../fonts/inter-400.woff2", weight: "400" }, { path: "../fonts/inter-500.woff2", weight: "500" }, { path: "../fonts/inter-600.woff2", weight: "600" }],
  variable: "--font-texte", display: "swap", preload: true,
  declarations: [{ prop: "unicode-range", value: "U+0020-007E,U+00A0-00FF,U+0152,U+0153,U+2011,U+2013,U+2014,U+2018-201A,U+201C-201E,U+2022,U+2026,U+202F,U+2039,U+203A,U+20AC,U+2212" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(publicOrigin()),
  title: { default: "Relais VTC : réserver un chauffeur VTC", template: "%s · Relais VTC" },
  description:
    "Demandez un transfert VTC à Nantes, vers l’aéroport, la gare ou une autre adresse, au prix affiché avant la demande.",
  // Rien n'est indexé par défaut. Les pages publiques s'ouvrent une à une avec publicPage (lib/seo).
  robots: { index: false, follow: false },
  // Par défaut, l'appli chauffeur. Les pages clients proposent la leur (publicPage).
  manifest: "/manifest.webmanifest",
  // Codes de validation donnés par Google et Bing. Publics par nature ; absents tant que Mehdi ne les a pas posés dans Vercel.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined, ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}) },
  // Installée sur l'écran d'accueil d'un iPhone : plein écran, nom court.
  appleWebApp: { capable: true, title: "Relais VTC", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F7F7F4", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pilot = isDriverPilot(process.env);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const revision = /^[a-f0-9]{7,40}$/.test(sha) ? sha.slice(0, 7) : null;
  return (
    <html lang="fr" className={text.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-surface text-ink">
        {!isSiteOpen(process.env) && <aside aria-label="État du site" className="bg-accent-soft text-center text-xs text-ink py-1.5 px-4 print:hidden">
          {pilot ? <>Pilote chauffeurs : trajets fictifs, aucun paiement réel{revision && <span className="max-sm:hidden"> (version {revision})</span>}</> : accountsOpen(process.env) ? "Version d’essai. Aucun paiement en ligne : la course se règle directement au chauffeur." : isPrivateStage(process.env) ? "Essai privé. Aucun paiement en ligne : la course se règle directement au chauffeur." : "Version de test : aucun paiement réel, aucune course réelle."}
        </aside>}
        <SiteHeader pilot={hasFullApp(process.env)} />
        {children}
        <SiteFooter pilot={hasFullApp(process.env)} />
        <FormGuard />
        <VisitCounter />
        <RenderNudge />
      </body>
    </html>
  );
}
