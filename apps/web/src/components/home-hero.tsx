"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fibresTo, litPlaces, type Fibre } from "@/lib/fibres";
import { MAP_SIZE, SHAPES } from "@/lib/france-map";
import { plural } from "@/lib/plural";
import type { PlaceItem } from "@/lib/region-content";
import { Chevron, Icon, IconBadge, type IconName } from "./icons";
import { PlaceSearch } from "./place-search";

export type MapRegion = { code: string; name: string; href: string; airports: number; stations: number; drivers: number };
export type MapDot = { slug: string; /** Adresse de la page de sa région. */ region: string; x: number; y: number; kind: "aeroport" | "gare" };

const TRANSFER_LINKS: readonly { href: string; label: string; icon: IconName }[] = [
  { href: "/guides/taxi-aeroport", label: "Aéroport", icon: "plane" },
  { href: "/guides/taxi-gare", label: "Gare", icon: "train" },
  { href: "/trajets/transfert-aeroport-hotel", label: "Hôtel", icon: "hotel" },
];

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * Ouverture de l'accueil : de la recherche partent des fibres de lumière, une vers chaque gare et chaque aéroport, à sa vraie place.
 * Taper un lieu ou survoler une région allume son chemin. Dessin décoratif : tout le texte et les liens sont dans la page.
 * Le dessin s'arrête dès que plus rien ne bouge ; avec le mouvement réduit, il est posé d'un coup.
 */
export function HomeHero({ lead, orders, regions, dots }: { lead: string; orders: boolean; regions: MapRegion[]; dots: MapDot[] }) {
  const [on, setOn] = useState<MapRegion | null>(null), [found, setFound] = useState<string[]>([]), router = useRouter();
  const panel = useRef<HTMLDivElement>(null), search = useRef<HTMLDivElement>(null), map = useRef<SVGSVGElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const lit = useMemo(() => litPlaces(dots, found.length ? found : on ? [on.href] : []), [dots, found, on]);
  const light = useRef(lit), wake = useRef<() => void>(() => {});
  const onFound = useCallback((items: PlaceItem[]) => setFound((old) => { const next = items.map((i) => i.href); return next.join() === old.join() ? old : next; }), []);
  useEffect(() => { light.current = lit; wake.current(); }, [lit]);

  useEffect(() => {
    const box = panel.current, from = search.current, svg = map.current, el = canvas.current, ctx = el?.getContext("2d");
    if (!box || !from || !svg || !el || !ctx) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let still = media.matches;
    let fibres: Fibre[] = [], frame = 0, last = 0, energy = 1, visible = true, w = 0, h = 0;
    const born = performance.now(), glow = dots.map(() => 0);

    const measure = () => {
      const b = box.getBoundingClientRect(), f = from.getBoundingClientRect(), m = svg.getScreenCTM();
      if (!m) return;
      const dpr = Math.min(2, devicePixelRatio || 1), down = svg.getBoundingClientRect().top > f.bottom;
      w = b.width; h = b.height; el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const origin = down ? { x: f.left - b.left + f.width / 2, y: f.bottom - b.top } : { x: f.right - b.left, y: f.top - b.top + f.height / 2 };
      fibres = fibresTo(origin, dots.map((d) => ({ x: d.x * m.a + m.e - b.left, y: d.y * m.d + m.f - b.top })), down, w < 640 ? 2 : 3);
    };
    const draw = (now: number) => {
      frame = 0;
      const dt = Math.min(64, now - (last || now)), age = (now - born) / 1000, any = light.current.size > 0;
      last = now; energy *= Math.exp(-dt / 1100);
      let moving = energy > .015 || age < 2.6;
      dots.forEach((d, i) => { const goal = light.current.has(d.slug) ? 1 : 0, k = still ? 1 : 1 - Math.exp(-dt / 110); glow[i]! += (goal - glow[i]!) * k; if (Math.abs(goal - glow[i]!) > .01) moving = true; });
      ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = ctx.lineJoin = "round";
      for (const f of fibres) {
        const g = glow[f.place]!, grown = still ? 1 : ease((age - .25 - f.delay) / 1.7), n = Math.floor(grown * (f.points.length - 1));
        if (n < 1) continue;
        const colour = dots[f.place]!.kind === "aeroport" ? "240,169,74" : "192,235,210", base = (any ? .05 : .17) * f.weight, swing = still ? 0 : f.sway * energy;
        const path = () => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const p = f.points[i]!, t = i / (f.points.length - 1), k = Math.sin(t * Math.PI) * Math.sin(t * 5 + f.phase + age * 1.7) * swing; if (i) ctx.lineTo(p.x + k * .4, p.y + k); else ctx.moveTo(p.x, p.y); } ctx.stroke(); };
        if (g > .02) { ctx.lineWidth = 6; ctx.strokeStyle = `rgba(${colour},${.09 * g})`; path(); }
        ctx.lineWidth = .8 + g; ctx.strokeStyle = `rgba(${colour},${base + .7 * g * f.weight})`; path();
        // La pointe brille pendant la pousse, puis se pose sur le lieu.
        if (grown < 1) { const p = f.points[n]!; ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 7); ctx.fillStyle = `rgba(${colour},.8)`; ctx.fill(); }
      }
      dots.forEach((_, i) => { const g = glow[i]!; if (g < .02) return; const p = fibres.find((f) => f.place === i)?.points.at(-1); if (!p) return; const r = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 22); r.addColorStop(0, `rgba(255,244,220,${.6 * g})`); r.addColorStop(1, "rgba(255,244,220,0)"); ctx.fillStyle = r; ctx.fillRect(p.x - 22, p.y - 22, 44, 44); });
      if (moving && visible && !still) frame = requestAnimationFrame(draw); else last = 0;
    };
    const ask = () => { if (visible) frame ||= requestAnimationFrame(draw); };
    const motionChanged = () => { still=media.matches; energy=still?0:1; ask(); };
    media.addEventListener("change",motionChanged);
    wake.current = ask;
    const stir = (e: PointerEvent) => { if (still || e.pointerType === "touch") return; energy = Math.min(1, energy + .05); ask(); };
    const size = new ResizeObserver(() => { measure(); ask(); }); size.observe(box);
    const seen = new IntersectionObserver(([e]) => { visible = !!e?.isIntersecting; if (visible) ask(); }); seen.observe(box);
    box.addEventListener("pointermove", stir);
    return () => { size.disconnect(); seen.disconnect(); cancelAnimationFrame(frame); media.removeEventListener("change",motionChanged); box.removeEventListener("pointermove", stir); wake.current = () => {}; };
  }, [dots]);

  return (
    <section aria-labelledby="titre-page" className="px-2 sm:px-4">
      <div ref={panel} className="relative isolate mx-auto max-w-[96rem] rounded-[1.75rem] bg-deep text-surface md:rounded-[2.25rem]">
        <div className="mx-auto grid max-w-[84rem] items-center gap-8 px-5 pb-6 pt-8 sm:px-10 sm:pt-16 lg:min-h-[min(50rem,calc(100svh-7rem))] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:gap-14 lg:py-10">
          <div className="grid min-w-0 gap-5 sm:gap-6">
            <h1 id="titre-page" className="accueil-titre">Votre VTC,<br />région par région.</h1>
            <p className="max-w-[34rem] text-lg leading-relaxed text-mist sm:text-xl">{lead}</p>
            <div className="relative z-20 grid max-w-xl gap-3">
              {(orders || regions.some(r => r.drivers > 0)) && <Link href="/reserver" className="relais-action relative inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-mint px-10 text-lg font-semibold text-ink hover:bg-sand"><Icon name="route" className="size-6"/>Voir mon prix<Chevron className="absolute right-5"/></Link>}
              <nav aria-label="Préparer un transfert" className="grid min-w-0 grid-cols-3 gap-2">
                {TRANSFER_LINKS.map((service)=><Link key={service.href} href={service.href} className="relais-visual-link relais-action flex min-h-[5rem] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border border-mist/25 bg-white/[0.045] px-1.5 py-2 text-center text-xs font-medium text-sand hover:border-mist/60 hover:bg-white/10 sm:flex-row sm:justify-start sm:gap-2.5 sm:px-3 sm:text-sm">
                  <IconBadge name={service.icon} tone="deep" size="sm"/><span className="min-w-0 break-words">{service.label}</span>
                </Link>)}
              </nav>
              <p className="text-sm font-medium text-mist">Ou trouvez un lieu desservi</p>
              <div ref={search} className="relative w-full"><PlaceSearch onFound={onFound} /></div>
            </div>
          </div>
          <div aria-hidden="true" className="grid gap-3">
            <svg ref={map} focusable="false" viewBox={`20 0 ${MAP_SIZE.width - 20} ${MAP_SIZE.height}`} className="mx-auto max-h-[74svh] w-full">
              {regions.map((r) => (
                <path key={r.code} d={SHAPES[r.code]!.d} data-on={on?.code === r.code || undefined} data-open={r.drivers > 0 || undefined} className="carte-region"
                  onPointerEnter={() => setOn(r)} onPointerLeave={() => setOn(null)} onClick={() => router.push(r.href)} />
              ))}
              {dots.map((d) => <circle key={d.slug} cx={d.x} cy={d.y} r={d.kind === "aeroport" ? 10 : 5.5} data-kind={d.kind} data-lit={lit.has(d.slug) || undefined} className="carte-lieu" />)}
            </svg>
            <p className="min-h-6 text-center text-sm text-mist">
              {on ? <><span className="font-medium text-surface">{on.name}</span> : {plural(on.airports, "aéroport")}, {plural(on.stations, "gare")}{on.drivers > 0 && `, ${plural(on.drivers, "chauffeur")}`}</>
                : <><span className="carte-legende bg-accent" />aéroports<span className="carte-legende ml-5 bg-mint" />gares</>}
            </p>
          </div>
        </div>
        <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full" />
      </div>
    </section>
  );
}
