import { formatParis } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { withUser } from "@/lib/db";
import { isDriverPilot } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Contrôle des agendas", robots: { index: false, follow: false } };
const labels = {
  libre: "Aucun conflit détecté",
  absence: "Absence sur le créneau",
  course: "Course déjà prévue sur le créneau",
} as const;

const resultSchema = z.object({
  pickup_at: z.iso.datetime({ offset: true }),
  duration_minutes: z.number().int().nonnegative(),
  estimated: z.boolean(),
  limited: z.boolean(),
  items: z.array(z.object({ company: z.string(), agenda: z.enum(["libre", "absence", "course"]) })).max(150),
});

async function readAgenda(adminId: string, reference: string) {
  try {
    const [rows] = await withUser(adminId, (sql) => [
      sql`SELECT app.admin_dispatch_agenda(${reference}) AS result`,
    ]);
    const result = resultSchema.nullable().parse(rows[0]?.result);
    return result ? { kind: "ok", result } as const : { kind: "missing" } as const;
  } catch {
    return { kind: "unavailable" } as const;
  }
}

export default async function DispatchAgendaPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  await connection();
  if (!isDriverPilot(process.env)) notFound();
  const adminId = await adminIdOrNotFound();
  const { course } = await searchParams;
  if (typeof course !== "string" || !/^RV-[0-9]{4}-[0-9]{6}$/.test(course)) notFound();
  const agenda = await readAgenda(adminId, course);

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-5 px-5 py-8">
      <Link href="/admin/reservations" className="w-fit font-semibold text-brand underline">← Réservations web</Link>
      <header className="grid gap-2">
        <p className="text-sm font-bold text-brand">Pilote · Lecture seule</p>
        <h1 className="font-display text-3xl font-bold">Contrôle des agendas</h1>
        <p className="text-sm text-muted">Demande {course}. Aucun chauffeur ne sera contacté ni affecté.</p>
      </header>
      {agenda.kind === "unavailable" && <p className="rounded-xl bg-accent-soft p-4">Vérification indisponible. Aucun agenda n’a été déclaré libre. Réessayez plus tard.</p>}
      {agenda.kind === "missing" && <p className="rounded-xl bg-raised p-4">Cette demande n’est plus en attente ou est en dehors de la période du pilote.</p>}
      {agenda.kind === "ok" && (
        <section className="grid gap-3" aria-labelledby="slot">
          <h2 id="slot" className="font-display text-xl font-bold">{formatParis(new Date(agenda.result.pickup_at))}</h2>
          <p>Trajet : {agenda.result.duration_minutes} min{agenda.result.estimated ? " (estimation par défaut)" : ""}, plus 15 min de battement.</p>
          <p className="text-sm text-muted">Le contrôle n’inclut pas le temps d’approche, la zone, le véhicule ou les justificatifs. Un agenda sans conflit ne confirme pas la disponibilité du chauffeur.</p>
          {agenda.result.limited && <p className="rounded-xl bg-accent-soft p-3">Liste partielle : seuls 150 chauffeurs ont été vérifiés.</p>}
          {agenda.result.items.length ? (
            <ul className="grid gap-2">
              {agenda.result.items.map(({ company, agenda: status }, index) => (
                <li key={index} className="flex flex-wrap justify-between gap-2 rounded-xl bg-raised p-3">
                  <strong className="break-all">{company}</strong>
                  <span className={status === "libre" ? "font-semibold" : "text-muted"}>{labels[status]}</span>
                </li>
              ))}
            </ul>
          ) : <p>Aucun chauffeur vérifié à comparer.</p>}
        </section>
      )}
    </main>
  );
}
