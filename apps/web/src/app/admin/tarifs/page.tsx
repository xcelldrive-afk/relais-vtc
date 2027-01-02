import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatEuros } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import { Back, btn, group, Notice, PageHead } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { readZones, zoneName, type ZoneRow } from "@/lib/orders/admin";
import { quoteZone } from "@/lib/orders/pricing";
import { deleteZoneAction } from "./actions";
import { SettingsForm, ZoneForm } from "./forms";

export const metadata: Metadata = { title: "Tarifs de zone", robots: { index: false } };

/** Un mardi à midi : le prix de base, sans supplément. */
const NOON = new Date("2027-01-12T11:00:00Z");
const example = (z: ZoneRow, km: number) => formatEuros(quoteZone({ baseCents: z.base_cents, perKmCents: z.per_km_cents, perMinCents: z.per_min_cents, minimumCents: z.minimum_cents, vanPct: z.van_pct, options: {} }, { distanceM: km * 1000, durationS: km * 90, pickupAt: NOON, passengers: 1, luggage: 1 }).totalCents);

async function Content({ searchParams }: { searchParams: Promise<{ zone?: string; enregistre?: string }> }) {
  await connection();
  const adminId = await adminIdOrNotFound(), data = await readZones(adminId), { zone, enregistre } = await searchParams;
  if (!data) return <Notice>Ce service n’est pas encore installé sur cette base.</Notice>;
  const edited = data.zones.find((z) => z.zone === zone);
  if (edited) return <section className="grid gap-5"><h2 className="text-2xl">{zoneName(edited.zone)}</h2><ZoneForm row={edited} taken={[]} />
    <details className="rounded-2xl border border-line px-5"><summary className="min-h-14 cursor-pointer content-center font-medium text-muted">Supprimer ce tarif</summary><form action={deleteZoneAction} className="grid gap-3 pb-5"><input type="hidden" name="zone" value={edited.zone} /><p className="text-sm text-muted">Les courses déjà confirmées gardent leur prix. Les suivantes prennent le tarif plus large, s’il existe.</p><button type="submit" className={btn.secondary}>Supprimer</button></form></details></section>;
  const service = <section aria-labelledby="service" className="grid gap-4"><h2 id="service" className="text-xl">Service</h2><SettingsForm s={data.settings} ready={data.zones.length > 0} /></section>;
  const form = <section aria-labelledby="nouveau" className="grid gap-5"><h2 id="nouveau" className="text-xl">{data.zones.length ? "Ajouter une zone" : "Ton premier tarif"}</h2><p className="text-muted">Le tarif du département passe avant celui de la région, puis celui de la France entière. Pour confirmer partout, il faut un tarif « France entière ».</p><ZoneForm taken={data.zones.map((z) => z.zone)} /></section>;
  return <>
    {enregistre && <p role="status" className="rounded-xl bg-brand-soft p-3 text-sm font-medium">Tarif enregistré. Les courses déjà confirmées gardent leur prix.</p>}
    {data.zones.length > 0 && <section aria-labelledby="zones" className="grid gap-3"><h2 id="zones" className="text-xl">Tes tarifs</h2>
      <ul className={group}>{data.zones.map((z) => <li key={z.zone}><Link href={`/admin/tarifs?zone=${encodeURIComponent(z.zone)}`} prefetch={false} className="grid gap-1 px-5 py-4 hover:bg-sunken"><span className="font-medium">{zoneName(z.zone)}</span><span className="text-sm text-muted">{formatEuros(z.base_cents)} de prise en charge, {formatEuros(z.per_km_cents)} par km, minimum {formatEuros(z.minimum_cents)}</span><span className="text-sm text-muted">En journée : {example(z, 10)} pour 10 km, {example(z, 50)} pour 50 km</span></Link></li>)}</ul></section>}
    {data.zones.length === 0 ? <>{form}{service}</> : <>{service}{form}</>}
  </>;
}

export default function ZonesPage({ searchParams }: { searchParams: Promise<{ zone?: string; enregistre?: string }> }) {
  return <main className="mx-auto grid w-full max-w-2xl gap-8 px-5 py-6"><Back href="/admin/courses">Courses XCELL</Back><PageHead title="Tarifs de zone" lead="Le prix que paie le client quand Relais VTC confirme sa course tout de suite." /><Suspense fallback={<RelaisLoader />}><Content searchParams={searchParams} /></Suspense></main>;
}
