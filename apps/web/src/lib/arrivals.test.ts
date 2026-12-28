import { expect, it } from "vitest";
import { MAX_ARRIVALS, parseArrivals, placesOf, splitTable, TEMPLATE } from "./arrivals";

const NOW = new Date("2026-12-28T19:00:00Z");
const HEAD = "Date\tHeure\tDépart\tArrivée\tNom\tTéléphone\tPax\tBagages\tVol\tRemarque";
const line = "05/01/2027\t14h30\tAéroport de Nantes\tHôtel Fictif, Nantes\tMme Exemple\t06 00 00 00 11\t2\t3\tAF 1234\tpancarte";

it("collage depuis un tableur : colonnes reconnues, valeurs prêtes à envoyer", () => {
  expect(parseArrivals(`${HEAD}\n${line}`, NOW)).toEqual({ error: "", rows: [{ line: 2, pickupAt: "2027-01-05T14:30", from: "Aéroport de Nantes", to: "Hôtel Fictif, Nantes", name: "Mme Exemple", phone: "+33600000011", email: "", passengers: 2, luggage: 3, message: "Vol ou train : AF 1234 · pancarte", errors: [] }] });
});
it("fichier CSV : point-virgule, guillemets, date ISO, date et heure ensemble", () => {
  expect(splitTable('a;b\n"x;1";"dit ""oui"""\n\n')).toEqual([["a", "b"], ["x;1", 'dit "oui"']]);
  const r = parseArrivals('\ufeffDate et heure;Destination;Prise en charge;Client;Mobile\r\n2027-01-05 09:05:00;"Hôtel Fictif; Rezé";Gare de Nantes;M. Test;+33600000012\r\n', NOW);
  expect(r.rows[0]).toMatchObject({ pickupAt: "2027-01-05T09:05", to: "Hôtel Fictif; Rezé", from: "Gare de Nantes", passengers: 1, luggage: 0, errors: [] });
});
it("sans année : la prochaine date ; date impossible, passée ou trop proche refusée", () => {
  const at = (d: string, h = "10:00") => parseArrivals(`Date;Heure;Départ;Arrivée;Nom;Tél\n${d};${h};Gare;Hôtel;Test;0600000011`, NOW).rows[0]!;
  expect(at("02/01").pickupAt).toBe("2027-01-02T10:00");
  expect(at("mardi 29/12").pickupAt).toBe("2026-12-29T10:00");
  expect(at("31/02/2027").errors).toEqual(["date illisible"]);
  expect(at("28/12/2026", "20h30").errors[0]).toContain("moins d’une heure");
  expect(at("05/01/2027", "bientôt").errors).toEqual(["heure illisible"]);
});
it("chaque ligne dit ce qui ne va pas, et les doublons sont arrêtés", () => {
  const r = parseArrivals(`${HEAD}\n${line}\n${line}\n05/01/2027\t15h\tX\tHôtel\t\t12\t9\t\t\t`, NOW).rows;
  expect(r[1]!.errors).toEqual(["identique à la ligne 2"]);
  expect(r[2]!.errors).toEqual(["passagers : entre 1 et 8", "nom manquant", "téléphone illisible", "départ manquant"]);
});
it("colonne absente ou tableau trop long : expliqué, rien n'est lu", () => {
  expect(parseArrivals("Date;Nom\n05/01/2027;Test", NOW).error).toBe("Il manque les colonnes : Heure, Départ, Arrivée, Téléphone. La première ligne doit porter les titres.");
  expect(parseArrivals([HEAD, ...Array(MAX_ARRIVALS + 1).fill(line)].join("\n"), NOW).error).toContain("30 arrivées au plus");
  expect(parseArrivals("", NOW).error).toContain("ligne de titres");
  expect(parseArrivals(TEMPLATE + "05/01/2027;14:30;Gare;Hôtel;Test;0600000011;;;;;", NOW).rows[0]!.errors).toEqual([]);
});
it("un lieu répété se vérifie une seule fois", () => {
  const r = parseArrivals(`${HEAD}\n${line}\n${line.replace("06 00 00 00 11", "0600000012").replace("Aéroport", "aeroport")}`, NOW).rows;
  expect(placesOf(r).map((p) => [p.text, p.count])).toEqual([["Aéroport de Nantes", 2], ["Hôtel Fictif, Nantes", 2]]);
});
