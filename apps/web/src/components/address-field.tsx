"use client";

import { useEffect, useId, useRef, useState } from "react";

export type Place = { label: string; lon: number; lat: number; kind: "address" | "poi" };

/** Champ d'adresse avec suggestions (service public de géocodage, via /api/adresses). */
export function AddressField({
  label,
  value,
  onSelect,
  initialText,
  warning,
}: {
  label: string;
  value: Place | null;
  onSelect: (p: Place | null) => void;
  /** Texte pré-rempli (demande collée) à confirmer en choisissant une suggestion. */
  initialText?: string;
  /** Bordure ambre et mention « À vérifier ». */
  warning?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(value?.label ?? initialText ?? "");
  const [places, setPlaces] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => {
    if (value && value.label === text) return;
    const q = text.trim();
    if (q.length < 3) {
      setPlaces([]);
      setError(null);
      return;
    }
    const t = setTimeout(async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      try {
        const res = await fetch(`/api/adresses?q=${encodeURIComponent(q)}`, { signal: ctrl.current.signal });
        const data = (await res.json()) as { places: Place[]; erreur?: string };
        setPlaces(data.places);
        setError(data.erreur ?? null);
        setOpen(true);
        setActive(-1);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError("Recherche indisponible");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [text, value]);

  function choose(p: Place) {
    setText(p.label);
    setOpen(false);
    onSelect(p);
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-muted">
        {label}
        {warning && <span className="ml-2 rounded-md bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-ink">À vérifier</span>}
      </label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open && places.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && places[active] ? `${id}-option-${active}` : undefined}
        aria-describedby={error ? `${id}-erreur` : undefined}
        autoComplete="off"
        value={text}
        placeholder="Adresse, gare, aéroport…"
        onChange={(e) => {
          setText(e.target.value);
          if (value) onSelect(null);
        }}
        onFocus={() => places.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open || !places.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, places.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            choose(places[active]!);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className={`min-h-12 w-full rounded-xl border bg-raised px-4 text-base outline-none focus:border-brand ${warning ? "border-accent" : "border-line"}`}
      />
      {error && <p id={`${id}-erreur`} role="status" className="mt-1 rounded-lg bg-accent-soft px-2 py-1 text-sm text-ink">{error}</p>}
      {open && places.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-line bg-raised shadow-lg"
        >
          {places.map((p, i) => (
            <li
              key={p.label}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              className={`cursor-pointer px-4 py-3 text-[15px] ${i === active ? "bg-brand-soft" : "hover:bg-sunken"}`}
            >
              {p.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
