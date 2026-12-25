import { expect, it } from "vitest";
import { parseMessage } from "./bridge";
import { startOf } from "./space";

it("premier lancement : on demande ; ensuite, le dernier choix", () => {
  expect(startOf(null, null)).toBeNull();
  expect(startOf("inconnu", null)).toBeNull();
  expect(startOf("admin", null)).toEqual({ space: "admin", path: "/admin" });
  expect(startOf("client", null)).toEqual({ space: "client", path: "/reserver" });
  expect(startOf("chauffeur", null)).toEqual({ space: "chauffeur", path: "/espace" });
});

it("une notification de course ouvre l'espace chauffeur, même après une réservation comme client", () => {
  expect(startOf("client", "/espace/propositions/offre/1")).toEqual({ space: "chauffeur", path: "/espace/propositions/offre/1" });
});

it("changer d'espace : seulement depuis nos pages, sans aucun paramètre", () => {
  const site = "https://relais.example";
  expect(parseMessage('{"type":"space-choose","path":"/x"}', `${site}/passager`, site)).toEqual({ type: "space-choose" });
  expect(parseMessage('{"type":"space-choose"}', "https://autre.example/", site)).toBeNull();
});
