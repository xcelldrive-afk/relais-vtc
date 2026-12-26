import { Chevron } from "@/components/icons";
import type { Metadata } from "next";
import { RelaisLoader } from "@/components/relais-mark";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser, NoDriverProfileError, NotSignedInError, requireDriverId } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { formatEuros } from "@relais/shared";
import { dayLabel, timeLabel, rideTitle, STATUS_LABELS } from "@/lib/booking-labels";
import { flagTight } from "@/lib/bookings/agenda";
import { LeftOpenRides } from "@/components/left-open";
import { listLeftOpen } from "@/lib/rides/left-open";
import { OpenIssues } from "@/components/open-issues";
import { listOpenIssues } from "@/lib/rides/issues";
import { getDashboard } from "@/lib/dashboard";
import { countDueFollowups } from "@/lib/prospects";
import { listMyOffers } from "@/lib/sharing/shares";
import { signOutAction } from "./actions";
import { hasFullApp } from "@/lib/pilot-config";
import { getPilotBookingPage } from "@/lib/drivers/pilot-booking-page";
import { PilotDriverCockpit } from "@/components/pilot-driver-cockpit";
import {getPilotDriverPriorities} from "@/lib/drivers/pilot-priorities";
import {pilotPaymentStates} from "@/lib/payments/required-payment-server";

export const metadata: Metadata = { title: "Mon espace" };

type Driver = { slug: string; company_name: string; city: string | null; status: "pending" | "verified" | "suspended" };

async function Space() {
  await connection(); // page rendue à la demande : elle lit la session
  let id: string;
  try {
    id = await requireDriverId();
  } catch (e) {
    if (e instanceof NotSignedInError) redirect("/connexion");
    if (e instanceof NoDriverProfileError) redirect("/bienvenue");
    throw e;
  }
  const user = await getCurrentUser();
  const now = new Date();
  const pilot = hasFullApp(process.env);
  const [offersRead, dash, followupsRead, priorities, leftOpen, issues] = await Promise.all([
    listMyOffers(id).catch(() => null),
    getDashboard(id, now, pilot),
    countDueFollowups(id).catch(() => null),
    pilot ? getPilotDriverPriorities(id, now).catch(() => null) : Promise.resolve(undefined),
    listLeftOpen(id).catch(() => []),
    listOpenIssues(id).catch(() => []),
  ]);
  const offerCount = offersRead?.length ?? 0;
  const followups = followupsRead ?? 0;
  const tight = flagTight(dash.today);
  const otherDrafts = Math.max(0, dash.pendingRequests - dash.webRequests);
  const todo = [
    dash.webRequests > 0 && { href: "/espace/courses?vue=a-traiter&filtre=web", label: `${dash.webRequests} demande${dash.webRequests > 1 ? "s" : ""} web à traiter` },
    otherDrafts > 0 && { href: "/espace/courses?vue=a-traiter&filtre=brouillons", label: `${otherDrafts} autre${otherDrafts > 1 ? "s" : ""} brouillon${otherDrafts > 1 ? "s" : ""}` },
    dash.openQuotes > 0 && { href: "/espace/courses?vue=a-traiter&filtre=devis", label: `${dash.openQuotes} devis à suivre` },
    offerCount > 0 && { href: "/espace/propositions", label: `${offerCount} course${offerCount > 1 ? "s" : ""} proposée${offerCount > 1 ? "s" : ""} par des collègues` },
    followups > 0 && { href: "/espace/prospects", label: `${followups} relance${followups > 1 ? "s" : ""} de prospect à faire` },
  ].filter(Boolean) as { href: string; label: string }[];
  const setup = [
    !dash.setup.tariff && { href: "/espace/tarifs", label: "Renseigne tes tarifs (prix de tes courses et de ta page)" },
    !dash.setup.billing && { href: "/espace/facturation", label: "Complète ta facturation (adresse, SIRET, registre VTC, TVA)" },
    !dash.setup.vehicle && { href: "/espace/facturation", label: "Ajoute ton véhicule et son immatriculation" },
    !dash.setup.feed && { href: "/espace/agenda", label: "Relie ton agenda à ton téléphone ou à Google Agenda" },
  ].filter(Boolean) as { href: string; label: string }[];
  const [rows] = await withUser(id, (sql) => [sql`SELECT slug, company_name, city, status FROM app.drivers WHERE id = ${id}`]);
  const driver = (rows as Driver[])[0]!;
  const bookingPage = pilot ? await getPilotBookingPage(id) : null;
  const footer = <>
      {!pilot && <section id="outils" aria-labelledby="outils-titre" className="grid scroll-mt-5 gap-3">
        <h2 id="outils-titre" className="text-xl font-bold">Tous mes outils</h2>
        {!pilot && <p className="text-sm text-muted">Ton lien public : <span className="font-semibold text-ink">/{driver.slug}</span></p>}
        <details className="rounded-2xl border border-hairline bg-raised px-4">
          <summary className="min-h-12 cursor-pointer content-center font-semibold">Courses et clients</summary>
          <nav aria-label="Courses et clients" className="grid gap-1.5 pb-3 sm:grid-cols-2">
            <Link href="/espace/courses/plateforme" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Importer une course de plateforme</Link>
            <Link href="/espace/propositions" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Courses proposées{offerCount > 0 ? ` (${offerCount})` : ""}</Link>
            {pilot&&<Link href="/espace/propositions/partages" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Suivre mes partages</Link>}
            <Link href="/espace/clients" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes clients</Link>
            <Link href="/espace/messages" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes messages</Link>
          </nav>
        </details>
        <details className="rounded-2xl border border-hairline bg-raised px-4">
          <summary className="min-h-12 cursor-pointer content-center font-semibold">Activité et facturation</summary>
          <nav aria-label="Activité et facturation" className="grid gap-1.5 pb-3 sm:grid-cols-2">
            <Link href="/espace/tarifs" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes tarifs</Link>
            <Link href="/espace/documents" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes documents</Link>
            <Link href="/espace/chiffres" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes chiffres</Link>
            <Link href="/espace/facturation" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Ma facturation</Link>
            <Link href="/espace/pieces" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes pièces</Link>
          </nav>
        </details>
        <details className="rounded-2xl border border-hairline bg-raised px-4">
          <summary className="min-h-12 cursor-pointer content-center font-semibold">Développement et profil</summary>
          <nav aria-label="Développement et profil" className="grid gap-1.5 pb-3 sm:grid-cols-2">
            <Link href="/espace/partenaires" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes partenaires</Link>
            <Link href="/espace/prospects" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Prospects et relances</Link>
            <Link href="/espace/publications" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Publications de la semaine</Link>
            <Link href="/espace/carte" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Cartes et QR code</Link>
            <Link href="/espace/avis" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mes avis</Link>
            <Link href="/espace/profil" className="flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-semibold hover:bg-sunken">Mon profil</Link>
          </nav>
        </details>
      </section>}
      <details className="border-t border-line text-sm">
        <summary className="min-h-14 cursor-pointer content-center text-base font-medium">Mettre Relais VTC sur ton téléphone</summary>
        <ul className="mb-4 flex list-disc flex-col gap-1 pl-5 text-muted">
          <li>iPhone (Safari) : bouton Partager, puis « Sur l&apos;écran d&apos;accueil ».</li>
          <li>Android (Chrome) : menu ⋮, puis « Installer l&apos;application » ou « Ajouter à l&apos;écran d&apos;accueil ».</li>
          <li>L&apos;icône ouvre directement ton espace, en plein écran, sans barre de navigateur.</li>
        </ul>
      </details>
      <form action={signOutAction}>
        <button type="submit" className="min-h-11 text-sm font-semibold text-muted hover:text-ink hover:underline">
          Me déconnecter
        </button>
      </form>
  </>;
  // L'offre qui expire en premier est mise en avant.
  const topOffer = [...(offersRead ?? [])].filter((o) => o.expiresAt > now).sort((a, b) => +a.expiresAt - +b.expiresAt)[0] ?? null;
  const nextPayment=pilot&&dash.nextRide&&["confirmed","accepted"].includes(dash.nextRide.status)
    ? (await pilotPaymentStates(id,[dash.nextRide.reference]))[dash.nextRide.reference]??"unavailable" : undefined;
  if (pilot) return <PilotDriverCockpit leftOpen={leftOpen} issues={issues} firstName={user?.name?.split(" ")[0]} driver={driver} dash={dash} offerCount={offersRead?.length ?? null} topOffer={topOffer} followups={followupsRead} bookingPage={bookingPage} priorities={priorities} nextPayment={nextPayment} now={now} footer={footer} />;
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-5 py-8">
      <h1 className="break-words text-[2rem] leading-[1.1] sm:text-[2.5rem]">Bonjour {user?.name.split(" ")[0]}</h1>
      {driver.status === "pending" && (
        <p className="rounded-2xl bg-accent-soft p-4 text-ink">Ta fiche est en cours de vérification par XCELL. Tu peux déjà préparer tes tarifs et ton véhicule.</p>
      )}
      {driver.status === "suspended" && (
        <p className="rounded-2xl bg-accent-soft p-4 text-ink">Ton compte est suspendu. Contacte XCELL pour en savoir plus.</p>
      )}
      <LeftOpenRides rides={leftOpen} />
      <OpenIssues issues={issues} />
      <section aria-labelledby="prochaine" className="rounded-3xl bg-deep p-5 text-surface sm:p-7">
        <p className="text-sm font-semibold text-brand-soft">{driver.company_name}{driver.city ? ` · ${driver.city}` : ""}</p>
        <h2 id="prochaine" className="mt-1 text-2xl font-bold">
          {dash.nextRide && ["en_route", "arrived", "on_board"].includes(dash.nextRide.status) ? "Course en cours" : "Prochaine course"}
        </h2>
        {dash.nextRide ? (
          <div className="mt-3 grid gap-2">
            <p className="text-sm text-brand-soft">{dayLabel(dash.nextRide.pickupAt)} à {timeLabel(dash.nextRide.pickupAt)} · {STATUS_LABELS[dash.nextRide.status]}</p>
            <p className="font-semibold">{dash.nextRide.pickupAddress} → {dash.nextRide.dropoffAddress}</p>
            <Link href={`/espace/courses/${dash.nextRide.id}`} className="mt-2 inline-flex min-h-12 w-fit items-center rounded-xl bg-brand-soft px-4 font-bold text-ink">Ouvrir la course</Link>
          </div>
        ) : <p className="mt-2 text-brand-soft">Aucune course confirmée à effectuer pour le moment.</p>}
      </section>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/espace/courses/nouvelle" className="inline-flex min-h-12 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">Nouvelle course</Link>
        <Link href="/espace/courses/nouvelle#coller-demande" className="inline-flex min-h-12 items-center rounded-xl border border-line bg-raised px-4 font-semibold">Coller une demande</Link>
      </div>
      <section aria-labelledby="a-traiter" className="flex flex-col gap-2">
        <h2 id="a-traiter" className="font-display text-xl font-bold">À traiter</h2>
        {todo.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Rien à traiter pour le moment.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {todo.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex min-h-12 items-center justify-between gap-2 rounded-2xl bg-accent-soft px-4 font-semibold">
                  {t.label}<Chevron/>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="aujourdhui" className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="aujourdhui" className="font-display text-xl font-bold">Aujourd&apos;hui</h2>
          <Link href="/espace/agenda" className="min-h-11 content-center text-sm font-semibold text-brand">Mon agenda</Link>
        </div>
        {dash.today.length === 0 ? (
          <p className="rounded-2xl border border-line bg-raised p-4 text-muted">Rien de prévu aujourd&apos;hui.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dash.today.map((r) => (
              <li key={r.id}>
                <Link href={`/espace/courses/${r.id}`} className={`flex items-center gap-4 rounded-2xl bg-raised p-4 hover:bg-sunken ${tight.has(r.id) ? "ring-2 ring-accent" : ""}`}>
                  <span className="font-display text-xl font-bold tabular-nums">{timeLabel(r.pickupAt)}</span>
                  <span className="flex min-w-0 grow flex-col">
                    <span className="truncate font-semibold">{rideTitle(r)}</span>
                    <span className="truncate text-sm text-muted">{r.pickupAddress} → {r.dropoffAddress}</span>
                    {tight.has(r.id) && <span className="text-xs font-semibold">Enchaînement serré</span>}
                  </span>
                  <span className="font-semibold tabular-nums">{formatEuros(r.totalCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="ce-mois" className="grid grid-cols-2 gap-2">
        <div className="col-span-2 flex items-center justify-between">
          <h2 id="ce-mois" className="font-display text-xl font-bold">Ce mois-ci</h2>
          <Link href="/espace/chiffres" className="min-h-11 content-center text-sm font-semibold text-brand">Mes chiffres</Link>
        </div>
        <div className="rounded-2xl border border-line bg-raised p-4">
          <p className="text-sm text-muted">Courses terminées</p>
          <p className="font-display text-2xl font-bold tabular-nums">{dash.month.rides}</p>
        </div>
        <Link href="/espace/documents" className="rounded-2xl border border-line bg-raised p-4 hover:bg-sunken">
          <p className="text-sm text-muted">Facturé (TTC)</p>
          <p className="font-display text-2xl font-bold tabular-nums">{formatEuros(dash.month.invoicedCents)}</p>
        </Link>
      </section>
      {setup.length > 0 && (
        <section aria-labelledby="demarrer" className="flex flex-col gap-2 rounded-2xl border border-line bg-raised p-4">
          <h2 id="demarrer" className="font-display text-lg font-bold">Pour bien démarrer</h2>
          <ul className="flex flex-col gap-1">
            {setup.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline">{t.label}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {footer}
    </main>
  );
}

export default function SpacePage() {
  return (
    <Suspense fallback={<RelaisLoader className="px-5 py-8" />}>
      <Space />
    </Suspense>
  );
}
