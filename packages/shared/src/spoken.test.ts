import { describe, expect, it } from "vitest";
import { placeWords, readRideText } from "./intake-local";
import { spokenNumber, twoPlaces, writeSpoken } from "./spoken";

const NOW = new Date("2026-12-28T19:00:00Z"); // lundi, 20 h à Paris
/** Départ | arrivée | date et heure | passagers */
const line = (t: string) => { const r = readRideText(`course ${t}`, NOW); return [r.pickupAddress, r.dropoffAddress, r.pickupAt?.replace(/^2026-12-29T/, "demain "), r.passengers].map((v) => v ?? "-").join(" | "); };

describe("heures et nombres dits en lettres", () => {
  it.each([
    ["dix-huit heures trente", "18h30"], ["à neuf heures", "à 9h"], ["vingt et une heures", "21h"], ["8 heures et demie", "8h30"], ["8h et quart", "8h15"],
    ["neuf heures moins le quart", "8h45"], ["sept heures moins vingt", "6h40"], ["midi moins cinq", "11h55"], ["midi trente", "12h30"], ["huit heures cinq", "8h05"], ["14 heures 30", "14h30"],
    ["vers les huit heures précises", "vers 8h"], ["le premier janvier", "le 1 janvier"], ["le trente et un décembre", "le 31 décembre"], ["dans une demi-heure", "dans 30 minutes"], ["douze rue Exemple", "12 rue Exemple"], ["euh, à Rezé", "à Rezé"],
    // Ce qui ne compte pas une heure, une date ou un numéro ne change pas.
    ["3 rue des Deux Ponts", "3 rue des Deux Ponts"], ["à huit heures deux personnes", "à 8h deux personnes"], ["à 8 heures dix personnes", "à 8h dix personnes"], ["Les Sept Vallons", "Les Sept Vallons"], ["une rue", "une rue"],
  ])("%s → %s", (said, written) => expect(writeSpoken(said)).toBe(written));
  it("nombre seul", () => expect(["neuf", "18", "vingt et une", "dix-sept", "douze", "demain"].map(spokenNumber)).toEqual([9, 18, 21, 17, 12, null]));
});

describe("tournures parlées", () => {
  it.each([
    ["départ gare de Nantes arrivée La Baule demain 14h30", "Gare de Nantes | La Baule | demain 14:30 | -"],
    ["je pars de chez moi 8 rue des Lilas à Orvault demain à 6h pour l'aéroport", "8 rue des Lilas à Orvault | Aéroport | demain 06:00 | -"],
    ["venez me chercher au 12 rue de Strasbourg à Nantes demain à 7h et déposez-moi à l'aéroport", "12 rue de Strasbourg à Nantes | Aéroport | demain 07:00 | -"],
    ["venez me chercher au 12 rue de Strasbourg à Nantes demain à 7h", "12 rue de Strasbourg à Nantes | - | demain 07:00 | -"],
    ["mon train arrive à 18h12 à la gare de Nantes je vais à Pornic", "Gare de Nantes | Pornic | demain 18:12 | -"],
    ["rejoindre La Baule depuis Nantes demain à 10h", "Nantes | La Baule | demain 10:00 | -"],
    ["entre Nantes et Vannes demain à dix heures", "Nantes | Vannes | demain 10:00 | -"],
    ["demain à 18h15 trois passagers et quatre valises gare de Nantes à Pornichet", "Gare de Nantes | Pornichet | demain 18:15 | 3"],
    ["du 3 rue des Deux Ponts à Rezé à la gare de Nantes demain à dix heures dix", "3 rue des Deux Ponts à Rezé | Gare de Nantes | demain 10:10 | -"],
    ["après-demain à 10h Nantes Clisson pour trois", "Nantes | Clisson | 2026-12-30T10:00 | 3"],
    ["on est deux adultes et un bébé de Nantes à Pornic demain à 14h", "Nantes | Pornic | demain 14:00 | 3"],
    ["on est deux et un bébé de Nantes à Pornic demain à 14h", "Nantes | Pornic | demain 14:00 | 3"],
    ["on est cinq dont deux enfants de Nantes à Pornic demain à 14h", "Nantes | Pornic | demain 14:00 | 5"],
    ["demain à 7 heures du soir de Nantes à Vannes", "Nantes | Vannes | demain 19:00 | -"],
    ["demain à 8h30 du soir de Nantes à Vannes", "Nantes | Vannes | demain 20:30 | -"],
    ["demain à 5 heures du matin de Nantes à Vannes", "Nantes | Vannes | demain 05:00 | -"],
    ["demain à 3 heures de l'après-midi de Nantes à Vannes", "Nantes | Vannes | demain 15:00 | -"],
    ["il faut être à la gare de Nantes avant 8h demain départ de Vallet", "Vallet | Gare de Nantes | - | -"],
    ["On atterrit à Nantes demain à 16h45 on voudrait aller à Pornichet", "Nantes | Pornichet | demain 16:45 | -"],
    ["mon avion arrive demain à 21h10 à Nantes Atlantique et j'habite à Carquefou", "Nantes Atlantique | Carquefou | demain 21:10 | -"],
    ["j'habite à Carquefou je vais à l'aéroport demain à 9h", "Carquefou | Aéroport | demain 09:00 | -"],
    ["Nantes Angers aller-retour demain à 9h", "Nantes | Angers | demain 09:00 | -"],
    ["des Sorinières à Nantes demain à 9h", "Sorinières | Nantes | demain 09:00 | -"],
    // Tout en minuscules, comme certains téléphones.
    ["de nantes à la baule demain à 14h30", "Nantes | La baule | demain 14:30 | -"],
    ["nantes la baule demain à 9h", "Nantes | La baule | demain 09:00 | -"],
    ["j'ai besoin de partir de vertou à six heures demain matin pour l'aéroport", "Vertou | Aéroport | demain 06:00 | -"],
    ["bonjour il me faudrait un taxi pour aller à pornic demain à 9h", "- | Pornic | demain 09:00 | -"],
  ])("%s", (said, read) => expect(line(said)).toBe(read));
  it.each([
    ["mardi de la semaine prochaine", "2027-01-05"], ["jeudi en huit", "2027-01-07"], ["mardi prochain", "2027-01-05"], ["mardi", "2026-12-29"], ["vendredi prochain", "2027-01-01"], ["dans trois jours", "2026-12-31"], ["dans quinze jours", "2027-01-11"],
  ])("%s : jamais un jour trop tôt", (day, date) => expect(readRideText(`course de Rezé à Clisson ${day} à 9h`, NOW).pickupAt).toBe(`${date}T09:00`));
});

it("deux lieux à la suite : une ville connue au moins, et rien d'autre", () => {
  expect(["Nantes La Baule", "gare de Nantes Pornic", "Combien ça coûte Nantes Saint-Nazaire", "aéroport Nantes Atlantique La Baule"].map(twoPlaces)).toEqual([["Nantes", "La Baule"], ["Gare de Nantes", "Pornic"], ["Nantes", "Saint-Nazaire"], ["Aéroport Nantes Atlantique", "La Baule"]]);
  for (const t of ["Hôtel Oceania Nantes", "hôtel Oceania Nantes", "12 rue Crébillon Nantes", "place Royale Nantes", "Jean Dupont", "Cordialement Claire Martin", "Nantes Atlantique", "Nantes", "", "je veux un taxi"]) expect(twoPlaces(t), t).toBeNull();
});
it("le lieu d'une réponse, sans sa date ni ses passagers", () => {
  expect(placeWords("au 12 rue Exemple à Nantes demain à neuf heures pour deux personnes", NOW)).toBe("au 12 rue Exemple à Nantes");
  expect(placeWords("après-demain à dix heures", NOW)).toBe("");
});
