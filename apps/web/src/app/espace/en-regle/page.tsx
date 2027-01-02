import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, group, PageHead, Row } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { getCompliance } from "@/lib/drivers/compliance";
import { ComplianceForm } from "./form";

export const metadata: Metadata = { title: "Bon de commande en règle", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ course?: string }> };

async function Content({ searchParams }: Props) {
  await connection();
  const c = await getCompliance(await driverIdOrRedirect()), { course } = await searchParams;
  if (c.empty.length > 0) return <>
    <PageHead title="Mets ton bon de commande en règle" lead="La loi demande ces informations à chaque contrôle. Tu les saisis une seule fois." />
    <ComplianceForm fields={c.empty} course={typeof course === "string" ? course : ""} />
  </>;
  return <>
    <PageHead title="Ton bon de commande est en règle" lead="Il est prêt sur chaque course confirmée." />
    <nav aria-label="Suite" className={group}>
      <Row href="/espace/facturation" detail="TVA, forme juridique et logo">Préparer mes factures</Row>
      <Row href="/espace/courses">Mes courses</Row>
    </nav>
    <p className="text-sm text-muted">Une erreur dans tes informations ? Corrige-la dans <Link href="/espace/facturation" className="font-semibold underline">Ma facturation</Link>.</p>
  </>;
}

export default function CompliancePage(props: Props) {
  return <main className="mx-auto grid w-full max-w-xl gap-7 px-5 py-6"><Back href="/espace">Accueil</Back><Suspense fallback={<RelaisLoader />}><Content {...props} /></Suspense></main>;
}
