import { describe, expect, it } from "vitest";
import { readRideText } from "./intake-local";

// Samedi 26 décembre 2026, 12:30 à Paris. Messages fictifs.
const NOW = new Date("2026-12-26T11:30:00Z");
const read = (t: string) => readRideText(t, NOW);

describe("messages courants", () => {
  const cases: [string, Record<string, unknown>][] = [
    ["Bonjour, je voudrais réserver un chauffeur demain à 14h30 de la gare de Nantes à l'aéroport Nantes Atlantique pour 2 personnes avec 3 valises. Merci, 06 12 34 56 78",
      { pickupAt: "2026-12-27T14:30", pickupAddress: "Gare de Nantes", dropoffAddress: "Aéroport Nantes Atlantique", passengers: 2, luggage: 3, clientPhone: "+33612345678" }],
    ["Bonsoir, pouvez-vous venir me chercher au 12 rue Crébillon, 44000 Nantes lundi à 8h pour aller à La Baule ? Nous sommes 4.",
      { pickupAt: "2026-12-28T08:00", pickupAddress: "12 rue Crébillon, 44000 Nantes", dropoffAddress: "La Baule", passengers: 4 }],
    ["Départ : 5 quai de la Fosse, Nantes\nArrivée : Aéroport de Nantes\nDate : 03/01/2027 à 5h45\nVol AF 7731\n2 adultes et 1 enfant de 4 ans",
      { pickupAt: "2027-01-03T05:45", pickupAddress: "5 quai de la Fosse, Nantes", dropoffAddress: "Aéroport de Nantes", passengers: 3, flightNumber: "AF 7731", optionChoices: [["child_seat", "booster"]] }],
    ["Gare de Nantes -> Pornic le 30 décembre à 18h, 1 personne",
      { pickupAt: "2026-12-30T18:00", pickupAddress: "Gare de Nantes", dropoffAddress: "Pornic", passengers: 1 }],
    ["Besoin d'un taxi ce soir à 8h depuis l'hôtel de France vers le Zénith, on est deux",
      { pickupAt: "2026-12-26T20:00", pickupAddress: "Hôtel de France", dropoffAddress: "Zénith", passengers: 2 }],
    ["Bonjour, mon avion atterrit à 22h15 vendredi, vol EZY 4321. Pouvez-vous me récupérer à l'aéroport et me déposer à Saint-Nazaire ? Avec une pancarte svp.\nClaire Exemple",
      { pickupAt: "2027-01-01T22:15", pickupAddress: "Aéroport", dropoffAddress: "Saint-Nazaire", options: { welcome_sign: 1 }, clientName: "Claire Exemple" }],
    ["Une course dans 2 heures de Rezé à Clisson svp", { pickupAt: "2026-12-26T14:30", pickupAddress: "Rezé", dropoffAddress: "Clisson" }],
    ["Transfert pour l'aéroport de Nantes demain matin à 6h, départ de Vertou, 6 passagers et 7 bagages",
      { pickupAt: "2026-12-27T06:00", pickupAddress: "Vertou", dropoffAddress: "Aéroport de Nantes", passengers: 6, luggage: 7, vehicleCategory: "van" }],
    ["Slt t dispo demain 7h pr aller a l'aeroport de nantes depuis st herblain ? on est 3 avec 2 valises",
      { pickupAt: "2026-12-27T07:00", pickupAddress: "St herblain", dropoffAddress: "Aeroport de nantes", passengers: 3, luggage: 2 }],
    ["bonjour je cherche un vtc pour samedi 9 janvier départ 4h30 du matin de chez moi 8 allée des Tilleuls 44115 Basse-Goulaine jusqu'à l'aéroport de Nantes merci",
      { pickupAt: "2027-01-09T04:30", pickupAddress: "8 allée des Tilleuls 44115 Basse-Goulaine", dropoffAddress: "Aéroport de Nantes" }],
    ["RDV lundi 14h gare sud Nantes, direction Guérande, 4 pax, 5 bagages, tel 07.11.22.33.44",
      { pickupAt: "2026-12-28T14:00", pickupAddress: "Gare sud Nantes", dropoffAddress: "Guérande", passengers: 4, luggage: 5, clientPhone: "+33711223344" }],
    ["Nom : Hugo Modèle\nTéléphone : +33 6 12 34 56 78\nPrise en charge : Gare de Nantes, accès nord\nDestination : 22 avenue de la Mer, 44500 La Baule-Escoublac\nLe 02/01 à 16:20\nTrain 8953",
      { pickupAt: "2027-01-02T16:20", pickupAddress: "Gare de Nantes, accès nord", dropoffAddress: "22 avenue de la Mer, 44500 La Baule-Escoublac", trainNumber: "8953", clientName: "Hugo Modèle", clientPhone: "+33612345678" }],
    ["Transfert aéroport Nantes / La Baule demain 12h, 3 personnes 3 valises", { pickupAt: "2026-12-27T12:00", pickupAddress: "Aéroport Nantes", dropoffAddress: "La Baule", passengers: 3 }],
    ["Prenez moi demain matin 6 heures 15 au 45 boulevard Guist'hau et emmenez moi a la gare", { pickupAt: "2026-12-27T06:15", pickupAddress: "45 boulevard Guist'hau", dropoffAddress: "Gare" }],
    ["2 adultes, 2 enfants (3 et 6 ans) à l'aéroport de Nantes le 28 à 13h40 vers Vannes", { pickupAt: "2026-12-28T13:40", pickupAddress: "Aéroport de Nantes", dropoffAddress: "Vannes", passengers: 4, options: { child_seat: 1, booster: 1 } }],
  ];
  it.each(cases)("%s", (message, expected) => { expect(read(message)).toMatchObject({ isRideRequest: true, ...expected }); });
});

it("lieux, date et heure restent toujours à vérifier", () => {
  expect(read("De Rezé à Clisson demain à 9h").uncertain).toEqual(expect.arrayContaining(["pickupAt", "pickupAddress", "dropoffAddress"]));
});

it("l'heure du décollage n'est jamais prise pour celle du rendez-vous", () => {
  const d = read("Bonjour, mon vol décolle à 10h demain, il me faut un chauffeur de Rezé à l'aéroport");
  expect(d.pickupAt).toBeNull();
  expect(d.notes).toBe("Date lue : 27/12, heure de prise en charge à demander. Départ du vol ou du train à 10:00.");
});

it("l'heure d'arrivée voulue n'est jamais prise pour celle du départ", () => {
  const d = read("Bonjour, je dois être à l'aéroport à 11h dimanche, je pars de Carquefou");
  expect(d).toMatchObject({ pickupAt: null, pickupAddress: "Carquefou", dropoffAddress: "Aéroport" });
  expect(d.notes).toContain("Le client veut être arrivé à 11:00.");
});

it("nom écrit seul avant le numéro : repris ; un mot courant : non", () => {
  expect(read("De Rezé à Clisson demain à 9h. Claire 06 12 34 56 78").clientName).toBe("Claire");
  for (const w of ["Merci", "Tel", "Téléphone :", "Mon numéro", "Contact"]) expect(read(`De Rezé à Clisson demain à 9h. ${w} 06 12 34 56 78`).clientName, w).toBeNull();
});

it("aller et retour : seul l'aller est rempli, le retour est signalé", () => {
  const d = read("Course le 31 décembre à 19h30 du 14 rue de Strasbourg à Pornichet, retour vers 2h du matin depuis Pornic");
  expect(d).toMatchObject({ pickupAt: "2026-12-31T19:30", pickupAddress: "14 rue de Strasbourg", dropoffAddress: "Pornichet", notes: "Un retour est aussi demandé dans le message." });
});

it("une date déjà passée dans l'année est lue pour l'année suivante, une heure passée pour demain", () => {
  expect(read("Course de Rezé à Clisson le 5 janvier à 9h").pickupAt).toBe("2027-01-05T09:00");
  expect(read("Course de Rezé à Clisson à 9h").pickupAt).toBe("2026-12-27T09:00");
});

it("un âge, un prix ou une durée ne devient ni une heure ni un lieu", () => {
  const d = read("De Rezé à Clisson demain à 9h avec un bébé de 8 mois, budget 45 euros, attente pendant 2h");
  expect(d).toMatchObject({ pickupAt: "2026-12-27T09:00", dropoffAddress: "Clisson", options: { baby_seat: 1 } });
});

it("rien sur la santé n'est relevé", () => {
  const d = read("Bonjour, course demain à 9h de Rezé à Clisson, j'ai une dialyse et du diabète");
  expect(JSON.stringify(d)).not.toMatch(/dialyse|diab/i);
});

it("un message sans rapport n'est pas une demande", () => {
  for (const t of ["Merci beaucoup, bonne journée !", "Tu as pensé au pain pour ce soir ?", "ok", "   ", "¦¦¦"]) expect(read(t).isRideRequest, t).toBe(false);
});

it("un très long message est lu sans bloquer", () => {
  const t0 = Date.now();
  read("de la gare à ".repeat(400)); read("1 ".repeat(2000)); read("à ".repeat(2000)); read(" ".repeat(4000)); read("de Nantes ".repeat(400));
  expect(Date.now() - t0).toBeLessThan(1500);
});

describe("retour demandé dans le message", () => {
  it.each([
    ["Gare de Nantes à La Baule demain à 10h, retour dimanche à 18h", { pickupAt: "2026-12-27T10:00", returnAt: "2026-12-27T18:00" }],
    ["Gare de Nantes à La Baule lundi à 10h, retour mercredi à 18h", { pickupAt: "2026-12-28T10:00", returnAt: "2026-12-30T18:00" }],
    ["Course de la gare de Nantes à La Baule lundi à 10h, retour à 18h", { pickupAt: "2026-12-28T10:00", returnAt: "2026-12-28T18:00" }],
    ["Course le 31 décembre à 19h30 de Nantes à Pornichet, retour vers 2h du matin", { pickupAt: "2026-12-31T19:30", returnAt: "2027-01-01T02:00" }],
    ["Aller-retour de la gare de Nantes à La Baule lundi à 10h, 2 personnes", { pickupAt: "2026-12-28T10:00", passengers: 2, returnAt: "" }],
    ["Course de la gare de Nantes à La Baule aller-retour lundi à 10h", { pickupAt: "2026-12-28T10:00", returnAt: "" }],
    ["Course de la gare de Nantes à La Baule aller retour lundi à 10h, retour à 19h", { pickupAt: "2026-12-28T10:00", returnAt: "2026-12-28T19:00" }],
  ] as const)("%s", (text, want) => expect(read(text)).toMatchObject({ pickupAddress: expect.stringMatching(/nantes/i), dropoffAddress: expect.stringMatching(/baule|pornichet/i), ...want }));
  it("trajet simple : aucun retour", () => expect(read("Gare de Nantes à La Baule lundi à 10h")).not.toHaveProperty("returnAt"));
});

describe("groupe", () => {
  it("plus de 8 personnes : le nombre est gardé pour prévoir plusieurs véhicules", () => {
    const d = read("Bonjour, transfert de l'aéroport de Nantes à l'hôtel Mercure La Baule le 12 mars à 14h pour 30 personnes, 25 valises");
    expect(d).toMatchObject({ group: { people: 30, luggage: 25 }, passengers: null, vehicleCategory: "van" }); expect(d.uncertain).toContain("passengers");
    expect(read("de la gare de Nantes à Vertou demain à 9h, 6 personnes")).not.toHaveProperty("group");
  });
});
