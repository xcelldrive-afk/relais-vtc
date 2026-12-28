"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState } from "react";
import type { PlaceItem } from "@/lib/region-content";
import { Icon } from "./icons";

const clean = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Tous les mots tapés, au début d'un mot du lieu. Les débuts de nom passent en premier. */
export function searchPlaces(items: PlaceItem[], query: string, max = 6): PlaceItem[] {
  const words = clean(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return items
    .filter((i) => { const k = i.key.split(" "); return words.every((w) => k.some((x) => x.startsWith(w))); })
    .sort((a, b) => Number(b.key.startsWith(words[0]!)) - Number(a.key.startsWith(words[0]!)))
    .slice(0, max);
}

/** Un seul champ : une région, un aéroport, une gare ou un événement. Sans script, il cherche dans l'annuaire. */
export function PlaceSearch() {
  const [items, setItems] = useState<PlaceItem[] | null>(null), asked = useRef(false);
  const prepare = () => {
    if (asked.current) return;
    asked.current = true;
    void fetch("/lieux.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error("lieux")))).then((l: PlaceItem[]) => setItems(l)).catch(() => { asked.current = false; });
  };
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [cur, setCur] = useState(0);
  const router = useRouter(), id = useId(), box = useRef<HTMLFormElement>(null);
  const found = useMemo(() => searchPlaces(items ?? [], q), [items, q]), shown = open && clean(q).length > 0;
  const go = (i: PlaceItem) => { setOpen(false); router.push(i.href); };
  return (
    <form ref={box} action="/chauffeurs" role="search" className="relative z-20 w-full max-w-xl"
      onSubmit={(e) => { const hit = shown && found[cur]; if (hit) { e.preventDefault(); go(hit); } }}
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="sr-only">Région, aéroport, gare ou événement</label>
      <span className="pointer-events-none absolute inset-y-0 left-5 grid place-items-center text-muted"><Icon name="search" className="size-5" /></span>
      <input id={id} name="q" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" maxLength={60} value={q} placeholder="Région, aéroport ou gare"
        role="combobox" aria-expanded={shown} aria-controls={`${id}-liste`} aria-autocomplete="list" aria-activedescendant={shown && found[cur] ? `${id}-${cur}` : undefined}
        onChange={(e) => { prepare(); setQ(e.target.value); setCur(0); setOpen(true); }} onFocus={() => { prepare(); setOpen(true); }} onPointerEnter={prepare}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (!shown || !found.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
          e.preventDefault(); setCur((c) => (c + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
        }}
        className="epure-champ h-16 w-full rounded-2xl pl-13 pr-16 text-base text-ink outline-none placeholder:text-muted sm:text-lg" />
      <button type="submit" aria-label="Rechercher un lieu" className="relais-action absolute right-2 top-2 grid size-12 place-items-center rounded-xl bg-brand text-brand-ink"><Icon name="search" className="size-5" /></button>
      <div className="epure-panneau absolute inset-x-0 top-[4.5rem] overflow-hidden rounded-3xl p-2 text-left" data-open={shown || undefined} inert={!shown}>
        <ul id={`${id}-liste`} role="listbox" aria-label="Lieux trouvés">
          {found.map((i, n) => (
            <li key={i.href + i.label} id={`${id}-${n}`} role="option" aria-selected={n === cur} onPointerMove={() => setCur(n)} onPointerDown={(e) => e.preventDefault()} onClick={() => go(i)}
              className={`flex min-h-13 cursor-pointer flex-col justify-center rounded-2xl sm:flex-row sm:items-center sm:justify-between sm:gap-4 px-4 py-2 ${n === cur ? "bg-sunken" : ""}`}>
              <span className="min-w-0 font-medium">{i.label}</span><span className="shrink-0 text-sm text-muted">{i.detail}</span>
            </li>
          ))}
        </ul>
        {shown && !found.length && <p className="px-4 py-3 text-muted">{items ? "Aucun lieu trouvé. Essayez une région ou une grande ville." : "Recherche en cours…"}</p>}
      </div>
    </form>
  );
}
