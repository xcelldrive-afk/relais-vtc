import type { Metadata, Viewport } from "next";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/700.css";
import "./globals.css";
import { FormGuard } from "@/components/form-guard";
import { RenderNudge } from "@/components/render-nudge";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { THEME_SCRIPT } from "@/lib/theme";
import { hasFullApp, isDriverPilot, isSiteOpen } from "@/lib/pilot-config";
import { isPrivateStage } from "@/lib/private-access";
import { publicOrigin } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(publicOrigin()),
  title: { default: "Relais VTC — transferts à Nantes et espace chauffeur", template: "%s · Relais VTC" },
  description:
    "Demandez un transfert VTC à Nantes, vers l’aéroport, la gare ou une autre adresse. Espace chauffeur et partage de courses entre collègues.",
  // Rien n'est indexé par défaut. Les pages publiques s'ouvrent une à une avec publicPage (lib/seo).
  robots: { index: false, follow: false },
  // Installée sur l'écran d'accueil d'un iPhone : plein écran, nom court.
  appleWebApp: { capable: true, title: "Relais VTC", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#F7F7F4", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const pilot = isDriverPilot(process.env);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const revision = /^[a-f0-9]{7,40}$/.test(sha) ? sha.slice(0, 7) : null;
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh bg-surface text-ink">
        {!isSiteOpen(process.env) && <aside aria-label="État du site" className="bg-accent-soft text-center text-xs text-ink py-1.5 px-4 print:hidden">
          {pilot ? <>Pilote chauffeurs : trajets fictifs, aucun paiement réel{revision && <span className="max-sm:hidden"> (version {revision})</span>}</> : isPrivateStage(process.env) ? "Essai privé. Aucun paiement en ligne : la course se règle directement au chauffeur." : "Version de test : aucun paiement réel, aucune course réelle."}
        </aside>}
        <SiteHeader pilot={hasFullApp(process.env)} />
        {children}
        <SiteFooter pilot={hasFullApp(process.env)} />
        <FormGuard />
        <RenderNudge />
      </body>
    </html>
  );
}
