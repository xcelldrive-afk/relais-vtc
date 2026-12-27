import { readRideText } from "@relais/shared";
import { expect, it } from "vitest";
import { tripMessage } from "./describe-trip";

const NOW = new Date("2026-12-26T11:30:00Z");
const said = (t: string) => tripMessage(readRideText(t, NOW));

it("dit ce qui manque et rappelle de choisir les adresses", () => {
  expect(said("Un taxi demain pour l'aéroport de Nantes")).toBe("Touchez chaque adresse pour choisir la bonne dans la liste. Il manque le départ et l’heure de prise en charge.");
  expect(said("De Rezé à Clisson demain à 9h")).toContain("Vérifiez aussi la date et l’heure.");
});
it("options et retour : renvoi vers la bonne étape, sans rien promettre", () => {
  const m = said("De Rezé à Clisson demain à 9h avec un enfant de 6 ans, retour à 18h");
  expect(m).toContain("à la dernière étape");
  expect(m).toContain("deuxième demande pour le retour");
});
it("message sans trajet : le formulaire reste la voie normale", () => { expect(said("Bonjour, merci")).toContain("pas reconnu"); });
