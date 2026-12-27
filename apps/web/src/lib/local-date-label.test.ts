import { expect, it } from "vitest";
import { localDateLabel } from "./local-date-label";

it("affiche une date lisible sans décaler l'heure saisie", () => {
  expect(localDateLabel("2026-12-28T10:00")).toBe("lundi 28 décembre à 10:00");
  expect(localDateLabel("2026-07-01T00:05")).toBe("mercredi 1 juillet à 00:05");
  expect(localDateLabel("")).toBe("");
});
