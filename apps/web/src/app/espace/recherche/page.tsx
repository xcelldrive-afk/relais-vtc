import { formatEuros } from "@relais/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Back, group, PageHead, Row, SearchForm } from "@/components/ui";
import { rideTitle, STATUS_LABELS } from "@/lib/booking-labels";
import type { DocumentKind } from "@/lib/documents/list";
import { driverIdOrRedirect } from "@/lib/driver-guard";
import { cleanQuery, MIN_LENGTH, searchDriver } from "@/lib/driver-search";
import { hasFullApp } from "@/lib/pilot-config";

export const metadata: Metadata = { title: "Rechercher" };
const day = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
const short = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", year: "numeric" }).format(d);
const KINDS: Record<DocumentKind, string> = { facture: "Facture", avoir: "Avoir", devis: "Devis", bon_reservation: "Bon de réservation", bon_commande: "Bon de commande" };

function Block({ id, title, more, children }: { id: string; title: string; more?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-3">
      <h2 id={id} className="text-lg">{title}</h2>
      {children}
      {more && <p className="text-sm text-muted">Il y en a d’autres : ajoute un mot pour préciser.</p>}
    </section>
  );
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  await connection();
  if (!hasFullApp(process.env)) notFound();
  const driverId = await driverIdOrRedirect();
  const q = cleanQuery((await searchParams).q);
  const r = q.length >= MIN_LENGTH ? await searchDriver(driverId, q) : null;
  const nothing = r && !r.rides.length && !r.clients.length && !r.documents.length && !r.pages.length;
  return (
    <main className="mx-auto grid w-full max-w-2xl grid-cols-1 gap-6 px-5 py-8">
      <Back href="/espace/menu">Menu</Back>
      <PageHead title="Rechercher" lead={r ? undefined : "Une course de n’importe quelle date, un client, une facture ou une page de l’appli."} />
      <SearchForm id="q" label="Rechercher partout" placeholder="Nom, téléphone, adresse, n°" defaultValue={q} />
      {q && !r && <p role="status" className="text-muted">Écris au moins {MIN_LENGTH} caractères.</p>}
      {nothing && <p role="status" className="text-muted">Rien pour « {q} ». Essaie avec un seul mot, ou une partie de l’adresse.</p>}
      {r && r.clients.length > 0 && <Block id="clients" title="Clients" more={r.more.clients}>
        <div className={group}>{r.clients.map((c) => <Row key={c.id} href={`/espace/clients/${c.id}`} prefetch={false} detail={[c.company, c.phone].filter(Boolean).join(", ") || undefined}>{c.name}</Row>)}</div>
      </Block>}
      {r && r.rides.length > 0 && <Block id="courses" title="Courses" more={r.more.rides}>
        <ul className={group}>{r.rides.map((b) => <li key={b.id}>
          <Link href={`/espace/courses/${b.id}`} prefetch={false} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0.5 px-4 py-3.5 hover:bg-sunken">
            <span className="break-words font-medium">{rideTitle(b)}</span><span className="text-right font-medium tabular-nums">{formatEuros(b.totalCents)}</span>
            <span className="text-sm text-muted">{day(b.pickupAt)}</span><span className="text-right text-sm text-muted">{STATUS_LABELS[b.status] ?? b.status}</span>
            <span className="col-span-2 break-words text-sm text-muted">{b.pickupAddress} vers {b.dropoffAddress}</span>
          </Link>
        </li>)}</ul>
      </Block>}
      {r && r.documents.length > 0 && <Block id="documents" title="Documents" more={r.more.documents}>
        <div className={group}>{r.documents.map((d) => <Row key={d.id} href={d.href} prefetch={false} detail={[d.who, d.issuedAt ? short(d.issuedAt) : "brouillon"].join(", ")}>{d.title ?? KINDS[d.kind]}{d.number ? ` ${d.number}` : ""}</Row>)}</div>
      </Block>}
      {r && r.pages.length > 0 && <Block id="pages" title="Pages de l’appli"><div className={group}>{r.pages.map((p) => <Row key={p.href} href={p.href} prefetch={false}>{p.label}</Row>)}</div></Block>}
    </main>
  );
}
