import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatEuros, formatParis } from "@relais/shared";
import { RelaisLoader } from "@/components/relais-mark";
import { btn, group, Notice, PageHead, Row } from "@/components/ui";
import { adminIdOrNotFound } from "@/lib/admin-guard";
import { scheduleFollowups } from "@/lib/alerts";
import { listOrders, readZones, type AdminOrder } from "@/lib/orders/admin";
import { orderState } from "./state";

export const metadata: Metadata = { title: "Courses XCELL", robots: { index: false } };

const List = ({ rows }: { rows: AdminOrder[] }) => <div className={group}>{rows.map((o) => (
  <Row key={o.id} href={`/admin/courses/${o.id}`} prefetch={false} detail={<>{o.pickup}<br />{o.dropoff}<br /><span className={o.status === "searching" ? "font-medium text-ink" : ""}>{orderState(o)}</span></>} end={<span className="tabular-nums">{formatEuros(o.totalCents)}</span>}>{formatParis(o.pickupAt)}</Row>
))}</div>;

async function Content() {
  await connection();
  const adminId = await adminIdOrNotFound(), [orders, zones] = await Promise.all([listOrders(adminId), readZones(adminId)]);
  if (!orders || !zones) return <Notice>Ce service n’est pas encore installé sur cette base.</Notice>;
  scheduleFollowups();
  const todo = orders.filter((o) => o.status === "searching" && o.pickupAt > new Date()), next = orders.filter((o) => ["assigned", "external"].includes(o.status)).reverse(), past = orders.filter((o) => !todo.includes(o) && !next.includes(o));
  return <>
    {!zones.settings.open && <Notice>{zones.zones.length === 0 ? "Service fermé : saisis d’abord tes tarifs." : "Service fermé : les clients ne voient pas encore la confirmation immédiate."} <Link href="/admin/tarifs" className="font-semibold underline">Tarifs de zone</Link></Notice>}
    <section aria-labelledby="a-attribuer" className="grid gap-3"><h2 id="a-attribuer" className="text-xl">À attribuer</h2>{todo.length ? <List rows={todo} /> : <p className="text-muted">Toutes les courses confirmées ont un chauffeur.</p>}</section>
    {next.length > 0 && <section aria-labelledby="attribuees" className="grid gap-3"><h2 id="attribuees" className="text-xl">Avec un chauffeur</h2><List rows={next} /></section>}
    {past.length > 0 && <section aria-labelledby="passees" className="grid gap-3"><h2 id="passees" className="text-xl">30 derniers jours</h2><List rows={past} /></section>}
  </>;
}

export default function OrdersPage() {
  return (
    <main className="mx-auto grid w-full max-w-3xl gap-8 px-5 py-6">
      <PageHead title="Courses XCELL" lead="Confirmées au client dès la réservation, puis proposées aux chauffeurs les plus proches." actions={<Link href="/admin/tarifs" className={btn.secondary}>Tarifs de zone</Link>} />
      <Suspense fallback={<RelaisLoader />}><Content /></Suspense>
    </main>
  );
}
