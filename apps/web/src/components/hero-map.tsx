"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { plural } from "@/lib/plural";
import { MAP_SIZE, SHAPES } from "@/lib/france-map";

export type MapRegion = { code: string; name: string; href: string; airports: number; stations: number; drivers: number };
export type MapDot = { x: number; y: number; kind: "aeroport" | "gare" };

/** La France des gares et des aéroports, chacun à sa vraie place. Un raccourci visuel : les liens sont dans la liste des régions. */
export function HeroMap({ regions, dots }: { regions: MapRegion[]; dots: MapDot[] }) {
  const [on, setOn] = useState<MapRegion | null>(null), router = useRouter();
  return (
    <div aria-hidden="true" className="grid gap-3">
      <svg focusable="false" viewBox={`20 0 ${MAP_SIZE.width - 20} ${MAP_SIZE.height}`} className="mx-auto max-h-[74svh] w-full">
        {regions.map((r) => (
          <path key={r.code} d={SHAPES[r.code]!.d} data-on={on?.code === r.code || undefined} data-open={r.drivers > 0 || undefined} className="carte-region"
            onPointerEnter={() => setOn(r)} onPointerLeave={() => setOn(null)} onClick={() => router.push(r.href)} />
        ))}
        {dots.map((d) => <circle key={`${d.x}-${d.y}`} cx={d.x} cy={d.y} r={d.kind === "aeroport" ? 10 : 5.5} data-kind={d.kind} className="carte-lieu" style={{ animationDelay: `${Math.round(d.y * .7)}ms` }} />)}
      </svg>
      <p className="min-h-6 text-center text-sm text-mist">
        {on ? <><span className="font-medium text-surface">{on.name}</span> : {plural(on.airports, "aéroport")}, {plural(on.stations, "gare")}{on.drivers > 0 && `, ${plural(on.drivers, "chauffeur")}`}</>
          : <><span className="carte-legende bg-accent" />aéroports<span className="carte-legende ml-5 bg-mint" />gares</>}
      </p>
    </div>
  );
}
