import { expect, it } from "vitest";
import { missingLine, readiness, reminder } from "./ready";

it("fiche vide : rien n'est fait, la validation ne dépend pas du chauffeur", () => {
  const r = readiness([], { photo: true });
  expect([r.done, r.total, r.open]).toEqual([0, 10, false]);
  expect(r.todo.map((s) => s.code)).toEqual(["tariff", "vehicle", "billing", "listed", "alerts", "photo", "facts", "intro", "calendar"]);
});
it("photo fermée ou agenda caché : l'étape ne compte pas", () => {
  expect(readiness([], { photo: false }).total).toBe(9);
  const admin = readiness([], { photo: false, calendar: false });
  expect(admin.steps.map((s) => s.code)).not.toContain("calendar");
  expect(missingLine(admin)).toBe("validation, tarifs, véhicule, société et registre VTC, annuaire, alertes sur son téléphone, langues et services et présentation");
  expect(missingLine(readiness(["intro-review", "verified", "tariff", "vehicle", "listed", "alerts", "billing", "facts"], { photo: false, calendar: false }))).toBe("présentation (à relire)");
});
it("nécessaire fait : réservable, même si la présentation est en relecture", () => {
  const r = readiness(["verified", "tariff", "vehicle", "billing", "listed", "alerts", "intro-review"], { photo: false });
  expect(r.open).toBe(true);
  expect(r.steps.find((s) => s.code === "intro")).toMatchObject({ done: false, waiting: true });
  expect(r.todo.map((s) => s.code)).toEqual(["facts", "calendar"]);
});
it("rappel : le nécessaire d'abord, sinon le reste", () => {
  expect(reminder(readiness(["verified", "billing", "listed", "alerts"], { photo: false }), "https://exemple.test/")).toBe("Bonjour, pour rouler en règle et recevoir des réservations sur Relais VTC, il manque tes tarifs et ton véhicule. Tout est ici, étape par étape : https://exemple.test/espace/profil/pret");
  expect(reminder(readiness(["verified", "tariff", "vehicle", "listed", "alerts", "billing", "intro", "calendar"], { photo: false }), "https://x")).toBe("Bonjour, ta fiche Relais VTC est presque complète. Pour être choisi plus souvent, ajoute tes langues et services : https://x/espace/profil/pret");
});
