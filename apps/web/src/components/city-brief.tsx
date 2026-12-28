import { departmentByCode, cityBySlug, regionOfDepartment } from "@relais/shared";
import { EventList } from "./event-list";
import { cityAirports, cityEvents, cityPopulation, cityStations, kmLabel } from "@/lib/city-view";
import { IATA } from "@/lib/region-content";
import { atPlace } from "@/lib/seo-paths";

/** La ville en chiffres publics : ce qu'un voyageur, un moteur ou un assistant cherche en premier. */
export function CityBrief({ slug }: { slug: string }) {
  const city = cityBySlug(slug)!, d = departmentByCode(city.department)!, stations = cityStations(slug);
  const rows: [string, string][] = [
    ["Département", d.name === city.name ? regionOfDepartment(d.code)!.name : `${d.name} (${d.code}), ${regionOfDepartment(d.code)!.name}`],
    ["Population", `${cityPopulation(slug).toLocaleString("fr-FR")} habitants (INSEE)`],
    [stations.length > 1 ? "Gares principales" : "Gare principale", stations.length ? stations.map((s) => `${s.name}, ${kmLabel(s.km)}`).join(" ; ") : "Aucune à moins de 30 km"],
    ["Aéroports proches", cityAirports(slug).map((h) => `${h.name.replace(/^Aéroport (de l'|de la |d'|du |des |de )?/, "").replace(/^./, (c) => c.toUpperCase())} (${IATA[h.slug]}), ${kmLabel(h.km)}`).join(" ; ")],
  ];
  return (
    <section aria-labelledby="en-bref" className="grid gap-4">
      <h2 id="en-bref" className="text-2xl">{city.name} en bref</h2>
      <table className="w-full border-y border-line text-left"><tbody>
        {rows.map(([k, v]) => <tr key={k} className="border-b border-hairline align-top last:border-b-0 max-sm:grid max-sm:gap-1 max-sm:py-4"><th scope="row" className="font-medium sm:w-2/5 sm:py-4 sm:pr-6">{k}</th><td className="text-muted sm:py-4">{v}</td></tr>)}
      </tbody></table>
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
