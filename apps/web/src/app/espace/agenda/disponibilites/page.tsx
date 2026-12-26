import { Back } from "@/components/ui";
import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { withUser } from "@/lib/db";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { hasFullApp } from "@/lib/pilot-config";
import { overlapLabels } from "@/lib/calendar/days";
import { getCalendarImport, listBusy } from "@/lib/calendar/import";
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
  if (!hasFullApp(process.env)) notFound();
  const id = await driverIdOrRedirect();
  const windows = await listWindows(id);
  const [busy, personal] = windows?.length ? await Promise.all([
    listBusy(id, new Date(windows[0]!.starts_at), new Date(Math.max(...windows.map((w) => +new Date(w.ends_at))))), getCalendarImport(id).catch(() => null),
  ]) : [[], null];
  return (
    <main className="mx-auto grid w-full max-w-2xl gap-5 px-5 py-8">
      <Back href="/espace/agenda">Mon agenda</Back>
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Mes créneaux disponibles</h1>
      <p className="text-muted">Indique en heure de Paris quand tu peux prendre des courses : jusqu’à 24 h par créneau, dans les 31 prochains jours. Rien n’est réservé automatiquement. Tes absences, tes courses déjà prévues et les rendez-vous privés que tu protèges restent prioritaires.</p>
      {windows === null ? <p className="rounded-xl bg-accent-soft p-4">Impossible de charger tes créneaux.</p> : (
        <>
          <AddWindowForm />
          <h2 className="font-display text-xl font-bold">Tes créneaux à venir</h2>
          {windows.length > 60 && <p className="text-sm text-muted">Les 60 premiers créneaux sont affichés.</p>}
          {windows.length ? (
            <ul className="grid gap-2">
              {windows.slice(0, 60).map(({ id: windowId, starts_at, ends_at }) => {
                const label = `${formatParis(new Date(starts_at))} → ${formatParis(new Date(ends_at))}`;
                const taken = overlapLabels(busy, new Date(starts_at), new Date(ends_at));
                return <li key={windowId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-raised p-3">
                  <div className="min-w-0">
                    <strong>{label}</strong>
                    {taken.length > 0 && <p className="text-sm text-muted">Rendez-vous privé : {taken.join(", ")}. {personal?.blockOnline ? "Relais VTC ne t’envoie pas de course à ces heures." : "Tu seras averti avant d’accepter une course."}</p>}
                  </div>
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
