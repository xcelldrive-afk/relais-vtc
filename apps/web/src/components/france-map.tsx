"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAP_SIZE, SHAPES } from "@/lib/france-map";
import { Chevron } from "./icons";

export type MapRegion = { code: string; name: string; href: string; airports: number; stations: number; drivers: number };
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** La carte et la liste ne font qu'un : survoler ou toucher l'une éclaire l'autre. La liste porte les liens, la carte est un raccourci. */
export function FranceMap({ regions }: { regions: MapRegion[] }) {
  const [on, setOn] = useState<string | null>(null), router = useRouter();
  const at = (code: string) => ({ onPointerEnter: () => setOn(code), onPointerLeave: () => setOn(null) });
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-20">
      <svg aria-hidden="true" focusable="false" viewBox={`-10 -10 ${MAP_SIZE.width + 20} ${MAP_SIZE.height + 10}`} className="mx-auto w-full max-w-md lg:max-w-none">
        {regions.map((r) => (
          <path key={r.code} d={SHAPES[r.code]!.d} data-on={on === r.code || undefined} data-open={r.drivers > 0 || undefined} className="carte-region" {...at(r.code)} onClick={() => router.push(r.href)} />
        ))}
      </svg>
      <ul className="sm:columns-2 sm:gap-x-8 lg:columns-1">
        {regions.map((r) => (
          <li key={r.code} className="break-inside-avoid border-b border-hairline">
            <Link href={r.href} data-on={on === r.code || undefined} onFocus={() => setOn(r.code)} onBlur={() => setOn(null)} {...at(r.code)} className="epure-ligne flex min-h-13 items-center gap-3 rounded-xl px-3 py-2">
              <span className="min-w-0 flex-1"><span className="block font-medium">{r.name}</span><span className="block text-sm text-muted">{plural(r.airports, "aéroport")}, {plural(r.stations, "gare")}</span></span>
              {r.drivers > 0 && <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-medium text-brand">{plural(r.drivers, "chauffeur")}</span>}
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
