import { describe, expect, it } from "vitest";
import { choose, hear, newDialog, placeIn, promptOf, receive, reopen, stepOf, type Dialog } from "./dialog";

const NOW = new Date("2026-12-28T19:00:00Z"); // 20 h à Paris
const place = (label: string) => ({ label, lon: -1.55, lat: 47.2, kind: "poi" as const });
const said = (d: Dialog, ...texts: string[]) => texts.reduce((s, t) => hear(s, t, NOW), d);
const start = (t: string) => said(newDialog(), t);
/** Répond à la recherche d'adresses par un seul résultat, choisi. */
const found = (d: Dialog): Dialog => { const s = stepOf(d); return s.kind === "search" ? found(choose(d, s.side, place(s.query))) : d; };

describe("réserver en parlant", () => {
  it("une phrase complète : deux adresses à choisir, puis le récapitulatif", () => {
    let d = start("Je voudrais aller de la gare de Nantes à La Baule demain à 14 heures 30, on est deux personnes et trois valises");
    expect(stepOf(d)).toEqual({ kind: "search", side: "from", query: "Gare de Nantes" });
    d = receive(d, "from", [place("Gare de Nantes"), place("Gare maritime, Nantes")]);
    expect(stepOf(d)).toMatchObject({ kind: "choose", side: "from" });
    d = found(said(d, "la première"));
    expect(d).toMatchObject({ from: { label: "Gare de Nantes" }, to: { label: "La Baule" }, pickupAt: "2026-12-29T14:30", passengers: 2, luggage: 3 });
    expect(stepOf(d).kind).toBe("recap");
    expect(promptOf(d).say).toBe("De Gare de Nantes, à La Baule, mardi 29 décembre à 14 heures 30, 2 passagers. Vérifiez à l’écran, puis touchez Voir le prix.");
  });
  it("départ écrit sans « de » : les deux lieux sont gardés", () => {
    expect(start("gare de Nantes à La Baule demain 9h pour 2 personnes")).toMatchObject({ heard: { from: "Gare de Nantes", to: "La Baule" }, pickupAt: "2026-12-29T09:00", passengers: 2 });
    // Lecture incertaine : le départ est demandé, jamais deviné.
    expect(stepOf(start("demain 14h30, Rezé vers Clisson"))).toEqual({ kind: "ask", slot: "from" });
  });
  it("demande seulement ce qui manque, une question à la fois", () => {
    let d = found(start("il me faut un taxi pour La Baule"));
    expect(promptOf(d).title).toBe("D’où partez-vous ?");
    d = found(said(d, "de la gare de Nantes"));
    expect(d.from!.label).toBe("Gare de Nantes");
    expect(promptOf(d).title).toBe("Quel jour et à quelle heure ?");
    d = said(d, "demain");
    expect(promptOf(d).title).toBe("À quelle heure ?");
    d = said(d, "à 8 heures");
    expect(d.pickupAt).toBe("2026-12-29T08:00");
    expect(stepOf(d)).toEqual({ kind: "ask", slot: "passengers" });
    expect(stepOf(said(d, "on sera trois")).kind).toBe("recap");
    expect(said(d, "juste moi").passengers).toBe(1);
  });
  it("une réponse peut en dire plus que la question", () => {
    const d = found(said(found(start("un chauffeur depuis Rezé")), "à La Baule demain à 9h"));
    expect(d).toMatchObject({ to: { label: "La Baule" }, pickupAt: "2026-12-29T09:00" });
  });
  it("adresses : rang dit en entier, refus, ou nouvelle adresse", () => {
    const d = receive(start("de Rezé à Clisson demain à 9h"), "from", [place("A"), place("B"), place("C"), place("D")]);
    expect(stepOf(d)).toMatchObject({ places: [{ label: "A" }, { label: "B" }, { label: "C" }] });
    expect(said(d, "la deuxième").from!.label).toBe("B");
    expect(said(d, "oui").from).toBeNull(); // plusieurs choix : « oui » ne désigne rien
    expect(stepOf(said(d, "aucune"))).toEqual({ kind: "ask", slot: "from" });
    expect(stepOf(said(d, "12 rue des Deux Ponts à Rezé"))).toMatchObject({ kind: "search", query: "12 rue des Deux Ponts à Rezé" });
    expect(said(receive(start("de Rezé à Clisson"), "from", [place("Rezé")]), "oui").from!.label).toBe("Rezé");
  });
  it("adresse introuvable ou service en panne : dit pourquoi et redemande", () => {
    const d = receive(start("de Rezé à Clisson"), "from", []);
    expect(d.error).toContain("Je ne trouve pas « Rezé »");
    expect(stepOf(d)).toEqual({ kind: "ask", slot: "from" });
    expect(receive(start("de Rezé à Clisson"), "from", null).error).toContain("ne répond pas");
  });
  it("trop tôt, trop de monde, pas compris : jamais de valeur inventée", () => {
    const ready = found(start("de Rezé à Clisson"));
    expect(said(ready, "ce soir à 20h30")).toMatchObject({ pickupAt: "", error: "Il faut réserver au moins une heure à l’avance." });
    expect(said(ready, "bientôt").error).toContain("l’heure");
    const people = said(ready, "demain à 9h");
    expect(said(people, "douze").passengers).toBeNull();
    expect(said(people, "12")).toMatchObject({ passengers: null, error: expect.stringContaining("8 passagers") });
    expect(start("bonjour, merci")).toMatchObject({ started: false, error: expect.stringContaining("pas reconnu") });
  });
  it("récapitulatif : se corrige à la voix, ne se valide pas à la voix", () => {
    const d = found(start("de Rezé à Clisson demain à 9h pour deux personnes, retour à 18h, avec un siège bébé"));
    expect(stepOf(d).kind).toBe("recap");
    expect(d).toMatchObject({ options: true, back: true });
    expect(said(d, "oui c'est bon")).toEqual({ ...d, error: "" });
    expect(stepOf(said(d, "changer l'heure"))).toEqual({ kind: "ask", slot: "when" });
    expect(reopen(d, "to")).toMatchObject({ to: null, from: { label: "Rezé" } });
  });
  it("lieu d'une réponse courte, sans les mots autour", () => {
    expect(["de la gare de Nantes.", "je pars de l'aéroport", "euh, à La Baule", "au 12 rue Exemple à Nantes", "chez Paul, Nantes", "Des Sorinières"].map(placeIn)).toEqual(["Gare de Nantes", "Aéroport", "La Baule", "12 rue Exemple à Nantes", "Paul, Nantes", "Sorinières"]);
  });
});
