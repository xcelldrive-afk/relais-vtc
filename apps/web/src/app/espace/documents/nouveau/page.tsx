import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back } from "@/components/ui";
import { getBooking } from "@/lib/bookings/list";
import { bookingClientId, getCurrentSeller, getFreeDocument, listBillingClients } from "@/lib/documents/free";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { Editor, type EditorValues } from "./editor";

export const metadata: Metadata = { title: "Nouveau document" };
type Search = { type?: string; course?: string; client?: string; id?: string };

const EMPTY = { clientId: "", bookingId: "", clientName: "", clientAddress: "", clientPro: false, clientSiret: "", clientVat: "", orderRef: "", serviceOn: "", validDays: 30, dueDays: 0, note: "" };
const parisDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

async function Content({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const s = await searchParams;
  const [clients, current] = await Promise.all([listBillingClients(driverId), getCurrentSeller(driverId)]);
  const franchise = current?.seller.vatRegime !== "assujetti", vat = franchise ? 0 : 1000;
  const kind = s.type === "facture" ? "facture" as const : "devis" as const;
  let values: EditorValues = { ...EMPTY, id: null, kind, lines: [{ label: "", qty: 100, unit: 0, vat }] };
  if (s.id) {
    const found = await getFreeDocument(driverId, s.id);
    if (!found) notFound();
    const d = found.doc;
    if (d.number || d.kind === "avoir") redirect(`/espace/documents/libre/${d.id}`);
    values = {
      id: d.id, kind: d.kind, clientId: d.clientId ?? "", bookingId: d.bookingId ?? "", clientName: d.clientName, clientAddress: d.clientAddress ?? "", clientPro: d.clientPro, clientSiret: d.clientSiret ?? "",
      clientVat: d.clientVat ?? "", orderRef: d.orderRef ?? "", serviceOn: d.serviceOn ?? "", lines: d.lines, validDays: d.validDays, dueDays: d.dueDays, note: d.note ?? "",
    };
  } else {
    // Une course a déjà sa facture automatique : depuis une course, on prépare seulement un devis.
    const b = s.course ? await getBooking(driverId, s.course) : null;
    if (b?.isOwner) {
      const id = await bookingClientId(driverId, b.id), c = clients.find((x) => x.id === id);
      values = {
        ...values, kind: "devis", bookingId: b.id, clientId: c?.id ?? "", clientName: c?.name ?? b.passengerName ?? "", clientAddress: c?.address ?? "", clientPro: c?.pro ?? false, clientSiret: c?.siret ?? "", clientVat: c?.vat ?? "",
        serviceOn: parisDay(b.pickupAt), lines: [{ label: `Transfert ${b.pickupAddress} vers ${b.dropoffAddress}`.slice(0, 300), qty: 100, unit: b.totalCents, vat }],
      };
    } else {
      const c = clients.find((x) => x.id === s.client);
      if (c) values = { ...values, clientId: c.id, clientName: c.name, clientAddress: c.address, clientPro: c.pro, clientSiret: c.siret, clientVat: c.vat };
    }
  }
  return (
    <>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">{values.id ? "Modifier" : values.kind === "devis" ? "Nouveau devis" : "Nouvelle facture"}</h1>
      <Editor values={values} clients={clients} franchise={franchise} />
    </>
  );
}

export default function NewDocumentPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Back href="/espace/documents">Mes documents</Back>
      <Suspense fallback={<RelaisLoader />}><Content searchParams={searchParams} /></Suspense>
    </main>
  );
}
