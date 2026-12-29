import {hasFullApp} from "@/lib/pilot-config";
import { RelaisLoader } from "@/components/relais-mark";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { type AdminDriver, type DriverStatus, isDriverStatus, listDriversForAdmin } from "@/lib/admin";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { ContactActions } from "@/components/contact-actions";
import { ReadyBar } from "@/components/ready";
import { missingLine, readiness, reminder, type Ready } from "@/lib/drivers/ready";
import { listReadySteps } from "@/lib/drivers/ready-steps";
import { siteOrigin } from "@/lib/site-origin";
import { storageConfigured } from "@/lib/storage";
import { setDriverSlugAction, setDriverStatusAction } from "./actions";

export const metadata: Metadata = { title: "Chauffeurs à vérifier", robots: { index: false } };

const FILTERS: { value: DriverStatus | null; label: string }[] = [
  { value: "pending", label: "À vérifier" },
  { value: "verified", label: "Vérifiés" },
  { value: "suspended", label: "Suspendus" },
  { value: null, label: "Tous" },
];

const STATUS_LABEL: Record<DriverStatus, string> = { pending: "À vérifier", verified: "Vérifié", suspended: "Suspendu" };
const STATUS_STYLE: Record<DriverStatus, string> = {
  pending: "bg-accent-soft text-ink",
  verified: "bg-brand-soft text-brand",
  suspended: "bg-sunken text-muted",
};

const DONE: Record<DriverStatus, string> = {
  verified: "Chauffeur validé. Il a reçu une notification.",
  suspended: "Chauffeur suspendu. Il a reçu une notification et ne voit plus les offres.",
  pending: "Chauffeur remis en attente.",
};

const ACTIONS: Record<DriverStatus, { status: DriverStatus; label: string; primary?: boolean }[]> = {
  pending: [{ status: "verified", label: "Valider", primary: true }, { status: "suspended", label: "Suspendre" }],
  verified: [{ status: "suspended", label: "Suspendre" }, { status: "pending", label: "Remettre en attente" }],
  suspended: [{ status: "verified", label: "Valider", primary: true }, { status: "pending", label: "Remettre en attente" }],
};

const SLUG_ERRORS: Record<string, string> = {
  invalid: "Lien invalide : 3 à 60 caractères, lettres sans accent, chiffres et tirets.",
  reserved: "Ce lien est réservé par le site (ex. espace, admin, devis).",
  taken: "Ce lien est déjà pris, ou c'est l'ancien lien d'un autre chauffeur.",
  not_found: "Chauffeur introuvable.",
};

const date = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" }).format(d);

function DriverCard({ d, filtre, ready, origin }: { d: AdminDriver; filtre: DriverStatus | null; ready: Ready | null; origin: string }) {
  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-line bg-raised p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{d.company}</p>
          <p className="text-sm text-muted">{d.name}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[d.status]}`}>{STATUS_LABEL[d.status]}</span>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">E-mail</dt><dd className="break-all">{d.email}</dd>
        <dt className="text-muted">Téléphone</dt><dd>{d.phone ?? "—"}</dd>
        <dt className="text-muted">Ville</dt><dd>{d.city ?? "—"}</dd>
        <dt className="text-muted">SIRET</dt><dd>{d.siret ?? "—"}</dd>
        <dt className="text-muted">Inscrit le</dt><dd>{date(d.createdAt)}</dd>
        <dt className="text-muted">Lien public</dt><dd className="break-all">/{d.slug}</dd>
      </dl>
      {ready && <section aria-label={`Fiche de ${d.company}`} className="grid gap-2 border-y border-hairline py-3">
        <ReadyBar ready={ready} />
        <p className="text-sm">{ready.done === ready.total ? "Fiche complète." : <><span className="text-muted">Il manque : </span>{missingLine(ready)}.</>}</p>
        {ready.todo.length > 0 && d.status !== "suspended" && <details>
          <summary className="min-h-11 w-fit cursor-pointer content-center text-sm font-semibold">Aider ce chauffeur à finir</summary>
          <ContactActions title="Envoyer un rappel" phone={d.phone} email={d.email} subject="Ta fiche Relais VTC" message={reminder(ready, origin)} />
        </details>}
      </section>}
      <Link href={`/admin/chauffeurs/${d.id}/pieces`} className="flex min-h-11 items-center self-start rounded-xl border border-line px-3 text-sm font-semibold">
        Pièces justificatives
      </Link>
      {hasFullApp(process.env)&&<Link href={`/admin/chauffeurs/${d.id}/vehicules`} className="flex min-h-11 items-center self-start rounded-xl border border-line px-3 text-sm font-semibold">Justificatifs véhicules</Link>}
      <details className="rounded-xl border border-line p-3">
        <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">Changer le lien public</summary>
        <form action={setDriverSlugAction} className="flex flex-col gap-2 pt-2">
          <input type="hidden" name="driverId" value={d.id} />
          {filtre && <input type="hidden" name="filtre" value={filtre} />}
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Nouveau lien (lettres, chiffres et tirets)</span>
            <input name="slug" defaultValue={d.slug} required maxLength={60} pattern="[a-zA-Z0-9]+(-[a-zA-Z0-9]+)*" className="min-h-11 rounded-xl border border-line bg-surface px-3" />
          </label>
          <p className="text-xs text-muted">L&apos;ancien lien redirigera vers le nouveau et restera réservé à ce chauffeur. Il sera prévenu.</p>
          <button type="submit" className="min-h-11 self-start rounded-xl border border-line bg-surface px-4 text-sm font-semibold">Enregistrer le lien</button>
        </form>
      </details>
      <form action={setDriverStatusAction} className="flex flex-col gap-2">
        <input type="hidden" name="driverId" value={d.id} />
        {filtre && <input type="hidden" name="filtre" value={filtre} />}
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-muted">Note (gardée dans le journal, facultative)</span>
          <input name="note" maxLength={500} className="min-h-11 rounded-xl border border-line bg-surface px-3" />
        </label>
        {d.status === "pending" && ready && !ready.steps.some((s) => s.code === "billing" && s.done) && <p className="rounded-xl bg-accent-soft p-3 text-sm">Société incomplète : ses bons de commande ne seront pas en règle. Vérifie son inscription au registre VTC avant de valider.</p>}
        <div className="flex flex-wrap gap-2">
          {ACTIONS[d.status].map((a) => (
            <button
              key={a.status}
              type="submit"
              name="status"
              value={a.status}
              aria-label={`${a.label} : ${d.company}`}
              className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${a.primary ? "bg-brand text-brand-ink" : "border border-line bg-surface"}`}
            >
              {a.label}
            </button>
          ))}
        </div>
      </form>
    </li>
  );
}

async function List({ filtre }: { filtre: DriverStatus | null }) {
  await connection();
  const adminId = await adminIdOrNotFound();
  const [drivers, steps, origin] = await Promise.all([listDriversForAdmin(adminId, filtre ?? undefined), listReadySteps(adminId), siteOrigin()]);
  const photo = storageConfigured();
  if (drivers.length === 0) return <p className="rounded-2xl border border-line bg-raised p-5 text-muted">Aucun chauffeur dans cette liste.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {drivers.map((d) => <DriverCard key={d.id} d={d} filtre={filtre} origin={origin} ready={steps.has(d.id) ? readiness(steps.get(d.id)!, { photo, calendar: false }) : null} />)}
    </ul>
  );
}

export default async function AdminDriversPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const statut = typeof sp.statut === "string" ? sp.statut : undefined;
  const fait = typeof sp.fait === "string" ? sp.fait : undefined;
  const erreur = typeof sp.erreur === "string" ? sp.erreur : undefined;
  const filtre = statut === undefined ? "pending" : isDriverStatus(statut) ? statut : null;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-5 py-6">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Chauffeurs</h1>
      <p className="rounded-2xl border border-accent bg-accent-soft p-4 text-sm">
        Vérifie la carte VTC, l&apos;inscription au registre, l&apos;assurance et le Kbis avant de valider.
      </p>
      {isDriverStatus(fait) && <p role="status" className="rounded-2xl bg-brand-soft p-4 text-sm">{DONE[fait]}</p>}
      {fait === "lien" && <p role="status" className="rounded-2xl bg-brand-soft p-4 text-sm">Lien public changé. L&apos;ancien redirige vers le nouveau ; le chauffeur a été prévenu.</p>}
      {erreur && SLUG_ERRORS[erreur] && <p role="alert" className="rounded-2xl bg-accent-soft p-4 text-sm">{SLUG_ERRORS[erreur]}</p>}
      <nav aria-label="Filtrer" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const active = f.value === filtre;
          return (
            <Link
              key={f.label}
              href={f.value ? `/admin/chauffeurs?statut=${f.value}` : "/admin/chauffeurs?statut=tous"}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold ${active ? "bg-deep text-surface" : "border border-line bg-raised"}`}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>
      <Suspense fallback={<RelaisLoader />}>
        <List filtre={filtre} />
      </Suspense>
    </main>
  );
}
