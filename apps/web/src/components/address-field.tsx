"use client";

import { useEffect, useId, useRef, useState } from "react";

import { isGoogleSuggestion, type Point, type Suggestion, type Place } from "@/lib/address-search";
export type { Place };

/** Champ d'adresse avec suggestions (service public de géocodage, via /api/adresses). */
export function AddressField({
  label,
  value,
  onSelect,
  initialText,
  warning,
  deferInitialSearch = false,
}: {
  label: string;
  value: Place | null;
  onSelect: (p: Place | null) => void;
  /** Texte pré-rempli (demande collée) à confirmer en choisissant une suggestion. */
  initialText?: string;
  /** Bordure ambre et mention « À vérifier ». */
  warning?: boolean;
  /** Ne rechercher un texte repris de l’historique qu’après interaction. */
  deferInitialSearch?: boolean;
}) {
  const id = useId();
  const [text, setText] = useState(value?.label ?? initialText ?? "");
  const [searchReady,setSearchReady]=useState(!deferInitialSearch);
  const [places, setPlaces] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const session = useRef<string | null>(null);
  const selection = useRef(0);
  const [origin, setOrigin] = useState<Point | null>(null);
  const [locationStatus, setLocationStatus] = useState("");
  const [ignOnly, setIgnOnly] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [locationBusy, setLocationBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; ctrl.current?.abort(); }; }, []);
  function nearMe() {
    if (!navigator.geolocation) { setLocationStatus("Position indisponible. Vous pouvez rechercher une adresse normalement."); return; }
    setLocationBusy(true);
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(!mounted.current)return;
      setOrigin({lat:Math.round(coords.latitude*1000)/1000,lon:Math.round(coords.longitude*1000)/1000});
      setLocationBusy(false);setLocationStatus("Adresses proches en priorité");
    },()=>{if(!mounted.current)return;setLocationBusy(false);setLocationStatus("Position non disponible. La recherche reste possible.");}, {enableHighAccuracy:false,timeout:8000,maximumAge:60000});
  }

  useEffect(() => {
    if (!searchReady || (value && value.label === text)) return;
    const q = text.trim();
    if (q.length < 3) {
      setPlaces([]);
      setError(null);
      return;
    }
    const request = new AbortController();
    ctrl.current?.abort(); ctrl.current=request;
    const t = setTimeout(async () => {
      try {
        session.current ??= crypto.randomUUID();
        const res = await fetch("/api/adresses", { method:"POST", headers:{"Content-Type":"application/json"}, cache:"no-store", body:JSON.stringify({q, ...(origin?{origin}:{}), sessionToken:session.current,ignOnly}), signal:request.signal });
        const data = (await res.json()) as { places: Suggestion[]; erreur?: string };
        if(request.signal.aborted)return;
        setPlaces(data.places ?? []);
        setError(data.erreur ?? null);
        setOpen(true);
        setActive(-1);
      } catch (e) {
        if (!request.signal.aborted && (e as Error).name !== "AbortError") setError("Recherche indisponible");
      }
    }, 350);
    return () => { clearTimeout(t); request.abort(); };
  }, [text, value, origin, ignOnly, searchReady]);

  async function choose(p: Suggestion) {
    if(resolving)return;
    ctrl.current?.abort();setOpen(false);setError(null);
    if (!isGoogleSuggestion(p)) {
      const {label,lat,lon,kind}=p;setText(label);setPlaces([]);session.current=null;onSelect({label,lat,lon,kind});return;
    }
    const attempt=++selection.current, token=session.current;
    setResolving(true);
    try {
      const res=await fetch("/api/adresses",{method:"PUT",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify({placeId:p.placeId,sessionToken:token})});
      const data=await res.json() as {place?:Place;erreur?:string};
      if(!mounted.current||selection.current!==attempt)return;
      if(!res.ok||!data.place)throw Error();
      session.current=null;setPlaces([]);setText(data.place.label);onSelect(data.place);
    } catch { if(mounted.current&&selection.current===attempt){session.current=null;setIgnOnly(true);setError("Lieu indisponible. Recherche de secours en cours.");} }
    finally {if(mounted.current&&selection.current===attempt)setResolving(false);}
  }

  return (
    <div className="relative min-w-0">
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
          selection.current++; setResolving(false); setPlaces([]); setOpen(false);
          if(e.target.value.trim().length<3)session.current=null;
          setSearchReady(true);
          setText(e.target.value);
          if (value) onSelect(null);
        }}
        onFocus={() => {setSearchReady(true);if(places.length)setOpen(true);}}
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
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        {!origin ? <button type="button" disabled={locationBusy||resolving} onClick={nearMe} className="min-h-11 text-xs font-semibold text-brand hover:underline disabled:opacity-60">{locationBusy?"Localisation…":"Privilégier les adresses proches de moi"}</button> : <button type="button" onClick={()=>{setOrigin(null);setLocationStatus("");}} className="min-h-11 text-xs font-semibold text-brand hover:underline">Désactiver la proximité</button>}
        {locationStatus && <span role="status" className="text-xs text-muted">{locationStatus}</span>}
        {resolving && <span role="status" className="text-xs text-muted">Vérification du lieu…</span>}
      </div>
      {error && <p id={`${id}-erreur`} role="status" className="mt-1 rounded-lg bg-accent-soft px-2 py-1 text-sm text-ink">{error}</p>}
      {open && places.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-line bg-raised shadow-lg"
        >
          {places.map((p, i) => (
            <li
              key={isGoogleSuggestion(p)?p.placeId:p.label}
              id={`${id}-option-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              className={`cursor-pointer px-4 py-3 text-[15px] ${i === active ? "bg-brand-soft" : "hover:bg-sunken"}`}
            >
              <span>{p.label}</span>
              {p.distanceMeters!==undefined && <span className="ml-2 text-xs text-muted">{p.distanceMeters<1000?`${p.distanceMeters} m`:`${(p.distanceMeters/1000).toFixed(1).replace(".",",")} km`} à vol d’oiseau</span>}
            </li>
          ))}
          {places.some(isGoogleSuggestion) && <li role="presentation" className="border-t border-line px-4 py-2 text-right text-xs font-medium text-muted">Google Maps</li>}
        </ul>
      )}
    </div>
  );
}
