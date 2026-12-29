"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { keepBookingDraft } from "@/lib/booking-draft";
import { AddressField, type Place } from "./address-field";
import { btn } from "./ui";
import { Icon,Chevron } from "./icons";

/** Réserver dès l'ouverture de la page : départ ou arrivée déjà remplis, il ne reste que ce que la page ne sait pas. */
export function BookingStart({ from: initialFrom = null, to: initialTo = null, city, account = false }: { from?: Place | null; to?: Place | null; city?: string; /** L'espace passager existe sur ce site. */ account?: boolean }) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom), [to, setTo] = useState(initialTo), [side, setSide] = useState(0);
  const [pickupAt, setPickupAt] = useState(""), [min, setMin] = useState<string>(), [missing, setMissing] = useState("");
  // « AAAA-MM-JJTHH:MM » à l'heure de Paris, sans charger les règles communes dans cette page.
  useEffect(() => setMin(new Date(Date.now() + 65 * 60_000).toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 16).replace(" ", "T")), []);
  const swap = () => { setFrom(to); setTo(from); setSide((n) => n + 1); };
  function start(e: FormEvent) {
    e.preventDefault();
    if (!from || !to) { setMissing(`Choisissez ${!from && !to ? "le départ et l’arrivée" : from ? "l’arrivée" : "le départ"} dans la liste proposée.`); return; }
    keepBookingDraft({ from, to, pickupAt });
    router.push(city ? `/reserver?ville=${city}` : "/reserver");
  }
  return (
    <div className="grid w-full max-w-3xl gap-3 text-left">
      <form onSubmit={start} noValidate aria-label="Réserver un trajet" className="grid min-w-0 gap-3 rounded-3xl border border-line bg-raised p-4 sm:grid-cols-2 sm:p-5">
        <AddressField key={`d${side}`} label="Départ" value={from} onSelect={(p) => { setFrom(p); setMissing(""); }} sharedOrigin={null} near={to} />
        <AddressField key={`a${side}`} label="Arrivée" value={to} onSelect={(p) => { setTo(p); setMissing(""); }} sharedOrigin={null} near={from} />
        <label className="grid content-start gap-1.5"><span className="flex items-center gap-1.5 text-sm font-medium text-muted"><Icon name="calendar" className="size-4 text-brand"/>Date et heure</span>
          <input type="datetime-local" value={pickupAt} min={min} onChange={(e) => setPickupAt(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-raised px-3 text-base" /></label>
        <button type="submit" className={btn.primary + " min-h-13 self-end"}><Icon name="route"/>Voir les prix<Chevron/></button>
        <p aria-live="polite" className={missing ? "text-sm font-medium sm:col-span-2" : "sr-only"}>{missing}</p>
      </form>
      <p className="flex flex-wrap items-center gap-x-5 px-1 text-sm text-muted">
        <button type="button" onClick={swap} className="relais-action inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-raised px-3 font-medium text-ink hover:bg-sunken"><Icon name="swap" className="size-5 text-brand"/>Inverser le trajet</button>
        {account && <Link href="/passager" className="inline-flex min-h-11 items-center gap-2 font-medium text-ink hover:underline"><Icon name="user" className="size-5 text-brand"/>Mon chauffeur habituel</Link>}
        <span>Prix affiché avant votre demande, sans paiement en ligne.</span>
      </p>
    </div>
  );
}
