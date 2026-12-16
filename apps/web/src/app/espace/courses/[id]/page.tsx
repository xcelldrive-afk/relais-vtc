import { formatEuros, formatParis, OPTION_LABELS, type OptionKind } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { STATUS_LABELS } from "@/lib/booking-labels";
import { getBooking } from "@/lib/bookings/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { Notify } from "./notify";

export const metadata: Metadata = { title: "Course" };

async function Detail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nouvelle?: string }> }) {
  await connection();
  const driverId = await driverIdOrRedirect();
  const { id } = await params;
  const { nouvelle } = await searchParams;
  const b = await getBooking(driverId, id);
  if (!b) notFound();
  const options = Object.entries(b.options) as [OptionKind, number][];
  return (
    <>
      {nouvelle && (
        <p role="status" className="rounded-2xl bg-brand-soft p-4 font-semibold">
          Course enregistrée. Prix figé : {formatEuros(b.totalCents)}.
        </p>
      )}
      <section className="flex flex-col gap-2 rounded-2xl bg-raised p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">{b.reference}</span>
          <span className="rounded-lg bg-sunken px-2 py-1 text-sm font-semibold">{STATUS_LABELS[b.status] ?? b.status}</span>
        </div>
        <p className="font-display text-2xl font-bold">{formatParis(b.pickupAt)}</p>
        <p>
          <strong>{b.pickupAddress}</strong>
          <br />→ {b.dropoffAddress}
        </p>
        <p className="text-sm text-muted">
          {b.passengers} passager{b.passengers > 1 ? "s" : ""} · {b.luggage} bagage{b.luggage > 1 ? "s" : ""}
          {options.length > 0 && ` · ${options.map(([k, q]) => (q > 1 ? `${OPTION_LABELS[k]} × ${q}` : OPTION_LABELS[k])).join(", ")}`}
        </p>
        <p className="text-sm">
          Client : <strong>{b.clientName ?? "—"}</strong>
          {b.passengerName && b.passengerName !== b.clientName && ` · passager : ${b.passengerName}`}
        </p>
        {b.notes && <p className="rounded-xl bg-sunken p-3 text-sm">{b.notes}</p>}
        <div className="mt-2 border-t border-hairline pt-2">
          {b.lines.map((l) => (
            <p key={l.label} className="flex justify-between text-sm">
              <span>{l.label}</span>
              <span className="tabular-nums">{formatEuros(l.cents)}</span>
            </p>
          ))}
          <p className="flex justify-between font-bold">
            <span>Total</span>
            <span className="tabular-nums">{formatEuros(b.totalCents)}</span>
          </p>
        </div>
      </section>
      <Notify
        phone={b.passengerPhone}
        name={b.passengerName ?? b.clientName ?? ""}
        pickupAddress={b.pickupAddress}
        pickupAt={b.pickupAt.toISOString()}
        vehicleLabel={b.vehicleLabel}
        welcomeSign={Boolean(b.options.welcome_sign)}
      />
    </>
  );
}

export default function RidePage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ nouvelle?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <Link href="/espace/courses" className="text-sm font-semibold text-brand underline">
        ← Mes courses
      </Link>
      <Suspense fallback={<p className="text-muted">Chargement…</p>}>
        <Detail {...props} />
      </Suspense>
    </main>
  );
}
