import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { businessCard } from "@/lib/drivers/business-card";
import { getProfile } from "@/lib/drivers/profile";
import { partnerQrSvg } from "@/lib/partners";
import { siteOrigin } from "@/lib/site-origin";
import { PrintButton } from "./print-button";
import { hasFullApp, isDriverPilot } from "@/lib/pilot-config";
import { getPilotBookingPage } from "@/lib/drivers/pilot-booking-page";
import { PilotBookingCard } from "@/components/pilot-booking-card";

export const metadata: Metadata = { title: "Cartes de visite" };

async function Content() {
  await connection();
  const id = await driverIdOrRedirect();
  const p = await getProfile(id);
  if (!p) return <p className="text-muted">Complète d&apos;abord ta fiche.</p>;
  const pilot = hasFullApp(process.env);
  if (pilot) {
    const readiness = await getPilotBookingPage(id);
    if (readiness.kind !== "ready") return <PilotBookingCard state={readiness} />;
  }
  const card = businessCard(p, await siteOrigin());
  const qr = await partnerQrSvg(card.qrUrl);
  return (
    <>
      <div className="flex flex-col gap-2 print:hidden">
        {isDriverPilot(process.env) && <p className="rounded-xl bg-accent-soft p-3 text-sm">Carte de test uniquement : l’adresse reste une Preview protégée. Ne la distribue pas aux clients.</p>}
        <p className="text-muted">
          Cartes au format 85 × 55 mm, 8 par feuille A4. Le QR code et le lien ouvrent ta page de réservation. À laisser dans la voiture ou
          à donner à tes clients.
        </p>
        {!p.phone && <p className="rounded-xl bg-accent-soft px-3 py-2 text-sm">Ajoute ton téléphone dans « Mon profil » pour qu&apos;il apparaisse sur la carte.</p>}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <PrintButton />
          <Link href="/espace/carte/qr" prefetch={false} className="flex min-h-12 items-center justify-center rounded-xl border border-line bg-raised px-4 font-semibold">
            Télécharger le QR code (SVG)
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,85mm)] gap-[4mm] print:grid-cols-[repeat(2,85mm)] print:justify-center print:gap-0">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex h-[55mm] w-[85mm] max-md:[&:nth-child(n+2)]:hidden max-md:print:[&:nth-child(n+2)]:flex items-center gap-[4mm] border border-dashed border-line bg-white p-[4mm] text-black print:border-gray-300">
            <div className="flex grow flex-col gap-[1.5mm]">
              <p className="font-display text-[13pt] leading-tight font-bold">{card.title}</p>
              <p className="text-[8pt]">{card.subtitle}</p>
              {card.phone && <p className="text-[11pt] font-semibold">{card.phone}</p>}
              <p className="mt-auto text-[7.5pt]">Réservez en ligne :</p>
              <p className="text-[7.5pt] font-semibold break-all">{card.urlLabel}</p>
            </div>
            <div className="h-[30mm] w-[30mm] shrink-0 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>
        ))}
      </div>
    </>
  );
}

export default function CardPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-5 py-8 print:max-w-none print:p-0">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem] print:hidden">Cartes de visite</h1>
      <Suspense fallback={<RelaisLoader />}>
        <Content />
      </Suspense>
    </main>
  );
}
