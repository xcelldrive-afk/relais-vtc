import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { isDriverPilot } from "@/lib/pilot-config";
import { AddWindowForm, RemoveWindowForm } from "./forms";

export const metadata: Metadata = { title: "Mes créneaux disponibles", robots: { index: false, follow: false } };
type Window = { id: string; starts_at: string; ends_at: string };

async function listWindows(driver: string): Promise<Window[] | null> {
  try {
    const [rows] = await withUser(driver, (sql) => [
      sql`SELECT id, starts_at, ends_at FROM app.driver_dispatch_windows
        WHERE driver_id = ${driver} AND ends_at > now() ORDER BY starts_at, ends_at, id LIMIT 61`,
    ]);
    return rows as Window[];
  } catch {
    return null;
  }
}

export default async function DispatchWindowsPage() {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const id = await driverIdOrRedirect();
  const windows = await listWindows(id);
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
      <Link href="/espace/agenda" className="w-fit font-semibold text-brand underline">← Mon agenda</Link>
      <h1 className="font-display text-3xl font-bold">Mes créneaux disponibles</h1>
      <p className="text-muted">Indique en heure de Paris quand tu peux prendre des courses : jusqu’à 24 h par créneau, dans les 31 prochains jours. Rien n’est réservé automatiquement. Tes absences et tes courses déjà prévues restent prioritaires.</p>
      {windows === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de charger tes créneaux.</p> : (
        <>
          <AddWindowForm />
          <h2 className="font-display text-xl font-bold">Tes créneaux à venir</h2>
          {windows.length > 60 && <p className="text-sm text-muted">Les 60 premiers créneaux sont affichés.</p>}
          {windows.length ? (
            <ul className="grid gap-2">
              {windows.slice(0, 60).map(({ id: windowId, starts_at, ends_at }) => {
                const label = `${formatParis(new Date(starts_at))} → ${formatParis(new Date(ends_at))}`;
                return <li key={windowId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-raised p-3">
                  <strong>{label}</strong>
                  <RemoveWindowForm id={windowId} label={label} />
                </li>;
              })}
            </ul>
          ) : <p>Aucun créneau déclaré.</p>}
        </>
      )}
    </main>
  );
}
