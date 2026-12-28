import { departmentByCode, cityBySlug, regionOfDepartment } from "@relais/shared";
import { Icon, type IconName } from "./icons";
import { EventList } from "./event-list";
import { cityAirports, cityEvents, cityPopulation, cityStations, kmLabel } from "@/lib/city-view";
import { IATA } from "@/lib/region-content";
import { atPlace } from "@/lib/seo-paths";

/** La ville en chiffres publics : ce qu'un voyageur, un moteur ou un assistant cherche en premier. */
export function CityBrief({ slug }: { slug: string }) {
  const city = cityBySlug(slug)!, d = departmentByCode(city.department)!, stations = cityStations(slug);
  const rows: [string, string, IconName][] = [
    ["Département", d.name === city.name ? regionOfDepartment(d.code)!.name : `${d.name} (${d.code}), ${regionOfDepartment(d.code)!.name}`, "pin"],
    ["Population", `${cityPopulation(slug).toLocaleString("fr-FR")} habitants (INSEE)`, "clients"],
    [stations.length > 1 ? "Gares principales" : "Gare principale", stations.length ? stations.map((s) => `${s.name}, ${kmLabel(s.km)}`).join(" ; ") : "Aucune à moins de 30 km", "train"],
    ["Aéroports proches", cityAirports(slug).map((h) => `${h.name.replace(/^Aéroport (de l'|de la |d'|du |des |de )?/, "").replace(/^./, (c) => c.toUpperCase())} (${IATA[h.slug]}), ${kmLabel(h.km)}`).join(" ; "), "plane"],
  ];
  return (
    <section aria-labelledby="en-bref" className="grid gap-4">
      <h2 id="en-bref" className="scroll-mt-24 text-2xl">{city.name} en bref</h2>
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([k, v, icon]) => <div key={k} className="min-w-0 rounded-2xl border border-line bg-raised p-5"><dt className="flex items-center gap-2 text-sm font-medium text-muted"><Icon name={icon} className="size-5 shrink-0 text-brand" />{k}</dt><dd className="mt-3 break-words leading-relaxed text-ink">{v}</dd></div>)}
      </dl>
      <p className="text-sm text-muted">Distances à vol d’oiseau depuis le centre.</p>
    </section>
  );
}

export function CityEvents({ slug, today }: { slug: string; today: string }) {
  const events = cityEvents(slug, today);
  return events.length === 0 ? null : (
    <section aria-labelledby="evenements" className="grid gap-4">
      <h2 id="evenements" className="text-2xl">Les rendez-vous {atPlace(cityBySlug(slug)!.name)}</h2>
      <EventList events={events} today={today} />
    </section>
  );
}
