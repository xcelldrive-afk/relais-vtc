import { describe, expect, it } from "vitest";
import { accountsOpen, isInvited, isPrivateStage, showsTestBanner } from "./private-access";

const live = { VERCEL_ENV: "production", RELAIS_APP_COMPLETE: "1", RELAIS_INVITES: "Moi@Exemple.test, collegue@exemple.test" };

describe("phase privée", () => {
  it("seulement la vraie version complète, avant l'ouverture", () => {
    expect(isPrivateStage(live)).toBe(true);
    for (const patch of [{ RELAIS_SITE_OUVERT: "1" }, { RELAIS_APP_COMPLETE: undefined }, { VERCEL_ENV: "preview" }, { RELAIS_PILOT: "1" }]) expect(isPrivateStage({ ...live, ...patch })).toBe(false);
  });
  it("laisse entrer les invités seulement, sans tenir compte des majuscules", () => {
    expect(isInvited(" moi@exemple.TEST ", live)).toBe(true);
    expect(isInvited("collegue@exemple.test", live)).toBe(true);
    for (const email of ["autre@exemple.test", "exemple.test", "moi@exemple.test, collegue@exemple.test", "", null, undefined]) expect(isInvited(email, live)).toBe(false);
  });
  it("comptes ouverts à tous : seulement en vraie version d'essai, et le site reste en essai", () => {
    const open = { ...live, RELAIS_COMPTES_OUVERTS: "1" };
    expect(accountsOpen(open)).toBe(true); expect(isPrivateStage(open)).toBe(true);
    expect(isInvited("inconnu@exemple.test", open)).toBe(true); expect(isInvited(" ", open)).toBe(false);
    for (const patch of [{ RELAIS_COMPTES_OUVERTS: undefined }, { VERCEL_ENV: "preview" }, { RELAIS_PILOT: "1" }]) expect(accountsOpen({ ...open, ...patch })).toBe(false);
  });
  it("liste vide : personne ; site ouvert ou version de test : tout le monde", () => {
    expect(isInvited("moi@exemple.test", { ...live, RELAIS_INVITES: undefined })).toBe(false);
    expect(isInvited("", { ...live, RELAIS_INVITES: "" })).toBe(false);
    expect(isInvited("autre@exemple.test", { ...live, RELAIS_SITE_OUVERT: "1" })).toBe(true);
    expect(isInvited("autre@exemple.test", { ...live, RELAIS_PILOT: "1" })).toBe(true);
  });
  it("bandeau de test : pilote et aperçus, jamais sur le vrai site", () => {
    for (const env of [live, { ...live, RELAIS_COMPTES_OUVERTS: "1" }, { ...live, RELAIS_SITE_OUVERT: "1" }]) expect(showsTestBanner(env)).toBe(false);
    for (const patch of [{ RELAIS_PILOT: "1" }, { VERCEL_ENV: "preview" }]) expect(showsTestBanner({ ...live, ...patch })).toBe(true);
  });
});
