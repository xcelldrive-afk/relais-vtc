import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, btn } from "@/components/ui";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { listOrdersToTake } from "@/lib/orders/driver";
import { OrderCard } from "../order-card";

export const metadata: Metadata = { title: "Course à prendre" };

async function One({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect(), { id } = await params;
  const order = (await listOrdersToTake(driverId)).find((o) => o.id === id);
  if (order) return <OrderCard order={order} />;
  return <div className="grid gap-4 rounded-2xl border border-line bg-raised p-5"><p className="font-medium">Cette course n’est plus à prendre.</p><p className="text-sm text-muted">Un autre chauffeur l’a acceptée, le client l’a annulée ou tu as déjà répondu.</p><Link href="/espace/propositions" className={btn.secondary}>Voir les courses proposées</Link></div>;
}

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-4 py-8 sm:px-5">
      <Back href="/espace/propositions">Courses proposées</Back>
      <h1 className="text-[2rem] leading-[1.1] sm:text-[2.5rem]">Course à prendre</h1>
      <p className="text-muted">Plusieurs chauffeurs la voient en même temps. Le premier qui accepte la prend.</p>
      <Suspense fallback={<RelaisLoader />}><One params={params} /></Suspense>
    </main>
  );
}
