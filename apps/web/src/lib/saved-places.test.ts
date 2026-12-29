import { describe, expect, it } from "vitest";
import { choose, hear, newDialog, stepOf, type Dialog } from "@/lib/voice/dialog";
import { cleanName, markSaved, savedFor, unmark, type SavedPlace } from "./saved-places";

const NOW = new Date("2026-12-28T19:00:00Z"); // 20 h à Paris
const one = (id: string, kind: SavedPlace["kind"], name: string, label: string): SavedPlace => ({ id, kind, name, label, lon: -1.6, lat: 47.2 });
const SAVED = [one("1", "home", "Domicile", "8 rue Exemple, 44700 Orvault"), one("2", "work", "Travail", "2 place Exemple, 44000 Nantes"), one("3", "other", "Maman", "5 rue Exemple, 44120 Vertou"), one("4", "other", "Salle de sport", "1 rue Exemple, 44400 Rezé")];
const [HOME, WORK, MUM, GYM] = SAVED.map((s) => s.label);
const say = (text: string, saved = SAVED) => hear(newDialog(saved), text, NOW);
const from = (d: Dialog) => d.from?.label ?? (d.heard.from || null), to = (d: Dialog) => d.to?.label ?? (d.heard.to || null);

describe("adresses enregistrées dans une phrase", () => {
  it.each([
    ["Demain à 8h de chez moi à la gare de Nantes", HOME, "Gare de Nantes"],
    ["demain 8h de chez moi à la gare de nantes", HOME, "Gare de nantes"],
    ["je pars de chez moi demain à 8 heures pour l'aéroport de Nantes", HOME, "Aéroport de Nantes"],
    ["emmenez-moi chez moi ce soir à 22h depuis la gare de Nantes", "Gare de Nantes", HOME],
    ["je voudrais rentrer à la maison demain à 18h depuis la gare de Nantes", "Gare de Nantes", HOME],
    ["de mon domicile à mon travail lundi à 9h", HOME, WORK],
    ["de la maison au bureau lundi à 9h", HOME, WORK],
    ["du travail à la maison vendredi à 18h", WORK, HOME],
    ["venez me chercher chez maman demain à 10h pour aller à la salle de sport", MUM, GYM],
    ["de chez Maman à La Baule demain à 10h", MUM, "La Baule"],
    ["de la gare de Nantes à chez moi demain à 23h", "Gare de Nantes", HOME],
  ])("%s", (text, a, b) => {
    const d = say(text);
    expect([from(d), to(d)]).toEqual([a, b]);
    expect(d.pickupAt).not.toBe("");
  });
  it("une réponse courte suffit", () => {
    let d = say("demain à 8h pour la gare de Nantes");
    d = choose(d, "to", { label: "Gare de Nantes", lon: -1.54, lat: 47.21, kind: "poi" });
    expect(stepOf(d)).toEqual({ kind: "ask", slot: "from" });
    expect(hear(d, "chez moi", NOW).from?.label).toBe(HOME);
    expect(hear(d, "la maison", NOW).from?.label).toBe(HOME);
    expect(hear(d, "de chez maman", NOW).from?.label).toBe(MUM);
  });
  it("ne confond pas avec un autre lieu", () => {
    for (const t of ["de la maison de retraite d'Orvault à la gare de Nantes demain 8h", "du bureau de poste de Rezé à la gare de Nantes demain 8h"]) expect([say(t).from, say(t).to]).toEqual([null, null]);
    expect(markSaved("de la maisonnette à Mamanville", SAVED)).toBe("de la maisonnette à Mamanville");
    expect(markSaved("chez moi, 12 rue Exemple à Nantes", SAVED)).toBe("chez moi, 12 rue Exemple à Nantes");
    expect(markSaved("la maison", [])).toBe("la maison");
  });
  it("sans adresse enregistrée : la question dit quoi répondre, et la phrase reste", () => {
    const d = say("demain à 8h de chez moi à la gare de Nantes", []);
    expect(d).toMatchObject({ from: null, heard: { from: "", to: "Gare de Nantes" }, pickupAt: "2026-12-29T08:00", error: "Je ne connais pas encore votre adresse. Donnez la rue et la ville.", missed: "demain à 8h de chez moi à la gare de Nantes" });
    expect(say("de la gare de Nantes à mon bureau demain à 9h", []).error).toContain("votre travail");
  });
  it("aucun repère ne reste visible", () => {
    expect(unmark("Rue Kerlieua", SAVED)).toEqual({ text: `Rue ${HOME}` });
    expect(unmark("Gare de Nantes", SAVED)).toEqual({ text: "Gare de Nantes" });
    for (const t of ["chez moi", "de chez moi", "chez moi chez maman", "au travail demain", "mon bureau, chez moi, chez maman", "deux personnes chez moi"]) for (const s of [SAVED, []]) {
      const d = say(t, s);
      expect(JSON.stringify([d.heard, d.missed, d.from, d.to, d.error])).not.toMatch(/Kerlieu/i);
    }
  });
});

describe("champ d'adresse", () => {
  it("toutes les adresses si le champ est vide, puis celles qui commencent pareil", () => {
    const names = (t: string) => savedFor(t, SAVED).map((s) => s.name);
    expect(names("")).toHaveLength(4);
    expect(names("mai")).toEqual(["Domicile"]);
    expect(names("chez mam")).toEqual(["Maman"]);
    expect(names("sport")).toEqual(["Salle de sport"]);
    expect(names("bure")).toEqual(["Travail"]);
    expect(names("12 rue")).toEqual([]);
  });
  it("nom refusé s'il se confond avec un jour, une heure ou un lieu", () => {
    expect(cleanName("  Salle   de sport ")).toBe("Salle de sport");
    for (const bad of ["", "A", "12", "Demain", "Gare", "Travail", "deux personnes", "x".repeat(31), null, 4]) expect(cleanName(bad)).toBeNull();
  });
});
